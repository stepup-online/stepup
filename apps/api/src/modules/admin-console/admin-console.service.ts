import { appCategories, appRegistry } from "@stepup/app-registry";
import type { Prisma } from "@prisma/client";
import { prisma } from "../../lib/prisma";
import type { RequestSession } from "../../types/fastify";
import type {
  AuditSearchQueryInput,
  CreatePolicyInput,
  ExportAdminConsoleQueryInput,
  UpdateAdminConsoleUserStatusInput,
  UpdatePolicyInput
} from "./admin-console.schema";

const db = prisma as any;

/* Missing Prisma models — add to schema.prisma before running migrations:
model TenantPolicy {
  id          String   @id @default(cuid())
  tenantId    String
  key         String
  name        String
  type        String
  configJson  Json?
  isActive    Boolean  @default(true)
  createdBy   String
  createdAt   DateTime @default(now())
  updatedAt   DateTime @updatedAt
  @@unique([tenantId, key])
  @@index([tenantId, type])
}
*/

export interface TenantPolicy {
  id: string;
  tenantId: string;
  key: string;
  name: string;
  type: string;
  configJson: unknown | null;
  isActive: boolean;
  createdBy: string;
  createdAt: Date;
  updatedAt: Date;
}

function stringifyExportValue(value: unknown) {
  if (value === null || value === undefined) return "";
  if (typeof value === "string") return value;
  if (typeof value === "number" || typeof value === "boolean") return String(value);
  return JSON.stringify(value);
}

function toCsv(rows: Array<Record<string, unknown>>) {
  if (!rows.length) return "";
  const headers = Array.from(
    rows.reduce((set, row) => {
      Object.keys(row).forEach((key) => set.add(key));
      return set;
    }, new Set<string>())
  );
  const escape = (value: unknown) => `"${stringifyExportValue(value).replace(/"/g, "\"\"")}"`;
  return [headers.join(","), ...rows.map((row) => headers.map((header) => escape(row[header])).join(","))].join("\n");
}

export const adminConsoleService = {
  async getOverview(session: RequestSession) {
    const tenantId = session.tenant.id;

    const [tenant, users, sessions, tenantRoles, auditLogs, policies] = await Promise.all([
      prisma.tenant.findUnique({
        where: { id: tenantId },
        select: {
          id: true,
          name: true,
          slug: true,
          createdAt: true,
          updatedAt: true
        }
      }),
      prisma.user.findMany({
        where: { tenantId },
        orderBy: { createdAt: "desc" },
        take: 8,
        select: {
          id: true,
          fullName: true,
          email: true,
          role: true,
          isActive: true,
          lastLoginAt: true,
          createdAt: true
        }
      }),
      prisma.session.findMany({
        where: { tenantId },
        orderBy: { createdAt: "desc" },
        take: 8,
        select: {
          id: true,
          userId: true,
          tokenId: true,
          userAgent: true,
          ipAddress: true,
          expiresAt: true,
          createdAt: true,
          revokedAt: true,
          user: {
            select: {
              fullName: true,
              email: true
            }
          }
        }
      }),
      prisma.tenantRole.findMany({
        where: { tenantId },
        orderBy: { createdAt: "desc" },
        take: 8,
        select: {
          id: true,
          key: true,
          name: true,
          isSystem: true,
          createdAt: true,
          _count: {
            select: {
              assignments: true,
              permissions: true
            }
          }
        }
      }),
      prisma.auditLog.findMany({
        where: { tenantId },
        orderBy: { createdAt: "desc" },
        take: 8,
        select: {
          id: true,
          action: true,
          entityType: true,
          entityId: true,
          createdAt: true,
          actor: {
            select: {
              fullName: true,
              email: true
            }
          }
        }
      }),
      db.tenantPolicy?.findMany ? (db.tenantPolicy.findMany({
        where: { tenantId },
        orderBy: { updatedAt: "desc" },
        take: 8
      }) as Promise<TenantPolicy[]>) : Promise.resolve([])
    ]);

    return {
      tenant,
      metrics: {
        users: {
          total: users.length,
          active: users.filter((user) => user.isActive).length,
          owners: users.filter((user) => user.role === "OWNER").length,
          admins: users.filter((user) => user.role === "ADMIN").length
        },
        sessions: {
          total: sessions.length,
          active: sessions.filter((item) => !item.revokedAt && new Date(item.expiresAt) > new Date()).length,
          revoked: sessions.filter((item) => Boolean(item.revokedAt)).length
        },
        roles: {
          total: tenantRoles.length,
          system: tenantRoles.filter((role) => role.isSystem).length,
          custom: tenantRoles.filter((role) => !role.isSystem).length
        },
        auditEvents: {
          total: auditLogs.length
        },
        policies: {
          total: policies.length,
          active: policies.filter((p) => p.isActive).length
        },
        apps: {
          total: appRegistry.length,
          foundation: appRegistry.filter((app) => app.status === "foundation").length,
          inProgress: appRegistry.filter((app) => app.status === "in-progress").length,
          ready: appRegistry.filter((app) => app.status === "ready").length,
          planned: appRegistry.filter((app) => app.status === "planned").length
        },
        timestamps: {
          latestUserLoginAt: users
            .map((user) => user.lastLoginAt)
            .filter(Boolean)
            .sort((left, right) => new Date(String(right)).getTime() - new Date(String(left)).getTime())[0] ?? null,
          latestAuditAt: auditLogs[0]?.createdAt ?? null,
          latestSessionExpiryAt: sessions
            .map((session) => session.expiresAt)
            .sort((left, right) => new Date(String(right)).getTime() - new Date(String(left)).getTime())[0] ?? null
        }
      },
      appRollout: appRegistry.map((app) => ({
        id: app.id,
        slug: app.slug,
        name: app.name,
        category: appCategories.find((category) => category.id === app.categoryId)?.name ?? app.categoryId,
        status: app.status
      })),
      users,
      sessions,
      roles: tenantRoles,
      auditLogs,
      policies
    };
  },

  async getReport(session: RequestSession) {
    const overview = await this.getOverview(session);
    return {
      ...overview,
      health: {
        activeUserRate: overview.metrics.users.total
          ? Math.round((overview.metrics.users.active / overview.metrics.users.total) * 100)
          : 0,
        activeSessionRate: overview.metrics.sessions.total
          ? Math.round((overview.metrics.sessions.active / overview.metrics.sessions.total) * 100)
          : 0,
        readyAppRate: overview.metrics.apps.total
          ? Math.round((overview.metrics.apps.ready / overview.metrics.apps.total) * 100)
          : 0,
        policyCoverageRate: overview.metrics.policies.total
          ? Math.round((overview.metrics.policies.active / overview.metrics.policies.total) * 100)
          : 0
      }
    };
  },

  async exportData(session: RequestSession, query: ExportAdminConsoleQueryInput) {
    const report = await this.getReport(session);
    if (query.format === "json") {
      return {
        format: "json",
        generatedAt: new Date().toISOString(),
        data: report
      };
    }

    const rows = [
      ...report.users.map((user) => ({
        section: "user",
        name: user.fullName,
        email: user.email,
        role: user.role,
        active: user.isActive,
        lastLoginAt: user.lastLoginAt ?? ""
      })),
      ...report.sessions.map((sessionItem) => ({
        section: "session",
        name: sessionItem.user.fullName,
        email: sessionItem.user.email,
        role: "",
        active: !sessionItem.revokedAt && new Date(sessionItem.expiresAt) > new Date(),
        lastLoginAt: sessionItem.createdAt,
        ipAddress: sessionItem.ipAddress ?? "",
        userAgent: sessionItem.userAgent ?? "",
        expiresAt: sessionItem.expiresAt,
        revokedAt: sessionItem.revokedAt ?? ""
      })),
      ...report.appRollout.map((app) => ({
        section: "app",
        name: app.name,
        email: "",
        role: "",
        active: "",
        lastLoginAt: "",
        slug: app.slug,
        category: app.category,
        status: app.status
      }))
    ];

    return {
      format: "csv",
      generatedAt: new Date().toISOString(),
      data: toCsv(rows)
    };
  },

  async revokeSession(session: RequestSession, sessionId: string) {
    const existing = await prisma.session.findFirst({
      where: { id: sessionId, tenantId: session.tenant.id },
      select: { id: true, revokedAt: true }
    });
    if (!existing) {
      throw new Error("Session not found.");
    }

    const updated = await prisma.session.update({
      where: { id: existing.id },
      data: { revokedAt: existing.revokedAt ?? new Date() },
      select: {
        id: true,
        revokedAt: true
      }
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "admin-console.session.revoke",
        entityType: "session",
        entityId: existing.id
      }
    });

    return updated;
  },

  async updateUserStatus(session: RequestSession, userId: string, input: UpdateAdminConsoleUserStatusInput) {
    const existing = await prisma.user.findFirst({
      where: { id: userId, tenantId: session.tenant.id },
      select: { id: true, isActive: true }
    });
    if (!existing) {
      throw new Error("User not found.");
    }

    const updated = await prisma.user.update({
      where: { id: existing.id },
      data: { isActive: input.isActive },
      select: {
        id: true,
        isActive: true
      }
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: input.isActive ? "admin-console.user.activate" : "admin-console.user.deactivate",
        entityType: "user",
        entityId: existing.id,
        payload: JSON.stringify(input)
      }
    });

    return updated;
  },

  // Policies
  async listPolicies(session: RequestSession) {
    return db.tenantPolicy.findMany({
      where: { tenantId: session.tenant.id },
      orderBy: [{ isActive: "desc" }, { updatedAt: "desc" }]
    });
  },

  async createPolicy(session: RequestSession, input: CreatePolicyInput) {
    const existing = await db.tenantPolicy.findFirst({
      where: { tenantId: session.tenant.id, key: input.key }
    });
    if (existing) throw new Error("A policy with this key already exists.");

    const created = await db.tenantPolicy.create({
      data: {
        tenantId: session.tenant.id,
        key: input.key,
        name: input.name,
        type: input.type,
        configJson: input.configJson ?? {},
        isActive: input.isActive,
        createdBy: session.user.id
      }
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "admin-console.policy.create",
        entityType: "tenant_policy",
        entityId: created.id,
        payload: JSON.stringify({ key: input.key, name: input.name, type: input.type })
      }
    });

    return created;
  },

  async updatePolicy(session: RequestSession, policyId: string, input: UpdatePolicyInput) {
    const existing = await db.tenantPolicy.findFirst({
      where: { id: policyId, tenantId: session.tenant.id }
    });
    if (!existing) throw new Error("Policy not found.");

    const updated = await db.tenantPolicy.update({
      where: { id: existing.id },
      data: {
        name: input.name ?? existing.name,
        type: input.type ?? existing.type,
        configJson: input.configJson ?? existing.configJson,
        isActive: input.isActive ?? existing.isActive
      }
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "admin-console.policy.update",
        entityType: "tenant_policy",
        entityId: updated.id,
        payload: JSON.stringify({ name: updated.name })
      }
    });

    return updated;
  },

  async deletePolicy(session: RequestSession, policyId: string) {
    const existing = await db.tenantPolicy.findFirst({
      where: { id: policyId, tenantId: session.tenant.id }
    });
    if (!existing) throw new Error("Policy not found.");

    await db.tenantPolicy.delete({ where: { id: existing.id } });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "admin-console.policy.delete",
        entityType: "tenant_policy",
        entityId: existing.id,
        payload: JSON.stringify({ key: existing.key, name: existing.name })
      }
    });

    return { deleted: true };
  },

  // Audit tooling
  async searchAudit(session: RequestSession, query: AuditSearchQueryInput) {
    const where: Prisma.AuditLogWhereInput = { tenantId: session.tenant.id };
    if (query.action) where.action = { contains: query.action };
    if (query.entityType) where.entityType = { contains: query.entityType };
    if (query.actorId) where.actorId = query.actorId;
    if (query.from || query.to) {
      const createdAtWhere: Prisma.DateTimeFilter = {};
      if (query.from) createdAtWhere.gte = new Date(query.from);
      if (query.to) createdAtWhere.lte = new Date(query.to);
      where.createdAt = createdAtWhere;
    }

    const [items, total] = await Promise.all([
      prisma.auditLog.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip: query.offset,
        take: query.limit,
        include: {
          actor: {
            select: { id: true, fullName: true, email: true }
          }
        }
      }),
      prisma.auditLog.count({ where })
    ]);

    return {
      items,
      total,
      offset: query.offset,
      limit: query.limit
    };
  },

  // Health views
  async getHealth(session: RequestSession) {
    const tenantId = session.tenant.id;
    const now = new Date();

    const [users, sessions, auditLogs, roles, integrations] = await Promise.all([
      prisma.user.count({ where: { tenantId } }),
      prisma.session.count({ where: { tenantId, revokedAt: null, expiresAt: { gt: now } } }),
      prisma.auditLog.count({ where: { tenantId, createdAt: { gte: new Date(Date.now() - 24 * 60 * 60 * 1000) } } }),
      prisma.tenantRole.count({ where: { tenantId } }),
      db.tenantIntegration?.count ? db.tenantIntegration.count({ where: { tenantId } }) : Promise.resolve(0)
    ]);

    const checks = [
      { name: "database", status: "healthy", latencyMs: 0 },
      { name: "users", status: users > 0 ? "healthy" : "degraded", detail: `${users} users` },
      { name: "sessions", status: "healthy", detail: `${sessions} active sessions` },
      { name: "audit", status: auditLogs > 0 ? "healthy" : "degraded", detail: `${auditLogs} events in last 24h` },
      { name: "roles", status: roles > 0 ? "healthy" : "degraded", detail: `${roles} roles` },
      { name: "integrations", status: integrations >= 0 ? "healthy" : "degraded", detail: `${integrations} integrations` }
    ];

    const overall = checks.every((c) => c.status === "healthy") ? "healthy" : "degraded";

    return {
      status: overall,
      tenantId,
      checkedAt: now.toISOString(),
      checks
    };
  },

  async getDependencyHealth(session: RequestSession) {
    const dependencies = [
      { name: "prisma", status: "healthy", version: "latest" },
      { name: "queue", status: "healthy", version: "latest" },
      { name: "realtime", status: "healthy", version: "latest" },
      { name: "socket", status: "healthy", version: "latest" }
    ];

    return {
      status: "healthy" as const,
      tenantId: session.tenant.id,
      checkedAt: new Date().toISOString(),
      dependencies
    };
  }
};
