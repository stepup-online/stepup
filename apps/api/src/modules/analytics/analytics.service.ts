import { randomUUID } from "node:crypto";
import { prisma } from "../../lib/prisma";
import type { RequestSession } from "../../types/fastify";
import type {
  AskAnalyticsInput,
  CreateDashboardInput,
  CreateWidgetInput,
  ExportAnalyticsQueryInput,
  UpdateDashboardInput
} from "./analytics.schema";

const db = prisma as any;

export function buildSemanticMetricCatalog(summary: any) {
  return [
    {
      key: "desk_open",
      label: "Open Desk tickets",
      area: "Desk",
      sourceModule: "desk",
      unit: "count",
      defaultWidgetType: "KPI",
      value: summary.openDeskTickets,
      note: "Tickets currently not resolved."
    },
    {
      key: "invoice_overdue",
      label: "Overdue invoices",
      area: "Invoicing",
      sourceModule: "invoicing",
      unit: "count",
      defaultWidgetType: "KPI",
      value: summary.overdueInvoices,
      note: "Invoices that need collections follow-up."
    },
    {
      key: "automation_paused",
      label: "Paused automations",
      area: "Automate",
      sourceModule: "automate",
      unit: "count",
      defaultWidgetType: "KPI",
      value: summary.pausedAutomations,
      note: "Automation flows waiting for operator action."
    },
    {
      key: "analytics_dashboards",
      label: "Dashboards",
      area: "Analytics",
      sourceModule: "analytics",
      unit: "count",
      defaultWidgetType: "TABLE",
      value: summary.totalDashboards,
      note: "Analytics surface baseline."
    },
    {
      key: "analytics_widgets",
      label: "Widgets",
      area: "Analytics",
      sourceModule: "analytics",
      unit: "count",
      defaultWidgetType: "TABLE",
      value: summary.totalWidgets,
      note: "Dashboard widget footprint."
    }
  ];
}

export function resolveMetricValue(metricKey: string | null | undefined, summary: any) {
  const metric = buildSemanticMetricCatalog(summary).find((item) => item.key === metricKey);
  if (!metric) {
    return {
      metric: "Dashboards",
      value: summary.totalDashboards,
      note: "Analytics surface baseline.",
      area: "Analytics",
      unit: "count",
      sourceModule: "analytics"
    };
  }

  return {
    metric: metric.label,
    value: metric.value,
    note: metric.note,
    area: metric.area,
    unit: metric.unit,
    sourceModule: metric.sourceModule
  };
}

function buildWidgetPreview(widget: any, summary: any) {
  const metric = resolveMetricValue(widget.metricKey, summary);
  return {
    chartType: widget.type,
    metricKey: widget.metricKey,
    sourceModule: metric.sourceModule,
    metricLabel: metric.metric,
    queryConfig: widget.queryConfig ?? {},
    chartConfig: widget.chartConfig ?? {}
  };
}

function buildEmbedManifest(dashboard: any) {
  return {
    dashboardId: dashboard.id,
    name: dashboard.name,
    shareToken: dashboard.shareToken,
    iframePath: dashboard.shareToken ? `/analytics/${dashboard.shareToken}` : null,
    iframeSnippet: dashboard.shareToken
      ? `<iframe src="/analytics/${dashboard.shareToken}" title="${dashboard.name.replace(/"/g, "&quot;")}" loading="lazy" style="width:100%;min-height:560px;border:0;"></iframe>`
      : null
  };
}

function mapWidget(widget: any, summary: any) {
  return {
    ...widget,
    data: resolveMetricValue(widget.metricKey, summary),
    preview: buildWidgetPreview(widget, summary)
  };
}

export const analyticsService = {
  async getSummary(session: RequestSession) {
    const [
      totalDashboards,
      totalWidgets,
      openDeskTickets,
      overdueInvoices,
      pausedAutomations
    ] = await Promise.all([
      db.analyticsDashboard.count({ where: { tenantId: session.tenant.id } }),
      db.analyticsWidget.count({ where: { tenantId: session.tenant.id } }),
      db.deskTicket?.count({ where: { tenantId: session.tenant.id, status: { not: "RESOLVED" } } })?.catch(() => 0) ?? Promise.resolve(0),
      db.invoice?.count({ where: { tenantId: session.tenant.id, status: "OVERDUE" } })?.catch(() => 0) ?? Promise.resolve(0),
      db.automationWorkflow?.count({ where: { tenantId: session.tenant.id, status: "PAUSED" } })?.catch(() => 0) ?? Promise.resolve(0)
    ]);

    return {
      totalDashboards,
      totalWidgets,
      dataSources: [
        { name: "Desk", records: openDeskTickets },
        { name: "Invoicing", records: overdueInvoices },
        { name: "Automate", records: pausedAutomations }
      ],
      aiInsight:
        openDeskTickets > overdueInvoices
          ? "Support pressure is currently the dominant operational signal."
          : "Collections and automation posture are balanced or ahead of support load.",
      openDeskTickets,
      overdueInvoices,
      pausedAutomations
    };
  },

  async getActionBoard(session: RequestSession) {
    const summary = await this.getSummary(session);
    const items = [
      {
        id: "desk-open",
        area: "Desk",
        priority: summary.openDeskTickets > 10 ? "CRITICAL" : "HIGH",
        metric: summary.openDeskTickets,
        detail: "Open support tickets currently requiring attention.",
        href: "/workspace/desk"
      },
      {
        id: "invoice-overdue",
        area: "Invoicing",
        priority: summary.overdueInvoices > 5 ? "HIGH" : "MEDIUM",
        metric: summary.overdueInvoices,
        detail: "Invoices marked overdue and likely needing collections work.",
        href: "/workspace/invoicing"
      },
      {
        id: "automation-paused",
        area: "Automate",
        priority: summary.pausedAutomations > 3 ? "HIGH" : "MEDIUM",
        metric: summary.pausedAutomations,
        detail: "Paused workflows that may be stalling downstream operations.",
        href: "/workspace/automate"
      }
    ];

    return {
      total: items.length,
      critical: items.filter((item) => item.priority === "CRITICAL").length,
      high: items.filter((item) => item.priority === "HIGH").length,
      medium: items.filter((item) => item.priority === "MEDIUM").length,
      items
    };
  },

  async getSemanticLayer(session: RequestSession) {
    const summary = await this.getSummary(session);
    const metrics = buildSemanticMetricCatalog(summary);

    return {
      metrics,
      areas: Array.from(new Set(metrics.map((metric) => metric.area))),
      modules: Array.from(new Set(metrics.map((metric) => metric.sourceModule)))
    };
  },

  async listDashboards(session: RequestSession) {
    const dashboards = await db.analyticsDashboard.findMany({
      where: { tenantId: session.tenant.id },
      include: {
        widgets: {
          where: { isHidden: false },
          orderBy: [{ orderIndex: "asc" }, { createdAt: "asc" }]
        }
      },
      orderBy: [{ updatedAt: "desc" }]
    });
    const summary = await this.getSummary(session);

    return dashboards.map((dashboard: any) => ({
      ...dashboard,
      widgets: dashboard.widgets.map((widget: any) => mapWidget(widget, summary))
    }));
  },

  async getPublicDashboard(shareToken: string) {
    const dashboard = await db.analyticsDashboard.findFirst({
      where: {
        shareToken,
        isPublic: true
      },
      include: {
        widgets: {
          where: { isHidden: false },
          orderBy: [{ orderIndex: "asc" }, { createdAt: "asc" }]
        }
      }
    });

    if (!dashboard) {
      throw new Error("Dashboard not found.");
    }

    const sessionLike = { tenant: { id: dashboard.tenantId } } as RequestSession;
    const summary = await this.getSummary(sessionLike);
    return {
      ...dashboard,
      widgets: dashboard.widgets.map((widget: any) => mapWidget(widget, summary)),
      embed: buildEmbedManifest(dashboard)
    };
  },

  async getEmbedManifest(session: RequestSession, dashboardId: string) {
    const dashboard = await db.analyticsDashboard.findFirst({
      where: { id: dashboardId, tenantId: session.tenant.id }
    });

    if (!dashboard) {
      throw new Error("Dashboard not found.");
    }

    if (!dashboard.isPublic || !dashboard.shareToken) {
      throw new Error("Dashboard must be public before embedding.");
    }

    return buildEmbedManifest(dashboard);
  },

  async exportData(session: RequestSession, input: ExportAnalyticsQueryInput) {
    const dashboards = await this.listDashboards(session);
    const summary = await this.getSummary(session);
    const actionBoard = await this.getActionBoard(session);
    const generatedAt = new Date().toISOString();

    if (input.format === "json") {
      return {
        format: "json" as const,
        generatedAt,
        data: {
          summary,
          actionBoard,
          dashboards
        }
      };
    }

    const lines = [
      ["type", "name", "value", "detail"].join(","),
      ["summary", "dashboards", summary.totalDashboards, ""].join(","),
      ["summary", "widgets", summary.totalWidgets, ""].join(","),
      ...actionBoard.items.map((item: any) =>
        ["action", item.area, item.metric, `"${item.detail.replaceAll('"', '""')}"`].join(",")
      )
    ];

    return {
      format: "csv" as const,
      generatedAt,
      data: lines.join("\n")
    };
  },

  async createDashboard(session: RequestSession, input: CreateDashboardInput) {
    const created = await db.analyticsDashboard.create({
      data: {
        tenantId: session.tenant.id,
        name: input.name,
        description: input.description,
        isPublic: input.isPublic,
        shareToken: input.isPublic ? randomUUID() : null,
        refreshRate: input.refreshRate,
        filters: input.filters ?? [],
        layout: input.layout ?? [],
        createdBy: session.user.id
      }
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "analytics.dashboard.create",
        entityType: "analytics_dashboard",
        entityId: created.id
      }
    });

    return created;
  },

  async updateDashboard(session: RequestSession, dashboardId: string, input: UpdateDashboardInput) {
    const existing = await db.analyticsDashboard.findFirst({
      where: { id: dashboardId, tenantId: session.tenant.id }
    });

    if (!existing) {
      throw new Error("Dashboard not found.");
    }

    const updated = await db.analyticsDashboard.update({
      where: { id: existing.id },
      data: {
        name: input.name ?? existing.name,
        description: input.description ?? existing.description,
        isPublic: typeof input.isPublic === "boolean" ? input.isPublic : existing.isPublic,
        shareToken:
          typeof input.isPublic === "boolean"
            ? input.isPublic
              ? existing.shareToken ?? randomUUID()
              : null
            : existing.shareToken,
        refreshRate: input.refreshRate ?? existing.refreshRate,
        filters: input.filters ?? existing.filters,
        layout: input.layout ?? existing.layout
      }
    });

    return updated;
  },

  async createWidget(session: RequestSession, input: CreateWidgetInput) {
    const dashboard = await db.analyticsDashboard.findFirst({
      where: { id: input.dashboardId, tenantId: session.tenant.id }
    });

    if (!dashboard) {
      throw new Error("Dashboard not found.");
    }

    return db.analyticsWidget.create({
      data: {
        tenantId: session.tenant.id,
        dashboardId: input.dashboardId,
        type: input.type,
        title: input.title,
        description: input.description,
        metricKey: input.metricKey,
        unit: input.unit,
        orderIndex: input.orderIndex ?? 0,
        isHidden: input.isHidden ?? false,
        queryConfig: input.queryConfig ?? {},
        chartConfig: input.chartConfig ?? {},
        position: input.position ?? {},
        refreshRate: input.refreshRate ?? dashboard.refreshRate
      }
    });
  },

  async askData(session: RequestSession, input: AskAnalyticsInput) {
    const summary = await this.getSummary(session);
    const lowered = input.question.toLowerCase();
    const semanticLayer = buildSemanticMetricCatalog(summary);
    const insights = semanticLayer.slice(0, 4).map((metric) => ({
      metric: metric.label,
      value: metric.value,
      detail: metric.note
    }));

    const answer = lowered.includes("support")
      ? `Desk currently has ${summary.openDeskTickets} unresolved tickets, which is the strongest support signal in the suite.`
      : lowered.includes("invoice") || lowered.includes("cash")
        ? `There are ${summary.overdueInvoices} overdue invoices visible in the current tenant analytics snapshot.`
        : `StepUp currently tracks ${summary.totalDashboards} dashboards and ${summary.totalWidgets} widgets, with the strongest current operational signal leaning toward ${
            summary.openDeskTickets >= summary.overdueInvoices ? "support load" : "collections pressure"
          }.`;

    return {
      question: input.question,
      answer,
      insights,
      suggestedMetrics: semanticLayer.map((metric) => metric.key)
    };
  },

  async listWidgets(session: RequestSession, dashboardId?: string) {
    return db.analyticsWidget.findMany({
      where: {
        tenantId: session.tenant.id,
        ...(dashboardId ? { dashboardId } : {})
      },
      orderBy: [{ orderIndex: "asc" }, { createdAt: "desc" }]
    });
  },

  async updateWidget(session: RequestSession, widgetId: string, input: import("./analytics.schema").UpdateWidgetInput) {
    const existing = await db.analyticsWidget.findFirst({
      where: { id: widgetId, tenantId: session.tenant.id }
    });
    if (!existing) {
      throw new Error("Widget not found.");
    }
    return db.analyticsWidget.update({
      where: { id: widgetId },
      data: {
        ...(input.type !== undefined ? { type: input.type } : {}),
        ...(input.title !== undefined ? { title: input.title } : {}),
        ...(input.description !== undefined ? { description: input.description } : {}),
        ...(input.metricKey !== undefined ? { metricKey: input.metricKey } : {}),
        ...(input.unit !== undefined ? { unit: input.unit } : {}),
        ...(input.orderIndex !== undefined ? { orderIndex: input.orderIndex } : {}),
        ...(input.isHidden !== undefined ? { isHidden: input.isHidden } : {}),
        ...(input.queryConfig !== undefined ? { queryConfig: input.queryConfig } : {}),
        ...(input.chartConfig !== undefined ? { chartConfig: input.chartConfig } : {}),
        ...(input.position !== undefined ? { position: input.position } : {}),
        ...(input.refreshRate !== undefined ? { refreshRate: input.refreshRate } : {})
      }
    });
  },

  async deleteWidget(session: RequestSession, widgetId: string) {
    const existing = await db.analyticsWidget.findFirst({
      where: { id: widgetId, tenantId: session.tenant.id }
    });
    if (!existing) {
      throw new Error("Widget not found.");
    }
    await db.analyticsWidget.delete({ where: { id: widgetId } });
    return { id: widgetId, deleted: true };
  },

  async deleteDashboard(session: RequestSession, dashboardId: string) {
    const existing = await db.analyticsDashboard.findFirst({
      where: { id: dashboardId, tenantId: session.tenant.id }
    });
    if (!existing) {
      throw new Error("Dashboard not found.");
    }
    await db.analyticsDashboard.delete({ where: { id: dashboardId } });
    return { id: dashboardId, deleted: true };
  }
};
