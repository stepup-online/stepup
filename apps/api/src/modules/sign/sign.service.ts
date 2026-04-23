import { prisma } from "../../lib/prisma";
import type { RequestSession } from "../../types/fastify";
import type {
  CreateSignRequestInput,
  SignSuiteExportQueryInput,
  SignRecipientInput,
  SignReminderInput,
  UpdateSignRequestStatusInput
} from "./sign.schema";

const db = prisma;

function parseAuditPayload(payload: string | null) {
  if (!payload) return null;
  try {
    return JSON.parse(payload) as Record<string, unknown>;
  } catch {
    return { raw: payload };
  }
}

function formatTimelineAction(action: string) {
  if (action === "sign.request.create") return "Request created";
  if (action === "sign.request.update") return "Request status updated";
  if (action === "sign.recipient.update") return "Recipient signed flow updated";
  if (action === "sign.reminder.send") return "Reminder sent";
  return action;
}

function buildSignTxtExport(request: any, timeline: any) {
  return [
    `Request: ${request.title}`,
    `Document: ${request.documentName}`,
    `Status: ${request.status}`,
    request.expiresAt ? `Expires: ${new Date(request.expiresAt).toISOString()}` : "Expires: None",
    "",
    "Recipients",
    ...request.recipients.map((recipient: any) => `- ${recipient.name} <${recipient.email}> | ${recipient.status}`),
    "",
    "Timeline",
    ...timeline.entries.map((entry: any) => `- ${entry.createdAt} | ${entry.label} | ${entry.actor?.fullName ?? "System"}`)
  ].join("\n");
}

function toCsvValue(value: unknown) {
  const text = value === null || value === undefined ? "" : String(value);
  return `"${text.replaceAll('"', '""')}"`;
}

export const signService = {
  async listRequests(session: RequestSession) {
    return db.signRequest.findMany({
      where: { tenantId: session.tenant.id },
      include: { recipients: true },
      orderBy: { updatedAt: "desc" }
    });
  },

  async getRequest(session: RequestSession, id: string) {
    const request = await db.signRequest.findFirst({
      where: { id, tenantId: session.tenant.id },
      include: { recipients: true }
    });
    if (!request) throw new Error("Sign request not found.");
    return request;
  },

  async getReport(session: RequestSession, id: string) {
    const request = await this.getRequest(session, id);
    const timeline = await this.getTimeline(session, id);
    return {
      request: {
        id: request.id,
        title: request.title,
        documentName: request.documentName,
        status: request.status,
        expiresAt: request.expiresAt
      },
      totals: {
        recipients: request.recipients.length,
        signed: request.recipients.filter((item: any) => item.status === "SIGNED").length,
        declined: request.recipients.filter((item: any) => item.status === "DECLINED").length,
        pending: request.recipients.filter((item: any) => item.status === "PENDING").length,
        reminders: timeline.summary.reminderCount
      },
      nextPendingRecipient: request.recipients.find((item: any) => item.status === "PENDING") ?? null,
      latestTimelineEntry: timeline.entries[timeline.entries.length - 1] ?? null
    };
  },
  async getSuiteReport(session: RequestSession) {
    const requests = await this.listRequests(session);
    const totals = {
      requests: requests.length,
      draft: requests.filter((item: any) => item.status === "DRAFT").length,
      sent: requests.filter((item: any) => item.status === "SENT").length,
      signed: requests.filter((item: any) => item.status === "SIGNED").length,
      expired: requests.filter((item: any) => item.status === "EXPIRED").length,
      cancelled: requests.filter((item: any) => item.status === "CANCELLED").length,
      recipients: requests.reduce((sum: number, item: any) => sum + item.recipients.length, 0),
      pendingRecipients: requests.reduce((sum: number, item: any) => sum + item.recipients.filter((recipient: any) => recipient.status === "PENDING").length, 0)
    };

    const recentRequests = requests.slice(0, 8).map((request: any) => ({
      id: request.id,
      title: request.title,
      documentName: request.documentName,
      status: request.status,
      expiresAt: request.expiresAt,
      recipientCount: request.recipients.length,
      signedCount: request.recipients.filter((recipient: any) => recipient.status === "SIGNED").length
    }));

    return {
      totals,
      recentRequests,
      nextExpiring: requests
        .filter((request: any) => request.expiresAt)
        .sort((left: any, right: any) => new Date(left.expiresAt).getTime() - new Date(right.expiresAt).getTime())
        .slice(0, 8)
    };
  },

  async createRequest(session: RequestSession, input: CreateSignRequestInput) {
    const created = await db.signRequest.create({
      data: {
        tenantId: session.tenant.id,
        createdBy: session.user.id,
        title: input.title,
        documentName: input.documentName,
        documentUrl: input.documentUrl,
        message: input.message,
        expiresAt: input.expiresAt ? new Date(input.expiresAt) : undefined,
        recipients: {
          create: input.recipients.map((recipient) => ({
            tenantId: session.tenant.id,
            ...recipient
          }))
        }
      },
      include: { recipients: true }
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "sign.request.create",
        entityType: "sign_request",
        entityId: created.id,
        payload: JSON.stringify({
          title: created.title,
          documentName: created.documentName,
          recipients: created.recipients.length
        })
      }
    });

    return created;
  },

  async duplicateRequest(session: RequestSession, id: string) {
    const existing = await db.signRequest.findFirst({
      where: { id, tenantId: session.tenant.id },
      include: { recipients: true }
    });
    if (!existing) throw new Error("Sign request not found.");

    const created = await db.signRequest.create({
      data: {
        tenantId: session.tenant.id,
        createdBy: session.user.id,
        title: `${existing.title} Copy`,
        documentName: existing.documentName,
        documentUrl: existing.documentUrl,
        message: existing.message,
        expiresAt: existing.expiresAt,
        status: "DRAFT",
        recipients: {
          create: existing.recipients.map((recipient: any) => ({
            tenantId: session.tenant.id,
            name: recipient.name,
            email: recipient.email
          }))
        }
      },
      include: { recipients: true }
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "sign.request.duplicate",
        entityType: "sign_request",
        entityId: created.id,
        payload: JSON.stringify({ sourceId: existing.id })
      }
    });

    return created;
  },

  async exportRequest(session: RequestSession, id: string, format: "json" | "txt") {
    const request = await this.getRequest(session, id);
    const timeline = await this.getTimeline(session, id);

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "sign.request.export",
        entityType: "sign_request",
        entityId: request.id,
        payload: JSON.stringify({ format })
      }
    });

    if (format === "json") {
      return JSON.stringify(
        {
          exportedAt: new Date().toISOString(),
          request,
          timeline
        },
        null,
        2
      );
    }

    return buildSignTxtExport(request, timeline);
  },
  async exportData(session: RequestSession, input: SignSuiteExportQueryInput) {
    const [requests, report] = await Promise.all([this.listRequests(session), this.getSuiteReport(session)]);
    const generatedAt = new Date().toISOString();
    const rows = requests.map((request: any) => ({
      title: request.title,
      documentName: request.documentName,
      status: request.status,
      expiresAt: request.expiresAt ?? "",
      recipientCount: request.recipients.length,
      signedCount: request.recipients.filter((recipient: any) => recipient.status === "SIGNED").length,
      pendingCount: request.recipients.filter((recipient: any) => recipient.status === "PENDING").length,
      declinedCount: request.recipients.filter((recipient: any) => recipient.status === "DECLINED").length
    }));

    const summary = {
      generatedAt,
      tenantId: session.tenant.id,
      totals: report.totals
    };

    if (input.format === "json") {
      return {
        format: "json" as const,
        filename: `sign-suite-${generatedAt.slice(0, 10)}.json`,
        content: JSON.stringify(
          {
            summary,
            report,
            requests: rows
          },
          null,
          2
        ),
        summary
      };
    }

    return {
      format: "csv" as const,
      filename: `sign-suite-${generatedAt.slice(0, 10)}.csv`,
      content: [
        ["Title", "Document", "Status", "Expires", "Recipients", "Signed", "Pending", "Declined"].join(","),
        ...rows.map((row) =>
          [
            toCsvValue(row.title),
            toCsvValue(row.documentName),
            toCsvValue(row.status),
            toCsvValue(row.expiresAt),
            toCsvValue(row.recipientCount),
            toCsvValue(row.signedCount),
            toCsvValue(row.pendingCount),
            toCsvValue(row.declinedCount)
          ].join(",")
        )
      ].join("\n"),
      summary
    };
  },

  async updateRequestStatus(session: RequestSession, id: string, input: UpdateSignRequestStatusInput) {
    const existing = await db.signRequest.findFirst({ where: { id, tenantId: session.tenant.id } });
    if (!existing) throw new Error("Sign request not found.");

    const updated = await db.signRequest.update({ where: { id: existing.id }, data: { status: input.status } });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "sign.request.update",
        entityType: "sign_request",
        entityId: updated.id,
        payload: JSON.stringify({ status: input.status })
      }
    });

    return updated;
  },

  async signRecipient(
    session: RequestSession,
    requestId: string,
    recipientId: string,
    input: SignRecipientInput,
    signerIp?: string
  ) {
    const existing = await db.signRequest.findFirst({
      where: { id: requestId, tenantId: session.tenant.id },
      include: { recipients: true }
    });
    if (!existing) throw new Error("Sign request not found.");

    const recipient = existing.recipients.find((item: any) => item.id === recipientId);
    if (!recipient) throw new Error("Sign recipient not found.");

    const updatedRecipient = await db.signRecipient.update({
      where: { id: recipient.id },
      data: {
        status: input.status,
        signedAt: input.status === "SIGNED" ? new Date() : recipient.signedAt,
        signatureData: input.signatureData ?? recipient.signatureData,
        signerIp: signerIp ?? recipient.signerIp
      }
    });

    const refreshedRecipients = existing.recipients.map((item: any) =>
      item.id === updatedRecipient.id ? { ...item, ...updatedRecipient } : item
    );
    const allSigned = refreshedRecipients.every((item: any) => item.status === "SIGNED");
    const anyAction = refreshedRecipients.some((item: any) => item.status !== "PENDING");

    const request = await db.signRequest.update({
      where: { id: existing.id },
      data: {
        status: allSigned ? "SIGNED" : anyAction ? "SENT" : existing.status
      },
      include: { recipients: true }
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "sign.recipient.update",
        entityType: "sign_recipient",
        entityId: updatedRecipient.id,
        payload: JSON.stringify({
          requestId,
          status: updatedRecipient.status,
          signerIp: updatedRecipient.signerIp
        })
      }
    });

    return request;
  },

  async sendReminder(session: RequestSession, requestId: string, input: SignReminderInput) {
    const request = await db.signRequest.findFirst({
      where: { id: requestId, tenantId: session.tenant.id },
      include: { recipients: true }
    });

    if (!request) {
      throw new Error("Sign request not found.");
    }

    const recipient =
      input.recipientId
        ? request.recipients.find((item: any) => item.id === input.recipientId)
        : request.recipients.find((item: any) => item.status === "PENDING") ?? request.recipients[0];

    if (!recipient) {
      throw new Error("Sign recipient not found.");
    }

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "sign.reminder.send",
        entityType: "sign_recipient",
        entityId: recipient.id,
        payload: JSON.stringify({
          requestId: request.id,
          recipientId: recipient.id,
          recipientEmail: recipient.email,
          note: input.note ?? null,
          status: recipient.status,
          dueAt: request.expiresAt ? request.expiresAt.toISOString() : null
        })
      }
    });

    return {
      requestId: request.id,
      recipientId: recipient.id,
      recipientEmail: recipient.email,
      note: input.note ?? null,
      queuedAt: new Date().toISOString()
    };
  },

  async getTimeline(session: RequestSession, requestId: string) {
    const request = await db.signRequest.findFirst({
      where: { id: requestId, tenantId: session.tenant.id },
      include: { recipients: true }
    });

    if (!request) {
      throw new Error("Sign request not found.");
    }

    const recipientIds = request.recipients.map((recipient: any) => recipient.id);
    const logs = await db.auditLog.findMany({
      where: {
        tenantId: session.tenant.id,
        OR: [
          { entityType: "sign_request", entityId: request.id },
          ...(recipientIds.length
            ? [{ entityType: "sign_recipient", entityId: { in: recipientIds } }]
            : [])
        ]
      },
      orderBy: { createdAt: "asc" },
      select: {
        id: true,
        action: true,
        entityType: true,
        entityId: true,
        payload: true,
        createdAt: true,
        actor: {
          select: {
            id: true,
            fullName: true,
            email: true
          }
        }
      }
    });

    const reminderLogs = logs.filter((item) => item.action === "sign.reminder.send");
    const pendingRecipients = request.recipients.filter((recipient: any) => recipient.status === "PENDING");
    const nextReminderAt =
      request.expiresAt && pendingRecipients.length ? request.expiresAt.toISOString() : null;

    return {
      request: {
        id: request.id,
        title: request.title,
        status: request.status,
        expiresAt: request.expiresAt ? request.expiresAt.toISOString() : null
      },
      summary: {
        recipientCount: request.recipients.length,
        signedCount: request.recipients.filter((recipient: any) => recipient.status === "SIGNED").length,
        pendingCount: pendingRecipients.length,
        reminderCount: reminderLogs.length,
        nextReminderAt
      },
      entries: logs.map((entry) => ({
        id: entry.id,
        action: entry.action,
        label: formatTimelineAction(entry.action),
        entityType: entry.entityType,
        entityId: entry.entityId,
        payload: parseAuditPayload(entry.payload),
        createdAt: entry.createdAt.toISOString(),
        actor: entry.actor
      }))
    };
  }
};
