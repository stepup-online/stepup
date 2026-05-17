import { prisma } from "../../lib/prisma";
import { enqueueRequiredJob, queueNames } from "../../lib/queue";
import type { RequestSession } from "../../types/fastify";
import type {
  CreateWorkflowInput,
  ExportAutomateQueryInput,
  RunWorkflowInput,
  UpdateWorkflowInput
} from "./automate.schema";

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

function getWorkflowDefinitionParts(definition: unknown) {
  const normalized = typeof definition === "object" && definition ? (definition as { nodes?: any[]; edges?: any[] }) : {};
  return {
    nodes: Array.isArray(normalized.nodes) ? normalized.nodes : [],
    edges: Array.isArray(normalized.edges) ? normalized.edges : []
  };
}

function buildWorkflowReadiness(workflow: any) {
  const { nodes, edges } = getWorkflowDefinitionParts(workflow.definition);
  const blockers: string[] = [];
  const warnings: string[] = [];
  const nodeIds = new Set(nodes.map((node: any) => String(node.id ?? "")));
  const triggerNodes = nodes.filter((node: any) => String(node.type ?? "").toLowerCase() === "trigger");
  const actionNodes = nodes.filter((node: any) => String(node.type ?? "").toLowerCase() === "action");
  const latestRun = workflow.runs?.[0] ?? null;
  const queuedOrRunningRuns = (workflow.runs ?? []).filter((run: any) => run.status === "QUEUED" || run.status === "RUNNING");
  const failedRuns = (workflow.runs ?? []).filter((run: any) => run.status === "FAILED");

  if (!nodes.length) {
    blockers.push("Workflow definition has no nodes yet.");
  }

  if (!triggerNodes.length) {
    blockers.push("Add at least one trigger node before activating this workflow.");
  }

  if (!actionNodes.length) {
    blockers.push("Add at least one action node before activating this workflow.");
  }

  if (edges.some((edge: any) => !nodeIds.has(String(edge.from ?? "")) || !nodeIds.has(String(edge.to ?? "")))) {
    blockers.push("One or more workflow edges point to missing nodes.");
  }

  if (!edges.length && nodes.length > 1) {
    warnings.push("This workflow has multiple nodes but no edges connecting them.");
  }

  if (latestRun?.status === "FAILED") {
    warnings.push("The latest execution failed and likely needs review or retry.");
  }

  if (failedRuns.length >= 3) {
    warnings.push("Multiple recent failures suggest this workflow needs repair before more runs.");
  }

  if (workflow.status === "PAUSED" && queuedOrRunningRuns.length) {
    warnings.push("This workflow is paused, but older queued or running executions still exist.");
  }

  return {
    workflow: {
      id: workflow.id,
      name: workflow.name,
      status: workflow.status,
      triggerType: workflow.triggerType
    },
    blockers,
    warnings,
    metrics: {
      nodeCount: nodes.length,
      edgeCount: edges.length,
      triggerCount: triggerNodes.length,
      actionCount: actionNodes.length,
      queuedOrRunningRuns: queuedOrRunningRuns.length,
      failedRuns: failedRuns.length,
      lastRunStatus: latestRun?.status ?? null
    }
  };
}

export const automateService = {
  listTemplates() {
    return [
      {
        id: "invoice-follow-up",
        name: "Invoice follow-up",
        triggerType: "invoice.overdue",
        definition: {
          nodes: [
            { id: "start", type: "trigger", label: "Invoice overdue" },
            { id: "notify", type: "action", label: "Send reminder" },
            { id: "task", type: "action", label: "Create finance task" }
          ],
          edges: [
            { from: "start", to: "notify" },
            { from: "notify", to: "task" }
          ]
        }
      },
      {
        id: "ticket-escalation",
        name: "Support escalation",
        triggerType: "desk.sla_breach",
        definition: {
          nodes: [
            { id: "start", type: "trigger", label: "SLA breach" },
            { id: "approval", type: "condition", label: "Check priority" },
            { id: "notify", type: "action", label: "Notify manager" }
          ],
          edges: [
            { from: "start", to: "approval" },
            { from: "approval", to: "notify" }
          ]
        }
      }
    ];
  },
  async listWorkflows(session: RequestSession) {
    const db = prisma as any;
    return db.automateWorkflow.findMany({ where: { tenantId: session.tenant.id }, include: { runs: { orderBy: { createdAt: "desc" } } }, orderBy: { updatedAt: "desc" } });
  },
  async getSummary(session: RequestSession) {
    const db = prisma as any;
    const [totalWorkflows, totalRuns, workflowsWithRuns, workflowStatusCounts, runStatusCounts] = await Promise.all([
      db.automateWorkflow.count({ where: { tenantId: session.tenant.id } }),
      db.automateRun.count({ where: { tenantId: session.tenant.id } }),
      db.automateWorkflow.count({ where: { tenantId: session.tenant.id, runs: { some: {} } } }),
      db.automateWorkflow.groupBy({ by: ["status"], where: { tenantId: session.tenant.id }, _count: { _all: true } }),
      db.automateRun.groupBy({ by: ["status"], where: { tenantId: session.tenant.id }, _count: { _all: true } })
    ]);

    const activeWorkflows = workflowStatusCounts.find((g: any) => g.status === "ACTIVE")?._count._all ?? 0;
    const pausedWorkflows = workflowStatusCounts.filter((g: any) => g.status !== "ACTIVE").reduce((sum: number, g: any) => sum + g._count._all, 0);

    const queuedRuns = runStatusCounts.find((g: any) => g.status === "QUEUED")?._count._all ?? 0;
    const runningRuns = runStatusCounts.find((g: any) => g.status === "RUNNING")?._count._all ?? 0;
    const succeededRuns = runStatusCounts.find((g: any) => g.status === "SUCCEEDED")?._count._all ?? 0;
    const failedRuns = runStatusCounts.find((g: any) => g.status === "FAILED")?._count._all ?? 0;

    return {
      totalWorkflows,
      activeWorkflows,
      pausedWorkflows,
      totalRuns,
      queuedRuns,
      runningRuns,
      succeededRuns,
      failedRuns,
      successRate: totalRuns ? Math.round((succeededRuns / totalRuns) * 100) : 0,
      workflowsWithRuns
    };
  },
  async getWorkflowReadiness(session: RequestSession, workflowId: string) {
    const db = prisma as any;
    const workflow = await db.automateWorkflow.findFirst({
      where: { id: workflowId, tenantId: session.tenant.id },
      include: { runs: { orderBy: { createdAt: "desc" }, take: 10 } }
    });

    if (!workflow) {
      throw new Error("Workflow not found.");
    }

    return buildWorkflowReadiness(workflow);
  },
  async getOpsQueue(session: RequestSession, workflowId?: string) {
    const db = prisma as any;
    const workflows = await db.automateWorkflow.findMany({
      where: { tenantId: session.tenant.id, ...(workflowId ? { id: workflowId } : {}) },
      include: { runs: { orderBy: { createdAt: "desc" }, take: 10 } },
      orderBy: { updatedAt: "desc" }
    });

    const items = workflows.flatMap((workflow: any) => {
      const readiness = buildWorkflowReadiness(workflow);
      const queue: Array<{
        id: string;
        type: string;
        priority: "critical" | "high" | "medium";
        title: string;
        summary: string;
        reasons: string[];
        actionLabel: string;
        workflow: {
          id: string;
          name: string;
          status: string;
          triggerType: string;
        };
      }> = [];
      const latestRun = workflow.runs?.[0] ?? null;

      if (readiness.blockers.length) {
        queue.push({
          id: `definition-${workflow.id}`,
          type: "DEFINITION",
          priority: "critical",
          title: "Workflow definition is blocking execution",
          summary: `${workflow.name} cannot be safely activated or run yet.`,
          reasons: readiness.blockers,
          actionLabel: "Fix workflow",
          workflow: {
            id: workflow.id,
            name: workflow.name,
            status: workflow.status,
            triggerType: workflow.triggerType
          }
        });
      }

      if (latestRun?.status === "FAILED") {
        queue.push({
          id: `failed-${latestRun.id}`,
          type: "RUN_FAILURE",
          priority: "high",
          title: "Latest workflow execution failed",
          summary: `${workflow.name} most recently failed and may need retry or repair.`,
          reasons: [latestRun.error ?? "Review the failed run and retry once the workflow is ready."],
          actionLabel: "Review run",
          workflow: {
            id: workflow.id,
            name: workflow.name,
            status: workflow.status,
            triggerType: workflow.triggerType
          }
        });
      }

      if (workflow.status === "PAUSED" && (workflow.runs?.some((run: any) => run.status === "QUEUED") ?? false)) {
        queue.push({
          id: `paused-${workflow.id}`,
          type: "PAUSED_QUEUE",
          priority: "medium",
          title: "Paused workflow still has queued work",
          summary: `${workflow.name} is paused while queued executions still exist.`,
          reasons: ["Review whether to reactivate the workflow or leave it paused until the backlog clears."],
          actionLabel: "Review workflow",
          workflow: {
            id: workflow.id,
            name: workflow.name,
            status: workflow.status,
            triggerType: workflow.triggerType
          }
        });
      }

      return queue;
    });

    return {
      counts: {
        total: items.length,
        critical: items.filter((item: { priority: string }) => item.priority === "critical").length,
        high: items.filter((item: { priority: string }) => item.priority === "high").length,
        medium: items.filter((item: { priority: string }) => item.priority === "medium").length
      },
      items
    };
  },
  async exportData(session: RequestSession, query: ExportAutomateQueryInput) {
    const workflows = await this.listWorkflows(session);
    const summary = await this.getSummary(session);
    if (query.format === "json") {
      return {
        format: "json",
        generatedAt: new Date().toISOString(),
        data: {
          summary,
          workflows
        }
      };
    }

    const rows = workflows.flatMap((workflow: any) => {
      const runs = workflow.runs ?? [];
      if (!runs.length) {
        return [{
          workflowName: workflow.name,
          triggerType: workflow.triggerType,
          workflowStatus: workflow.status,
          nodeCount: workflow.definition?.nodes?.length ?? 0,
          edgeCount: workflow.definition?.edges?.length ?? 0,
          runId: "",
          runStatus: "",
          runCreatedAt: "",
          runCompletedAt: "",
          runError: "",
          jobId: ""
        }];
      }
      return runs.map((run: any) => ({
        workflowName: workflow.name,
        triggerType: workflow.triggerType,
        workflowStatus: workflow.status,
        nodeCount: workflow.definition?.nodes?.length ?? 0,
        edgeCount: workflow.definition?.edges?.length ?? 0,
        runId: run.id,
        runStatus: run.status,
        runCreatedAt: run.createdAt,
        runCompletedAt: run.completedAt ?? "",
        runError: run.error ?? "",
        jobId: run.jobId ?? ""
      }));
    });

    return {
      format: "csv",
      generatedAt: new Date().toISOString(),
      summary,
      data: toCsv(rows)
    };
  },
  async createWorkflow(session: RequestSession, input: CreateWorkflowInput) {
    const db = prisma as any;
    const created = await db.automateWorkflow.create({ data: { tenantId: session.tenant.id, name: input.name, triggerType: input.triggerType, definition: input.definition, status: input.status, createdBy: session.user.id } });
    await prisma.auditLog.create({ data: { tenantId: session.tenant.id, actorId: session.user.id, action: "automate.workflow.create", entityType: "automate_workflow", entityId: created.id } });
    return created;
  },
  async updateWorkflow(session: RequestSession, workflowId: string, input: UpdateWorkflowInput) {
    const db = prisma as any;
    const workflow = await db.automateWorkflow.findFirst({
      where: { id: workflowId, tenantId: session.tenant.id },
      include: { runs: { orderBy: { createdAt: "desc" }, take: 10 } }
    });

    if (!workflow) {
      throw new Error("Workflow not found.");
    }

    const nextStatus = input.status ?? workflow.status;
    const readiness = buildWorkflowReadiness({ ...workflow, status: nextStatus });

    if (nextStatus === "ACTIVE" && readiness.blockers.length) {
      throw new Error(readiness.blockers[0]);
    }

    if (nextStatus === "ARCHIVED" && workflow.runs.some((run: any) => run.status === "QUEUED" || run.status === "RUNNING")) {
      throw new Error("Workflows with queued or running executions cannot be archived.");
    }

    const updated = await db.automateWorkflow.update({
      where: { id: workflow.id },
      data: {
        ...(input.name !== undefined ? { name: input.name } : {}),
        ...(input.triggerType !== undefined ? { triggerType: input.triggerType } : {}),
        ...(input.status !== undefined ? { status: input.status } : {})
      }
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "automate.workflow.update",
        entityType: "automate_workflow",
        entityId: updated.id,
        payload: JSON.stringify({ status: input.status ?? null, name: input.name ?? null, triggerType: input.triggerType ?? null })
      }
    });

    return updated;
  },
  async runWorkflow(session: RequestSession, workflowId: string, input: RunWorkflowInput) {
    const db = prisma as any;
    const workflow = await db.automateWorkflow.findFirst({
      where: { id: workflowId, tenantId: session.tenant.id },
      include: { runs: { orderBy: { createdAt: "desc" }, take: 10 } }
    });

    if (!workflow) {
      throw new Error("Workflow not found.");
    }

    if (workflow.status !== "ACTIVE") {
      throw new Error("Only active workflows can be run.");
    }

    const readiness = buildWorkflowReadiness(workflow);
    if (readiness.blockers.length) {
      throw new Error(readiness.blockers[0]);
    }

    if (workflow.runs.some((run: any) => run.status === "QUEUED" || run.status === "RUNNING")) {
      throw new Error("This workflow already has a queued or running execution.");
    }

    const created = await db.automateRun.create({
      data: {
        workflowId,
        tenantId: session.tenant.id,
        status: "QUEUED",
        input: input.input,
        output: {
          queuedAt: new Date().toISOString(),
          steps: [
            {
              status: "QUEUED",
              message: "Workflow accepted and queued for async execution."
            }
          ]
        }
      }
    });

    try {
      const queued = await enqueueRequiredJob(queueNames.automate, "automate.workflow.run", {
        tenantId: session.tenant.id,
        workflowId: workflow.id,
        runId: created.id,
        initiatedBy: session.user.id,
        input: input.input
      });

      await db.automateRun.update({
        where: { id: created.id },
        data: {
          jobId: queued.jobId ? String(queued.jobId) : null,
          output: {
            queuedAt: new Date().toISOString(),
            queueName: queued.queueName,
            jobId: queued.jobId,
            steps: [
              {
                status: "QUEUED",
                message: "Workflow dispatched to BullMQ."
              }
            ]
          }
        }
      });

      await db.automateWorkflow.update({ where: { id: workflowId }, data: { lastRunAt: new Date() } });
      await prisma.auditLog.create({ data: { tenantId: session.tenant.id, actorId: session.user.id, action: "automate.workflow.run", entityType: "automate_run", entityId: created.id } });
      return await db.automateRun.findFirst({ where: { id: created.id, tenantId: session.tenant.id } });
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to queue workflow run.";
      await db.automateRun.update({
        where: { id: created.id },
        data: {
          status: "FAILED",
          error: message,
          completedAt: new Date(),
          output: {
            failedAt: new Date().toISOString(),
            steps: [
              {
                status: "FAILED",
                message
              }
            ]
          }
        }
      });
      throw error;
    }
  },
  async retryRun(session: RequestSession, runId: string) {
    const db = prisma as any;
    const run = await db.automateRun.findFirst({
      where: { id: runId, tenantId: session.tenant.id }
    });

    if (!run) {
      throw new Error("Workflow run not found.");
    }

    if (run.status !== "FAILED") {
      throw new Error("Only failed runs can be retried.");
    }

    return this.runWorkflow(session, run.workflowId, {
      input: {
        ...(typeof run.input === "object" && run.input ? (run.input as Record<string, unknown>) : {}),
        retryOfRunId: run.id,
        source: "retry"
      }
    });
  }
};
