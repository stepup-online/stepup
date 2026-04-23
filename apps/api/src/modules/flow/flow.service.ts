import { prisma } from "../../lib/prisma";
import { enqueueRequiredJob, queueNames } from "../../lib/queue";
import { atmaIngestService } from "../atma/atma-ingest.service";
import type { RequestSession } from "../../types/fastify";
import type {
  CreateFlowConnectionInput,
  ExportFlowQueryInput,
  TriggerFlowWebhookInput,
  UpdateFlowConnectionInput
} from "./flow.schema";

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

function getActionConfig(connection: { config?: unknown }) {
  const config =
    typeof connection.config === "object" && connection.config
      ? (connection.config as { triggerConfig?: Record<string, unknown>; actionConfig?: Record<string, unknown> })
      : {};
  return config.actionConfig ?? {};
}

interface ReadinessContext {
  connection: any;
  actionConfig: any;
  actionType: string;
  queuedOrRunning: any[];
  failed: any[];
  latestExecution: any;
}

type CheckRule = (ctx: ReadinessContext) => string | null;

const BLOCKER_CHECKS: CheckRule[] = [
  (ctx) => (!ctx.connection.trigger?.trim() ? "Connection is missing a trigger." : null),
  (ctx) => (!ctx.connection.action?.trim() ? "Connection is missing an action." : null),
  (ctx) =>
    ctx.connection.status === "ACTIVE" && ctx.actionType.includes("http") && !String(ctx.actionConfig.url ?? "").trim()
      ? "HTTP flow actions need a target URL before the connection can run."
      : null,
  (ctx) =>
    ctx.connection.status === "ACTIVE" && ctx.actionType.includes("task") && !String(ctx.actionConfig.listName ?? "Flow Tasks").trim()
      ? "Task-based flow actions need a list name."
      : null,
  (ctx) => (ctx.connection.status === "ARCHIVED" && ctx.queuedOrRunning.length ? "Archived connections cannot have queued or running executions." : null),
];

const WARNING_CHECKS: CheckRule[] = [
  (ctx) => (ctx.latestExecution?.status === "FAILED" ? "The latest execution failed and may need retry or repair." : null),
  (ctx) => (ctx.failed.length >= 3 ? "Multiple recent flow failures suggest this connection needs attention." : null),
  (ctx) => (ctx.connection.status === "PAUSED" && ctx.queuedOrRunning.length ? "This connection is paused while queued or running executions still exist." : null),
];

function buildConnectionReadiness(connection: any, executions: any[]) {
  const actionConfig = getActionConfig(connection);
  const actionType = String(actionConfig.actionType ?? connection.action ?? "").toLowerCase();
  const queuedOrRunning = executions.filter((execution: any) => execution.status === "QUEUED" || execution.status === "RUNNING");
  const failed = executions.filter((execution: any) => execution.status === "FAILED");
  const latestExecution = executions[0] ?? null;

  const ctx: ReadinessContext = {
    connection,
    actionConfig,
    actionType,
    queuedOrRunning,
    failed,
    latestExecution,
  };

  const blockers = BLOCKER_CHECKS.map(check => check(ctx)).filter((msg): msg is string => msg !== null);
  const warnings = WARNING_CHECKS.map(check => check(ctx)).filter((msg): msg is string => msg !== null);

  return {
    connection: {
      id: connection.id,
      name: connection.name,
      source: connection.source,
      target: connection.target,
      status: connection.status,
      trigger: connection.trigger,
      action: connection.action
    },
    blockers,
    warnings,
    metrics: {
      queuedOrRunningExecutions: queuedOrRunning.length,
      failedExecutions: failed.length,
      totalExecutions: executions.length,
      lastExecutionStatus: latestExecution?.status ?? null,
      actionType: actionType || null
    }
  };
}

export const flowService = {
  listTemplates() {
    return [
      {
        id: "shopify-to-invoice",
        name: "Shopify order to invoice",
        source: "Shopify",
        target: "StepUp Invoicing",
        trigger: "Order created",
        action: "Create invoice",
        actionConfig: { actionType: "http", url: "https://example.com/api/orders", method: "POST" }
      },
      {
        id: "payment-follow-up-task",
        name: "Payment follow-up task",
        source: "Razorpay",
        target: "StepUp Todo",
        trigger: "Payment failed",
        action: "Create task",
        actionConfig: { actionType: "create-task", listName: "Finance Ops", title: "Follow up failed payment" }
      }
    ];
  },
  async listConnections(session: RequestSession) {
    const db = prisma;
    return db.flowConnection.findMany({ where: { tenantId: session.tenant.id }, orderBy: { updatedAt: "desc" } });
  },
  async listExecutions(session: RequestSession) {
    const db = prisma;
    return db.flowExecution.findMany({
      where: { tenantId: session.tenant.id },
      orderBy: { createdAt: "desc" },
      take: 50
    });
  },
  async getSummary(session: RequestSession) {
    const [connections, executions] = await Promise.all([
      this.listConnections(session),
      this.listExecutions(session)
    ]);
    const queued = executions.filter((execution: any) => execution.status === "QUEUED").length;
    const running = executions.filter((execution: any) => execution.status === "RUNNING").length;
    const succeeded = executions.filter((execution: any) => execution.status === "SUCCEEDED").length;
    const failed = executions.filter((execution: any) => execution.status === "FAILED").length;
    return {
      totalConnections: connections.length,
      activeConnections: connections.filter((connection: any) => connection.status === "ACTIVE").length,
      pausedConnections: connections.filter((connection: any) => connection.status !== "ACTIVE").length,
      totalExecutions: executions.length,
      queuedExecutions: queued,
      runningExecutions: running,
      succeededExecutions: succeeded,
      failedExecutions: failed,
      successRate: executions.length ? Math.round((succeeded / executions.length) * 100) : 0,
      connectionsWithExecutions: new Set(executions.map((execution: any) => execution.flowConnectionId).filter(Boolean)).size
    };
  },
  async getConnectionReadiness(session: RequestSession, connectionId: string) {
    const db = prisma;
    const connection = await db.flowConnection.findFirst({
      where: { id: connectionId, tenantId: session.tenant.id }
    });

    if (!connection) {
      throw new Error("Flow connection not found.");
    }

    const executions = await db.flowExecution.findMany({
      where: { tenantId: session.tenant.id, flowConnectionId: connection.id },
      orderBy: { createdAt: "desc" },
      take: 20
    });

    return buildConnectionReadiness(connection, executions);
  },
  async getOpsQueue(session: RequestSession, connectionId?: string) {
    const db = prisma;
    const connections = await db.flowConnection.findMany({
      where: { tenantId: session.tenant.id, ...(connectionId ? { id: connectionId } : {}) },
      orderBy: { updatedAt: "desc" }
    });

    const executionRows = await db.flowExecution.findMany({
      where: {
        tenantId: session.tenant.id,
        ...(connectionId ? { flowConnectionId: connectionId } : {})
      },
      orderBy: { createdAt: "desc" },
      take: 100
    });

    const items = connections.flatMap((connection: any) => {
      const related = executionRows.filter((execution: any) => execution.flowConnectionId === connection.id);
      const readiness = buildConnectionReadiness(connection, related);
      const queue: Array<{
        id: string;
        type: string;
        priority: "critical" | "high" | "medium";
        title: string;
        summary: string;
        reasons: string[];
        actionLabel: string;
        connection: { id: string; name: string; status: string; source: string; target: string };
      }> = [];
      const latest = related[0] ?? null;

      if (readiness.blockers.length) {
        queue.push({
          id: `definition-${connection.id}`,
          type: "READINESS",
          priority: "critical",
          title: "Flow connection is blocked",
          summary: `${connection.name} cannot be safely triggered in its current state.`,
          reasons: readiness.blockers,
          actionLabel: "Fix connection",
          connection: { id: connection.id, name: connection.name, status: connection.status, source: connection.source, target: connection.target }
        });
      }

      if (latest?.status === "FAILED") {
        queue.push({
          id: `failed-${latest.id}`,
          type: "EXECUTION_FAILURE",
          priority: "high",
          title: "Latest flow execution failed",
          summary: `${connection.name} most recently failed and may need retry or repair.`,
          reasons: [latest.error ?? "Review the execution logs and retry once the connection is ready."],
          actionLabel: "Review execution",
          connection: { id: connection.id, name: connection.name, status: connection.status, source: connection.source, target: connection.target }
        });
      }

      if (connection.status === "PAUSED" && related.some((execution: any) => execution.status === "QUEUED")) {
        queue.push({
          id: `paused-${connection.id}`,
          type: "PAUSED_BACKLOG",
          priority: "medium",
          title: "Paused connection still has queued work",
          summary: `${connection.name} is paused while queued executions still exist.`,
          reasons: ["Review whether to reactivate the connection or leave it paused until the backlog clears."],
          actionLabel: "Review connection",
          connection: { id: connection.id, name: connection.name, status: connection.status, source: connection.source, target: connection.target }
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
  async exportData(session: RequestSession, query: ExportFlowQueryInput) {
    const [connections, executions, summary] = await Promise.all([
      this.listConnections(session),
      this.listExecutions(session),
      this.getSummary(session)
    ]);

    if (query.format === "json") {
      return {
        format: "json",
        generatedAt: new Date().toISOString(),
        data: {
          summary,
          connections,
          executions
        }
      };
    }

    const rows = connections.flatMap((connection: any) => {
      const relatedExecutions = executions.filter((execution: any) => execution.flowConnectionId === connection.id);
      if (!relatedExecutions.length) {
        return [{
          connectionName: connection.name,
          source: connection.source,
          target: connection.target,
          trigger: connection.trigger,
          action: connection.action,
          connectionStatus: connection.status,
          executionId: "",
          executionStatus: "",
          executionCreatedAt: "",
          executionError: "",
          lastStep: ""
        }];
      }
      return relatedExecutions.map((execution: any) => ({
        connectionName: connection.name,
        source: connection.source,
        target: connection.target,
        trigger: connection.trigger,
        action: connection.action,
        connectionStatus: connection.status,
        executionId: execution.id,
        executionStatus: execution.status,
        executionCreatedAt: execution.createdAt,
        executionError: execution.error ?? "",
        lastStep: execution.stepLogs?.slice(-1)[0]?.message ?? ""
      }));
    });

    return {
      format: "csv",
      generatedAt: new Date().toISOString(),
      summary,
      data: toCsv(rows)
    };
  },
  async createConnection(session: RequestSession, input: CreateFlowConnectionInput) {
    const db = prisma;
    const created = await db.flowConnection.create({
      data: {
        tenantId: session.tenant.id,
        createdBy: session.user.id,
        name: input.name,
        source: input.source,
        target: input.target,
        trigger: input.trigger,
        action: input.action,
        status: input.status,
        config: {
          triggerConfig: input.triggerConfig ?? {},
          actionConfig: input.actionConfig ?? {}
        }
      }
    });
    await prisma.auditLog.create({ data: { tenantId: session.tenant.id, actorId: session.user.id, action: "flow.connection.create", entityType: "flow_connection", entityId: created.id } });
    await atmaIngestService.addCompanyKnowledge(session, {
      sourceModule: "flow",
      sourceRef: created.id,
      title: `Integration flow connected: ${created.name}`,
      content: `A trigger-action flow now connects ${created.source} to ${created.target} using trigger ${created.trigger} and action ${created.action}.`,
      tags: ["flow", created.source.toLowerCase(), created.target.toLowerCase()]
    });
    return created;
  },
  async updateConnection(session: RequestSession, connectionId: string, input: UpdateFlowConnectionInput) {
    const db = prisma;
    const connection = await db.flowConnection.findFirst({
      where: { id: connectionId, tenantId: session.tenant.id }
    });

    if (!connection) {
      throw new Error("Flow connection not found.");
    }

    const executions = await db.flowExecution.findMany({
      where: { tenantId: session.tenant.id, flowConnectionId: connection.id },
      orderBy: { createdAt: "desc" },
      take: 20
    });

    const next = { ...connection, ...input };
    const readiness = buildConnectionReadiness(next, executions);

    if ((input.status ?? connection.status) === "ACTIVE" && readiness.blockers.length) {
      throw new Error(readiness.blockers[0]);
    }

    if ((input.status ?? connection.status) === "ARCHIVED" && executions.some((execution: any) => execution.status === "QUEUED" || execution.status === "RUNNING")) {
      throw new Error("Connections with queued or running executions cannot be archived.");
    }

    const updated = await db.flowConnection.update({
      where: { id: connection.id },
      data: {
        ...(input.name !== undefined ? { name: input.name } : {}),
        ...(input.source !== undefined ? { source: input.source } : {}),
        ...(input.target !== undefined ? { target: input.target } : {}),
        ...(input.trigger !== undefined ? { trigger: input.trigger } : {}),
        ...(input.action !== undefined ? { action: input.action } : {}),
        ...(input.status !== undefined ? { status: input.status } : {})
      }
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "flow.connection.update",
        entityType: "flow_connection",
        entityId: updated.id,
        payload: JSON.stringify({ status: input.status ?? null, name: input.name ?? null })
      }
    });

    return updated;
  },
  async triggerWebhook(session: RequestSession, connectionId: string, input: TriggerFlowWebhookInput) {
    const db = prisma;
    const connection = await db.flowConnection.findFirst({
      where: { id: connectionId, tenantId: session.tenant.id }
    });

    if (!connection) {
      throw new Error("Flow connection not found.");
    }

    if (connection.status !== "ACTIVE") {
      throw new Error("Only active flow connections can be triggered.");
    }

    const recentExecutions = await db.flowExecution.findMany({
      where: { tenantId: session.tenant.id, flowConnectionId: connection.id },
      orderBy: { createdAt: "desc" },
      take: 20
    });

    const readiness = buildConnectionReadiness(connection, recentExecutions);
    if (readiness.blockers.length) {
      throw new Error(readiness.blockers[0]);
    }

    if (recentExecutions.some((execution: any) => execution.status === "QUEUED" || execution.status === "RUNNING")) {
      throw new Error("This connection already has a queued or running execution.");
    }

    const execution = await db.flowExecution.create({
      data: {
        tenantId: connection.tenantId,
        flowConnectionId: connection.id,
        status: "QUEUED",
        triggerPayload: input.payload,
        stepLogs: [
          {
            status: "QUEUED",
            message: "Webhook event accepted."
          }
        ]
      }
    });

    try {
      const queued = await enqueueRequiredJob(queueNames.flow, "flow.connection.execute", {
        tenantId: connection.tenantId,
        connectionId: connection.id,
        executionId: execution.id,
        triggerPayload: input.payload ?? {}
      });

      return db.flowExecution.update({
        where: { id: execution.id },
        data: {
          jobId: queued.jobId ? String(queued.jobId) : null,
          stepLogs: [
            {
              status: "QUEUED",
              message: "Webhook event accepted."
            },
            {
              status: "QUEUED",
              message: `Execution queued on ${queued.queueName}.`,
              jobId: queued.jobId
            }
          ]
        }
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to queue flow execution.";
      return db.flowExecution.update({
        where: { id: execution.id },
        data: {
          status: "FAILED",
          error: message,
          completedAt: new Date(),
          stepLogs: [
            {
              status: "QUEUED",
              message: "Webhook event accepted."
            },
            {
              status: "FAILED",
              message
            }
          ]
        }
      });
    }
  },
  async retryExecution(session: RequestSession, executionId: string) {
    const db = prisma;
    const execution = await db.flowExecution.findFirst({
      where: { id: executionId, tenantId: session.tenant.id }
    });

    if (!execution) {
      throw new Error("Flow execution not found.");
    }

    if (execution.status !== "FAILED") {
      throw new Error("Only failed flow executions can be retried.");
    }

    return this.triggerWebhook(session, execution.flowConnectionId, {
      payload:
        typeof execution.triggerPayload === "object" && execution.triggerPayload
          ? { ...(execution.triggerPayload as Record<string, unknown>), retryOfExecutionId: execution.id, source: "retry" }
          : { retryOfExecutionId: execution.id, source: "retry" }
    });
  }
};
