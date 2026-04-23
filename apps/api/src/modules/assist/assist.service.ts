import { randomBytes } from "node:crypto";
import { prisma } from "../../lib/prisma";
import type { RequestSession } from "../../types/fastify";
import type {
  AssistOpsQueueQueryInput,
  AssistSessionLifecycleInput,
  CreateAssistArtifactInput,
  CreateAssistSessionInput,
  ExportAssistSessionsQueryInput,
  TransferAssistSessionInput,
  UpdateAssistSessionInput
} from "./assist.schema";

const db = prisma as any;

/* Missing Prisma models — add to schema.prisma before running migrations:
model AssistSessionArtifact {
  id              String   @id @default(cuid())
  tenantId        String
  assistSessionId String
  type            String
  content         String?
  metadataJson    Json?
  createdBy       String
  createdAt       DateTime @default(now())
  updatedAt       DateTime @updatedAt
  @@index([tenantId, assistSessionId])
}

model AssistSessionTransfer {
  id              String   @id @default(cuid())
  tenantId        String
  assistSessionId String
  fromUserId      String
  toUserId        String
  reason          String?
  createdAt       DateTime @default(now())
  @@index([tenantId, assistSessionId])
}
*/

function generateSessionCode() {
  return randomBytes(4).toString("hex").toUpperCase();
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

function hoursUntil(value: string | Date | null | undefined) {
  if (!value) return 0;
  return (new Date(value).getTime() - Date.now()) / (1000 * 60 * 60);
}

function hoursSince(value: string | Date | null | undefined) {
  if (!value) return 0;
  return Math.max(0, (Date.now() - new Date(value).getTime()) / (1000 * 60 * 60));
}

function getAssistReadiness(sessionItem: any) {
  const blockers: string[] = [];
  const warnings: string[] = [];

  if (sessionItem.status === "READY" && !sessionItem.notes?.trim()) {
    blockers.push("prep_notes_missing");
  }
  if (sessionItem.status === "IN_PROGRESS" && !sessionItem.startedAt) {
    blockers.push("start_timestamp_missing");
  }
  if (sessionItem.status === "REQUESTED" && sessionItem.scheduledFor && hoursUntil(sessionItem.scheduledFor) < -1) {
    warnings.push("scheduled_window_missed");
  }
  if (sessionItem.status === "IN_PROGRESS" && hoursSince(sessionItem.startedAt ?? sessionItem.updatedAt) > 4) {
    warnings.push("session_running_too_long");
  }
  if (sessionItem.status === "COMPLETED" && !sessionItem.endedAt) {
    warnings.push("completion_timestamp_missing");
  }

  return {
    isReady: blockers.length === 0,
    blockers,
    warnings
  };
}

type AssistOpsQueueItem = {
  sessionId: string;
  requesterName: string;
  deviceLabel: string;
  status: string;
  accessMode: string;
  blockerCount: number;
  warningCount: number;
  reasons: string[];
  priority: "critical" | "high" | "medium";
  scheduledFor: string | Date | null;
  updatedAt: string | Date;
};

export const assistService = {
  async exportData(session: RequestSession, query: ExportAssistSessionsQueryInput) {
    const payload = await this.listSessions(session);

    if (query.format === "json") {
      return {
        format: "json",
        generatedAt: new Date().toISOString(),
        data: payload
      };
    }

    const rows = payload.items.map((item: any) => ({
      sessionId: item.id,
      requesterName: item.requesterName,
      requesterEmail: item.requesterEmail,
      deviceLabel: item.deviceLabel,
      sessionCode: item.sessionCode,
      accessMode: item.accessMode,
      status: item.status,
      scheduledFor: item.scheduledFor ? new Date(item.scheduledFor).toISOString() : "",
      startedAt: item.startedAt ? new Date(item.startedAt).toISOString() : "",
      endedAt: item.endedAt ? new Date(item.endedAt).toISOString() : "",
      updatedAt: new Date(item.updatedAt).toISOString(),
      notes: item.notes ?? ""
    }));

    return {
      format: "csv",
      generatedAt: new Date().toISOString(),
      data: toCsv(rows)
    };
  },

  async listSessions(session: RequestSession, status?: string) {
    const items = await db.assistSession.findMany({
      where: {
        tenantId: session.tenant.id,
        ...(status ? { status } : {})
      },
      orderBy: [{ updatedAt: "desc" }]
    });

    return {
      items,
      meta: {
        total: items.length,
        active: items.filter((item: any) => ["READY", "IN_PROGRESS"].includes(item.status)).length
      }
    };
  },

  async getOpsQueue(session: RequestSession, input: AssistOpsQueueQueryInput) {
    const items = await db.assistSession.findMany({
      where: { tenantId: session.tenant.id },
      orderBy: [{ updatedAt: "desc" }]
    });

    const queueItems = items
      .map((item: any) => {
        const readiness = getAssistReadiness(item);
        const reasons = [...readiness.blockers, ...readiness.warnings];
        if (!reasons.length) {
          return null;
        }

        const priorityScore =
          readiness.blockers.length * 30 +
          (reasons.includes("scheduled_window_missed") ? 18 : 0) +
          (reasons.includes("session_running_too_long") ? 16 : 0);

        return {
          sessionId: item.id,
          requesterName: item.requesterName,
          deviceLabel: item.deviceLabel,
          status: item.status,
          accessMode: item.accessMode,
          blockerCount: readiness.blockers.length,
          warningCount: readiness.warnings.length,
          reasons,
          priority: (priorityScore >= 35 ? "critical" : priorityScore >= 18 ? "high" : "medium") as
            | "critical"
            | "high"
            | "medium",
          scheduledFor: item.scheduledFor,
          updatedAt: item.updatedAt
        };
      })
      .filter((item: AssistOpsQueueItem | null): item is AssistOpsQueueItem => Boolean(item))
      .slice(0, input.limit);

    return {
      totals: {
        items: queueItems.length,
        critical: queueItems.filter((item: AssistOpsQueueItem) => item.priority === "critical").length,
        high: queueItems.filter((item: AssistOpsQueueItem) => item.priority === "high").length,
        blockedSessions: queueItems.filter((item: AssistOpsQueueItem) => item.blockerCount > 0).length,
        overdueSessions: queueItems.filter((item: AssistOpsQueueItem) => item.reasons.includes("scheduled_window_missed")).length
      },
      items: queueItems
    };
  },

  async createSession(session: RequestSession, input: CreateAssistSessionInput) {
    const created = await db.assistSession.create({
      data: {
        tenantId: session.tenant.id,
        requesterName: input.requesterName,
        requesterEmail: input.requesterEmail,
        deviceLabel: input.deviceLabel,
        sessionCode: generateSessionCode(),
        accessMode: input.accessMode,
        notes: input.notes,
        scheduledFor: input.scheduledFor ? new Date(input.scheduledFor) : null,
        createdBy: session.user.id,
        updatedBy: session.user.id
      }
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "assist.session.create",
        entityType: "assist_session",
        entityId: created.id,
        payload: JSON.stringify({
          requesterEmail: created.requesterEmail,
          accessMode: created.accessMode,
          sessionCode: created.sessionCode
        })
      }
    });

    return created;
  },

  async updateSession(session: RequestSession, sessionId: string, input: UpdateAssistSessionInput) {
    const existing = await db.assistSession.findFirst({
      where: {
        id: sessionId,
        tenantId: session.tenant.id
      }
    });

    if (!existing) {
      throw new Error("Assist session not found.");
    }

    const nextStatus = input.status ?? existing.status;
    const nextScheduledFor =
      input.scheduledFor === null
        ? null
        : input.scheduledFor
          ? new Date(input.scheduledFor)
          : existing.scheduledFor;
    const readiness = getAssistReadiness({
      ...existing,
      status: nextStatus,
      notes: input.notes ?? existing.notes,
      scheduledFor: nextScheduledFor
    });
    if ((nextStatus === "READY" || nextStatus === "IN_PROGRESS") && readiness.blockers.length) {
      throw new Error(`Assist session is not ready for ${nextStatus.toLowerCase()}: ${readiness.blockers.join(", ")}`);
    }

    const updated = await db.assistSession.update({
      where: { id: existing.id },
      data: {
        status: nextStatus,
        notes: input.notes ?? existing.notes,
        scheduledFor: nextScheduledFor,
        startedAt:
          nextStatus === "IN_PROGRESS" && !existing.startedAt ? new Date() : existing.startedAt,
        endedAt:
          nextStatus === "COMPLETED" || nextStatus === "CANCELLED" ? new Date() : existing.endedAt,
        updatedBy: session.user.id
      }
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "assist.session.update",
        entityType: "assist_session",
        entityId: updated.id,
        payload: JSON.stringify({
          status: updated.status,
          accessMode: updated.accessMode
        })
      }
    });

    return updated;
  },

  async getReadiness(session: RequestSession, sessionId: string) {
    const existing = await db.assistSession.findFirst({
      where: {
        id: sessionId,
        tenantId: session.tenant.id
      }
    });

    if (!existing) {
      throw new Error("Assist session not found.");
    }

    const readiness = getAssistReadiness(existing);

    return {
      sessionId: existing.id,
      requesterName: existing.requesterName,
      status: existing.status,
      accessMode: existing.accessMode,
      isReady: readiness.isReady,
      blockers: readiness.blockers,
      warnings: readiness.warnings,
      scheduledInHours: existing.scheduledFor ? Number(hoursUntil(existing.scheduledFor).toFixed(2)) : null,
      updatedHoursAgo: Number(hoursSince(existing.updatedAt).toFixed(2))
    };
  },

  // Session artifacts
  async createArtifact(session: RequestSession, sessionId: string, input: CreateAssistArtifactInput) {
    const existing = await db.assistSession.findFirst({
      where: { id: sessionId, tenantId: session.tenant.id }
    });
    if (!existing) throw new Error("Assist session not found.");

    const artifact = await db.assistSessionArtifact.create({
      data: {
        tenantId: session.tenant.id,
        assistSessionId: existing.id,
        type: input.type,
        content: input.content,
        metadataJson: input.metadataJson ?? {},
        createdBy: session.user.id
      }
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "assist.artifact.create",
        entityType: "assist_session_artifact",
        entityId: artifact.id,
        payload: JSON.stringify({ sessionId, type: input.type })
      }
    });

    return artifact;
  },

  async listArtifacts(session: RequestSession, sessionId: string) {
    const existing = await db.assistSession.findFirst({
      where: { id: sessionId, tenantId: session.tenant.id }
    });
    if (!existing) throw new Error("Assist session not found.");

    return db.assistSessionArtifact.findMany({
      where: { tenantId: session.tenant.id, assistSessionId: sessionId },
      orderBy: { createdAt: "desc" }
    });
  },

  async getTranscript(session: RequestSession, sessionId: string) {
    const existing = await db.assistSession.findFirst({
      where: { id: sessionId, tenantId: session.tenant.id }
    });
    if (!existing) throw new Error("Assist session not found.");

    const artifacts = await db.assistSessionArtifact.findMany({
      where: { tenantId: session.tenant.id, assistSessionId: sessionId, type: "LOG" },
      orderBy: { createdAt: "asc" }
    });

    return {
      sessionId: existing.id,
      requesterName: existing.requesterName,
      deviceLabel: existing.deviceLabel,
      status: existing.status,
      entries: artifacts.map((a: any) => ({
        timestamp: a.createdAt.toISOString(),
        content: a.content,
        metadata: a.metadataJson
      }))
    };
  },

  // Lifecycle
  async lifecycle(session: RequestSession, sessionId: string, input: AssistSessionLifecycleInput) {
    const existing = await db.assistSession.findFirst({
      where: { id: sessionId, tenantId: session.tenant.id }
    });
    if (!existing) throw new Error("Assist session not found.");

    let nextStatus = existing.status;
    let startedAt = existing.startedAt;
    let endedAt = existing.endedAt;

    switch (input.action) {
      case "start":
        nextStatus = "IN_PROGRESS";
        if (!startedAt) startedAt = new Date();
        break;
      case "pause":
        if (existing.status !== "IN_PROGRESS") throw new Error("Only in-progress sessions can be paused.");
        nextStatus = "READY";
        break;
      case "resume":
        if (existing.status !== "READY") throw new Error("Only ready sessions can be resumed.");
        nextStatus = "IN_PROGRESS";
        break;
      case "end":
        nextStatus = "COMPLETED";
        endedAt = new Date();
        break;
    }

    const updated = await db.assistSession.update({
      where: { id: existing.id },
      data: { status: nextStatus, startedAt, endedAt, updatedBy: session.user.id }
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: `assist.session.${input.action}`,
        entityType: "assist_session",
        entityId: updated.id,
        payload: JSON.stringify({ reason: input.reason, status: nextStatus })
      }
    });

    return updated;
  },

  async transferSession(session: RequestSession, sessionId: string, input: TransferAssistSessionInput) {
    const existing = await db.assistSession.findFirst({
      where: { id: sessionId, tenantId: session.tenant.id }
    });
    if (!existing) throw new Error("Assist session not found.");

    const transfer = await db.assistSessionTransfer.create({
      data: {
        tenantId: session.tenant.id,
        assistSessionId: existing.id,
        fromUserId: session.user.id,
        toUserId: input.toUserId,
        reason: input.reason
      }
    });

    const updated = await db.assistSession.update({
      where: { id: existing.id },
      data: { updatedBy: input.toUserId }
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "assist.session.transfer",
        entityType: "assist_session",
        entityId: updated.id,
        payload: JSON.stringify({ fromUserId: session.user.id, toUserId: input.toUserId, reason: input.reason })
      }
    });

    return { transfer, updated };
  }
};
