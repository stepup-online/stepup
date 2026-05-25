import { prisma } from "../../lib/prisma";
import { getStorageStatus } from "../../lib/storage";
import crypto from "node:crypto";
import type { RequestSession } from "../../types/fastify";
import type {
  CompanySettingsInput,
  CreateTenantApiKeyInput,
  CreateTenantWebhookInput,
  SettingsExportQueryInput,
  UpdateTenantWebhookStatusInput,
} from "./settings.schema";

const db = prisma as any;

type SettingsReport = {
  company: {
    name: string;
    slug: string;
  } | null;
  apiKeys: {
    total: number;
    revoked: number;
    items: Array<{
      name: string;
      keyPreview: string;
      revokedAt: Date | string | null;
    }>;
  };
  webhooks: {
    total: number;
    paused: number;
    items: Array<{
      name: string;
      eventKey: string;
      status: string;
      url: string;
    }>;
  };
  audit: {
    total: number;
    items: Array<{
      action: string;
      entityType: string;
      entityId: string;
    }>;
  };
  storage: {
    provider: string;
    bucket: string;
    region: string;
    endpoint: string | null;
    publicBaseUrl: string | null;
    localRoot: string;
    minioConfigured: boolean;
    recentAssets: Array<unknown>;
  };
};

function buildSettingsTxtExport(report: SettingsReport) {
  return [
    `Company: ${report.company?.name ?? "n/a"}`,
    `Slug: ${report.company?.slug ?? "n/a"}`,
    `API keys: ${report.apiKeys.total}`,
    `Revoked API keys: ${report.apiKeys.revoked}`,
    `Webhooks: ${report.webhooks.total}`,
    `Paused webhooks: ${report.webhooks.paused}`,
    `Storage provider: ${report.storage.provider}`,
    `Audit events: ${report.audit.total}`,
    "",
    "API Keys",
    ...report.apiKeys.items.map(
      (key) =>
        `- ${key.name} | ${key.keyPreview} | ${key.revokedAt ? "revoked" : "active"}`,
    ),
    "",
    "Webhooks",
    ...report.webhooks.items.map(
      (hook) =>
        `- ${hook.name} | ${hook.eventKey} | ${hook.status} | ${hook.url}`,
    ),
    "",
    "Recent Audit",
    ...report.audit.items.map(
      (entry) => `- ${entry.action} | ${entry.entityType}:${entry.entityId}`,
    ),
  ].join("\n");
}

function buildSettingsCsvExport(report: SettingsReport) {
  const rows = [
    "section,name,status,eventKey,url,keyPreview,entityType,entityId,action",
    ...report.apiKeys.items.map((key) =>
      [
        "api_key",
        key.name,
        key.revokedAt ? "REVOKED" : "ACTIVE",
        "",
        "",
        key.keyPreview,
        "",
        "",
        "",
      ]
        .map((value) => `"${String(value).replace(/"/g, '""')}"`)
        .join(","),
    ),
    ...report.webhooks.items.map((hook) =>
      [
        "webhook",
        hook.name,
        hook.status,
        hook.eventKey,
        hook.url,
        "",
        "",
        "",
        "",
      ]
        .map((value) => `"${String(value).replace(/"/g, '""')}"`)
        .join(","),
    ),
    ...report.audit.items.map((entry) =>
      [
        "audit",
        "",
        "",
        "",
        "",
        "",
        entry.entityType,
        entry.entityId,
        entry.action,
      ]
        .map((value) => `"${String(value).replace(/"/g, '""')}"`)
        .join(","),
    ),
  ];

  return rows.join("\n");
}

export const settingsService = {
  async getCompany(session: RequestSession) {
    return prisma.tenant.findUnique({
      where: { id: session.tenant.id },
      select: {
        id: true,
        slug: true,
        name: true,
        createdAt: true,
        updatedAt: true,
      },
    });
  },

  async getReport(session: RequestSession) {
    const [company, apiKeys, webhooks, audit, storage] = await Promise.all([
      settingsService.getCompany(session),
      settingsService.listApiKeys(session),
      settingsService.listWebhooks(session),
      settingsService.getAuditLogs(session),
      settingsService.getStorageStatus(session),
    ]);

    const report: SettingsReport = {
      company,
      apiKeys: {
        total: apiKeys.length,
        revoked: apiKeys.filter((item: any) => Boolean(item.revokedAt)).length,
        items: apiKeys.map((item: any) => ({
          name: item.name,
          keyPreview: item.keyPreview,
          revokedAt: item.revokedAt ? item.revokedAt.toISOString() : null,
        })),
      },
      webhooks: {
        total: webhooks.length,
        paused: webhooks.filter((item: any) => item.status === "PAUSED").length,
        items: webhooks.map((item: any) => ({
          name: item.name,
          eventKey: item.eventKey,
          status: item.status,
          url: item.url,
        })),
      },
      audit: {
        total: audit.length,
        items: audit.map((item) => ({
          action: item.action,
          entityType: item.entityType,
          entityId: item.entityId,
        })),
      },
      storage: {
        recentAssets: [],
        ...storage,
      },
    };

    return report;
  },

  async exportReport(session: RequestSession, input: SettingsExportQueryInput) {
    const report = await settingsService.getReport(session);

    if (input.format === "json") {
      return JSON.stringify(report, null, 2);
    }

    if (input.format === "csv") {
      return buildSettingsCsvExport(report);
    }

    return buildSettingsTxtExport(report);
  },

  async updateCompany(session: RequestSession, input: CompanySettingsInput) {
    const tenant = await prisma.tenant.update({
      where: { id: session.tenant.id },
      data: {
        name: input.name,
      },
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "settings.company.update",
        entityType: "tenant",
        entityId: tenant.id,
        payload: JSON.stringify({
          name: tenant.name,
        }),
      },
    });

    return tenant;
  },

  async getAuditLogs(session: RequestSession) {
    return prisma.auditLog.findMany({
      where: { tenantId: session.tenant.id },
      orderBy: { createdAt: "desc" },
      take: 50,
      select: {
        id: true,
        action: true,
        entityType: true,
        entityId: true,
        payload: true,
        createdAt: true,
        actor: {
          select: {
            id: true,
            fullName: true,
            email: true,
          },
        },
      },
    });
  },

  async listApiKeys(session: RequestSession) {
    return prisma.tenantApiKey.findMany({
      where: { tenantId: session.tenant.id },
      orderBy: { createdAt: "desc" },
    });
  },

  async createApiKey(session: RequestSession, input: CreateTenantApiKeyInput) {
    const created = await prisma.tenantApiKey.create({
      data: {
        tenantId: session.tenant.id,
        name: input.name,
        // Use cryptographically secure random values instead of Math.random
        keyPreview: `stepup_${crypto.randomBytes(4).toString("hex")}`,
        scopesJson: input.scopes,
        expiresAt: input.expiresAt ? new Date(input.expiresAt) : null,
        createdBy: session.user.id,
      },
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "settings.api_key.create",
        entityType: "tenant_api_key",
        entityId: created.id,
        payload: JSON.stringify({
          name: created.name,
          keyPreview: created.keyPreview,
        }),
      },
    });

    return created;
  },

  async revokeApiKey(session: RequestSession, apiKeyId: string) {
    const existing = await prisma.tenantApiKey.findFirst({
      where: { id: apiKeyId, tenantId: session.tenant.id },
    });

    if (!existing) {
      throw new Error("API key not found.");
    }

    const updated = await prisma.tenantApiKey.update({
      where: { id: existing.id },
      data: {
        revokedAt: new Date(),
      },
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "settings.api_key.revoke",
        entityType: "tenant_api_key",
        entityId: updated.id,
        payload: JSON.stringify({ name: updated.name }),
      },
    });

    return updated;
  },

  async deleteApiKey(session: RequestSession, apiKeyId: string) {
    const existing = await prisma.tenantApiKey.findFirst({
      where: { id: apiKeyId, tenantId: session.tenant.id },
    });

    if (!existing) {
      throw new Error("API key not found.");
    }

    await prisma.tenantApiKey.delete({ where: { id: existing.id } });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "settings.api_key.delete",
        entityType: "tenant_api_key",
        entityId: existing.id,
        payload: JSON.stringify({ name: existing.name }),
      },
    });
  },

  async listWebhooks(session: RequestSession) {
    return prisma.tenantWebhook.findMany({
      where: { tenantId: session.tenant.id },
      orderBy: { createdAt: "desc" },
    });
  },

  async createWebhook(
    session: RequestSession,
    input: CreateTenantWebhookInput,
  ) {
    const created = await prisma.tenantWebhook.create({
      data: {
        tenantId: session.tenant.id,
        name: input.name,
        url: input.url,
        eventKey: input.eventKey,
        secretPreview: input.secretPreview,
        createdBy: session.user.id,
      },
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "settings.webhook.create",
        entityType: "tenant_webhook",
        entityId: created.id,
        payload: JSON.stringify({
          name: created.name,
          eventKey: created.eventKey,
        }),
      },
    });

    return created;
  },

  async updateWebhookStatus(
    session: RequestSession,
    webhookId: string,
    input: UpdateTenantWebhookStatusInput,
  ) {
    const existing = await prisma.tenantWebhook.findFirst({
      where: { id: webhookId, tenantId: session.tenant.id },
    });

    if (!existing) {
      throw new Error("Webhook not found.");
    }

    const updated = await prisma.tenantWebhook.update({
      where: { id: existing.id },
      data: {
        status: input.status,
      },
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "settings.webhook.status.update",
        entityType: "tenant_webhook",
        entityId: updated.id,
        payload: JSON.stringify({
          status: updated.status,
          eventKey: updated.eventKey,
        }),
      },
    });

    return updated;
  },

  async deleteWebhook(session: RequestSession, webhookId: string) {
    const existing = await prisma.tenantWebhook.findFirst({
      where: { id: webhookId, tenantId: session.tenant.id },
    });

    if (!existing) {
      throw new Error("Webhook not found.");
    }

    await prisma.tenantWebhook.delete({ where: { id: existing.id } });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "settings.webhook.delete",
        entityType: "tenant_webhook",
        entityId: existing.id,
        payload: JSON.stringify({
          name: existing.name,
          eventKey: existing.eventKey,
        }),
      },
    });
  },

  async testWebhook(session: RequestSession, webhookId: string) {
    const existing = await prisma.tenantWebhook.findFirst({
      where: { id: webhookId, tenantId: session.tenant.id },
    });

    if (!existing) {
      throw new Error("Webhook not found.");
    }

    const updated = await prisma.tenantWebhook.update({
      where: { id: existing.id },
      data: {
        lastTriggeredAt: new Date(),
      },
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "settings.webhook.test",
        entityType: "tenant_webhook",
        entityId: updated.id,
        payload: JSON.stringify({
          eventKey: updated.eventKey,
          url: updated.url,
        }),
      },
    });

    return updated;
  },

  async getStorageStatus(session: RequestSession) {
    return getStorageStatus(session.tenant.id);
  },

  async listRecentAssets(session: RequestSession) {
    return db.fileAsset.findMany({
      where: { tenantId: session.tenant.id },
      orderBy: { createdAt: "desc" },
      take: 10,
    });
  },
};
