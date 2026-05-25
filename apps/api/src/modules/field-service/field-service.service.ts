import crypto, { randomUUID } from "node:crypto";
import nodemailer from "nodemailer";
import { prisma } from "../../lib/prisma";
import { env } from "../../config/env";
import { atmaIngestService } from "../atma/atma-ingest.service";
import type { RequestSession } from "../../types/fastify";
import type {
  CompleteWorkOrderInput,
  ConfirmPublicWorkOrderInput,
  CreateWorkOrderCheckpointInput,
  CreateWorkOrderInput,
  ExportFieldServiceQueryInput,
  SendWorkOrderUpdateInput,
  SubmitPublicWorkOrderNoteInput,
  UpdateWorkOrderInput,
} from "./field-service.schema";

const db = prisma as any;

export function createFieldWorkOrderNo() {
  const now = new Date();
  const datePart = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, "0")}${String(
    now.getDate(),
  ).padStart(2, "0")}`;
  // Use cryptographically secure random values instead of Math.random
  const randomPart = crypto.randomBytes(2).toString("hex").toUpperCase();
  return `FS-${datePart}-${randomPart}`;
}

function getWorkOrderPublicUrl(publicToken: string) {
  return `${env.APP_ORIGIN.replace(/\/$/, "")}/support/field-service/${publicToken}`;
}

function normalizePartsUsed(
  parts: Array<{ name: string; quantity: number; unit: string }> | undefined,
) {
  if (!parts?.length) {
    return [];
  }

  return parts
    .map((part) => ({
      name: part.name.trim(),
      quantity: Number(part.quantity),
      unit: part.unit.trim() || "unit",
    }))
    .filter(
      (part) =>
        part.name.length > 0 &&
        Number.isFinite(part.quantity) &&
        part.quantity > 0,
    );
}

function parsePartsJson(value: unknown) {
  if (!Array.isArray(value)) {
    return [];
  }

  return value
    .filter(
      (item): item is { name?: unknown; quantity?: unknown; unit?: unknown } =>
        !!item && typeof item === "object",
    )
    .map((item) => ({
      name: typeof item.name === "string" ? item.name : "Part",
      quantity:
        typeof item.quantity === "number"
          ? item.quantity
          : Number(item.quantity ?? 0),
      unit: typeof item.unit === "string" ? item.unit : "unit",
    }))
    .filter(
      (part) =>
        part.name.trim().length > 0 &&
        Number.isFinite(part.quantity) &&
        part.quantity > 0,
    );
}

function checkpointStatus(
  checkpoint: CreateWorkOrderCheckpointInput["checkpoint"],
) {
  if (checkpoint === "EN_ROUTE") {
    return "DISPATCHED";
  }

  if (
    checkpoint === "ARRIVED" ||
    checkpoint === "WORK_STARTED" ||
    checkpoint === "WORK_PAUSED"
  ) {
    return "IN_PROGRESS";
  }

  return "DONE";
}

function parseCheckpointPayload(value: string | null | undefined) {
  if (!value) {
    return null;
  }

  try {
    const parsed = JSON.parse(value) as {
      checkpoint?: string;
      note?: string | null;
      etaMinutes?: number | null;
      assignedTo?: string | null;
      status?: string | null;
    };

    if (!parsed.checkpoint) {
      return null;
    }

    return {
      checkpoint: parsed.checkpoint,
      note: parsed.note ?? null,
      etaMinutes:
        typeof parsed.etaMinutes === "number" ? parsed.etaMinutes : null,
      assignedTo: parsed.assignedTo ?? null,
      status: parsed.status ?? null,
    };
  } catch {
    return null;
  }
}

function parseCompletionPayload(value: string | null | undefined) {
  if (!value) {
    return null;
  }

  try {
    const parsed = JSON.parse(value) as {
      summary?: string;
      resolutionCode?: string;
      proofLinks?: string[];
      customerConfirmed?: boolean;
      followUpRequired?: boolean;
      followUpNotes?: string | null;
      customerSignatureName?: string | null;
    };

    if (typeof parsed.summary !== "string" || !parsed.summary.trim()) {
      return null;
    }

    return {
      summary: parsed.summary.trim(),
      resolutionCode:
        typeof parsed.resolutionCode === "string"
          ? parsed.resolutionCode
          : "FIXED",
      proofLinks: Array.isArray(parsed.proofLinks)
        ? parsed.proofLinks.filter(
            (item): item is string =>
              typeof item === "string" && item.trim().length > 0,
          )
        : [],
      customerConfirmed: Boolean(parsed.customerConfirmed),
      followUpRequired: Boolean(parsed.followUpRequired),
      followUpNotes:
        typeof parsed.followUpNotes === "string" ? parsed.followUpNotes : null,
      customerSignatureName:
        typeof parsed.customerSignatureName === "string"
          ? parsed.customerSignatureName
          : null,
    };
  } catch {
    return null;
  }
}

function parseCustomerConfirmationPayload(value: string | null | undefined) {
  if (!value) {
    return null;
  }

  try {
    const parsed = JSON.parse(value) as {
      customerName?: string | null;
      customerEmail?: string | null;
      satisfied?: boolean;
      note?: string | null;
    };

    if (typeof parsed.satisfied !== "boolean") {
      return null;
    }

    return {
      customerName:
        typeof parsed.customerName === "string" ? parsed.customerName : null,
      customerEmail:
        typeof parsed.customerEmail === "string" ? parsed.customerEmail : null,
      satisfied: parsed.satisfied,
      note: typeof parsed.note === "string" ? parsed.note : null,
    };
  } catch {
    return null;
  }
}

function buildLatestCheckpoint(
  auditLogs: Array<{ payload: string | null; createdAt: Date }>,
) {
  for (const entry of auditLogs) {
    const parsed = parseCheckpointPayload(entry.payload);
    if (!parsed) {
      continue;
    }

    return {
      ...parsed,
      createdAt: entry.createdAt,
    };
  }

  return null;
}

function buildLatestCompletionProof(
  auditLogs: Array<{ payload: string | null; createdAt: Date }>,
) {
  for (const entry of auditLogs) {
    const parsed = parseCompletionPayload(entry.payload);
    if (!parsed) {
      continue;
    }

    return {
      ...parsed,
      createdAt: entry.createdAt,
    };
  }

  return null;
}

function buildLatestCustomerConfirmation(
  auditLogs: Array<{ payload: string | null; createdAt: Date }>,
) {
  for (const entry of auditLogs) {
    const parsed = parseCustomerConfirmationPayload(entry.payload);
    if (!parsed) {
      continue;
    }

    return {
      ...parsed,
      createdAt: entry.createdAt,
    };
  }

  return null;
}

function scoreRouteStopGap(previous: Date | null, next: Date | null) {
  if (!previous || !next) {
    return 0;
  }

  const minutes = Math.round((next.getTime() - previous.getTime()) / 60000);
  if (minutes < 0) {
    return 40;
  }
  if (minutes < 30) {
    return 25;
  }
  if (minutes < 60) {
    return 15;
  }
  if (minutes > 240) {
    return 10;
  }
  return 0;
}

function stringifyExportValue(value: unknown) {
  if (value === null || value === undefined) return "";
  if (typeof value === "string") return value;
  if (typeof value === "number" || typeof value === "boolean")
    return String(value);
  return JSON.stringify(value);
}

function toCsv(rows: Array<Record<string, unknown>>) {
  if (!rows.length) return "";
  const headers = Array.from(
    rows.reduce((set, row) => {
      Object.keys(row).forEach((key) => set.add(key));
      return set;
    }, new Set<string>()),
  );
  const escape = (value: unknown) =>
    `"${stringifyExportValue(value).replace(/"/g, '""')}"`;
  return [
    headers.join(","),
    ...rows.map((row) =>
      headers.map((header) => escape(row[header])).join(","),
    ),
  ].join("\n");
}

function createRouteOptimizationTip(input: {
  technician: string;
  stops: Array<{
    workOrderNo: string;
    scheduledFor: Date | null;
    priority: string;
    status: string;
    siteAddress: string;
  }>;
}) {
  if (!input.stops.length) {
    return "No scheduled stops yet.";
  }

  const urgentCount = input.stops.filter(
    (stop) => stop.priority === "URGENT" || stop.priority === "HIGH",
  ).length;
  const unscheduledCount = input.stops.filter(
    (stop) => !stop.scheduledFor,
  ).length;
  const tightGaps = input.stops.reduce((count, stop, index) => {
    if (
      index === 0 ||
      !stop.scheduledFor ||
      !input.stops[index - 1]?.scheduledFor
    ) {
      return count;
    }

    return (
      count +
      (scoreRouteStopGap(
        input.stops[index - 1]!.scheduledFor,
        stop.scheduledFor,
      ) >= 15
        ? 1
        : 0)
    );
  }, 0);

  if (unscheduledCount > 0) {
    return `Assign times to ${unscheduledCount} unscheduled stop${unscheduledCount === 1 ? "" : "s"} to avoid technician idle gaps.`;
  }

  if (tightGaps > 0) {
    return `Add more travel buffer for ${tightGaps} stop${tightGaps === 1 ? "" : "s"} in ${input.technician}'s route.`;
  }

  if (urgentCount > 1) {
    return "Front-load the high-priority visits and keep low-priority work later in the run.";
  }

  return "Route is balanced. Keep customer notifications in sync with checkpoint updates.";
}

async function sendFieldServiceEmail(input: {
  to: string;
  subject: string;
  text: string;
}) {
  if (!env.SMTP_HOST.trim()) {
    return { sent: false, mode: "PREVIEW" as const };
  }

  const transporter = nodemailer.createTransport({
    host: env.SMTP_HOST,
    port: env.SMTP_PORT,
    secure: env.SMTP_PORT === 465,
    auth:
      env.SMTP_USER.trim() && env.SMTP_PASS.trim()
        ? {
            user: env.SMTP_USER,
            pass: env.SMTP_PASS,
          }
        : undefined,
  });

  await transporter.sendMail({
    from: env.SUPPORT_EMAIL_FROM,
    to: input.to,
    subject: input.subject,
    text: input.text,
  });

  return { sent: true, mode: "EMAIL" as const };
}

export const fieldServiceService = {
  async exportData(
    session: RequestSession,
    query: ExportFieldServiceQueryInput,
  ) {
    const [workOrders, routePlan] = await Promise.all([
      this.listWorkOrders(session),
      this.getRoutePlan(session),
    ]);

    if (query.format === "json") {
      return {
        format: "json",
        generatedAt: new Date().toISOString(),
        data: {
          workOrders,
          routePlan,
        },
      };
    }

    const rows = workOrders.items.map((item: any) => ({
      workOrderId: item.id,
      workOrderNo: item.workOrderNo,
      customerName: item.customerName,
      customerEmail: item.customerEmail ?? "",
      customerPhone: item.customerPhone ?? "",
      siteAddress: item.siteAddress,
      priority: item.priority,
      status: item.status,
      assignedTo: item.assignedTo ?? "",
      scheduledFor: item.scheduledFor
        ? new Date(item.scheduledFor).toISOString()
        : "",
      linkedTicketId: item.linkedTicketId ?? "",
      latestCheckpoint: item.latestCheckpoint?.checkpoint ?? "",
      latestCheckpointAt: item.latestCheckpoint?.createdAt
        ? new Date(item.latestCheckpoint.createdAt).toISOString()
        : "",
      customerSatisfied:
        typeof item.latestCustomerConfirmation?.satisfied === "boolean"
          ? item.latestCustomerConfirmation.satisfied
          : "",
      completionResolution: item.latestCompletionProof?.resolutionCode ?? "",
      partsUsed: Array.isArray(item.partsUsed)
        ? item.partsUsed
            .map((part: any) => `${part.name} x${part.quantity} ${part.unit}`)
            .join(" | ")
        : "",
    }));

    return {
      format: "csv",
      generatedAt: new Date().toISOString(),
      data: toCsv(rows),
    };
  },

  async listWorkOrders(session: RequestSession) {
    const items = await db.fieldServiceWorkOrder.findMany({
      where: { tenantId: session.tenant.id },
      orderBy: [{ updatedAt: "desc" }],
    });
    const auditLogs = items.length
      ? await prisma.auditLog.findMany({
          where: {
            tenantId: session.tenant.id,
            entityType: "field_service_work_order",
            entityId: { in: items.map((item: any) => item.id) },
            action: {
              in: [
                "field_service.work_order.checkpoint",
                "field_service.work_order.completion_proof",
                "field_service.work_order.customer_confirmation",
              ],
            },
          },
          orderBy: [{ createdAt: "desc" }],
        })
      : [];
    const latestCheckpointByWorkOrder = new Map<
      string,
      ReturnType<typeof buildLatestCheckpoint>
    >();
    const latestCompletionProofByWorkOrder = new Map<
      string,
      ReturnType<typeof buildLatestCompletionProof>
    >();
    const latestCustomerConfirmationByWorkOrder = new Map<
      string,
      ReturnType<typeof buildLatestCustomerConfirmation>
    >();

    auditLogs.forEach((entry) => {
      if (
        entry.action === "field_service.work_order.checkpoint" &&
        !latestCheckpointByWorkOrder.has(entry.entityId)
      ) {
        latestCheckpointByWorkOrder.set(
          entry.entityId,
          buildLatestCheckpoint([
            { payload: entry.payload, createdAt: entry.createdAt },
          ]),
        );
      }

      if (
        entry.action === "field_service.work_order.completion_proof" &&
        !latestCompletionProofByWorkOrder.has(entry.entityId)
      ) {
        latestCompletionProofByWorkOrder.set(
          entry.entityId,
          buildLatestCompletionProof([
            { payload: entry.payload, createdAt: entry.createdAt },
          ]),
        );
      }

      if (
        entry.action === "field_service.work_order.customer_confirmation" &&
        !latestCustomerConfirmationByWorkOrder.has(entry.entityId)
      ) {
        latestCustomerConfirmationByWorkOrder.set(
          entry.entityId,
          buildLatestCustomerConfirmation([
            { payload: entry.payload, createdAt: entry.createdAt },
          ]),
        );
      }
    });

    return {
      items: items.map((item: any) => ({
        ...item,
        partsUsed: parsePartsJson(item.partsJson),
        latestCheckpoint: latestCheckpointByWorkOrder.get(item.id) ?? null,
        latestCompletionProof:
          latestCompletionProofByWorkOrder.get(item.id) ?? null,
        latestCustomerConfirmation:
          latestCustomerConfirmationByWorkOrder.get(item.id) ?? null,
      })),
      meta: {
        total: items.length,
        open: items.filter((item: any) => item.status === "OPEN").length,
        inProgress: items.filter((item: any) => item.status === "IN_PROGRESS")
          .length,
        done: items.filter((item: any) => item.status === "DONE").length,
      },
    };
  },

  async createWorkOrder(session: RequestSession, input: CreateWorkOrderInput) {
    const created = await db.fieldServiceWorkOrder.create({
      data: {
        tenantId: session.tenant.id,
        workOrderNo: createFieldWorkOrderNo(),
        publicToken: randomUUID(),
        customerName: input.customerName,
        customerEmail: input.customerEmail?.toLowerCase(),
        customerPhone: input.customerPhone,
        siteAddress: input.siteAddress,
        issueSummary: input.issueSummary,
        priority: input.priority,
        assignedTo: input.assignedTo,
        scheduledFor: input.scheduledFor ? new Date(input.scheduledFor) : null,
        linkedTicketId: input.linkedTicketId,
        notes: input.notes,
        createdBy: session.user.id,
      },
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "field_service.work_order.create",
        entityType: "field_service_work_order",
        entityId: created.id,
      },
    });

    await atmaIngestService.addCompanyKnowledge(session, {
      sourceModule: "field-service",
      sourceRef: created.id,
      title: `Field work order ${created.workOrderNo}`,
      content: `${created.customerName} at ${created.siteAddress}: ${created.issueSummary}`,
      tags: ["field-service", created.priority.toLowerCase()],
    });

    return created;
  },

  async getPublicWorkOrder(workOrderToken: string) {
    const workOrder = await db.fieldServiceWorkOrder.findFirst({
      where: { publicToken: workOrderToken },
    });

    if (!workOrder) {
      throw new Error("Work order not found.");
    }

    const auditLogs = await prisma.auditLog.findMany({
      where: {
        tenantId: workOrder.tenantId,
        entityType: "field_service_work_order",
        entityId: workOrder.id,
      },
      orderBy: [{ createdAt: "asc" }],
    });

    return {
      id: workOrder.id,
      workOrderNo: workOrder.workOrderNo,
      customerName: workOrder.customerName,
      siteAddress: workOrder.siteAddress,
      issueSummary: workOrder.issueSummary,
      priority: workOrder.priority,
      status: workOrder.status,
      assignedTo: workOrder.assignedTo,
      scheduledFor: workOrder.scheduledFor,
      notes: workOrder.notes,
      partsUsed: parsePartsJson(workOrder.partsJson),
      latestCheckpoint: buildLatestCheckpoint(
        auditLogs
          .filter(
            (entry) => entry.action === "field_service.work_order.checkpoint",
          )
          .map((entry) => ({
            payload: entry.payload,
            createdAt: entry.createdAt,
          })),
      ),
      latestCompletionProof: buildLatestCompletionProof(
        auditLogs
          .filter(
            (entry) =>
              entry.action === "field_service.work_order.completion_proof",
          )
          .map((entry) => ({
            payload: entry.payload,
            createdAt: entry.createdAt,
          })),
      ),
      latestCustomerConfirmation: buildLatestCustomerConfirmation(
        auditLogs
          .filter(
            (entry) =>
              entry.action === "field_service.work_order.customer_confirmation",
          )
          .map((entry) => ({
            payload: entry.payload,
            createdAt: entry.createdAt,
          })),
      ),
      updatedAt: workOrder.updatedAt,
      timeline: auditLogs.map((entry) => ({
        id: `audit-${entry.id}`,
        createdAt: entry.createdAt,
        title: entry.action,
        description: entry.payload ?? `${entry.entityType}:${entry.entityId}`,
      })),
    };
  },

  async updateWorkOrder(
    session: RequestSession,
    workOrderId: string,
    input: UpdateWorkOrderInput,
  ) {
    const existing = await db.fieldServiceWorkOrder.findFirst({
      where: { id: workOrderId, tenantId: session.tenant.id },
    });

    if (!existing) {
      throw new Error("Work order not found.");
    }

    const updated = await db.fieldServiceWorkOrder.update({
      where: { id: existing.id },
      data: {
        status: input.status,
        assignedTo: input.assignedTo,
        scheduledFor: input.scheduledFor
          ? new Date(input.scheduledFor)
          : existing.scheduledFor,
        notes: input.notes,
        partsJson:
          input.partsUsed !== undefined
            ? normalizePartsUsed(input.partsUsed)
            : existing.partsJson,
        issueSummary:
          input.technicianSummary && input.technicianSummary.trim().length
            ? `${existing.issueSummary}\n\nTechnician update: ${input.technicianSummary.trim()}`
            : existing.issueSummary,
      },
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "field_service.work_order.update",
        entityType: "field_service_work_order",
        entityId: updated.id,
        payload: JSON.stringify({
          ...input,
          partsUsed: input.partsUsed
            ? normalizePartsUsed(input.partsUsed)
            : undefined,
        }),
      },
    });

    return {
      ...updated,
      partsUsed: parsePartsJson(updated.partsJson),
    };
  },

  async sendCustomerUpdate(
    session: RequestSession,
    workOrderId: string,
    input: SendWorkOrderUpdateInput,
  ) {
    const workOrder = await db.fieldServiceWorkOrder.findFirst({
      where: { id: workOrderId, tenantId: session.tenant.id },
    });

    if (!workOrder) {
      throw new Error("Work order not found.");
    }

    if (!workOrder.customerEmail) {
      throw new Error("Add a customer email before sending updates.");
    }

    if (!workOrder.publicToken) {
      throw new Error(
        "This work order does not have a public tracking link yet.",
      );
    }

    const publicUrl = getWorkOrderPublicUrl(workOrder.publicToken);
    const body =
      input.body?.trim() ||
      [
        `Your StepUp field service request ${workOrder.workOrderNo} is currently ${workOrder.status}.`,
        workOrder.assignedTo
          ? `Assigned technician: ${workOrder.assignedTo}.`
          : null,
        workOrder.scheduledFor
          ? `Scheduled visit: ${new Date(workOrder.scheduledFor).toLocaleString("en-IN")}.`
          : null,
        `Track the latest status here: ${publicUrl}`,
      ]
        .filter(Boolean)
        .join(" ");

    const delivery = await sendFieldServiceEmail({
      to: workOrder.customerEmail,
      subject: `StepUp field service update: ${workOrder.workOrderNo}`,
      text: [
        `Hi ${workOrder.customerName},`,
        "",
        body,
        "",
        `Issue: ${workOrder.issueSummary}`,
        `Service location: ${workOrder.siteAddress}`,
      ].join("\n"),
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "field_service.work_order.send_update",
        entityType: "field_service_work_order",
        entityId: workOrder.id,
        payload: JSON.stringify({
          mode: delivery.mode,
          customerEmail: workOrder.customerEmail,
          publicUrl,
        }),
      },
    });

    return {
      workOrderId: workOrder.id,
      sent: delivery.sent,
      mode: delivery.mode,
      recipient: workOrder.customerEmail,
      publicUrl,
    };
  },

  async createCheckpoint(
    session: RequestSession,
    workOrderId: string,
    input: CreateWorkOrderCheckpointInput,
  ) {
    const workOrder = await db.fieldServiceWorkOrder.findFirst({
      where: { id: workOrderId, tenantId: session.tenant.id },
    });

    if (!workOrder) {
      throw new Error("Work order not found.");
    }

    const nextStatus = checkpointStatus(input.checkpoint);
    const updated =
      workOrder.status === nextStatus
        ? workOrder
        : await db.fieldServiceWorkOrder.update({
            where: { id: workOrder.id },
            data: {
              status: nextStatus,
            },
          });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "field_service.work_order.checkpoint",
        entityType: "field_service_work_order",
        entityId: workOrder.id,
        payload: JSON.stringify({
          checkpoint: input.checkpoint,
          note: input.note ?? null,
          etaMinutes: input.etaMinutes ?? null,
          status: updated.status,
          assignedTo: updated.assignedTo,
        }),
      },
    });

    return {
      workOrderId: workOrder.id,
      checkpoint: input.checkpoint,
      status: updated.status,
    };
  },

  async completeWorkOrder(
    session: RequestSession,
    workOrderId: string,
    input: CompleteWorkOrderInput,
  ) {
    const workOrder = await db.fieldServiceWorkOrder.findFirst({
      where: { id: workOrderId, tenantId: session.tenant.id },
    });

    if (!workOrder) {
      throw new Error("Work order not found.");
    }

    const updated = await db.fieldServiceWorkOrder.update({
      where: { id: workOrder.id },
      data: {
        status: "DONE",
        notes: [
          workOrder.notes?.trim() || null,
          `Completion summary: ${input.summary.trim()}`,
          input.followUpRequired && input.followUpNotes?.trim()
            ? `Follow-up: ${input.followUpNotes.trim()}`
            : null,
        ]
          .filter(Boolean)
          .join("\n\n"),
      },
    });

    await prisma.auditLog.createMany({
      data: [
        {
          tenantId: session.tenant.id,
          actorId: session.user.id,
          action: "field_service.work_order.checkpoint",
          entityType: "field_service_work_order",
          entityId: updated.id,
          payload: JSON.stringify({
            checkpoint: "COMPLETED",
            note: input.summary.trim(),
            etaMinutes: null,
            status: updated.status,
            assignedTo: updated.assignedTo,
          }),
        },
        {
          tenantId: session.tenant.id,
          actorId: session.user.id,
          action: "field_service.work_order.completion_proof",
          entityType: "field_service_work_order",
          entityId: updated.id,
          payload: JSON.stringify({
            summary: input.summary.trim(),
            resolutionCode: input.resolutionCode,
            proofLinks: input.proofLinks ?? [],
            customerConfirmed: input.customerConfirmed,
            followUpRequired: input.followUpRequired,
            followUpNotes: input.followUpNotes?.trim() || null,
            customerSignatureName: input.customerSignatureName?.trim() || null,
          }),
        },
      ],
    });

    return {
      workOrderId: updated.id,
      status: updated.status,
      completionRecorded: true,
    };
  },

  async submitPublicWorkOrderNote(
    workOrderToken: string,
    input: SubmitPublicWorkOrderNoteInput,
  ) {
    const workOrder = await db.fieldServiceWorkOrder.findFirst({
      where: { publicToken: workOrderToken },
    });

    if (!workOrder) {
      throw new Error("Work order not found.");
    }

    await prisma.auditLog.create({
      data: {
        tenantId: workOrder.tenantId,
        actorId: null,
        action: "field_service.work_order.public_note",
        entityType: "field_service_work_order",
        entityId: workOrder.id,
        payload: JSON.stringify({
          customerName: input.customerName ?? workOrder.customerName,
          customerEmail: input.customerEmail ?? workOrder.customerEmail ?? null,
          body: input.body,
        }),
      },
    });

    return {
      ok: true,
      submittedAt: new Date().toISOString(),
    };
  },

  async confirmPublicWorkOrder(
    workOrderToken: string,
    input: ConfirmPublicWorkOrderInput,
  ) {
    const workOrder = await db.fieldServiceWorkOrder.findFirst({
      where: { publicToken: workOrderToken },
    });

    if (!workOrder) {
      throw new Error("Work order not found.");
    }

    await prisma.auditLog.create({
      data: {
        tenantId: workOrder.tenantId,
        actorId: null,
        action: "field_service.work_order.customer_confirmation",
        entityType: "field_service_work_order",
        entityId: workOrder.id,
        payload: JSON.stringify({
          customerName: input.customerName ?? workOrder.customerName,
          customerEmail: input.customerEmail ?? workOrder.customerEmail ?? null,
          satisfied: input.satisfied,
          note: input.note?.trim() || null,
        }),
      },
    });

    return {
      ok: true,
      confirmedAt: new Date().toISOString(),
    };
  },

  async getRoutePlan(session: RequestSession) {
    const items = await db.fieldServiceWorkOrder.findMany({
      where: {
        tenantId: session.tenant.id,
        status: { in: ["OPEN", "DISPATCHED", "IN_PROGRESS"] },
      },
      orderBy: [
        { assignedTo: "asc" },
        { scheduledFor: "asc" },
        { priority: "desc" },
      ],
    });

    const grouped = new Map<
      string,
      Array<{
        id: string;
        workOrderNo: string;
        customerName: string;
        siteAddress: string;
        priority: string;
        status: string;
        scheduledFor: Date | null;
      }>
    >();

    items.forEach((item: any) => {
      const key = item.assignedTo || "Unassigned";
      const bucket = grouped.get(key) ?? [];
      bucket.push({
        id: item.id,
        workOrderNo: item.workOrderNo,
        customerName: item.customerName,
        siteAddress: item.siteAddress,
        priority: item.priority,
        status: item.status,
        scheduledFor: item.scheduledFor,
      });
      grouped.set(key, bucket);
    });

    const routes = Array.from(grouped.entries()).map(([technician, stops]) => {
      const normalizedStops = stops.slice().sort((left, right) => {
        const leftTime = left.scheduledFor
          ? left.scheduledFor.getTime()
          : Number.MAX_SAFE_INTEGER;
        const rightTime = right.scheduledFor
          ? right.scheduledFor.getTime()
          : Number.MAX_SAFE_INTEGER;
        return leftTime - rightTime;
      });

      const riskScore = normalizedStops.reduce((score, stop, index) => {
        const previous =
          index > 0 ? (normalizedStops[index - 1]?.scheduledFor ?? null) : null;
        const next = stop.scheduledFor ?? null;
        const gapRisk = scoreRouteStopGap(previous, next);
        const priorityRisk =
          stop.priority === "URGENT" ? 15 : stop.priority === "HIGH" ? 8 : 0;
        const unscheduledRisk = !stop.scheduledFor ? 12 : 0;
        return score + gapRisk + priorityRisk + unscheduledRisk;
      }, 0);

      return {
        technician,
        stopCount: normalizedStops.length,
        urgentStops: normalizedStops.filter(
          (stop) => stop.priority === "URGENT" || stop.priority === "HIGH",
        ).length,
        unscheduledStops: normalizedStops.filter((stop) => !stop.scheduledFor)
          .length,
        riskScore,
        recommendation: createRouteOptimizationTip({
          technician,
          stops: normalizedStops,
        }),
        stops: normalizedStops.map((stop, index) => ({
          ...stop,
          routePosition: index + 1,
        })),
      };
    });

    return {
      generatedAt: new Date().toISOString(),
      routes,
    };
  },

  async getWorkOrderTimeline(session: RequestSession, workOrderId: string) {
    const workOrder = await db.fieldServiceWorkOrder.findFirst({
      where: { id: workOrderId, tenantId: session.tenant.id },
    });

    if (!workOrder) {
      throw new Error("Work order not found.");
    }

    const linkedTicket = workOrder.linkedTicketId
      ? await db.deskTicket.findFirst({
          where: { id: workOrder.linkedTicketId, tenantId: session.tenant.id },
        })
      : null;

    const linkedConversation = linkedTicket?.linkedConversationId
      ? await db.liveChatConversation.findFirst({
          where: {
            id: linkedTicket.linkedConversationId,
            tenantId: session.tenant.id,
          },
        })
      : null;

    const auditLogs = await prisma.auditLog.findMany({
      where: {
        tenantId: session.tenant.id,
        OR: [
          { entityType: "field_service_work_order", entityId: workOrder.id },
          ...(linkedTicket
            ? [{ entityType: "desk_ticket", entityId: linkedTicket.id }]
            : []),
          ...(linkedConversation
            ? [
                {
                  entityType: "live_chat_conversation",
                  entityId: linkedConversation.id,
                },
              ]
            : []),
        ],
      },
      orderBy: [{ createdAt: "asc" }],
    });

    return {
      workOrder,
      partsUsed: parsePartsJson(workOrder.partsJson),
      linkedTicket: linkedTicket
        ? {
            id: linkedTicket.id,
            title: linkedTicket.title,
            status: linkedTicket.status,
          }
        : null,
      linkedConversation: linkedConversation
        ? {
            id: linkedConversation.id,
            visitorName: linkedConversation.visitorName,
            visitorEmail: linkedConversation.visitorEmail,
            status: linkedConversation.status,
          }
        : null,
      timeline: auditLogs.map((entry) => ({
        id: `audit-${entry.id}`,
        type: "audit",
        source: entry.entityType,
        createdAt: entry.createdAt,
        title: entry.action,
        description: entry.payload ?? `${entry.entityType}:${entry.entityId}`,
      })),
    };
  },
};
