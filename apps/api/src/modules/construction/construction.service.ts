import { prisma } from "../../lib/prisma";
import type { RequestSession } from "../../types/fastify";
import { atmaIngestService } from "../atma/atma-ingest.service";
import type {
  CreateConstructionBOQLineInput,
  CreateConstructionProjectInput,
  CreateConstructionSiteUpdateInput,
  UpdateConstructionSiteUpdateStatusInput
} from "./construction.schema";

function getUpdateReadiness(update: any) {
  const blockers: string[] = [];
  const warnings: string[] = [];

  if (!update.reportedBy?.trim()) {
    warnings.push("Reported-by owner is missing.");
  }

  if (!update.notes?.trim()) {
    warnings.push("Site update notes are missing.");
  }

  if (update.progressPct <= 0) {
    warnings.push("Progress percentage has not moved yet.");
  }

  if (!update.project?.clientName?.trim()) {
    warnings.push("Project client name is missing.");
  }

  if (update.status === "CLOSED" && !update.notes?.trim()) {
    blockers.push("Closed site updates need closure notes.");
  }

  return {
    update: {
      id: update.id,
      updateRef: update.updateRef,
      status: update.status,
      reportedAt: update.reportedAt,
      projectName: update.project?.name ?? null,
      progressPct: update.progressPct
    },
    blockers,
    warnings,
    recommendedAction:
      blockers.length > 0
        ? "fix_update_blockers"
        : update.status === "REPORTED"
          ? "review_site_update"
          : update.status === "ACTION_NEEDED"
            ? "resolve_field_action"
            : "monitor_project",
    metrics: {
      progressPct: update.progressPct,
      hasReporter: Boolean(update.reportedBy?.trim()),
      hasNotes: Boolean(update.notes?.trim()),
      hasClient: Boolean(update.project?.clientName?.trim())
    }
  };
}

export const constructionService = {
  async listProjects(session: RequestSession) {
    return prisma.constructionProject.findMany({
      where: { tenantId: session.tenant.id },
      include: {
        boqLines: { orderBy: { updatedAt: "desc" }, take: 5 },
        updates: { orderBy: { reportedAt: "desc" }, take: 5 }
      },
      orderBy: { updatedAt: "desc" }
    });
  },

  async listBOQLines(session: RequestSession) {
    return prisma.constructionBOQLine.findMany({
      where: { tenantId: session.tenant.id },
      include: { project: true },
      orderBy: [{ updatedAt: "desc" }]
    });
  },

  async listUpdates(session: RequestSession) {
    return prisma.constructionSiteUpdate.findMany({
      where: { tenantId: session.tenant.id },
      include: { project: true },
      orderBy: [{ reportedAt: "desc" }]
    });
  },

  async getSummary(session: RequestSession) {
    const [projects, boqLines, updates] = await Promise.all([
      prisma.constructionProject.findMany({ where: { tenantId: session.tenant.id } }),
      prisma.constructionBOQLine.findMany({ where: { tenantId: session.tenant.id } }),
      prisma.constructionSiteUpdate.findMany({ where: { tenantId: session.tenant.id } })
    ]);

    return {
      totalProjects: projects.length,
      activeProjects: projects.filter((project) => ["PLANNING", "ACTIVE", "AT_RISK"].includes(project.status)).length,
      boqLines: boqLines.length,
      inProgressBOQ: boqLines.filter((line) => ["PLANNED", "IN_PROGRESS"].includes(line.status)).length,
      openUpdates: updates.filter((update) => ["REPORTED", "ACTION_NEEDED"].includes(update.status)).length
    };
  },

  async getOpsQueue(session: RequestSession) {
    const [projects, boqLines, updates] = await Promise.all([
      prisma.constructionProject.findMany({ where: { tenantId: session.tenant.id }, orderBy: { updatedAt: "desc" } }),
      prisma.constructionBOQLine.findMany({
        where: { tenantId: session.tenant.id },
        include: { project: true },
        orderBy: { updatedAt: "desc" }
      }),
      prisma.constructionSiteUpdate.findMany({
        where: { tenantId: session.tenant.id },
        include: { project: true },
        orderBy: { updatedAt: "desc" }
      })
    ]);

    const projectItems = projects
      .map((project) => {
        const reasons: string[] = [];
        if (project.contractValue <= 0) reasons.push("Project contract value is not configured.");
        if (!project.clientName?.trim()) reasons.push("Project client name is missing.");
        if (!reasons.length) return null;
        return {
          id: project.id,
          kind: "project",
          title: project.name,
          priority: project.contractValue <= 0 ? "high" : "medium",
          reasons,
          recommendedAction: "complete_project_setup",
          updatedAt: project.updatedAt
        };
      })
      .filter(Boolean);

    const boqItems = boqLines
      .map((line) => {
        const reasons: string[] = [];
        if (line.quantity <= 0) reasons.push("BOQ quantity is not configured.");
        if (line.budgetAmount <= 0) reasons.push("BOQ budget amount is not configured.");
        if (!reasons.length) return null;
        return {
          id: line.id,
          kind: "boq",
          title: line.itemCode,
          priority: line.budgetAmount <= 0 ? "high" : "medium",
          reasons,
          recommendedAction: "complete_boq_line",
          updatedAt: line.updatedAt
        };
      })
      .filter(Boolean);

    const updateItems = updates
      .map((update) => {
        const readiness = getUpdateReadiness(update);
        const reasons = [...readiness.blockers, ...readiness.warnings];
        if (!reasons.length) return null;
        return {
          id: update.id,
          kind: "update",
          title: update.updateRef,
          priority: readiness.blockers.length > 0 ? "critical" : "medium",
          reasons,
          recommendedAction: readiness.recommendedAction,
          updatedAt: update.updatedAt
        };
      })
      .filter(Boolean);

    const items = [...projectItems, ...boqItems, ...updateItems].sort(
      (left: any, right: any) => +new Date(right.updatedAt) - +new Date(left.updatedAt)
    );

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

  async getUpdateReadiness(session: RequestSession, updateId: string) {
    const update = await prisma.constructionSiteUpdate.findFirst({
      where: { id: updateId, tenantId: session.tenant.id },
      include: { project: true }
    });
    if (!update) throw new Error("Construction site update not found.");
    return getUpdateReadiness(update);
  },

  async createProject(session: RequestSession, input: CreateConstructionProjectInput) {
    const created = await prisma.constructionProject.create({
      data: {
        tenantId: session.tenant.id,
        createdBy: session.user.id,
        ...input,
        status: "ACTIVE"
      }
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "construction.project.create",
        entityType: "construction_project",
        entityId: created.id
      }
    });

    await atmaIngestService.addCompanyKnowledge(session, {
      sourceModule: "construction",
      sourceRef: created.id,
      title: `Construction project created: ${created.name}`,
      content: `${created.name} at ${created.siteLocation} was opened with contract value ${created.contractValue}.`,
      tags: ["construction", "project", "site"]
    });

    return created;
  },

  async createBOQLine(session: RequestSession, input: CreateConstructionBOQLineInput) {
    const project = await prisma.constructionProject.findFirst({
      where: { id: input.projectId, tenantId: session.tenant.id }
    });
    if (!project) throw new Error("Construction project not found.");

    const created = await prisma.constructionBOQLine.create({
      data: {
        tenantId: session.tenant.id,
        createdBy: session.user.id,
        projectId: project.id,
        itemCode: input.itemCode,
        description: input.description,
        quantity: input.quantity,
        unit: input.unit,
        budgetAmount: input.budgetAmount
      },
      include: { project: true }
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "construction.boq.create",
        entityType: "construction_boq_line",
        entityId: created.id
      }
    });

    return created;
  },

  async createSiteUpdate(session: RequestSession, input: CreateConstructionSiteUpdateInput) {
    const project = await prisma.constructionProject.findFirst({
      where: { id: input.projectId, tenantId: session.tenant.id }
    });
    if (!project) throw new Error("Construction project not found.");

    const created = await prisma.constructionSiteUpdate.create({
      data: {
        tenantId: session.tenant.id,
        createdBy: session.user.id,
        updateRef: input.updateRef,
        projectId: project.id,
        reportedBy: input.reportedBy,
        progressPct: input.progressPct,
        reportedAt: new Date(input.reportedAt),
        notes: input.notes
      },
      include: { project: true }
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "construction.update.create",
        entityType: "construction_site_update",
        entityId: created.id
      }
    });

    await atmaIngestService.addCompanyKnowledge(session, {
      sourceModule: "construction",
      sourceRef: created.id,
      title: `Site update reported: ${created.updateRef}`,
      content: `${created.project.name} has a new site update with progress ${created.progressPct}%.`,
      tags: ["construction", "site-update", "progress"]
    });

    return created;
  },

  async updateSiteUpdateStatus(session: RequestSession, updateId: string, input: UpdateConstructionSiteUpdateStatusInput) {
    const update = await prisma.constructionSiteUpdate.findFirst({
      where: { id: updateId, tenantId: session.tenant.id },
      include: { project: true }
    });
    if (!update) throw new Error("Construction site update not found.");

    const readiness = getUpdateReadiness({
      ...update,
      status: input.status,
      notes: input.notes ?? update.notes
    });
    if (input.status === "CLOSED" && readiness.blockers.length > 0) {
      throw new Error(readiness.blockers[0]!);
    }

    const updated = await prisma.constructionSiteUpdate.update({
      where: { id: update.id },
      data: {
        status: input.status,
        notes: input.notes ?? update.notes
      },
      include: { project: true }
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "construction.update.update",
        entityType: "construction_site_update",
        entityId: updated.id,
        payload: JSON.stringify({ status: updated.status })
      }
    });

    await atmaIngestService.addCompanyKnowledge(session, {
      sourceModule: "construction",
      sourceRef: updated.id,
      title: `Site update ${updated.updateRef} moved to ${updated.status}`,
      content: `${updated.project.name} site update ${updated.updateRef} is now ${updated.status}.`,
      tags: ["construction", "update-status", updated.status.toLowerCase()]
    });

    return updated;
  }
};
