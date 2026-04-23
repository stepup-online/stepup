import { prisma } from "../../lib/prisma";
import type { RequestSession } from "../../types/fastify";
import type {
  CreatePageSenseProjectInput,
  CreatePageSenseSessionInput,
  ExportPageSenseQueryInput,
  UpdatePageSenseProjectInput,
  UpdatePageSenseSessionInput
} from "./page-sense.schema";

const db = prisma as any;

function buildProjectInstall(project: any) {
  const normalizedSiteUrl = String(project.siteUrl).replace(/\/$/, "");
  const scriptKey = project.trackingScriptKey ?? project.slug;
  const scriptTag = `<script data-stepup-page-sense="${scriptKey}" src="${normalizedSiteUrl}/stepup-page-sense.js" async></script>`;
  const inlineSnippet = [
    "<script>",
    "  window.stepupPageSense = window.stepupPageSense || [];",
    `  window.stepupPageSense.push({ key: "${scriptKey}", sampleRate: ${project.sampleRate} });`,
    "</script>"
  ].join("\n");

  return {
    scriptKey,
    scriptSrc: `${normalizedSiteUrl}/stepup-page-sense.js`,
    scriptTag,
    inlineSnippet,
    verificationSteps: [
      "Install the script tag in the global head before the closing </head> tag.",
      "Keep the data-stepup-page-sense key aligned with the project tracking key.",
      "Open the site, trigger one conversion flow, then confirm new sessions appear in the workspace list."
    ]
  };
}

function summarizeSessions(project: any) {
  const sessions = Array.isArray(project.sessions) ? project.sessions : [];
  const totalSessions = sessions.length;
  const convertedSessions = sessions.filter((item: any) => item.converted).length;
  const totalDuration = sessions.reduce((sum: number, item: any) => sum + item.durationSeconds, 0);
  const avgDuration = totalSessions ? Math.round(totalDuration / totalSessions) : 0;
  const returningVisitorMap = new Map<string, any[]>();
  const pageMap = new Map<string, any[]>();
  const referrerMap = new Map<string, any[]>();
  const deviceMap = new Map<string, number>();
  const browserMap = new Map<string, number>();
  const countryMap = new Map<string, number>();

  for (const session of sessions) {
    const pageKey = session.pagePath || "/";
    const referrerKey = session.referrer || "Direct / unknown";
    const deviceKey = session.deviceType || "unknown";
    const browserKey = session.browser || "unknown";
    const countryKey = session.country || "unknown";

    pageMap.set(pageKey, [...(pageMap.get(pageKey) ?? []), session]);
    referrerMap.set(referrerKey, [...(referrerMap.get(referrerKey) ?? []), session]);
    returningVisitorMap.set(session.visitorId, [...(returningVisitorMap.get(session.visitorId) ?? []), session]);
    deviceMap.set(deviceKey, (deviceMap.get(deviceKey) ?? 0) + 1);
    browserMap.set(browserKey, (browserMap.get(browserKey) ?? 0) + 1);
    countryMap.set(countryKey, (countryMap.get(countryKey) ?? 0) + 1);
  }

  const topPages = Array.from(pageMap.entries())
    .map(([pagePath, items]) => {
      const conversions = items.filter((item: any) => item.converted).length;
      const averageDuration = items.length
        ? Math.round(items.reduce((sum: number, item: any) => sum + item.durationSeconds, 0) / items.length)
        : 0;

      return {
        pagePath,
        sessions: items.length,
        conversions,
        conversionRate: items.length ? Math.round((conversions / items.length) * 100) : 0,
        averageDuration
      };
    })
    .sort((left, right) => {
      if (right.sessions !== left.sessions) {
        return right.sessions - left.sessions;
      }

      return right.conversionRate - left.conversionRate;
    })
    .slice(0, 5);

  const topReferrers = Array.from(referrerMap.entries())
    .map(([referrer, items]) => ({
      referrer,
      sessions: items.length,
      conversions: items.filter((item: any) => item.converted).length
    }))
    .sort((left, right) => right.sessions - left.sessions)
    .slice(0, 5);

  const repeatVisitors = Array.from(returningVisitorMap.entries())
    .filter(([, items]) => items.length > 1)
    .map(([visitorId, items]) => ({
      visitorId,
      sessions: items.length,
      conversions: items.filter((item: any) => item.converted).length,
      lastSeenAt: items[0]?.createdAt ?? null,
      topPath: items.reduce<Record<string, number>>((accumulator, item) => {
        accumulator[item.pagePath] = (accumulator[item.pagePath] ?? 0) + 1;
        return accumulator;
      }, {})
    }))
    .map((item) => ({
      visitorId: item.visitorId,
      sessions: item.sessions,
      conversions: item.conversions,
      lastSeenAt: item.lastSeenAt,
      topPath: Object.entries(item.topPath).sort((left, right) => right[1] - left[1])[0]?.[0] ?? "/"
    }))
    .sort((left, right) => right.sessions - left.sessions)
    .slice(0, 5);

  const recentConversions = sessions
    .filter((item: any) => item.converted)
    .slice(0, 5)
    .map((item: any) => ({
      id: item.id,
      visitorId: item.visitorId,
      pagePath: item.pagePath,
      referrer: item.referrer,
      durationSeconds: item.durationSeconds,
      createdAt: item.createdAt,
      notes: item.notes
    }));

  const atRiskSessions = sessions
    .filter((item: any) => !item.converted)
    .map((item: any) => ({
      id: item.id,
      visitorId: item.visitorId,
      pagePath: item.pagePath,
      durationSeconds: item.durationSeconds,
      createdAt: item.createdAt,
      risk: item.durationSeconds < 15
        ? "Quick bounce"
        : item.durationSeconds < 45
          ? "Low engagement"
          : "Long non-converting session",
      notes: item.notes
    }))
    .sort((left: any, right: any) => left.durationSeconds - right.durationSeconds)
    .slice(0, 5);

  const distribution = (map: Map<string, number>) =>
    Array.from(map.entries())
      .map(([label, value]) => ({ label, value }))
      .sort((left: { value: number }, right: { value: number }) => right.value - left.value)
      .slice(0, 5);

  return {
    totalSessions,
    convertedSessions,
    conversionRate: totalSessions ? Math.round((convertedSessions / totalSessions) * 100) : 0,
    averageDuration: avgDuration,
    topPages,
    topReferrers,
    repeatVisitors,
    recentConversions,
    atRiskSessions,
    deviceBreakdown: distribution(deviceMap),
    browserBreakdown: distribution(browserMap),
    countryBreakdown: distribution(countryMap)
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

export const pageSenseService = {
  async exportData(session: RequestSession, query: ExportPageSenseQueryInput) {
    const [summary, projects] = await Promise.all([
      this.getSummary(session),
      this.listProjects(session)
    ]);

    if (query.format === "json") {
      return {
        format: "json",
        generatedAt: new Date().toISOString(),
        data: {
          summary,
          projects
        }
      };
    }

    const rows = projects.flatMap((project: any) => {
      if (!project.sessions.length) {
        return [
          {
            projectId: project.id,
            projectName: project.name,
            projectSlug: project.slug,
            siteUrl: project.siteUrl,
            projectStatus: project.status,
            sampleRate: project.sampleRate,
            sessionId: "",
            visitorId: "",
            pagePath: "",
            referrer: "",
            deviceType: "",
            browser: "",
            country: "",
            durationSeconds: "",
            converted: ""
          }
        ];
      }

      return project.sessions.map((item: any) => ({
        projectId: project.id,
        projectName: project.name,
        projectSlug: project.slug,
        siteUrl: project.siteUrl,
        projectStatus: project.status,
        sampleRate: project.sampleRate,
        sessionId: item.id,
        visitorId: item.visitorId,
        pagePath: item.pagePath,
        referrer: item.referrer ?? "",
        deviceType: item.deviceType ?? "",
        browser: item.browser ?? "",
        country: item.country ?? "",
        durationSeconds: item.durationSeconds,
        converted: item.converted,
        createdAt: new Date(item.createdAt).toISOString(),
        notes: item.notes ?? ""
      }));
    });

    return {
      format: "csv",
      generatedAt: new Date().toISOString(),
      data: toCsv(rows)
    };
  },

  async getSummary(session: RequestSession) {
    const projects = await db.pageSenseProject.findMany({
      where: { tenantId: session.tenant.id },
      include: { sessions: true }
    });

    const sessions = projects.flatMap((project: any) => project.sessions);
    const totalSessions = sessions.length;
    const convertedSessions = sessions.filter((item: any) => item.converted).length;

    return {
      totalProjects: projects.length,
      activeProjects: projects.filter((item: any) => item.status === "ACTIVE").length,
      totalSessions,
      convertedSessions,
      conversionRate: totalSessions ? Math.round((convertedSessions / totalSessions) * 100) : 0,
      averageDuration: totalSessions
        ? Math.round(sessions.reduce((sum: number, item: any) => sum + item.durationSeconds, 0) / totalSessions)
        : 0
    };
  },

  async listProjects(session: RequestSession) {
    return db.pageSenseProject.findMany({
      where: { tenantId: session.tenant.id },
      include: {
        sessions: {
          orderBy: { createdAt: "desc" }
        }
      },
      orderBy: { updatedAt: "desc" }
    });
  },

  async getProject(session: RequestSession, projectId: string) {
    const project = await db.pageSenseProject.findFirst({
      where: {
        id: projectId,
        tenantId: session.tenant.id
      },
      include: {
        sessions: {
          orderBy: { createdAt: "desc" }
        }
      }
    });

    if (!project) {
      throw new Error("Page Sense project not found.");
    }

    return project;
  },

  async getProjectReport(session: RequestSession, projectId: string) {
    const project = await this.getProject(session, projectId);
    const analytics = summarizeSessions(project);

    return {
      project,
      analytics,
      install: buildProjectInstall(project)
    };
  },

  async createProject(session: RequestSession, input: CreatePageSenseProjectInput) {
    const created = await db.pageSenseProject.create({
      data: {
        tenantId: session.tenant.id,
        name: input.name,
        slug: input.slug,
        siteUrl: input.siteUrl,
        trackingScriptKey: input.trackingScriptKey || `page-sense-${input.slug}`,
        status: input.status,
        sampleRate: input.sampleRate,
        createdBy: session.user.id
      }
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "page-sense.project.create",
        entityType: "page_sense_project",
        entityId: created.id,
        payload: JSON.stringify({ slug: created.slug, siteUrl: created.siteUrl, status: created.status })
      }
    });

    return this.getProject(session, created.id);
  },

  async updateProject(
    session: RequestSession,
    projectId: string,
    input: UpdatePageSenseProjectInput
  ) {
    const project = await db.pageSenseProject.findFirst({
      where: {
        id: projectId,
        tenantId: session.tenant.id
      }
    });

    if (!project) {
      throw new Error("Page Sense project not found.");
    }

    const data: Record<string, unknown> = {};

    if (input.name !== undefined) data.name = input.name;
    if (input.slug !== undefined) data.slug = input.slug;
    if (input.siteUrl !== undefined) data.siteUrl = input.siteUrl;
    if (input.trackingScriptKey !== undefined) data.trackingScriptKey = input.trackingScriptKey;
    if (input.status !== undefined) data.status = input.status;
    if (input.sampleRate !== undefined) data.sampleRate = input.sampleRate;

    await db.pageSenseProject.update({
      where: { id: project.id },
      data
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "page-sense.project.update",
        entityType: "page_sense_project",
        entityId: project.id,
        payload: JSON.stringify({ updatedFields: Object.keys(data) })
      }
    });

    return this.getProject(session, project.id);
  },

  async recordSession(
    session: RequestSession,
    projectId: string,
    input: CreatePageSenseSessionInput
  ) {
    const project = await db.pageSenseProject.findFirst({
      where: {
        id: projectId,
        tenantId: session.tenant.id
      }
    });

    if (!project) {
      throw new Error("Page Sense project not found.");
    }

    const created = await db.pageSenseSession.create({
      data: {
        tenantId: session.tenant.id,
        projectId: project.id,
        visitorId: input.visitorId,
        pagePath: input.pagePath,
        referrer: input.referrer,
        deviceType: input.deviceType,
        browser: input.browser,
        country: input.country,
        durationSeconds: input.durationSeconds,
        converted: input.converted,
        notes: input.notes
      }
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "page-sense.session.create",
        entityType: "page_sense_session",
        entityId: created.id,
        payload: JSON.stringify({
          projectId: project.id,
          pagePath: created.pagePath,
          converted: created.converted
        })
      }
    });

    return created;
  },

  async updateSession(
    session: RequestSession,
    projectId: string,
    sessionId: string,
    input: UpdatePageSenseSessionInput
  ) {
    const project = await db.pageSenseProject.findFirst({
      where: {
        id: projectId,
        tenantId: session.tenant.id
      }
    });

    if (!project) {
      throw new Error("Page Sense project not found.");
    }

    const sessionRecord = await db.pageSenseSession.findFirst({
      where: {
        id: sessionId,
        projectId: project.id,
        tenantId: session.tenant.id
      }
    });

    if (!sessionRecord) {
      throw new Error("Page Sense session not found.");
    }

    const updated = await db.pageSenseSession.update({
      where: { id: sessionRecord.id },
      data: input
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "page-sense.session.update",
        entityType: "page_sense_session",
        entityId: updated.id,
        payload: JSON.stringify({ updatedFields: Object.keys(input) })
      }
    });

    return updated;
  }
};
