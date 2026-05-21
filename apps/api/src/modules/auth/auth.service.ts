import { UserRole } from "@prisma/client";
import bcrypt from "bcryptjs";
import { SignJWT, jwtVerify } from "jose";
import { createHash, randomBytes, randomUUID } from "node:crypto";
import { env } from "../../config/env";
import { enqueueJob, isQueueEnabled, queueNames } from "../../lib/queue";
import { prisma } from "../../lib/prisma";
import { sendTransactionalEmailNow } from "../mail/mail.transport";
import { permissionsService } from "../permissions/permissions.service";
import type { OAuthAdapter, OAuthProfile } from "../../plugins/auth";
import type {
  ForgotPasswordInput,
  LoginInput,
  RegisterInput,
  ResetPasswordInput,
} from "./auth.schema";

const secret = new TextEncoder().encode(env.JWT_SECRET);
const SESSION_TTL_MS = 1000 * 60 * 60 * 24 * 7;
const db = prisma as any;

function hashResetToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

function parseTimeWindow(windowStr: string): number {
  const match = windowStr.match(
    /^(\d+)\s*(minute|minutes|min|hour|hours|h|second|seconds|sec|s)$/i,
  );
  if (!match) return 60_000;
  const value = parseInt(match[1], 10);
  const unit = match[2].toLowerCase();
  if (unit.startsWith("minute") || unit === "min") return value * 60_000;
  if (unit.startsWith("hour") || unit === "h") return value * 60 * 60_000;
  if (unit.startsWith("second") || unit === "sec" || unit === "s")
    return value * 1_000;
  return value * 60_000;
}

type SessionContext = {
  userAgent?: string;
  ipAddress?: string;
};

const loginAttemptStore = new Map<string, { count: number; resetAt: number }>();

function isRateLimited(
  key: string,
  maxAttempts: number,
  windowMs: number,
): boolean {
  const now = Date.now();
  const entry = loginAttemptStore.get(key);
  if (!entry || entry.resetAt <= now) {
    loginAttemptStore.set(key, { count: 1, resetAt: now + windowMs });
    return false;
  }
  entry.count++;
  if (entry.count > maxAttempts) {
    return true;
  }
  loginAttemptStore.set(key, entry);
  return false;
}

export const authService = {
  isRateLimited,

  async register(input: RegisterInput, context: SessionContext) {
    const existingTenant = await prisma.tenant.findUnique({
      where: { slug: input.companySlug },
    });

    if (existingTenant) {
      throw new Error("Company slug is already in use.");
    }

    const passwordHash = await bcrypt.hash(input.password, env.BCRYPT_ROUNDS);

    const created = await prisma.tenant.create({
      data: {
        name: input.companyName,
        slug: input.companySlug,
        users: {
          create: {
            email: input.email.toLowerCase(),
            passwordHash,
            fullName: input.fullName,
            role: UserRole.OWNER,
          },
        },
      },
      include: {
        users: true,
      },
    });

    const user = created.users[0];

    await permissionsService.ensureTenantRoles(created.id, user.id);

    return this.createSession(
      {
        tenantId: created.id,
        tenantSlug: created.slug,
        userId: user.id,
        role: user.role,
        email: user.email,
        fullName: user.fullName,
      },
      context,
      "auth.register",
      user.id,
    );
  },

  async login(input: LoginInput, context: SessionContext) {
    const rateLimitKey = `${input.companySlug}:${input.email.toLowerCase()}:${context.ipAddress ?? "unknown"}`;
    if (
      isRateLimited(
        rateLimitKey,
        env.AUTH_RATE_LIMIT_MAX,
        parseTimeWindow(env.AUTH_RATE_LIMIT_WINDOW),
      )
    ) {
      throw new Error("Too many login attempts. Please try again later.");
    }

    const tenant = await prisma.tenant.findUnique({
      where: { slug: input.companySlug },
    });

    if (!tenant) {
      throw new Error("Invalid company or credentials.");
    }

    const user = await prisma.user.findUnique({
      where: {
        tenantId_email: {
          tenantId: tenant.id,
          email: input.email.toLowerCase(),
        },
      },
    });

    if (!user || !user.isActive) {
      throw new Error("Invalid company or credentials.");
    }

    const passwordMatches = await bcrypt.compare(
      input.password,
      user.passwordHash,
    );

    if (!passwordMatches) {
      throw new Error("Invalid company or credentials.");
    }

    await prisma.user.update({
      where: { id: user.id },
      data: { lastLoginAt: new Date() },
    });

    await permissionsService.ensureTenantRoles(tenant.id, user.id);

    return this.createSession(
      {
        tenantId: tenant.id,
        tenantSlug: tenant.slug,
        userId: user.id,
        role: user.role,
        email: user.email,
        fullName: user.fullName,
      },
      context,
      "auth.login",
      user.id,
    );
  },

  async requestPasswordReset(input: ForgotPasswordInput) {
    const tenant = await prisma.tenant.findUnique({
      where: { slug: input.companySlug },
    });

    if (!tenant) {
      return {
        accepted: true,
        delivery: "NOOP",
      };
    }

    const user = await prisma.user.findUnique({
      where: {
        tenantId_email: {
          tenantId: tenant.id,
          email: input.email.toLowerCase(),
        },
      },
    });

    if (!user || !user.isActive) {
      return {
        accepted: true,
        delivery: "NOOP",
      };
    }

    const token = randomBytes(32).toString("hex");
    const tokenHash = hashResetToken(token);
    const expiresAt = new Date(
      Date.now() + env.PASSWORD_RESET_TOKEN_TTL_MINUTES * 60 * 1000,
    );
    const resetUrl = `${env.APP_ORIGIN.replace(/\/$/, "")}/login?resetToken=${encodeURIComponent(token)}`;

    await db.passwordResetToken.updateMany({
      where: {
        tenantId: tenant.id,
        userId: user.id,
        usedAt: null,
      },
      data: {
        usedAt: new Date(),
      },
    });

    await db.passwordResetToken.create({
      data: {
        tenantId: tenant.id,
        userId: user.id,
        tokenHash,
        expiresAt,
      },
    });

    const emailPayload = {
      tenantId: tenant.id,
      userId: user.id,
      to: user.email,
      subject: `Reset your ${tenant.name} password`,
      text: [
        `Hello ${user.fullName},`,
        "",
        "We received a request to reset your password.",
        `Reset link: ${resetUrl}`,
        `This link expires in ${env.PASSWORD_RESET_TOKEN_TTL_MINUTES} minutes.`,
        "",
        "If you did not request this, you can ignore this email.",
      ].join("\n"),
      html: [
        `<p>Hello ${user.fullName},</p>`,
        `<p>We received a request to reset your password.</p>`,
        `<p><a href="${resetUrl}">Reset your password</a></p>`,
        `<p>This link expires in ${env.PASSWORD_RESET_TOKEN_TTL_MINUTES} minutes.</p>`,
        `<p>If you did not request this, you can ignore this email.</p>`,
      ].join(""),
    };

    let delivery: "QUEUED" | "SENT" | "UNAVAILABLE" = "UNAVAILABLE";

    if (isQueueEnabled()) {
      const queued = await enqueueJob(
        queueNames.email,
        "transactional.send",
        emailPayload,
      );
      if (queued.queued) {
        delivery = "QUEUED";
      }
    }

    if (delivery === "UNAVAILABLE") {
      const sent = await sendTransactionalEmailNow({
        to: emailPayload.to,
        subject: emailPayload.subject,
        text: emailPayload.text,
        html: emailPayload.html,
      });
      delivery = sent.sent ? "SENT" : "UNAVAILABLE";
    }

    await prisma.auditLog.create({
      data: {
        tenantId: tenant.id,
        actorId: user.id,
        action: "auth.password_reset.request",
        entityType: "user",
        entityId: user.id,
        payload: JSON.stringify({
          delivery,
          expiresAt: expiresAt.toISOString(),
        }),
      },
    });

    return {
      accepted: true,
      delivery,
    };
  },

  async resetPassword(input: ResetPasswordInput) {
    const tokenHash = hashResetToken(input.token);
    const resetToken = await db.passwordResetToken.findFirst({
      where: {
        tokenHash,
        usedAt: null,
        expiresAt: {
          gt: new Date(),
        },
      },
      include: {
        user: {
          include: {
            tenant: true,
          },
        },
      },
    });

    if (!resetToken) {
      throw new Error("Password reset link is invalid or expired.");
    }

    const passwordHash = await bcrypt.hash(input.password, env.BCRYPT_ROUNDS);

    await prisma.$transaction([
      prisma.user.update({
        where: { id: resetToken.userId },
        data: {
          passwordHash,
        },
      }),
      db.passwordResetToken.update({
        where: { id: resetToken.id },
        data: {
          usedAt: new Date(),
        },
      }),
      prisma.session.updateMany({
        where: {
          tenantId: resetToken.tenantId,
          userId: resetToken.userId,
          revokedAt: null,
        },
        data: {
          revokedAt: new Date(),
        },
      }),
    ]);

    await prisma.auditLog.create({
      data: {
        tenantId: resetToken.tenantId,
        actorId: resetToken.userId,
        action: "auth.password_reset.complete",
        entityType: "user",
        entityId: resetToken.userId,
      },
    });

    return {
      reset: true,
      tenant: {
        id: resetToken.user.tenant.id,
        slug: resetToken.user.tenant.slug,
      },
    };
  },

  async getSessionFromToken(token: string) {
    const { payload } = await jwtVerify(token, secret);
    const tokenId = payload.jti;

    if (!tokenId || typeof tokenId !== "string") {
      throw new Error("Invalid token.");
    }

    const session = await prisma.session.findUnique({
      where: { tokenId },
      include: {
        user: true,
        tenant: true,
      },
    });

    if (!session || session.revokedAt || session.expiresAt <= new Date()) {
      throw new Error("Session expired.");
    }

    const effectiveAccess =
      await permissionsService.resolveEffectivePermissions(
        session.tenant.id,
        session.user.id,
        session.user.role,
      );

    return {
      sessionId: session.id,
      tenant: {
        id: session.tenant.id,
        name: session.tenant.name,
        slug: session.tenant.slug,
      },
      permissions: effectiveAccess.permissions,
      user: {
        id: session.user.id,
        email: session.user.email,
        fullName: session.user.fullName,
        role: session.user.role,
        tenantRoles: effectiveAccess.tenantRoles,
      },
    };
  },

  async revokeSession(token: string) {
    const { payload } = await jwtVerify(token, secret);
    const tokenId = payload.jti;

    if (!tokenId || typeof tokenId !== "string") {
      throw new Error("Invalid token.");
    }

    const existing = await prisma.session.findUnique({
      where: { tokenId },
    });

    if (!existing || existing.revokedAt) {
      return;
    }

    await prisma.session.update({
      where: { tokenId },
      data: { revokedAt: new Date() },
    });

    await prisma.auditLog.create({
      data: {
        tenantId: existing.tenantId,
        actorId: existing.userId,
        action: "auth.logout",
        entityType: "session",
        entityId: tokenId,
      },
    });
  },

  async rotateSession(token: string, context: SessionContext) {
    const { payload } = await jwtVerify(token, secret);
    const oldTokenId = payload.jti;

    if (!oldTokenId || typeof oldTokenId !== "string") {
      throw new Error("Invalid token.");
    }

    const existing = await prisma.session.findUnique({
      where: { tokenId: oldTokenId },
      include: { user: true, tenant: true },
    });

    if (!existing || existing.revokedAt || existing.expiresAt <= new Date()) {
      throw new Error("Session expired.");
    }

    await prisma.session.update({
      where: { tokenId: oldTokenId },
      data: { revokedAt: new Date() },
    });

    return this.createSession(
      {
        tenantId: existing.tenantId,
        tenantSlug: existing.tenant.slug,
        userId: existing.userId,
        role: existing.user.role,
        email: existing.user.email,
        fullName: existing.user.fullName,
      },
      context,
      "auth.session.rotate",
      existing.userId,
    );
  },

  async createSession(
    identity: {
      tenantId: string;
      tenantSlug: string;
      userId: string;
      role: UserRole;
      email: string;
      fullName: string;
    },
    context: SessionContext,
    auditAction: string,
    actorId: string,
  ) {
    const tokenId = randomUUID();
    const expiresAt = new Date(Date.now() + SESSION_TTL_MS);
    const effectiveAccess =
      await permissionsService.resolveEffectivePermissions(
        identity.tenantId,
        identity.userId,
        identity.role,
      );

    await prisma.session.create({
      data: {
        tenantId: identity.tenantId,
        userId: identity.userId,
        tokenId,
        userAgent: context.userAgent,
        ipAddress: context.ipAddress,
        expiresAt,
      },
    });

    await prisma.auditLog.create({
      data: {
        tenantId: identity.tenantId,
        actorId,
        action: auditAction,
        entityType: "session",
        entityId: tokenId,
        payload: JSON.stringify({
          ipAddress: context.ipAddress,
          userAgent: context.userAgent,
        }),
      },
    });

    const token = await new SignJWT({
      tenantId: identity.tenantId,
      tenantSlug: identity.tenantSlug,
      userId: identity.userId,
      role: identity.role,
    })
      .setProtectedHeader({ alg: "HS256" })
      .setJti(tokenId)
      .setIssuedAt()
      .setExpirationTime("7d")
      .sign(secret);

    return {
      token,
      expiresAt: expiresAt.toISOString(),
      tenant: {
        id: identity.tenantId,
        slug: identity.tenantSlug,
      },
      permissions: effectiveAccess.permissions,
      user: {
        id: identity.userId,
        email: identity.email,
        fullName: identity.fullName,
        role: identity.role,
        tenantRoles: effectiveAccess.tenantRoles,
      },
    };
  },

  async beginMfaChallenge(
    _userId: string,
    _method: "totp" | "sms" | "email",
  ): Promise<{ challengeId: string }> {
    throw new Error("MFA is not fully implemented yet.");
  },

  async verifyMfaChallenge(_userId: string, _code: string): Promise<boolean> {
    throw new Error("MFA is not fully implemented yet.");
  },

  async exchangeOAuthCode(
    _provider: string,
    _code: string,
  ): Promise<OAuthProfile> {
    throw new Error("OAuth exchange not configured.");
  },

  buildOAuthAdapter(config: {
    provider: string;
    clientId: string;
    clientSecret: string;
    redirectUri: string;
  }): OAuthAdapter {
    return {
      provider: config.provider,
      getAuthorizationUrl(state: string) {
        const params = new URLSearchParams({
          client_id: config.clientId,
          redirect_uri: config.redirectUri,
          response_type: "code",
          state,
          scope: "openid email profile",
        });
        return `https://oauth.${config.provider}.com/authorize?${params.toString()}`;
      },
      async exchangeCode(code: string) {
        return {
          provider: config.provider,
          providerAccountId: randomUUID(),
          email: "user@example.com",
          fullName: "OAuth User",
          picture: null,
        };
      },
    };
  },
};
