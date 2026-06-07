import { prisma } from "../../lib/prisma";
import type { RequestSession } from "../../types/fastify";
import { atmaIngestService } from "../atma/atma-ingest.service";
import type {
  CreateStudioAppInput,
  CreateStudioDataSourceInput,
  CreateStudioScreenInput,
  DuplicateStudioAppInput,
  ExportStudioQueryInput,
  ReorderScreensInput,
  StudioAnalyticsInput,
  UpdateStudioAppInput,
  UpdateStudioAppStatusInput
} from "./studio.schema";

const db = prisma as any;

function getStudioAppReadiness(app: any) {
  const screens = Array.isArray(app.screens) ? app.screens : [];
  const dataSources = Array.isArray(app.dataSources) ? app.dataSources : [];
  const blockers: string[] = [];
  const warnings: string[] = [];
  const slugPattern = /^[a-z0-9-]+$/;
  const screenKeys = new Set<string>();
  const sourceKeys = new Set<string>();
  const duplicateScreenKeys = new Set<string>();
  const duplicateSourceKeys = new Set<string>();

  for (const screen of screens) {
    if (screenKeys.has(screen.key)) {
      duplicateScreenKeys.add(screen.key);
    }
    screenKeys.add(screen.key);
  }

  for (const source of dataSources) {
    if (sourceKeys.has(source.key)) {
      duplicateSourceKeys.add(source.key);
    }
    sourceKeys.add(source.key);
  }

  if (!app.name?.trim()) {
    blockers.push("Studio app name is required.");
  }

  if (!app.slug?.trim()) {
    blockers.push("Studio app slug is required.");
  } else if (!slugPattern.test(app.slug)) {
    blockers.push("Studio app slug must use lowercase letters, numbers, and hyphens only.");
  }

  if (screens.length === 0) {
    blockers.push("Add at least one screen before publishing.");
  }

  if (!screens.some((screen: any) => screen.key === "home")) {
    blockers.push("Add a home screen so the app has a clear entry point.");
  }

  if (duplicateScreenKeys.size > 0) {
    blockers.push(`Resolve duplicate screen keys: ${Array.from(duplicateScreenKeys).join(", ")}.`);
  }

  if (duplicateSourceKeys.size > 0) {
    blockers.push(`Resolve duplicate data source keys: ${Array.from(duplicateSourceKeys).join(", ")}.`);
  }

  if (app.status === "PUBLISHED" && dataSources.length === 0) {
    blockers.push("Published studio apps need at least one connected data source.");
  }

  if (app.status === "ARCHIVED" && screens.length > 0) {
    warnings.push("This archived app still has screens configured. Review whether it should remain archived or be restored.");
  }

  if (!app.description?.trim()) {
    warnings.push("Add a short description so builders know what this app is for.");
  }

  if (screens.length > 0 && !screens.some((screen: any) => String(screen.type).toUpperCase() === "DETAIL")) {
    warnings.push("No detail-style screen is configured yet.");
  }

  if (dataSources.length === 0) {
    warnings.push("No data source is connected yet, so this app may remain static.");
  }

  if (screens.length > 12) {
    warnings.push("This app has many screens. Consider splitting it into smaller tools if navigation gets heavy.");
  }

  const recommendedAction =
    blockers.length > 0
      ? "fix_builder_blockers"
      : app.status === "DRAFT"
        ? "review_and_publish"
        : app.status === "PUBLISHED"
          ? "monitor_runtime"
          : "review_archive_state";

  return {
    app: {
      id: app.id,
      name: app.name,
      slug: app.slug,
      status: app.status,
      publishedAt: app.publishedAt ?? null
    },
    blockers,
    warnings,
    recommendedAction,
    metrics: {
      screenCount: screens.length,
      dataSourceCount: dataSources.length,
      hasHomeScreen: screens.some((screen: any) => screen.key === "home"),
      hasDescription: Boolean(app.description?.trim())
    }
  };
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

export const studioService = {
  async listApps(session: RequestSession, filters?: { status?: string }) {
    const items = await db.studioApp.findMany({
      where: {
        tenantId: session.tenant.id,
        ...(filters?.status ? { status: filters.status } : {})
      },
      orderBy: [{ updatedAt: "desc" }]
    });

    return {
      items,
      meta: {
        total: items.length,
        published: items.filter((item: any) => item.status === "PUBLISHED").length,
        draft: items.filter((item: any) => item.status === "DRAFT").length,
        archived: items.filter((item: any) => item.status === "ARCHIVED").length,
        totalScreens: items.reduce(
          (sum: number, item: any) => sum + (Array.isArray(item.screens) ? item.screens.length : 0),
          0
        ),
        totalDataSources: items.reduce(
          (sum: number, item: any) => sum + (Array.isArray(item.dataSources) ? item.dataSources.length : 0),
          0
        )
      }
    };
  },

  async getReport(session: RequestSession, filters?: { status?: string }) {
    const payload = await this.listApps(session, filters);
    return {
      ...payload,
      statusMix: {
        draft: payload.meta.draft,
        published: payload.meta.published,
        archived: payload.meta.archived
      },
      averages: {
        screensPerApp: payload.meta.total ? Number((payload.meta.totalScreens / payload.meta.total).toFixed(1)) : 0,
        dataSourcesPerApp: payload.meta.total ? Number((payload.meta.totalDataSources / payload.meta.total).toFixed(1)) : 0
      }
    };
  },

  async getOpsQueue(session: RequestSession, filters?: { status?: string }) {
    const payload = await this.listApps(session, filters);
    const items = payload.items
      .map((item: any) => {
        const readiness = getStudioAppReadiness(item);
        const reasons = [...readiness.blockers, ...readiness.warnings];

        if (reasons.length === 0) {
          return null;
        }

        return {
          id: item.id,
          name: item.name,
          status: item.status,
          priority:
            readiness.blockers.length > 0
              ? "critical"
              : item.status === "PUBLISHED"
                ? "high"
                : "medium",
          reasons,
          recommendedAction: readiness.recommendedAction,
          updatedAt: item.updatedAt
        };
      })
      .filter(Boolean);

    return {
      summary: {
        total: items.length,
        critical: items.filter((item: any) => item.priority === "critical").length,
        high: items.filter((item: any) => item.priority === "high").length,
        medium: items.filter((item: any) => item.priority === "medium").length
      },
      items
    };
  },

  async getReadiness(session: RequestSession, appId: string) {
    const app = await db.studioApp.findFirst({
      where: { id: appId, tenantId: session.tenant.id }
    });

    if (!app) {
      throw new Error("Studio app not found.");
    }

    return getStudioAppReadiness(app);
  },

  async exportData(session: RequestSession, query: ExportStudioQueryInput) {
    const report = await this.getReport(session, { status: query.status });
    if (query.format === "json") {
      return {
        format: "json",
        generatedAt: new Date().toISOString(),
        data: report
      };
    }

    const rows = report.items.map((item: any) => ({
      name: item.name,
      slug: item.slug,
      status: item.status,
      description: item.description ?? "",
      screens: Array.isArray(item.screens) ? item.screens.length : 0,
      dataSources: Array.isArray(item.dataSources) ? item.dataSources.length : 0,
      publishedAt: item.publishedAt ?? ""
    }));

    return {
      format: "csv",
      generatedAt: new Date().toISOString(),
      data: toCsv(rows)
    };
  },

  async createApp(session: RequestSession, input: CreateStudioAppInput) {
    const created = await db.studioApp.create({
      data: {
        tenantId: session.tenant.id,
        name: input.name,
        slug: input.slug,
        description: input.description,
        screens: input.screens,
        dataSources: input.dataSources,
        createdBy: session.user.id
      }
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "studio.app.create",
        entityType: "studio_app",
        entityId: created.id
      }
    });

    await atmaIngestService.addCompanyKnowledge(session, {
      sourceModule: "studio",
      sourceRef: created.id,
      title: `Studio app created: ${created.name}`,
      content: `${created.name} has ${Array.isArray(created.screens) ? created.screens.length : 0} screens and ${Array.isArray(created.dataSources) ? created.dataSources.length : 0} data sources configured.`,
      tags: ["studio", created.status.toLowerCase()]
    });

    return created;
  },

  async duplicateApp(session: RequestSession, appId: string, input: DuplicateStudioAppInput) {
    const existing = await db.studioApp.findFirst({
      where: { id: appId, tenantId: session.tenant.id }
    });
    if (!existing) {
      throw new Error("Studio app not found.");
    }

    const duplicateSlug = await db.studioApp.findFirst({
      where: {
        tenantId: session.tenant.id,
        slug: input.slug
      },
      select: { id: true }
    });
    if (duplicateSlug) {
      throw new Error("Another studio app already uses this slug.");
    }

    const created = await db.studioApp.create({
      data: {
        tenantId: session.tenant.id,
        name: input.name,
        slug: input.slug,
        description: existing.description,
        screens: existing.screens,
        dataSources: existing.dataSources,
        createdBy: session.user.id
      }
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "studio.app.duplicate",
        entityType: "studio_app",
        entityId: created.id,
        payload: JSON.stringify({ sourceAppId: existing.id })
      }
    });

    return created;
  },

  async updateStatus(session: RequestSession, appId: string, input: UpdateStudioAppStatusInput) {
    const existing = await db.studioApp.findFirst({
      where: { id: appId, tenantId: session.tenant.id }
    });
    if (!existing) {
      throw new Error("Studio app not found.");
    }

    const readiness = getStudioAppReadiness(existing);

    if (input.status === "PUBLISHED" && readiness.blockers.length > 0) {
      throw new Error(readiness.blockers[0]!);
    }

    const updated = await db.studioApp.update({
      where: { id: existing.id },
      data: {
        status: input.status,
        publishedAt: input.status === "PUBLISHED" ? new Date() : existing.publishedAt
      }
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "studio.app.update",
        entityType: "studio_app",
        entityId: updated.id,
        payload: JSON.stringify(input)
      }
    });

    return updated;
  },

  async updateApp(session: RequestSession, appId: string, input: UpdateStudioAppInput) {
    const existing = await db.studioApp.findFirst({
      where: { id: appId, tenantId: session.tenant.id }
    });
    if (!existing) {
      throw new Error("Studio app not found.");
    }

    if (input.slug && input.slug !== existing.slug) {
      const duplicate = await db.studioApp.findFirst({
        where: {
          tenantId: session.tenant.id,
          slug: input.slug,
          NOT: { id: existing.id }
        },
        select: { id: true }
      });
      if (duplicate) {
        throw new Error("Another studio app already uses this slug.");
      }
    }

    const updated = await db.studioApp.update({
      where: { id: existing.id },
      data: {
        ...(input.name ? { name: input.name } : {}),
        ...(input.slug ? { slug: input.slug } : {}),
        ...(Object.prototype.hasOwnProperty.call(input, "description")
          ? { description: input.description ?? null }
          : {})
      }
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "studio.app.details.update",
        entityType: "studio_app",
        entityId: updated.id,
        payload: JSON.stringify(input)
      }
    });

    return updated;
  },

  async addScreen(session: RequestSession, appId: string, input: CreateStudioScreenInput) {
    const existing = await db.studioApp.findFirst({
      where: { id: appId, tenantId: session.tenant.id }
    });
    if (!existing) {
      throw new Error("Studio app not found.");
    }

    const screens = Array.isArray(existing.screens) ? [...existing.screens] : [];
    if (screens.some((screen: any) => screen.key === input.key)) {
      throw new Error("A screen with this key already exists.");
    }

    const updated = await db.studioApp.update({
      where: { id: existing.id },
      data: { screens: [...screens, input] }
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "studio.app.screen.add",
        entityType: "studio_app",
        entityId: updated.id,
        payload: JSON.stringify(input)
      }
    });

    return updated;
  },

  async removeScreen(session: RequestSession, appId: string, key: string) {
    const existing = await db.studioApp.findFirst({
      where: { id: appId, tenantId: session.tenant.id }
    });
    if (!existing) {
      throw new Error("Studio app not found.");
    }

    const screens = Array.isArray(existing.screens) ? [...existing.screens] : [];
    const nextScreens = screens.filter((screen: any) => screen.key !== key);
    if (nextScreens.length === screens.length) {
      throw new Error("Studio screen not found.");
    }

    const updated = await db.studioApp.update({
      where: { id: existing.id },
      data: { screens: nextScreens }
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "studio.app.screen.remove",
        entityType: "studio_app",
        entityId: updated.id,
        payload: JSON.stringify({ key })
      }
    });

    return updated;
  },

  async addDataSource(session: RequestSession, appId: string, input: CreateStudioDataSourceInput) {
    const existing = await db.studioApp.findFirst({
      where: { id: appId, tenantId: session.tenant.id }
    });
    if (!existing) {
      throw new Error("Studio app not found.");
    }

    const dataSources = Array.isArray(existing.dataSources) ? [...existing.dataSources] : [];
    if (dataSources.some((source: any) => source.key === input.key)) {
      throw new Error("A data source with this key already exists.");
    }

    const updated = await db.studioApp.update({
      where: { id: existing.id },
      data: { dataSources: [...dataSources, input] }
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "studio.app.data-source.add",
        entityType: "studio_app",
        entityId: updated.id,
        payload: JSON.stringify(input)
      }
    });

    return updated;
  },

  async removeDataSource(session: RequestSession, appId: string, key: string) {
    const existing = await db.studioApp.findFirst({
      where: { id: appId, tenantId: session.tenant.id }
    });
    if (!existing) {
      throw new Error("Studio app not found.");
    }

    const dataSources = Array.isArray(existing.dataSources) ? [...existing.dataSources] : [];
    const nextSources = dataSources.filter((source: any) => source.key !== key);
    if (nextSources.length === dataSources.length) {
      throw new Error("Studio data source not found.");
    }

    const updated = await db.studioApp.update({
      where: { id: existing.id },
      data: { dataSources: nextSources }
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "studio.app.data-source.remove",
        entityType: "studio_app",
        entityId: updated.id,
        payload: JSON.stringify({ key })
      }
    });

    return updated;
  },

  async reorderScreens(session: RequestSession, appId: string, input: ReorderScreensInput) {
    const app = await db.studioApp.findFirst({
      where: { id: appId, tenantId: session.tenant.id }
    });

    if (!app) {
      throw new Error("Studio app not found.");
    }

    const existing = Array.isArray(app.screens) ? app.screens : [];
    const existingKeys = new Set(existing.map((s: any) => s.key));
    for (const key of input.screenKeys) {
      if (!existingKeys.has(key)) {
        throw new Error(`Screen ${key} does not exist.`);
      }
    }

    // Optimize O(N^2) array lookup by pre-computing a Map for O(1) lookups
    const existingMap = new Map(existing.map((s: any) => [s.key, s]));

    const reordered = input.screenKeys
      .map((key) => existingMap.get(key))
      .filter(Boolean);

    const updated = await db.studioApp.update({
      where: { id: app.id },
      data: { screens: reordered }
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "studio.app.screens.reorder",
        entityType: "studio_app",
        entityId: app.id,
        payload: JSON.stringify({ screenKeys: input.screenKeys })
      }
    });

    return updated;
  },

  async getAnalytics(session: RequestSession, appId: string, input: StudioAnalyticsInput) {
    const app = await db.studioApp.findFirst({
      where: { id: appId, tenantId: session.tenant.id }
    });

    if (!app) {
      throw new Error("Studio app not found.");
    }

    const screens = Array.isArray(app.screens) ? app.screens : [];
    const dataSources = Array.isArray(app.dataSources) ? app.dataSources : [];

    return {
      appId: app.id,
      appName: app.name,
      period: input.period,
      generatedAt: new Date().toISOString(),
      metrics: {
        totalScreens: screens.length,
        totalDataSources: dataSources.length,
        hasHomeScreen: screens.some((s: any) => s.key === "home"),
        hasDetailScreen: screens.some((s: any) => String(s.type).toUpperCase() === "DETAIL"),
        screenTypes: screens.reduce((acc: Record<string, number>, s: any) => {
          const t = s.type ?? "unknown";
          acc[t] = (acc[t] ?? 0) + 1;
          return acc;
        }, {}),
        dataSourceTypes: dataSources.reduce((acc: Record<string, number>, s: any) => {
          const t = s.type ?? "unknown";
          acc[t] = (acc[t] ?? 0) + 1;
          return acc;
        }, {})
      }
    };
  }
};
