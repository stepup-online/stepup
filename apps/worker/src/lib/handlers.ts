import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { Queue, type Job } from "bullmq";
import ExcelJS from "exceljs";
import { Client as MinioClient } from "minio";
import puppeteer from "puppeteer";
import { PrismaClient } from "@prisma/client";
import { env } from "../config/env.js";
import { getRedisConnection, queueNames } from "./queue.js";

type RecordLike = Record<string, unknown>;

const prisma = new PrismaClient({
  log: env.NODE_ENV === "development" ? ["error", "warn"] : ["error"]
});

const childQueues = new Map<string, Queue>();

function asRecord(value: unknown) {
  return value && typeof value === "object" && !Array.isArray(value) ? (value as RecordLike) : {};
}

function pickString(data: RecordLike, keys: string[], fallback = "") {
  for (const key of keys) {
    const value = data[key];
    if (typeof value === "string" && value.trim()) {
      return value.trim();
    }
  }

  return fallback;
}

function normalizePhone(phone: string) {
  const digits = phone.replace(/[^\d+]/g, "");
  return digits.startsWith("+") ? digits : digits ? `+${digits}` : "";
}

function getChildQueue(name: string) {
  if (childQueues.has(name)) {
    return childQueues.get(name)!;
  }

  const connection = getRedisConnection();
  if (!connection) {
    throw new Error("Redis is not configured for child queue dispatch.");
  }

  const queue = new Queue(name, {
    connection: connection as any,
    prefix: env.QUEUE_PREFIX
  });
  childQueues.set(name, queue);
  return queue;
}

async function queueChildJob(name: string, jobName: string, data: RecordLike) {
  const queue = getChildQueue(name);
  const job = await queue.add(jobName, data, {
    removeOnComplete: 50,
    removeOnFail: 100
  });
  return String(job.id);
}

async function closeChildQueues() {
  await Promise.all(Array.from(childQueues.values()).map((queue) => queue.close()));
  childQueues.clear();
}

function getLocalStorageRoot() {
  return path.resolve(process.cwd(), env.FILE_STORAGE_LOCAL_ROOT);
}

function buildStorageUrl(storageKey: string) {
  const base =
    env.FILE_STORAGE_PUBLIC_BASE_URL.trim() ||
    env.FILE_STORAGE_ENDPOINT.trim() ||
    `${env.APP_ORIGIN.replace(/\/$/, "")}/local-assets`;

  if (env.FILE_STORAGE_PUBLIC_BASE_URL.trim() || env.FILE_STORAGE_ENDPOINT.trim()) {
    return `${base.replace(/\/$/, "")}/${env.FILE_STORAGE_BUCKET}/${storageKey}`;
  }

  return `${base.replace(/\/$/, "")}/${storageKey}`;
}

async function resolveTenantStorageConfig(tenantId: string) {
  const integration = await (prisma as any).tenantIntegration.findFirst({
    where: {
      tenantId,
      provider: "MINIO",
      integrationType: "STORAGE",
      status: "ACTIVE"
    },
    orderBy: { updatedAt: "desc" }
  });

  const credentials = asRecord(integration?.credentialsJson);
  const settings = asRecord(integration?.settingsJson);

  return {
    endpoint: pickString(credentials, ["endpoint"], env.FILE_STORAGE_ENDPOINT),
    accessKey: pickString(credentials, ["accessKey", "accessKeyId"], env.FILE_STORAGE_ACCESS_KEY),
    secretKey: pickString(credentials, ["secretKey", "secretAccessKey"], env.FILE_STORAGE_SECRET_KEY),
    bucket: pickString(settings, ["bucket"], env.FILE_STORAGE_BUCKET),
    region: pickString(settings, ["region"], env.FILE_STORAGE_REGION),
    publicBaseUrl: pickString(settings, ["publicBaseUrl"], env.FILE_STORAGE_PUBLIC_BASE_URL)
  };
}

async function storeBufferForTenant(
  tenantId: string,
  storageKey: string,
  contentType: string,
  buffer: Buffer
) {
  const config = await resolveTenantStorageConfig(tenantId);

  if (config.endpoint && config.accessKey && config.secretKey) {
    const endPointUrl = new URL(config.endpoint);
    const client = new MinioClient({
      endPoint: endPointUrl.hostname,
      port: endPointUrl.port ? Number(endPointUrl.port) : endPointUrl.protocol === "https:" ? 443 : 80,
      useSSL: endPointUrl.protocol === "https:",
      accessKey: config.accessKey,
      secretKey: config.secretKey,
      region: config.region || undefined
    });

    const bucketExists = await client.bucketExists(config.bucket);
    if (!bucketExists) {
      await client.makeBucket(config.bucket, config.region || "us-east-1");
    }

    await client.putObject(config.bucket, storageKey, buffer, buffer.length, {
      "Content-Type": contentType
    });

    const base = (config.publicBaseUrl || config.endpoint).replace(/\/$/, "");
    return {
      provider: "MINIO",
      bucket: config.bucket,
      publicUrl: `${base}/${config.bucket}/${storageKey}`
    };
  }

  const root = getLocalStorageRoot();
  const target = path.join(root, storageKey.replaceAll("/", path.sep));
  await mkdir(path.dirname(target), { recursive: true });
  await writeFile(target, buffer);

  return {
    provider: "LOCAL",
    bucket: env.FILE_STORAGE_BUCKET,
    publicUrl: buildStorageUrl(storageKey)
  };
}

export async function handleBuildRun(job: Job<RecordLike>) {
  const data = asRecord(job.data);
  const runId = pickString(data, ["runId"]);
  const tenantId = pickString(data, ["tenantId"]);
  const projectId = pickString(data, ["projectId"]);
  const db = prisma as any;

  if (!runId || !tenantId || !projectId) {
    throw new Error("Invalid build run payload.");
  }

  const run = await db.buildRun.findFirst({ where: { id: runId, tenantId } });
  const project = await db.buildProject.findFirst({ where: { id: projectId, tenantId } });

  if (!run || !project) {
    throw new Error("Build run context not found.");
  }

  await db.buildRun.update({
    where: { id: run.id },
    data: {
      status: "RUNNING",
      logs: `${run.logs ?? ""}\nBuild worker started.`.trim()
    }
  });

  const spec = Buffer.from(
    JSON.stringify(
      {
        runId,
        projectId,
        prompt: run.promptSnapshot,
        spec: run.specJson ?? null
      },
      null,
      2
    ),
    "utf8"
  );

  const summary = Buffer.from(
    `# Build run ${run.id}\n\nProject: ${project.name}\nMode: ${project.mode}\nTarget: ${project.target}\n`,
    "utf8"
  );

  const specStored = await storeBufferForTenant(
    tenantId,
    `build-runs/${tenantId}/${run.id}/spec.json`,
    "application/json",
    spec
  );
  const summaryStored = await storeBufferForTenant(
    tenantId,
    `build-runs/${tenantId}/${run.id}/summary.md`,
    "text/markdown",
    summary
  );

  await db.buildRun.update({
    where: { id: run.id },
    data: {
      status: "SUCCEEDED",
      generatedFiles: [specStored.publicUrl, summaryStored.publicUrl],
      logs: `${run.logs ?? ""}\nBuild worker stored 2 generated artifacts.`.trim()
    }
  });

  return {
    status: "succeeded",
    generatedFiles: [specStored.publicUrl, summaryStored.publicUrl]
  };
}

async function gatherReportRows(tenantId: string, category: string) {
  const db = prisma as any;

  switch (category.toUpperCase()) {
    case "FINANCE": {
      const [invoiceAgg, payrollAgg, bookAgg] = await Promise.all([
        db.invoice.aggregate({ where: { tenantId }, _count: { id: true }, _sum: { totalAmount: true } }),
        db.payrollRun.aggregate({ where: { tenantId }, _count: { id: true }, _sum: { netTotal: true } }),
        db.bookAccount.aggregate({ where: { tenantId }, _count: { id: true }, _sum: { balance: true } })
      ]);

      return [
        ["Metric", "Value"],
        ["Invoices", invoiceAgg._count.id ?? 0],
        ["Invoice total", invoiceAgg._sum.totalAmount ?? 0],
        ["Payroll runs", payrollAgg._count.id ?? 0],
        ["Payroll net total", payrollAgg._sum.netTotal ?? 0],
        ["Ledger accounts", bookAgg._count.id ?? 0],
        ["Net position", bookAgg._sum.balance ?? 0]
      ];
    }
    default: {
      const [ticketCount, workflowCount, inventoryCount] = await Promise.all([
        db.deskTicket.count({ where: { tenantId } }),
        db.automateWorkflow.count({ where: { tenantId } }),
        db.inventoryItem.count({ where: { tenantId } })
      ]);

      return [
        ["Metric", "Value"],
        ["Open tickets", ticketCount],
        ["Automations", workflowCount],
        ["Inventory items", inventoryCount]
      ];
    }
  }
}

async function renderReportPdf(title: string, rows: Array<Array<string | number>>) {
  const browser = await puppeteer.launch({ headless: true });

  try {
    const page = await browser.newPage();
    const tableRows = rows
      .map(
        (row, index) =>
          `<tr>${row
            .map((cell) => `<${index === 0 ? "th" : "td"}>${String(cell)}</${index === 0 ? "th" : "td"}>`)
            .join("")}</tr>`
      )
      .join("");

    await page.setContent(
      `<!doctype html>
      <html>
        <body style="font-family: Arial, sans-serif; padding: 24px;">
          <h1>${title}</h1>
          <p>Generated at ${new Date().toISOString()}</p>
          <table style="border-collapse: collapse; width: 100%;">
            ${tableRows}
          </table>
        </body>
      </html>`,
      { waitUntil: "networkidle0" }
    );

    return Buffer.from(await page.pdf({ format: "A4", printBackground: true }));
  } finally {
    await browser.close();
  }
}

async function renderReportXlsx(title: string, rows: Array<Array<string | number>>) {
  const workbook = new ExcelJS.Workbook();
  const worksheet = workbook.addWorksheet("Report");
  worksheet.addRow([title]);
  worksheet.addRow([`Generated at ${new Date().toISOString()}`]);
  worksheet.addRow([]);
  rows.forEach((row) => worksheet.addRow(row));
  return Buffer.from(await workbook.xlsx.writeBuffer());
}

async function renderReportCsv(rows: Array<Array<string | number>>) {
  return Buffer.from(
    rows.map((row) => row.map((cell) => `"${String(cell).replaceAll("\"", "\"\"")}"`).join(",")).join("\n"),
    "utf8"
  );
}

export async function handleNotificationJob(job: Job<RecordLike>) {
  return {
    status: "processed",
    queue: queueNames.notifications,
    processedAt: new Date().toISOString(),
    jobId: job.id
  };
}

export async function handleEmailJob(job: Job<RecordLike>) {
  const data = asRecord(job.data);
  const recipient = pickString(data, ["to", "recipient", "email", "address"], "unknown-recipient");
  const subject = pickString(data, ["subject", "title"], job.name);
  const body = pickString(data, ["body", "message", "html", "text"], `Queued email for ${recipient}`);

  return {
    status: "queued-for-delivery",
    channel: "email",
    recipient,
    subject,
    bodyPreview: body.slice(0, 180),
    messageId: data.messageId ?? randomUUID(),
    processedAt: new Date().toISOString()
  };
}

export async function handleSmsJob(job: Job<RecordLike>) {
  const data = asRecord(job.data);
  const recipient = normalizePhone(pickString(data, ["to", "phoneNumber", "msisdn", "recipient"], ""));
  if (!recipient) {
    throw new Error("SMS job is missing a recipient phone number.");
  }

  const message = pickString(data, ["message", "body", "text"], `Queued SMS for ${recipient}`);

  return {
    status: "queued-for-delivery",
    channel: "sms",
    recipient,
    bodyPreview: message.slice(0, 180),
    messageId: data.messageId ?? randomUUID(),
    processedAt: new Date().toISOString()
  };
}

export async function handleReportsJob(job: Job<RecordLike>) {
  const data = asRecord(job.data);
  const runId = pickString(data, ["runId"]);
  const reportId = pickString(data, ["reportId"]);
  const tenantId = pickString(data, ["tenantId"]);
  const outputFormat = pickString(data, ["outputFormat", "format"], "PDF").toUpperCase();
  const db = prisma as any;

  if (!runId || !reportId || !tenantId) {
    throw new Error("Invalid reports job payload.");
  }

  const run = await db.reportRun.findFirst({ where: { id: runId, tenantId } });
  const report = await db.reportDefinition.findFirst({ where: { id: reportId, tenantId } });

  if (!run || !report) {
    throw new Error("Report run context not found.");
  }

  await db.reportRun.update({
    where: { id: run.id },
    data: {
      status: "RUNNING",
      jobId: String(job.id)
    }
  });

  try {
    const rows = await gatherReportRows(tenantId, report.category);
    const title = `${report.name} (${outputFormat})`;
    const extension = outputFormat === "XLSX" ? "xlsx" : outputFormat === "CSV" ? "csv" : "pdf";
    const buffer =
      outputFormat === "XLSX"
        ? await renderReportXlsx(title, rows)
        : outputFormat === "CSV"
          ? await renderReportCsv(rows)
          : await renderReportPdf(title, rows);

    const contentType =
      outputFormat === "XLSX"
        ? "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
        : outputFormat === "CSV"
          ? "text/csv"
          : "application/pdf";

    const storageKey = `reports/${tenantId}/${report.id}/${run.id}.${extension}`;
    const stored = await storeBufferForTenant(tenantId, storageKey, contentType, buffer);

    const asset = await db.fileAsset.create({
      data: {
        tenantId,
        name: `${report.name}.${extension}`,
        storageKey,
        bucket: stored.bucket,
        provider: stored.provider,
        contentType,
        sizeBytes: buffer.length,
        status: "READY",
        entityType: "report_run",
        entityId: run.id,
        publicUrl: stored.publicUrl,
        metadataJson: {
          reportId: report.id,
          outputFormat
        },
        createdBy: report.createdBy
      }
    });

    const generatedSummary = `Generated ${outputFormat} report for ${report.name} with ${rows.length - 1} data rows.`;

    await db.reportRun.update({
      where: { id: run.id },
      data: {
        status: "SUCCEEDED",
        storageUrl: stored.publicUrl,
        fileAssetId: asset.id,
        generatedSummary,
        completedAt: new Date(),
        error: null
      }
    });

    await db.reportDefinition.update({
      where: { id: report.id },
      data: { lastGeneratedAt: new Date() }
    });

    return {
      status: "generated",
      tenantId,
      reportId: report.id,
      runId: run.id,
      outputFormat,
      storageUrl: stored.publicUrl
    };
  } catch (error) {
    await db.reportRun.update({
      where: { id: run.id },
      data: {
        status: "FAILED",
        error: error instanceof Error ? error.message : "Unknown report generation failure.",
        completedAt: new Date()
      }
    });
    throw error;
  }
}

export async function handleAutomateJob(job: Job<RecordLike>) {
  const data = asRecord(job.data);
  const runId = pickString(data, ["runId"]);
  const workflowId = pickString(data, ["workflowId"]);
  const tenantId = pickString(data, ["tenantId"]);
  const initiatedBy = pickString(data, ["initiatedBy"]);
  const db = prisma as any;

  if (!runId || !workflowId || !tenantId) {
    throw new Error("Invalid automate job payload.");
  }

  const run = await db.automateRun.findFirst({ where: { id: runId, tenantId } });
  const workflow = await db.automateWorkflow.findFirst({ where: { id: workflowId, tenantId } });

  if (!run || !workflow) {
    throw new Error("Workflow run context not found.");
  }

  await db.automateRun.update({
    where: { id: run.id },
    data: {
      status: "RUNNING",
      jobId: String(job.id),
      startedAt: new Date()
    }
  });

  const definition = asRecord(workflow.definition);
  const nodes = Array.isArray(definition.nodes) ? definition.nodes : [];
  const runInput = asRecord(data.input);
  const steps: Array<RecordLike> = [];

  try {
    for (const rawNode of nodes) {
      const node = asRecord(rawNode);
      const type = pickString(node, ["type"], "noop").toLowerCase();
      const label = pickString(node, ["label"], type);
      const config = asRecord(node.config);

      if (type.includes("email")) {
        const childJobId = await queueChildJob(queueNames.email, "automate.email", {
          to: pickString(config, ["to"], pickString(runInput, ["email", "to"], "")),
          subject: pickString(config, ["subject"], `${workflow.name}: ${label}`),
          body: pickString(config, ["body"], JSON.stringify(runInput))
        });
        steps.push({ label, type, status: "QUEUED", childQueue: queueNames.email, childJobId });
        continue;
      }

      if (type.includes("sms")) {
        const childJobId = await queueChildJob(queueNames.sms, "automate.sms", {
          to: pickString(config, ["to"], pickString(runInput, ["phone", "to"], "")),
          message: pickString(config, ["message", "body"], JSON.stringify(runInput))
        });
        steps.push({ label, type, status: "QUEUED", childQueue: queueNames.sms, childJobId });
        continue;
      }

      if (type.includes("http") || type.includes("webhook")) {
        const url = pickString(config, ["url"], pickString(runInput, ["url"], ""));
        if (!url) {
          throw new Error(`Automate step "${label}" is missing an HTTP URL.`);
        }

        const response = await fetch(url, {
          method: pickString(config, ["method"], "POST"),
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ workflowId, runId, input: runInput })
        });

        steps.push({
          label,
          type,
          status: response.ok ? "SUCCEEDED" : "FAILED",
          responseStatus: response.status,
          url
        });

        if (!response.ok) {
          throw new Error(`Automate HTTP step "${label}" failed with ${response.status}.`);
        }

        continue;
      }

      steps.push({
        label,
        type,
        status: "SUCCEEDED",
        message: "No-op step completed."
      });
    }

    await db.automateRun.update({
      where: { id: run.id },
      data: {
        status: "SUCCEEDED",
        completedAt: new Date(),
        error: null,
        output: {
          workflowId,
          runId,
          initiatedBy,
          steps
        }
      }
    });

    return {
      status: "succeeded",
      workflowId,
      runId,
      steps
    };
  } catch (error) {
    await db.automateRun.update({
      where: { id: run.id },
      data: {
        status: "FAILED",
        completedAt: new Date(),
        error: error instanceof Error ? error.message : "Unknown automate failure.",
        output: {
          workflowId,
          runId,
          initiatedBy,
          steps
        }
      }
    });
    throw error;
  }
}

export async function handleFlowJob(job: Job<RecordLike>) {
  const data = asRecord(job.data);
  const executionId = pickString(data, ["executionId"]);
  const connectionId = pickString(data, ["connectionId"]);
  const tenantId = pickString(data, ["tenantId"]);
  const triggerPayload = asRecord(data.triggerPayload);
  const db = prisma as any;

  if (!executionId || !connectionId || !tenantId) {
    throw new Error("Invalid flow job payload.");
  }

  const execution = await db.flowExecution.findFirst({
    where: { id: executionId, tenantId },
    include: { flowConnection: true }
  });

  if (!execution) {
    throw new Error("Flow execution not found.");
  }

  await db.flowExecution.update({
    where: { id: execution.id },
    data: {
      status: "RUNNING",
      startedAt: new Date(),
      jobId: String(job.id)
    }
  });

  const config = asRecord(execution.flowConnection.config);
  const actionConfig = asRecord(config.actionConfig);
  const logs: Array<RecordLike> = [
    {
      status: "RUNNING",
      message: "Webhook trigger received.",
      payloadKeys: Object.keys(triggerPayload)
    }
  ];

  try {
    const action = execution.flowConnection.action.toLowerCase();
    let output: RecordLike = {};

    if (action.includes("http")) {
      const url = pickString(actionConfig, ["url"], execution.flowConnection.target);
      if (!url) {
        throw new Error("Flow HTTP action is missing a target URL.");
      }

      const response = await fetch(url, {
        method: pickString(actionConfig, ["method"], "POST"),
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ triggerPayload, executionId, connectionId })
      });

      output = { responseStatus: response.status, url };
      logs.push({
        status: response.ok ? "SUCCEEDED" : "FAILED",
        message: `HTTP action executed with status ${response.status}.`,
        url
      });

      if (!response.ok) {
        throw new Error(`Flow HTTP action failed with ${response.status}.`);
      }
    } else if (action.includes("task")) {
      let listId = pickString(actionConfig, ["listId"]);
      if (!listId) {
        const existingList = await db.todoList.findFirst({
          where: { tenantId },
          orderBy: { createdAt: "asc" }
        });

        const ensuredList =
          existingList ??
          (await db.todoList.create({
            data: {
              tenantId,
              name: "Automated Tasks",
              description: "Tasks created by StepUp Flow automations.",
              createdBy: execution.flowConnection.createdBy
            }
          }));

        listId = ensuredList.id;
      }

      const title =
        pickString(triggerPayload, ["title", "taskTitle"], "") ||
        pickString(actionConfig, ["title"], execution.flowConnection.name);
      const description =
        pickString(triggerPayload, ["description", "body"], "") ||
        pickString(actionConfig, ["description"], "Created by Flow automation.");

      const task = await db.todoItem.create({
        data: {
          tenantId,
          listId,
          title,
          description,
          status: "TODO",
          priority: pickString(actionConfig, ["priority"], "MEDIUM"),
          createdBy: execution.flowConnection.createdBy
        }
      });

      output = { taskId: task.id, listId };
      logs.push({
        status: "SUCCEEDED",
        message: "Todo task created from flow execution.",
        taskId: task.id
      });
    } else {
      throw new Error(`Unsupported flow action "${execution.flowConnection.action}".`);
    }

    await db.flowExecution.update({
      where: { id: execution.id },
      data: {
        status: "SUCCEEDED",
        completedAt: new Date(),
        output,
        stepLogs: logs
      }
    });

    return {
      status: "succeeded",
      executionId,
      output
    };
  } catch (error) {
    logs.push({
      status: "FAILED",
      message: error instanceof Error ? error.message : "Unknown flow failure."
    });

    await db.flowExecution.update({
      where: { id: execution.id },
      data: {
        status: "FAILED",
        completedAt: new Date(),
        error: error instanceof Error ? error.message : "Unknown flow failure.",
        stepLogs: logs
      }
    });
    throw error;
  }
}

export async function handleCampaignDelivery(job: Job<RecordLike>) {
  const data = asRecord(job.data);
  const deliveryId = pickString(data, ["deliveryId"]);
  const tenantId = pickString(data, ["tenantId"]);
  const db = prisma as any;

  if (!deliveryId || !tenantId) {
    throw new Error("Invalid campaign delivery job payload.");
  }

  const delivery = await db.campaignDelivery.findFirst({
    where: { id: deliveryId, tenantId },
    include: { message: true, audienceMember: true }
  });

  if (!delivery) {
    throw new Error("Campaign delivery record not found.");
  }

  try {
    let childQueue;
    let childJobId;
    if (delivery.channel === "EMAIL") {
      const subject = pickString(delivery.metadataJson, ["previewSubject"], delivery.message?.subject || "");
      childJobId = await queueChildJob(queueNames.email, "campaign.email", {
        to: delivery.audienceMember.email,
        subject,
        body: delivery.message?.body || ""
      });
      childQueue = queueNames.email;
    } else if (delivery.channel === "SMS" || delivery.channel === "WHATSAPP") {
      childJobId = await queueChildJob(queueNames.sms, "campaign.sms", {
        to: pickString(delivery.audienceMember, ["phone", "phoneNumber", "mobile"], delivery.audienceMember.email),
        message: delivery.message?.body || ""
      });
      childQueue = queueNames.sms;
    }

    await db.campaignDelivery.update({
      where: { id: delivery.id },
      data: {
        status: "DELIVERED",
        deliveredAt: new Date()
      }
    });

    return { status: "delivered", deliveryId, childQueue, childJobId };
  } catch (error) {
    await db.campaignDelivery.update({
      where: { id: delivery.id },
      data: {
        status: "FAILED",
        error: error instanceof Error ? error.message : "Unknown delivery error"
      }
    });
    throw error;
  }
}

export async function shutdownWorkerHandlers() {
  await closeChildQueues();
  await prisma.$disconnect();
}
