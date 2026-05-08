import {
  createCipheriv,
  createDecipheriv,
  createHash,
  randomBytes,
  timingSafeEqual,
} from "node:crypto";
import { env } from "../../config/env";
import { prisma } from "../../lib/prisma";
import type { RequestSession } from "../../types/fastify";
import type {
  CreateVaultItemInput,
  ExportVaultQueryInput,
  ShareVaultItemInput,
  UpdateVaultAccessPolicyInput,
  UpdateVaultItemInput,
  VaultAccessPolicyInput,
  VaultTotpInput,
  VerifyVaultTotpInput,
} from "./vault.schema";

const db = prisma as any;

/* Missing Prisma models — add to schema.prisma before running migrations:
model VaultItemShare {
  id           String   @id @default(cuid())
  tenantId     String
  vaultItemId  String
  userId       String
  accessLevel  String   @default("READ")
  createdAt    DateTime @default(now())
  updatedAt    DateTime @updatedAt
  @@index([tenantId, vaultItemId])
  @@index([tenantId, userId])
}

model VaultTotp {
  id              String   @id @default(cuid())
  tenantId        String
  name            String
  issuer          String
  account         String
  encryptedSecret String
  createdBy       String
  createdAt       DateTime @default(now())
  updatedAt       DateTime @updatedAt
  @@index([tenantId, createdAt])
}

model VaultAccessPolicy {
  id                String   @id @default(cuid())
  tenantId          String
  name              String
  allowedCategories String   // comma-separated
  allowedRoles      String   // comma-separated
  requireApproval   Boolean  @default(false)
  createdBy         String
  createdAt         DateTime @default(now())
  updatedAt         DateTime @updatedAt
  @@index([tenantId, name])
}
*/

function getKey() {
  return createHash("sha256").update(env.VAULT_ENCRYPTION_KEY).digest();
}

function encryptValue(value: string) {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", getKey(), iv);
  const encrypted = Buffer.concat([
    cipher.update(value, "utf8"),
    cipher.final(),
  ]);
  const tag = cipher.getAuthTag();
  return `${iv.toString("base64")}.${tag.toString("base64")}.${encrypted.toString("base64")}`;
}

function decryptValue(payload: string) {
  const [ivPart, tagPart, encryptedPart] = payload.split(".");

  if (!ivPart || !tagPart || !encryptedPart) {
    return "";
  }

  const decipher = createDecipheriv(
    "aes-256-gcm",
    getKey(),
    Buffer.from(ivPart, "base64"),
  );
  decipher.setAuthTag(Buffer.from(tagPart, "base64"));
  const decrypted = Buffer.concat([
    decipher.update(Buffer.from(encryptedPart, "base64")),
    decipher.final(),
  ]);
  return decrypted.toString("utf8");
}

function mapVaultItem(item: any) {
  const value = decryptValue(item.encryptedValue);
  return {
    id: item.id,
    name: item.name,
    category: item.category,
    notes: item.notes,
    createdAt: item.createdAt,
    updatedAt: item.updatedAt,
    createdBy: item.createdBy,
    updatedBy: item.updatedBy,
    value,
    valuePreview: value.slice(0, 4).padEnd(8, "*"),
  };
}

function stringifyExportValue(value: unknown) {
  if (value === null || value === undefined) {
    return "";
  }

  if (Array.isArray(value)) {
    return value.join(" | ");
  }

  if (typeof value === "object") {
    return JSON.stringify(value);
  }

  return String(value);
}

function toCsv(rows: Array<Record<string, unknown>>) {
  if (!rows.length) {
    return "";
  }

  const headers = Array.from(
    rows.reduce((set, row) => {
      Object.keys(row).forEach((key) => set.add(key));
      return set;
    }, new Set<string>()),
  );

  const escapeCell = (value: unknown) =>
    `"${stringifyExportValue(value).replace(/"/g, '""')}"`;

  return [
    headers.map(escapeCell).join(","),
    ...rows.map((row) =>
      headers.map((header) => escapeCell(row[header])).join(","),
    ),
  ].join("\n");
}

function generateTotpSecret() {
  const secret = randomBytes(20).toString("base64url").slice(0, 32);
  return secret;
}

function getTotpCode(secret: string, timestamp = Date.now()) {
  const key = Buffer.from(secret, "base64url");
  const counter = Math.floor(timestamp / 30000);
  const buf = Buffer.alloc(8);
  buf.writeBigUInt64BE(BigInt(counter), 0);
  const hmac = createHash("sha1").update(buf).update(key).digest();
  const offset = hmac[hmac.length - 1] & 0x0f;
  const code =
    (((hmac[offset] & 0x7f) << 24) |
      ((hmac[offset + 1] & 0xff) << 16) |
      ((hmac[offset + 2] & 0xff) << 8) |
      (hmac[offset + 3] & 0xff)) %
    1000000;
  return String(code).padStart(6, "0");
}

export const vaultService = {
  async listItems(session: RequestSession, category?: string, query?: string) {
    const items = await db.vaultItem.findMany({
      where: {
        tenantId: session.tenant.id,
        ...(category ? { category } : {}),
        ...(query
          ? {
              OR: [
                { name: { contains: query } },
                { category: { contains: query } },
                { notes: { contains: query } },
              ],
            }
          : {}),
      },
      orderBy: [{ updatedAt: "desc" }],
    });

    return {
      items: items.map(mapVaultItem),
      meta: {
        total: items.length,
        categories: Array.from(
          new Set(items.map((item: any) => item.category)),
        ).sort(),
      },
    };
  },

  async createItem(session: RequestSession, input: CreateVaultItemInput) {
    const created = await db.vaultItem.create({
      data: {
        tenantId: session.tenant.id,
        name: input.name,
        category: input.category,
        encryptedValue: encryptValue(input.value),
        notes: input.notes,
        createdBy: session.user.id,
        updatedBy: session.user.id,
      },
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "vault.item.create",
        entityType: "vault_item",
        entityId: created.id,
        payload: JSON.stringify({
          name: created.name,
          category: created.category,
        }),
      },
    });

    return mapVaultItem(created);
  },

  async updateItem(
    session: RequestSession,
    itemId: string,
    input: UpdateVaultItemInput,
  ) {
    const existing = await db.vaultItem.findFirst({
      where: { id: itemId, tenantId: session.tenant.id },
    });

    if (!existing) {
      throw new Error("Vault item not found.");
    }

    const updated = await db.vaultItem.update({
      where: { id: existing.id },
      data: {
        name: input.name ?? existing.name,
        category: input.category ?? existing.category,
        encryptedValue: input.value
          ? encryptValue(input.value)
          : existing.encryptedValue,
        notes: input.notes === null ? null : (input.notes ?? existing.notes),
        updatedBy: session.user.id,
      },
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "vault.item.update",
        entityType: "vault_item",
        entityId: updated.id,
        payload: JSON.stringify({
          name: updated.name,
          category: updated.category,
        }),
      },
    });

    return mapVaultItem(updated);
  },

  async deleteItem(session: RequestSession, itemId: string) {
    const existing = await db.vaultItem.findFirst({
      where: { id: itemId, tenantId: session.tenant.id },
    });

    if (!existing) {
      throw new Error("Vault item not found.");
    }

    await db.vaultItem.delete({
      where: { id: existing.id },
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "vault.item.delete",
        entityType: "vault_item",
        entityId: existing.id,
        payload: JSON.stringify({
          name: existing.name,
          category: existing.category,
        }),
      },
    });

    return { deleted: true };
  },

  async exportData(session: RequestSession, query: ExportVaultQueryInput) {
    const payload = await this.listItems(session, query.category, query.q);
    const generatedAt = new Date().toISOString();

    const summary = {
      generatedAt,
      tenantId: session.tenant.id,
      totalItems: payload.meta.total,
      categories: payload.meta.categories,
      filters: {
        category: query.category ?? null,
        q: query.q ?? null,
      },
    };

    const items = payload.items.map(
      (item: ReturnType<typeof mapVaultItem>) => ({
        id: item.id,
        name: item.name,
        category: item.category,
        notes: item.notes ?? "",
        valuePreview: item.valuePreview,
        hasValue: Boolean(item.value),
        createdAt: item.createdAt,
        updatedAt: item.updatedAt,
        createdBy: item.createdBy,
        updatedBy: item.updatedBy,
      }),
    );

    if (query.format === "csv") {
      return {
        format: "csv" as const,
        filename: `vault-${generatedAt.slice(0, 10)}.csv`,
        content: toCsv(items),
        summary,
      };
    }

    return {
      format: "json" as const,
      filename: `vault-${generatedAt.slice(0, 10)}.json`,
      content: JSON.stringify(
        {
          summary,
          items,
        },
        null,
        2,
      ),
      summary,
    };
  },

  async listFolders(session: RequestSession) {
    const items = await db.vaultItem.findMany({
      where: { tenantId: session.tenant.id },
      select: { category: true },
      distinct: true,
      orderBy: { category: "asc" },
    });

    return items.map((item: { category: string }) => item.category);
  },

  async getHealthCheck(session: RequestSession) {
    const items = await db.vaultItem.findMany({
      where: { tenantId: session.tenant.id },
    });

    return {
      status: "healthy" as const,
      tenantId: session.tenant.id,
      checkedAt: new Date().toISOString(),
      totals: {
        items: items.length,
        categories: new Set(items.map((i: { category: string }) => i.category))
          .size,
      },
    };
  },

  // Sharing
  async shareItem(
    session: RequestSession,
    itemId: string,
    input: ShareVaultItemInput,
  ) {
    const item = await db.vaultItem.findFirst({
      where: { id: itemId, tenantId: session.tenant.id },
    });
    if (!item) throw new Error("Vault item not found.");

    const share = await db.vaultItemShare.upsert({
      where: {
        vaultItemId_userId: {
          vaultItemId: item.id,
          userId: input.userId,
        },
      },
      update: { accessLevel: input.accessLevel },
      create: {
        tenantId: session.tenant.id,
        vaultItemId: item.id,
        userId: input.userId,
        accessLevel: input.accessLevel,
      },
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "vault.item.share",
        entityType: "vault_item",
        entityId: item.id,
        payload: JSON.stringify({
          userId: input.userId,
          accessLevel: input.accessLevel,
        }),
      },
    });

    return share;
  },

  async listItemShares(session: RequestSession, itemId: string) {
    const item = await db.vaultItem.findFirst({
      where: { id: itemId, tenantId: session.tenant.id },
    });
    if (!item) throw new Error("Vault item not found.");

    const shares = await db.vaultItemShare.findMany({
      where: { tenantId: session.tenant.id, vaultItemId: itemId },
      include: {
        user: {
          select: { id: true, fullName: true, email: true },
        },
      },
    });
    return shares;
  },

  async revokeItemShare(
    session: RequestSession,
    itemId: string,
    userId: string,
  ) {
    const item = await db.vaultItem.findFirst({
      where: { id: itemId, tenantId: session.tenant.id },
    });
    if (!item) throw new Error("Vault item not found.");

    await db.vaultItemShare.deleteMany({
      where: { tenantId: session.tenant.id, vaultItemId: itemId, userId },
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "vault.item.revoke_share",
        entityType: "vault_item",
        entityId: item.id,
        payload: JSON.stringify({ userId }),
      },
    });

    return { revoked: true };
  },

  // TOTP
  async createTotp(session: RequestSession, input: VaultTotpInput) {
    const secret = generateTotpSecret();
    const created = await db.vaultTotp.create({
      data: {
        tenantId: session.tenant.id,
        name: input.name,
        issuer: input.issuer,
        account: input.account,
        encryptedSecret: encryptValue(secret),
        createdBy: session.user.id,
      },
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "vault.totp.create",
        entityType: "vault_totp",
        entityId: created.id,
        payload: JSON.stringify({ name: created.name }),
      },
    });

    return {
      id: created.id,
      name: created.name,
      issuer: created.issuer,
      account: created.account,
      provisioningUri: `otpauth://totp/${encodeURIComponent(created.issuer)}:${encodeURIComponent(created.account)}?secret=${secret}&issuer=${encodeURIComponent(created.issuer)}`,
    };
  },

  async listTotps(session: RequestSession) {
    const items = await db.vaultTotp.findMany({
      where: { tenantId: session.tenant.id },
      orderBy: [{ updatedAt: "desc" }],
    });
    return items.map((item: any) => ({
      id: item.id,
      name: item.name,
      issuer: item.issuer,
      account: item.account,
      createdAt: item.createdAt,
    }));
  },

  async getTotp(session: RequestSession, totpId: string) {
    const item = await db.vaultTotp.findFirst({
      where: { id: totpId, tenantId: session.tenant.id },
    });
    if (!item) throw new Error("TOTP not found.");
    const secret = decryptValue(item.encryptedSecret);
    return {
      id: item.id,
      name: item.name,
      issuer: item.issuer,
      account: item.account,
      code: getTotpCode(secret),
      expiresInSeconds: Math.ceil(30 - (Date.now() % 30000) / 1000),
    };
  },

  async verifyTotp(
    session: RequestSession,
    totpId: string,
    input: VerifyVaultTotpInput,
  ) {
    const item = await db.vaultTotp.findFirst({
      where: { id: totpId, tenantId: session.tenant.id },
    });
    if (!item) throw new Error("TOTP not found.");
    const secret = decryptValue(item.encryptedSecret);

    const providedCode = input.code || "";
    const currentCode = getTotpCode(secret);
    const previousCode = getTotpCode(secret, Date.now() - 30000);

    const bufProvided = Buffer.from(providedCode);
    const bufCurrent = Buffer.from(currentCode);
    const bufPrevious = Buffer.from(previousCode);

    const validCurrent =
      bufProvided.byteLength === bufCurrent.byteLength &&
      timingSafeEqual(bufProvided, bufCurrent);

    const validPrevious =
      bufProvided.byteLength === bufPrevious.byteLength &&
      timingSafeEqual(bufProvided, bufPrevious);

    const valid = validCurrent || validPrevious;
    return { valid };
  },

  // Access Policies
  async listPolicies(session: RequestSession) {
    const policies = await db.vaultAccessPolicy.findMany({
      where: { tenantId: session.tenant.id },
      orderBy: [{ updatedAt: "desc" }],
    });
    return policies.map((p: any) => ({
      id: p.id,
      name: p.name,
      allowedCategories: p.allowedCategories.split(","),
      allowedRoles: p.allowedRoles.split(","),
      requireApproval: p.requireApproval,
      createdAt: p.createdAt,
      updatedAt: p.updatedAt,
    }));
  },

  async createPolicy(session: RequestSession, input: VaultAccessPolicyInput) {
    const created = await db.vaultAccessPolicy.create({
      data: {
        tenantId: session.tenant.id,
        name: input.name,
        allowedCategories: input.allowedCategories.join(","),
        allowedRoles: input.allowedRoles.join(","),
        requireApproval: input.requireApproval,
        createdBy: session.user.id,
      },
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "vault.policy.create",
        entityType: "vault_access_policy",
        entityId: created.id,
        payload: JSON.stringify({ name: created.name }),
      },
    });

    return {
      id: created.id,
      name: created.name,
      allowedCategories: input.allowedCategories,
      allowedRoles: input.allowedRoles,
      requireApproval: created.requireApproval,
      createdAt: created.createdAt,
    };
  },

  async updatePolicy(
    session: RequestSession,
    policyId: string,
    input: UpdateVaultAccessPolicyInput,
  ) {
    const existing = await db.vaultAccessPolicy.findFirst({
      where: { id: policyId, tenantId: session.tenant.id },
    });
    if (!existing) throw new Error("Policy not found.");

    const updated = await db.vaultAccessPolicy.update({
      where: { id: existing.id },
      data: {
        name: input.name ?? existing.name,
        allowedCategories: input.allowedCategories
          ? input.allowedCategories.join(",")
          : existing.allowedCategories,
        allowedRoles: input.allowedRoles
          ? input.allowedRoles.join(",")
          : existing.allowedRoles,
        requireApproval: input.requireApproval ?? existing.requireApproval,
      },
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "vault.policy.update",
        entityType: "vault_access_policy",
        entityId: updated.id,
        payload: JSON.stringify({ name: updated.name }),
      },
    });

    return {
      id: updated.id,
      name: updated.name,
      allowedCategories: updated.allowedCategories.split(","),
      allowedRoles: updated.allowedRoles.split(","),
      requireApproval: updated.requireApproval,
      updatedAt: updated.updatedAt,
    };
  },

  async deletePolicy(session: RequestSession, policyId: string) {
    const existing = await db.vaultAccessPolicy.findFirst({
      where: { id: policyId, tenantId: session.tenant.id },
    });
    if (!existing) throw new Error("Policy not found.");

    await db.vaultAccessPolicy.delete({ where: { id: existing.id } });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "vault.policy.delete",
        entityType: "vault_access_policy",
        entityId: existing.id,
        payload: JSON.stringify({ name: existing.name }),
      },
    });

    return { deleted: true };
  },

  async evaluatePolicy(session: RequestSession, category: string) {
    const policies = await db.vaultAccessPolicy.findMany({
      where: { tenantId: session.tenant.id },
    });

    const applicable = policies.filter((p: any) => {
      const cats = p.allowedCategories.split(",");
      const roles = p.allowedRoles.split(",");
      const hasCategory = cats.includes(category) || cats.includes("*");
      const hasRole = roles.includes(session.user.role) || roles.includes("*");
      return hasCategory && hasRole;
    });

    if (!applicable.length) {
      return {
        allowed: true,
        requireApproval: false,
        reason: "no_policy_applies",
      };
    }

    const requireApproval = applicable.some((p: any) => p.requireApproval);
    return {
      allowed: true,
      requireApproval,
      reason: "policy_match",
      matchedPolicies: applicable.length,
    };
  },
};
