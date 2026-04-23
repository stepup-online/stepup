import { prisma } from "../../lib/prisma";
import type { RequestSession } from "../../types/fastify";
import { atmaIngestService } from "../atma/atma-ingest.service";
import type {
  CreateCAFirmClientInput,
  CreateCAFirmComplianceTaskInput,
  UpdateCAFirmComplianceTaskStatusInput
} from "./ca-firm.schema";

function daysUntil(value: Date | string) {
  const time = value instanceof Date ? value.getTime() : new Date(value).getTime();
  return Math.floor((time - Date.now()) / (1000 * 60 * 60 * 24));
}

function getTaskReadiness(task: any) {
  const blockers: string[] = [];
  const warnings: string[] = [];
  const daysToDue = daysUntil(task.dueDate);

  if (!task.client?.phone?.trim() && !task.client?.email?.trim()) {
    blockers.push("Client contact details are missing.");
  }

  if (!task.client?.gstin?.trim() && /GST|RETURN|TAX/i.test(task.taskType)) {
    warnings.push("GST-related work is missing client GSTIN.");
  }

  if (!task.assigneeName?.trim()) {
    warnings.push("Task assignee is missing.");
  }

  if (!task.notes?.trim()) {
    warnings.push("Task notes or filing context are missing.");
  }

  if (task.status === "FILED" && !task.notes?.trim()) {
    blockers.push("Filed tasks need closure notes or reference details.");
  }

  if (task.status === "OPEN" && daysToDue < 0) {
    warnings.push("This compliance task is already overdue.");
  }

  return {
    task: {
      id: task.id,
      taskRef: task.taskRef,
      status: task.status,
      taskType: task.taskType,
      periodLabel: task.periodLabel,
      dueDate: task.dueDate,
      clientName: task.client?.legalName ?? null
    },
    blockers,
    warnings,
    recommendedAction:
      blockers.length > 0
        ? "fix_filing_blockers"
        : task.status === "OPEN" && daysToDue < 0
          ? "recover_overdue_filing"
          : daysToDue <= 3
            ? "prioritize_filing"
            : "monitor_compliance",
    metrics: {
      daysToDue,
      hasClientContact: Boolean(task.client?.phone?.trim() || task.client?.email?.trim()),
      hasAssignee: Boolean(task.assigneeName?.trim()),
      hasNotes: Boolean(task.notes?.trim())
    }
  };
}

export const caFirmService = {
  async listClients(session: RequestSession) {
    return prisma.cAFirmClient.findMany({
      where: { tenantId: session.tenant.id },
      include: {
        complianceTasks: {
          orderBy: { dueDate: "asc" },
          take: 5
        }
      },
      orderBy: { updatedAt: "desc" }
    });
  },

  async listTasks(session: RequestSession) {
    return prisma.cAFirmComplianceTask.findMany({
      where: { tenantId: session.tenant.id },
      include: { client: true },
      orderBy: [{ dueDate: "asc" }]
    });
  },

  async getSummary(session: RequestSession) {
    const [clients, tasks] = await Promise.all([
      prisma.cAFirmClient.findMany({ where: { tenantId: session.tenant.id } }),
      prisma.cAFirmComplianceTask.findMany({ where: { tenantId: session.tenant.id } })
    ]);

    return {
      totalClients: clients.length,
      activeClients: clients.filter((client) => client.status === "ACTIVE").length,
      openTasks: tasks.filter((task) => ["OPEN", "IN_PROGRESS", "OVERDUE", "BLOCKED"].includes(task.status)).length,
      dueSoon: tasks.filter((task) => {
        const days = daysUntil(task.dueDate);
        return task.status !== "FILED" && task.status !== "CANCELLED" && days >= 0 && days <= 3;
      }).length,
      overdue: tasks.filter((task) => task.status !== "FILED" && task.status !== "CANCELLED" && daysUntil(task.dueDate) < 0).length
    };
  },

  async getOpsQueue(session: RequestSession) {
    const [clients, tasks] = await Promise.all([
      prisma.cAFirmClient.findMany({
        where: { tenantId: session.tenant.id },
        orderBy: { updatedAt: "desc" }
      }),
      prisma.cAFirmComplianceTask.findMany({
        where: { tenantId: session.tenant.id },
        include: { client: true },
        orderBy: { updatedAt: "desc" }
      })
    ]);

    const clientItems = clients
      .map((client) => {
        const reasons: string[] = [];
        if (!client.phone?.trim() && !client.email?.trim()) reasons.push("Client contact details are missing.");
        if (!client.gstin?.trim()) reasons.push("Client GSTIN is missing.");
        if (!reasons.length) return null;
        return {
          id: client.id,
          kind: "client",
          title: client.legalName,
          priority: !client.phone?.trim() && !client.email?.trim() ? "high" : "medium",
          reasons,
          recommendedAction: "complete_client_profile",
          updatedAt: client.updatedAt
        };
      })
      .filter(Boolean);

    const taskItems = tasks
      .map((task) => {
        const readiness = getTaskReadiness(task);
        const reasons = [...readiness.blockers, ...readiness.warnings];
        if (!reasons.length) return null;
        return {
          id: task.id,
          kind: "task",
          title: task.taskRef,
          priority:
            readiness.blockers.length > 0
              ? "critical"
              : readiness.metrics.daysToDue < 0
                ? "high"
                : "medium",
          reasons,
          recommendedAction: readiness.recommendedAction,
          updatedAt: task.updatedAt
        };
      })
      .filter(Boolean);

    const items = [...clientItems, ...taskItems].sort(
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

  async getTaskReadiness(session: RequestSession, taskId: string) {
    const task = await prisma.cAFirmComplianceTask.findFirst({
      where: { id: taskId, tenantId: session.tenant.id },
      include: { client: true }
    });

    if (!task) throw new Error("CA firm task not found.");
    return getTaskReadiness(task);
  },

  async createClient(session: RequestSession, input: CreateCAFirmClientInput) {
    const created = await prisma.cAFirmClient.create({
      data: {
        tenantId: session.tenant.id,
        createdBy: session.user.id,
        ...input
      }
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "ca-firm.client.create",
        entityType: "ca_firm_client",
        entityId: created.id
      }
    });

    await atmaIngestService.addCompanyKnowledge(session, {
      sourceModule: "ca-firm",
      sourceRef: created.id,
      title: `CA client onboarded: ${created.legalName}`,
      content: `${created.legalName} entered the CA firm client roster with code ${created.clientCode}.`,
      tags: ["ca-firm", "client", "compliance"]
    });

    return created;
  },

  async createTask(session: RequestSession, input: CreateCAFirmComplianceTaskInput) {
    const client = await prisma.cAFirmClient.findFirst({
      where: { id: input.clientId, tenantId: session.tenant.id }
    });
    if (!client) throw new Error("CA firm client not found.");

    const created = await prisma.cAFirmComplianceTask.create({
      data: {
        tenantId: session.tenant.id,
        createdBy: session.user.id,
        taskRef: input.taskRef,
        clientId: client.id,
        taskType: input.taskType,
        periodLabel: input.periodLabel,
        dueDate: new Date(input.dueDate),
        assigneeName: input.assigneeName,
        notes: input.notes
      },
      include: { client: true }
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "ca-firm.task.create",
        entityType: "ca_firm_task",
        entityId: created.id
      }
    });

    await atmaIngestService.addCompanyKnowledge(session, {
      sourceModule: "ca-firm",
      sourceRef: created.id,
      title: `Compliance task created: ${created.taskRef}`,
      content: `${created.taskType} for ${created.client.legalName} (${created.periodLabel}) is due on ${created.dueDate.toISOString()}.`,
      tags: ["ca-firm", "filing", created.taskType.toLowerCase().replace(/\s+/g, "-")]
    });

    return created;
  },

  async updateTaskStatus(session: RequestSession, taskId: string, input: UpdateCAFirmComplianceTaskStatusInput) {
    const task = await prisma.cAFirmComplianceTask.findFirst({
      where: { id: taskId, tenantId: session.tenant.id },
      include: { client: true }
    });
    if (!task) throw new Error("CA firm task not found.");

    const readiness = getTaskReadiness({
      ...task,
      status: input.status,
      notes: input.notes ?? task.notes
    });
    if (input.status === "FILED" && readiness.blockers.length > 0) {
      throw new Error(readiness.blockers[0]!);
    }

    const updated = await prisma.cAFirmComplianceTask.update({
      where: { id: task.id },
      data: {
        status: input.status,
        notes: input.notes ?? task.notes
      },
      include: { client: true }
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "ca-firm.task.update",
        entityType: "ca_firm_task",
        entityId: updated.id,
        payload: JSON.stringify({ status: updated.status })
      }
    });

    await atmaIngestService.addCompanyKnowledge(session, {
      sourceModule: "ca-firm",
      sourceRef: updated.id,
      title: `Compliance task ${updated.taskRef} moved to ${updated.status}`,
      content: `${updated.taskType} for ${updated.client.legalName} is now ${updated.status}.`,
      tags: ["ca-firm", "task-status", updated.status.toLowerCase()]
    });

    return updated;
  }
};
