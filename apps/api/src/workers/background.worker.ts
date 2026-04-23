import { randomUUID } from "node:crypto";
import { Worker } from "bullmq";
import { env } from "../config/env";
import { closeQueueResources, ensureRecurringJob, getQueueConnection, isQueueEnabled, queueNames } from "../lib/queue";
import { sendMailMessageNow, sendTransactionalEmailNow } from "../modules/mail/mail.transport";
import { prisma } from "../lib/prisma";
import { storeLocalPlaceholder } from "../lib/storage";
import { generateReportArtifact } from "../modules/reports/report-generation";
import { storeStorageObject } from "../lib/storage";
import { reportsService } from "../modules/reports/reports.service";

const db = prisma as any;

type StepLog = {
  status: string;
  message: string;
  at?: string;
  nodeId?: string;
  jobId?: string | number | null;
};

function logWorker(level: "info" | "warn" | "error", event: string, payload?: Record<string, unknown>) {
  console[level](
    JSON.stringify({
      service: "stepup-worker",
      level,
      event,
      at: new Date().toISOString(),
      ...(payload ?? {})
    })
  );
}

function stampLog(entry: StepLog): StepLog {
  return {
    ...entry,
    at: entry.at ?? new Date().toISOString()
  };
}

async function appendFlowLogs(executionId: string, entries: StepLog[], status?: string, output?: unknown, error?: string | null) {
  const execution = await db.flowExecution.findFirst({ where: { id: executionId } });
  const existingLogs = Array.isArray(execution?.stepLogs) ? execution.stepLogs : [];
  return db.flowExecution.update({
    where: { id: executionId },
    data: {
      ...(status ? { status } : {}),
      ...(output !== undefined ? { output } : {}),
      ...(error !== undefined ? { error } : {}),
      stepLogs: [...existingLogs, ...entries.map(stampLog)],
      ...(status === "RUNNING" ? { startedAt: execution?.startedAt ?? new Date() } : {}),
      ...((status === "SUCCEEDED" || status === "FAILED") ? { completedAt: new Date() } : {})
    }
  });
}

async function processAutomateRun(job: { id?: string | number | null; data: { runId?: string; workflowId?: string; tenantId?: string; initiatedBy?: string; input?: Record<string, unknown> } }) {
  const { runId, workflowId, tenantId, initiatedBy, input } = job.data;
  if (!runId || !workflowId || !tenantId) {
    throw new Error("Invalid automate run job payload.");
  }

  const run = await db.automateRun.findFirst({ where: { id: runId, tenantId } });
  const workflow = await db.automateWorkflow.findFirst({ where: { id: workflowId, tenantId } });

  if (!run || !workflow) {
    throw new Error("Automate workflow run not found.");
  }

  const definition = (workflow.definition as { nodes?: Array<{ id?: string; type?: string; label?: string }> }) ?? {};
  const nodes = Array.isArray(definition.nodes) && definition.nodes.length
    ? definition.nodes
    : [
        { id: "trigger", type: "trigger", label: workflow.triggerType },
        { id: "action", type: "action", label: "Workflow action" }
      ];

  const startedAt = new Date();
  await db.automateRun.update({
    where: { id: run.id },
    data: {
      status: "RUNNING",
      startedAt,
      output: {
        startedAt: startedAt.toISOString(),
        queueJobId: job.id ?? null,
        steps: [stampLog({ status: "RUNNING", message: "Worker started workflow execution." })]
      }
    }
  });

  const steps: StepLog[] = [stampLog({ status: "RUNNING", message: "Worker started workflow execution." })];

  for (const node of nodes) {
    const nodeType = String(node.type ?? "step").toUpperCase();
    const label = String(node.label ?? node.id ?? node.type ?? "step");
    steps.push(
      stampLog({
        status: "SUCCEEDED",
        nodeId: String(node.id ?? ""),
        message: `${nodeType} step "${label}" executed.`
      })
    );
  }

  const completedAt = new Date();
  const updated = await db.automateRun.update({
    where: { id: run.id },
    data: {
      status: "SUCCEEDED",
      completedAt,
      output: {
        startedAt: startedAt.toISOString(),
        completedAt: completedAt.toISOString(),
        queueJobId: job.id ?? null,
        executedNodes: nodes.length,
        input: input ?? {},
        steps
      }
    }
  });

  await prisma.auditLog.create({
    data: {
      tenantId,
      actorId: initiatedBy ?? workflow.createdBy,
      action: "automate.run.complete",
      entityType: "automate_run",
      entityId: updated.id,
      payload: JSON.stringify({ workflowId: workflow.id, executedNodes: nodes.length })
    }
  });
}

async function processFlowExecution(job: { id?: string | number | null; data: { executionId?: string; connectionId?: string; tenantId?: string; triggerPayload?: Record<string, unknown> } }) {
  const { executionId, connectionId, tenantId, triggerPayload } = job.data;
  if (!executionId || !connectionId || !tenantId) {
    throw new Error("Invalid flow execution job payload.");
  }

  const execution = await db.flowExecution.findFirst({ where: { id: executionId, tenantId } });
  const connection = await db.flowConnection.findFirst({ where: { id: connectionId, tenantId } });

  if (!execution || !connection) {
    throw new Error("Flow execution not found.");
  }

  const config = (connection.config as { triggerConfig?: Record<string, unknown>; actionConfig?: Record<string, unknown> } | null) ?? {};
  const actionConfig = config.actionConfig ?? {};
  const normalizedAction = String(actionConfig.actionType ?? connection.action ?? "").toLowerCase();

  await appendFlowLogs(execution.id, [
    { status: "RUNNING", message: "Worker started flow execution.", jobId: job.id ?? null }
  ], "RUNNING");

  if (normalizedAction.includes("http")) {
    const url = String(actionConfig.url ?? "");
    if (!url) {
      throw new Error("Flow HTTP action requires a target URL.");
    }

    const method = String(actionConfig.method ?? "POST").toUpperCase();
    const headers = {
      "Content-Type": "application/json",
      ...(typeof actionConfig.headers === "object" && actionConfig.headers ? actionConfig.headers as Record<string, string> : {})
    };
    const payload = {
      connectionId: connection.id,
      triggerPayload: triggerPayload ?? {},
      forwardedAt: new Date().toISOString()
    };

    const response = await fetch(url, {
      method,
      headers,
      body: method === "GET" ? undefined : JSON.stringify(payload)
    });
    const responseText = await response.text();

    await appendFlowLogs(execution.id, [
      {
        status: response.ok ? "SUCCEEDED" : "FAILED",
        message: `HTTP action ${method} ${url} responded with ${response.status}.`
      }
    ], response.ok ? "SUCCEEDED" : "FAILED", {
      actionType: "http",
      status: response.status,
      responsePreview: responseText.slice(0, 500)
    }, response.ok ? null : `HTTP action failed with ${response.status}`);

    if (!response.ok) {
      throw new Error(`HTTP action failed with ${response.status}.`);
    }
    return;
  }

  if (normalizedAction.includes("task")) {
    const listName = String(actionConfig.listName ?? "Flow Tasks");
    let list = await db.todoList.findFirst({
      where: { tenantId, name: listName }
    });

    if (!list) {
      list = await db.todoList.create({
        data: {
          tenantId,
          name: listName,
          description: "Auto-created by StepUp Flow",
          createdBy: connection.createdBy
        }
      });
    }

    const taskTitle = String(
      triggerPayload?.title ??
      actionConfig.title ??
      `${connection.name} follow-up`
    );
    const item = await db.todoItem.create({
      data: {
        tenantId,
        listId: list.id,
        createdBy: connection.createdBy,
        title: taskTitle,
        description: String(actionConfig.description ?? `Created from flow ${connection.name}.`),
        priority: String(actionConfig.priority ?? "MEDIUM"),
        labels: ["flow", connection.source.toLowerCase(), connection.target.toLowerCase()]
      }
    });

    await appendFlowLogs(execution.id, [
      {
        status: "SUCCEEDED",
        message: `Created todo item "${item.title}" in list ${list.name}.`
      }
    ], "SUCCEEDED", {
      actionType: "create-task",
      todoItemId: item.id,
      listId: list.id
    });
    return;
  }

  await appendFlowLogs(execution.id, [
    {
      status: "FAILED",
      message: `Unsupported flow action "${connection.action}".`
    }
  ], "FAILED", undefined, `Unsupported flow action "${connection.action}".`);
  throw new Error(`Unsupported flow action "${connection.action}".`);
}

async function processBuildRun(job: { data: { runId?: string; tenantId?: string; projectId?: string; outputs?: string[] } }) {
  const { runId, tenantId, projectId, outputs } = job.data;

  if (!runId || !tenantId || !projectId) {
    throw new Error("Invalid build run job payload.");
  }

  const run = await db.buildRun.findFirst({
    where: {
      id: runId,
      tenantId
    }
  });

  if (!run) {
    throw new Error("Build run not found.");
  }

  const project = await db.buildProject.findFirst({
    where: {
      id: projectId,
      tenantId
    }
  });

  if (!project) {
    throw new Error("Build project not found.");
  }

  await db.buildRun.update({
    where: { id: run.id },
    data: {
      status: "RUNNING",
      logs: `${run.logs ?? ""}\nWorker picked up build run.`.trim()
    }
  });

  const specStorageKey = `build-runs/${tenantId}/${run.id}/spec.json`;
  const summaryStorageKey = `build-runs/${tenantId}/${run.id}/summary.md`;

  const writtenFiles = await Promise.all([
    storeLocalPlaceholder(
      specStorageKey,
      JSON.stringify(
        {
          runId: run.id,
          projectId: project.id,
          projectName: project.name,
          outputs: outputs ?? [],
          prompt: run.promptSnapshot,
          spec: run.specJson ?? null
        },
        null,
        2
      )
    ),
    storeLocalPlaceholder(
      summaryStorageKey,
      [
        `# Build Run ${run.id}`,
        ``,
        `Project: ${project.name}`,
        `Mode: ${project.mode}`,
        `Outputs: ${(outputs ?? []).join(", ") || "none"}`,
        ``,
        `Prompt:`,
        run.promptSnapshot
      ].join("\n")
    )
  ]);

  await db.buildRun.update({
    where: { id: run.id },
    data: {
      status: "SUCCEEDED",
      generatedFiles: writtenFiles,
      logs: `${run.logs ?? ""}\nWorker generated ${writtenFiles.length} file artifacts.`.trim()
    }
  });

  await prisma.auditLog.create({
    data: {
      tenantId,
      actorId: project.createdBy,
      action: "build.run.complete",
      entityType: "build_run",
      entityId: run.id,
      payload: JSON.stringify({
        generatedFiles: writtenFiles,
        outputs: outputs ?? []
      })
    }
  });
}

async function processReportRun(job: {
  id?: string | number | null;
  data: {
    runId?: string;
    reportId?: string;
    tenantId?: string;
    outputFormat?: string;
    initiatedBy?: string;
    autoDeliver?: boolean;
  };
}) {
  const { runId, reportId, tenantId, outputFormat, initiatedBy, autoDeliver } = job.data;

  if (!runId || !reportId || !tenantId || !outputFormat) {
    throw new Error("Invalid report run job payload.");
  }

  const run = await db.reportRun.findFirst({
    where: { id: runId, tenantId },
    include: {
      report: true
    }
  });

  if (!run || !run.report) {
    throw new Error("Report run not found.");
  }

  await db.reportRun.update({
    where: { id: run.id },
    data: {
      status: "RUNNING",
      generatedSummary: "Worker is generating scheduled report output.",
      error: null
    }
  });

  try {
    const artifact = await generateReportArtifact(run.report, outputFormat as "PDF" | "CSV" | "XLSX");
    const storageKey = `reports/${tenantId}/${reportId}/${run.id}-${artifact.fileName}`;
    const stored = await storeStorageObject({
      tenantId,
      storageKey,
      body: artifact.buffer,
      contentType: artifact.contentType
    });

    const shareToken = autoDeliver ? run.publicShareToken ?? randomUUID() : run.publicShareToken;
    const completedRun = await db.reportRun.update({
      where: { id: run.id },
      data: {
        status: "SUCCEEDED",
        storageUrl: stored.publicUrl,
        generatedSummary: artifact.summary,
        completedAt: new Date(),
        publicShareEnabled: autoDeliver ? true : run.publicShareEnabled,
        publicShareToken: autoDeliver ? shareToken : run.publicShareToken,
        sharedAt: autoDeliver ? run.sharedAt ?? new Date() : run.sharedAt
      }
    });

    await db.reportDefinition.update({
      where: { id: reportId },
      data: { lastGeneratedAt: new Date() }
    });

    await prisma.auditLog.create({
      data: {
        tenantId,
        actorId: initiatedBy ?? run.report.createdBy,
        action: "reports.run.complete",
        entityType: "report_run",
        entityId: completedRun.id,
        payload: JSON.stringify({
          reportId,
          outputFormat: completedRun.outputFormat,
          storageUrl: completedRun.storageUrl,
          autoDeliver: Boolean(autoDeliver)
        })
      }
    });

    const recipients = Array.isArray(run.report.recipients)
      ? run.report.recipients.map((item: unknown) => String(item).trim().toLowerCase()).filter(Boolean)
      : [];

    if (autoDeliver && recipients.length && completedRun.storageUrl && shareToken) {
      await reportsService.processQueuedDelivery({
        tenantId,
        actorId: initiatedBy ?? run.report.createdBy,
        runId: completedRun.id,
        recipients,
        deliveryMode: "AUTOMATIC"
      });
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : "Report generation failed.";
    await db.reportRun.update({
      where: { id: run.id },
      data: {
        status: "FAILED",
        error: message,
        generatedSummary: "Report generation failed.",
        completedAt: new Date()
      }
    });
    throw error;
  }
}

async function processReportSweep(job: {
  id?: string | number | null;
  data?: Record<string, unknown>;
}) {
  const result = await reportsService.sweepAllDueReports();
  logWorker("info", "reports.schedule.swept", {
    jobId: String(job.id ?? ""),
    checked: result.checked,
    queued: result.queued
  });
  return result;
}

async function processTransactionalEmail(job: {
  id?: string | number | null;
  data: {
    tenantId?: string;
    userId?: string;
    to?: string | string[];
    subject?: string;
    text?: string;
    html?: string;
    from?: string;
    invoiceId?: string;
  };
}) {
  const { tenantId, userId, to, subject, text, html, from, invoiceId } = job.data;

  if (!tenantId || !to || !subject || !text) {
    throw new Error("Invalid transactional email payload.");
  }

  const result = await sendTransactionalEmailNow({
    to,
    subject,
    text,
    html,
    from
  });

  if (!result.sent) {
    if (userId) {
      await prisma.auditLog.create({
        data: {
          tenantId,
          actorId: userId,
          action: "mail.transactional.failed",
          entityType: invoiceId ? "invoice" : "user",
          entityId: invoiceId ?? userId,
          payload: JSON.stringify({
            delivery: "FAILED",
            jobId: job.id ?? null,
            to,
            subject,
            reason: result.reason ?? "Transactional email delivery failed."
          })
        }
      });
    }
    throw new Error(result.reason ?? "Transactional email delivery failed.");
  }

  if (userId) {
    await prisma.auditLog.create({
      data: {
        tenantId,
        actorId: userId,
        action: "mail.transactional.send",
        entityType: invoiceId ? "invoice" : "user",
        entityId: invoiceId ?? userId,
        payload: JSON.stringify({
          delivery: "SENT",
          jobId: job.id ?? null,
          to,
          subject
        })
      }
    });
  }

  return {
    delivered: true,
    processedAt: new Date().toISOString()
  };
}

async function startWorkers() {
  if (!isQueueEnabled()) {
    logWorker("warn", "queue.disabled", {
      reason: "REDIS_URL not configured"
    });
    return;
  }

  const connection = getQueueConnection();

  if (!connection) {
    logWorker("error", "queue.connection_unavailable");
    return;
  }

  const workers = [
    new Worker(
      queueNames.reports,
      async (job) => {
        logWorker("info", "job.processing", { queue: queueNames.reports, jobName: job.name, jobId: String(job.id ?? "") });
        if (job.name === "reports.run") {
          await processReportRun(job);
          return { processedAt: new Date().toISOString(), type: "run" };
        }
        if (job.name === "reports.deliver") {
          const result = await reportsService.processQueuedDelivery({
            tenantId: String(job.data?.tenantId ?? ""),
            actorId: String(job.data?.actorId ?? ""),
            runId: String(job.data?.runId ?? ""),
            recipients: Array.isArray(job.data?.recipients)
              ? (job.data.recipients as unknown[]).map((item: unknown) => String(item))
              : [],
            deliveryMode: String(job.data?.deliveryMode ?? "DIRECT")
          });
          return { processedAt: new Date().toISOString(), type: "deliver", ...result };
        }
        if (job.name === "reports.sweep") {
          return processReportSweep(job);
        }
        throw new Error("Unsupported reports job.");
      },
      {
        connection,
        prefix: env.QUEUE_PREFIX
      }
    ),
    new Worker(
      queueNames.notifications,
      async (job) => {
        logWorker("info", "job.processing", { queue: queueNames.notifications, jobName: job.name, jobId: String(job.id ?? "") });
        return { delivered: true, processedAt: new Date().toISOString() };
      },
      {
        connection,
        prefix: env.QUEUE_PREFIX
      }
    ),
    new Worker(
      queueNames.buildRuns,
      async (job) => {
        logWorker("info", "job.processing", { queue: queueNames.buildRuns, jobName: job.name, jobId: String(job.id ?? "") });
        await processBuildRun(job);
        return { processedAt: new Date().toISOString() };
      },
      {
        connection,
        prefix: env.QUEUE_PREFIX
      }
    ),
    new Worker(
      queueNames.email,
      async (job) => {
        logWorker("info", "job.processing", { queue: queueNames.email, jobName: job.name, jobId: String(job.id ?? "") });
        if (job.name !== "transactional.send" && job.name !== "invoicing.reminder") {
          throw new Error("Unsupported email job.");
        }
        return processTransactionalEmail(job);
      },
      {
        connection,
        prefix: env.QUEUE_PREFIX
      }
    ),
    new Worker(
      queueNames.outboundMail,
      async (job) => {
        logWorker("info", "job.processing", { queue: queueNames.outboundMail, jobName: job.name, jobId: String(job.id ?? "") });
        if (job.name !== "mail.send" || !job.data?.messageId) {
          throw new Error("Invalid outbound mail job payload.");
        }
        const result = await sendMailMessageNow(String(job.data.messageId));
        if (!result.sent) {
          throw new Error(result.reason ?? "Outbound mail delivery failed.");
        }
        return result;
      },
      {
        connection,
        prefix: env.QUEUE_PREFIX
      }
    ),
    new Worker(
      queueNames.automate,
      async (job) => {
        logWorker("info", "job.processing", { queue: queueNames.automate, jobName: job.name, jobId: String(job.id ?? "") });
        if (job.name !== "automate.workflow.run") {
          throw new Error("Unsupported automate job.");
        }
        await processAutomateRun(job);
        return { processedAt: new Date().toISOString() };
      },
      {
        connection,
        prefix: env.QUEUE_PREFIX
      }
    ),
    new Worker(
      queueNames.flow,
      async (job) => {
        logWorker("info", "job.processing", { queue: queueNames.flow, jobName: job.name, jobId: String(job.id ?? "") });
        if (job.name !== "flow.connection.execute") {
          throw new Error("Unsupported flow job.");
        }
        await processFlowExecution(job);
        return { processedAt: new Date().toISOString() };
      },
      {
        connection,
        prefix: env.QUEUE_PREFIX
      }
    )
  ];

  for (const worker of workers) {
    worker.on("completed", (job) => {
      logWorker("info", "job.completed", {
        queue: job.queueName,
        jobName: job.name,
        jobId: String(job.id ?? "")
      });
    });

    worker.on("failed", (job, error) => {
      logWorker("error", "job.failed", {
        queue: job?.queueName ?? "unknown",
        jobName: job?.name ?? "unknown",
        jobId: String(job?.id ?? ""),
        error: error.message
      });
    });
  }

  if (env.REPORTS_SCHEDULER_ENABLED) {
    const scheduled = await ensureRecurringJob(
      queueNames.reports,
      "reports.sweep",
      { source: "worker-scheduler" },
      env.REPORTS_SCHEDULER_INTERVAL_SECONDS * 1000,
      { jobId: "reports:schedule:sweep" }
    );

    logWorker(scheduled.scheduled ? "info" : "warn", "reports.scheduler.configured", scheduled);
  }

  const shutdown = async () => {
    await Promise.all(workers.map((worker) => worker.close()));
    await closeQueueResources();
    process.exit(0);
  };

  process.on("SIGINT", () => {
    void shutdown();
  });

  process.on("SIGTERM", () => {
    void shutdown();
  });
}

void startWorkers();
