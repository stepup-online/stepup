import { UserRole } from "@prisma/client";
import type { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";
import { authService } from "../modules/auth/auth.service";

export type MfaMethod = "totp" | "sms" | "email";

export interface MfaChallenge {
  id: string;
  userId: string;
  method: MfaMethod;
  expiresAt: Date;
}

export interface OAuthProfile {
  provider: string;
  providerAccountId: string;
  email: string;
  fullName?: string | null;
  picture?: string | null;
}

export interface OAuthAdapter {
  provider: string;
  getAuthorizationUrl(state: string): string;
  exchangeCode(code: string): Promise<OAuthProfile>;
}

export interface OAuthConfig {
  clientId: string;
  clientSecret: string;
  redirectUri: string;
  scopes: string[];
}

export async function registerAuth(server: FastifyInstance) {
  server.decorateRequest("session", null);

  server.addHook("preHandler", async (request) => {
    const authHeader = request.headers.authorization;

    if (!authHeader?.startsWith("Bearer ")) {
      request.session = null;
      return;
    }

    const token = authHeader.slice("Bearer ".length).trim();

    try {
      request.session = await authService.getSessionFromToken(token);
    } catch {
      request.session = null;
    }
  });
}

export function requireSession(request: FastifyRequest, reply: FastifyReply) {
  if (!request.session) {
    reply.code(401).send({ message: "Authentication required." });
    return false;
  }

  return true;
}

export function requireRole(
  request: FastifyRequest,
  reply: FastifyReply,
  allowedRoles: UserRole[]
) {
  if (!requireSession(request, reply)) {
    return false;
  }

  if (!allowedRoles.includes(request.session!.user.role)) {
    reply.code(403).send({ message: "You do not have permission to perform this action." });
    return false;
  }

  return true;
}

export function requirePermission(
  request: FastifyRequest,
  reply: FastifyReply,
  requiredPermissions: string[]
) {
  if (!requireSession(request, reply)) {
    return false;
  }

  const granted = new Set(request.session!.permissions);

  if (!requiredPermissions.every((permission) => granted.has(permission))) {
    reply.code(403).send({ message: "You do not have permission to perform this action." });
    return false;
  }

  return true;
}

export async function rotateSession(request: FastifyRequest, reply: FastifyReply) {
  if (!requireSession(request, reply)) {
    return null;
  }

  const authHeader = request.headers.authorization;

  if (!authHeader?.startsWith("Bearer ")) {
    reply.code(401).send({ message: "Authentication required." });
    return null;
  }

  const token = authHeader.slice("Bearer ".length).trim();

  try {
    const rotated = await authService.rotateSession(token, {
      userAgent: request.headers["user-agent"],
      ipAddress: request.ip
    });

    reply.header("X-Session-Token", rotated.token);
    request.session = await authService.getSessionFromToken(rotated.token);
    return rotated;
  } catch {
    reply.code(401).send({ message: "Session rotation failed." });
    return null;
  }
}
