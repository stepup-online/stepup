import { prisma } from "../../lib/prisma";
import { UserRole } from "@prisma/client";
import type { RequestSession } from "../../types/fastify";
import { atmaIngestService } from "../atma/atma-ingest.service";
import type {
  CreateTimesheetEntryInput,
  CreateTimesheetPeriodInput,
  ExportTimesheetQueryInput,
  ListTimesheetQueryInput,
  QueueTimesheetReminderInput,
  SyncTimesheetPeriodInput,
  UpdateTimesheetPeriodStatusInput,
  UpdateTimesheetStatusInput,
} from "./timesheets.schema";

const db = prisma as any;

export function getWeekStartKey(value: string | Date) {
  const date = new Date(value);
  const start = new Date(date);
  const day = start.getUTCDay();
  const diff = start.getUTCDate() - day + (day === 0 ? -6 : 1);
  start.setUTCDate(diff);
  start.setUTCHours(0, 0, 0, 0);
  return start.toISOString().slice(0, 10);
}

export function getPeriodRange(key: string) {
  const start = new Date(`${key}T00:00:00.000Z`);
  if (Number.isNaN(start.getTime())) {
    return null;
  }

  const end = new Date(start);
  end.setUTCDate(end.getUTCDate() + 6);
  return {
    startDate: start,
    endDate: end,
  };
}

function getPeriodLabel(startDate: string, endDate: string) {
  return `${startDate} to ${endDate}`;
}

async function resolveScopedUserIds(
  session: RequestSession,
  filters?: Pick<ListTimesheetQueryInput, "scope" | "userId">,
) {
  const scope = filters?.scope ?? "self";

  if (scope === "self") {
    return [session.user.id];
  }

  if (scope === "team") {
    const teamUsers = await db.user.findMany({
      where: {
        tenantId: session.tenant.id,
        managerId: session.user.id,
        isActive: true,
      },
      select: {
        id: true,
      },
    });

    const userIds = teamUsers.map((user: { id: string }) => user.id);
    return filters?.userId
      ? userIds.filter((userId: string) => userId === filters.userId)
      : userIds;
  }

  const allUsers = await db.user.findMany({
    where: {
      tenantId: session.tenant.id,
      ...(filters?.userId ? { id: filters.userId } : {}),
    },
    select: {
      id: true,
    },
  });

  return allUsers.map((user: { id: string }) => user.id);
}

function isPrivilegedReviewer(session: RequestSession) {
  return (
    session.user.role === UserRole.OWNER || session.user.role === UserRole.ADMIN
  );
}

function canReviewEntry(session: RequestSession, entry: any) {
  if (isPrivilegedReviewer(session)) {
    return true;
  }

  return entry.user?.managerId === session.user.id;
}

function canSubmitEntry(session: RequestSession, entry: any) {
  return entry.userId === session.user.id && entry.status !== "APPROVED";
}

export function buildPeriodWorkflow(
  period: any,
  entryCount: number,
  blockedEntries: number,
) {
  const locked = period.status === "LOCKED";
  return {
    locked,
    canLock: period.status === "OPEN" && blockedEntries === 0,
    canUnlock: locked,
    canQueueReminder:
      period.reminderState !== "QUEUED" && period.reminderState !== "SENT",
    canSyncPayroll:
      locked &&
      period.payrollSyncState !== "SYNCED" &&
      entryCount > 0 &&
      blockedEntries === 0,
    canSyncProjectBilling:
      locked &&
      period.projectBillingSyncState !== "SYNCED" &&
      entryCount > 0 &&
      blockedEntries === 0,
    blocker: locked
      ? "This timesheet period is locked."
      : blockedEntries > 0
        ? "Some entries in this period are still waiting on approval."
        : null,
  };
}

function buildEntryWorkflowState(session: RequestSession, entry: any) {
  const reviewAllowed = canReviewEntry(session, entry);
  const submitAllowed = canSubmitEntry(session, entry);
  const periodLocked = entry.period?.status === "LOCKED";

  return {
    locked: entry.status === "APPROVED" || periodLocked,
    canSubmit: submitAllowed && entry.status !== "SUBMITTED" && !periodLocked,
    canApprove: reviewAllowed && entry.status === "SUBMITTED" && !periodLocked,
    canReject: reviewAllowed && entry.status === "SUBMITTED" && !periodLocked,
    reviewOwner: reviewAllowed
      ? isPrivilegedReviewer(session)
        ? "admin"
        : "manager"
      : "self",
    blocker: periodLocked
      ? "This period is locked for payroll and billing sync."
      : entry.status === "APPROVED"
        ? "Approved timesheets are locked for further workflow changes."
        : entry.status === "SUBMITTED" && !reviewAllowed
          ? "Awaiting manager or admin review."
          : null,
  };
}

function buildTeamSummary(items: any[]) {
  const acc = new Map<
    string,
    {
      userId: string;
      fullName: string;
      totalHours: number;
      billableHours: number;
      entries: number;
      approved: number;
      submitted: number;
      rejected: number;
    }
  >();

  for (const item of items) {
    const key = item.userId;
    const current = acc.get(key) ?? {
      userId: key,
      fullName: item.user?.fullName ?? key,
      totalHours: 0,
      billableHours: 0,
      entries: 0,
      approved: 0,
      submitted: 0,
      rejected: 0,
    };

    current.entries += 1;
    current.totalHours += Number(item.hours ?? 0);
    current.billableHours += item.billable ? Number(item.hours ?? 0) : 0;
    current.approved += item.status === "APPROVED" ? 1 : 0;
    current.submitted += item.status === "SUBMITTED" ? 1 : 0;
    current.rejected += item.status === "REJECTED" ? 1 : 0;
    acc.set(key, current);
  }

  return Array.from(acc.values()).sort(
    (left, right) => right.totalHours - left.totalHours,
  );
}

function buildProjectSummary(items: any[]) {
  const acc = new Map<
    string,
    {
      projectId: string;
      name: string;
      slug: string;
      status: string;
      totalHours: number;
      billableHours: number;
      entries: number;
      approved: number;
      submitted: number;
    }
  >();

  for (const item of items) {
    if (!item.projectId) {
      continue;
    }

    const current = acc.get(item.projectId) ?? {
      projectId: item.projectId,
      name: item.project?.name ?? item.projectId,
      slug: item.project?.slug ?? "",
      status: item.project?.status ?? "UNKNOWN",
      totalHours: 0,
      billableHours: 0,
      entries: 0,
      approved: 0,
      submitted: 0,
    };

    current.entries += 1;
    current.totalHours += Number(item.hours ?? 0);
    current.billableHours += item.billable ? Number(item.hours ?? 0) : 0;
    current.approved += item.status === "APPROVED" ? 1 : 0;
    current.submitted += item.status === "SUBMITTED" ? 1 : 0;
    acc.set(item.projectId, current);
  }

  return Array.from(acc.values()).sort(
    (left, right) => right.totalHours - left.totalHours,
  );
}

async function enrichEntries(tenantId: string, items: any[]) {
  const userIds = Array.from(
    new Set(items.map((item) => item.userId).filter(Boolean)),
  );
  const approverIds = Array.from(
    new Set(items.map((item) => item.approvedBy).filter(Boolean)),
  );
  const users = [...userIds, ...approverIds].length
    ? await db.user.findMany({
        where: {
          tenantId,
          id: {
            in: [...userIds, ...approverIds],
          },
        },
        select: {
          id: true,
          fullName: true,
          email: true,
          managerId: true,
        },
      })
    : [];
  const userById = new Map(users.map((user: any) => [user.id, user]));
  const projectIds = Array.from(
    new Set(items.map((item) => item.projectId).filter(Boolean)),
  );
  const projects = projectIds.length
    ? await db.project.findMany({
        where: {
          tenantId,
          id: { in: projectIds },
        },
        select: {
          id: true,
          name: true,
          slug: true,
          status: true,
        },
      })
    : [];
  const projectById = new Map(
    projects.map((project: any) => [project.id, project]),
  );
  const periodKeys = Array.from(
    new Set(items.map((item) => item.periodKey).filter(Boolean)),
  );
  const periods = periodKeys.length
    ? await db.timesheetPeriod.findMany({
        where: {
          tenantId,
          key: { in: periodKeys },
        },
      })
    : [];
  const periodByKey = new Map(
    periods.map((period: any) => [period.key, period]),
  );

  return items.map((item) => ({
    ...item,
    user: userById.get(item.userId) ?? null,
    approver: item.approvedBy ? (userById.get(item.approvedBy) ?? null) : null,
    project: item.projectId ? (projectById.get(item.projectId) ?? null) : null,
    period: item.periodKey ? (periodByKey.get(item.periodKey) ?? null) : null,
  }));
}

async function getPeriodOrThrow(session: RequestSession, periodId: string) {
  const period = await db.timesheetPeriod.findFirst({
    where: {
      id: periodId,
      tenantId: session.tenant.id,
    },
  });

  if (!period) {
    throw new Error("Timesheet period not found.");
  }

  return period;
}

async function summarizePeriodEntries(tenantId: string, periodKey: string) {
  const items = await db.timesheetEntry.findMany({
    where: {
      tenantId,
      periodKey,
    },
  });

  return {
    items,
    entryCount: items.length,
    blockedEntries: items.filter((item: any) => item.status !== "APPROVED")
      .length,
    submittedCount: items.filter((item: any) => item.status === "SUBMITTED")
      .length,
    approvedCount: items.filter((item: any) => item.status === "APPROVED")
      .length,
    totalHours: items.reduce(
      (sum: number, item: any) => sum + Number(item.hours ?? 0),
      0,
    ),
    billableHours: items
      .filter((item: any) => item.billable)
      .reduce((sum: number, item: any) => sum + Number(item.hours ?? 0), 0),
  };
}

export const timesheetsService = {
  async listEntries(
    session: RequestSession,
    filters?: ListTimesheetQueryInput,
  ) {
    const query = filters?.q?.trim();
    const scopedUserIds = await resolveScopedUserIds(session, filters);

    if (!scopedUserIds.length) {
      return {
        items: [],
        meta: {
          total: 0,
          totalHours: 0,
          billableHours: 0,
          submitted: 0,
          approved: 0,
          rejected: 0,
          weeklySummary: {},
          teamSummary: [],
          projectSummary: [],
        },
      };
    }

    const items = await db.timesheetEntry.findMany({
      where: {
        tenantId: session.tenant.id,
        userId: { in: scopedUserIds },
        ...(filters?.status ? { status: filters.status } : {}),
        ...(filters?.billable === "true"
          ? { billable: true }
          : filters?.billable === "false"
            ? { billable: false }
            : {}),
        ...(filters?.dateFrom || filters?.dateTo
          ? {
              workDate: {
                ...(filters?.dateFrom
                  ? { gte: new Date(filters.dateFrom) }
                  : {}),
                ...(filters?.dateTo ? { lte: new Date(filters.dateTo) } : {}),
              },
            }
          : {}),
        ...(query
          ? {
              OR: [
                { description: { contains: query } },
                { projectId: { contains: query } },
                { userId: { contains: query } },
              ],
            }
          : {}),
      },
      orderBy: [{ workDate: "desc" }, { updatedAt: "desc" }],
    });

    const enrichedItems = await enrichEntries(session.tenant.id, items);
    const weeklySummary = enrichedItems.reduce(
      (acc: Record<string, { hours: number; entries: number }>, item: any) => {
        const key = getWeekStartKey(item.workDate);
        if (!acc[key]) {
          acc[key] = { hours: 0, entries: 0 };
        }
        acc[key].hours += Number(item.hours ?? 0);
        acc[key].entries += 1;
        return acc;
      },
      {},
    );

    return {
      items: enrichedItems.map((item: any) => ({
        ...item,
        workflow: buildEntryWorkflowState(session, item),
      })),
      meta: {
        total: enrichedItems.length,
        totalHours: enrichedItems.reduce(
          (sum: number, item: any) => sum + Number(item.hours ?? 0),
          0,
        ),
        billableHours: enrichedItems
          .filter((item: any) => item.billable)
          .reduce((sum: number, item: any) => sum + Number(item.hours ?? 0), 0),
        submitted: enrichedItems.filter(
          (item: any) => item.status === "SUBMITTED",
        ).length,
        approved: enrichedItems.filter(
          (item: any) => item.status === "APPROVED",
        ).length,
        rejected: enrichedItems.filter(
          (item: any) => item.status === "REJECTED",
        ).length,
        weeklySummary,
        teamSummary: buildTeamSummary(enrichedItems),
        projectSummary: buildProjectSummary(enrichedItems),
      },
    };
  },

  async getReviewQueue(session: RequestSession) {
    const scopedUserIds = isPrivilegedReviewer(session)
      ? await resolveScopedUserIds(session, { scope: "all" })
      : await resolveScopedUserIds(session, { scope: "team" });

    if (!scopedUserIds.length) {
      return {
        items: [],
        meta: {
          total: 0,
          totalHours: 0,
          submittedUsers: 0,
        },
      };
    }

    const items = await db.timesheetEntry.findMany({
      where: {
        tenantId: session.tenant.id,
        userId: { in: scopedUserIds },
        status: "SUBMITTED",
      },
      orderBy: [{ workDate: "desc" }, { updatedAt: "desc" }],
    });

    const enrichedItems = await enrichEntries(session.tenant.id, items);
    const visibleItems = enrichedItems
      .filter((item: any) => canReviewEntry(session, item))
      .map((item: any) => ({
        ...item,
        workflow: buildEntryWorkflowState(session, item),
      }));

    return {
      items: visibleItems,
      meta: {
        total: visibleItems.length,
        totalHours: visibleItems.reduce(
          (sum: number, item: any) => sum + Number(item.hours ?? 0),
          0,
        ),
        submittedUsers: new Set(visibleItems.map((item: any) => item.userId))
          .size,
      },
    };
  },

  async getReport(
    session: RequestSession,
    filters?: Pick<
      ListTimesheetQueryInput,
      "dateFrom" | "dateTo" | "scope" | "userId"
    >,
  ) {
    const scopedUserIds = await resolveScopedUserIds(session, filters);
    if (!scopedUserIds.length) {
      return {
        totalEntries: 0,
        totalHours: 0,
        billableHours: 0,
        byStatus: {},
        recentEntries: [],
        teamSummary: [],
        projectSummary: [],
      };
    }

    const items = await db.timesheetEntry.findMany({
      where: {
        tenantId: session.tenant.id,
        userId: { in: scopedUserIds },
        ...(filters?.dateFrom || filters?.dateTo
          ? {
              workDate: {
                ...(filters?.dateFrom
                  ? { gte: new Date(filters.dateFrom) }
                  : {}),
                ...(filters?.dateTo ? { lte: new Date(filters.dateTo) } : {}),
              },
            }
          : {}),
      },
      orderBy: [{ workDate: "desc" }],
    });

    const enrichedItems = await enrichEntries(session.tenant.id, items);
    const byStatus = enrichedItems.reduce(
      (acc: Record<string, number>, item: any) => {
        acc[item.status] = (acc[item.status] ?? 0) + 1;
        return acc;
      },
      {},
    );

    return {
      totalEntries: enrichedItems.length,
      totalHours: enrichedItems.reduce(
        (sum: number, item: any) => sum + Number(item.hours ?? 0),
        0,
      ),
      billableHours: enrichedItems
        .filter((item: any) => item.billable)
        .reduce((sum: number, item: any) => sum + Number(item.hours ?? 0), 0),
      byStatus,
      recentEntries: enrichedItems.slice(0, 20),
      teamSummary: buildTeamSummary(enrichedItems),
      projectSummary: buildProjectSummary(enrichedItems),
    };
  },

  async exportEntries(
    session: RequestSession,
    filters: ExportTimesheetQueryInput,
  ) {
    const report = await this.getReport(session, filters);
    const entries = await this.listEntries(session, filters);

    if (filters.format === "json") {
      return JSON.stringify(
        {
          exportedAt: new Date().toISOString(),
          scope: filters.scope,
          report,
          entries: entries.items,
        },
        null,
        2,
      );
    }

    const lines = [
      [
        "entryId",
        "userId",
        "userName",
        "workDate",
        "hours",
        "billable",
        "status",
        "periodKey",
        "payrollSyncStatus",
        "projectBillingSyncStatus",
        "projectId",
        "approvedBy",
        "approverName",
        "description",
      ].join(","),
    ];

    for (const item of entries.items) {
      const row = [
        item.id,
        item.userId,
        item.user?.fullName ?? "",
        new Date(item.workDate).toISOString(),
        String(item.hours ?? 0),
        item.billable ? "true" : "false",
        item.status,
        item.periodKey ?? "",
        item.payrollSyncStatus ?? "",
        item.projectBillingSyncStatus ?? "",
        item.projectId ?? "",
        item.approvedBy ?? "",
        item.approver?.fullName ?? "",
        `"${String(item.description ?? "").replaceAll('"', '""')}"`,
      ];
      lines.push(row.join(","));
    }

    return lines.join("\n");
  },

  async listPeriods(session: RequestSession) {
    const periods = await db.timesheetPeriod.findMany({
      where: {
        tenantId: session.tenant.id,
      },
      orderBy: [{ startDate: "desc" }, { updatedAt: "desc" }],
    });

    // Extract keys for batch query
    const periodKeys = periods.map((p: any) => p.key);

    // Batch fetch all relevant entries
    const allEntries = await db.timesheetEntry.findMany({
      where: {
        tenantId: session.tenant.id,
        periodKey: { in: periodKeys },
      },
    });

    // Group entries by periodKey in-memory
    const entriesByPeriod = new Map<string, any[]>();
    for (const entry of allEntries) {
      const arr = entriesByPeriod.get(entry.periodKey) || [];
      arr.push(entry);
      entriesByPeriod.set(entry.periodKey, arr);
    }

    const items: any[] = [];

    // Calculate summary synchronously in a single pass
    for (const period of periods) {
      const periodEntries = entriesByPeriod.get(period.key) || [];

      let blockedEntries = 0;
      let submittedCount = 0;
      let approvedCount = 0;
      let totalHours = 0;
      let billableHours = 0;

      for (const item of periodEntries) {
        if (item.status !== "APPROVED") blockedEntries++;
        if (item.status === "SUBMITTED") submittedCount++;
        if (item.status === "APPROVED") approvedCount++;
        totalHours += Number(item.hours ?? 0);
        if (item.billable) {
          billableHours += Number(item.hours ?? 0);
        }
      }

      items.push({
        ...period,
        entryCount: periodEntries.length,
        submittedCount,
        approvedCount,
        totalHours,
        billableHours,
        workflow: buildPeriodWorkflow(
          period,
          periodEntries.length,
          blockedEntries,
        ),
      });
    }

    return {
      items,
      meta: {
        total: items.length,
        locked: items.filter((item: any) => item.status === "LOCKED").length,
        queuedReminders: items.filter(
          (item: any) =>
            item.reminderState === "QUEUED" || item.reminderState === "SENT",
        ).length,
        payrollSynced: items.filter(
          (item: any) => item.payrollSyncState === "SYNCED",
        ).length,
        projectBillingSynced: items.filter(
          (item: any) => item.projectBillingSyncState === "SYNCED",
        ).length,
      },
    };
  },

  async createPeriod(
    session: RequestSession,
    input: CreateTimesheetPeriodInput,
  ) {
    const range = getPeriodRange(input.key);
    if (!range) {
      throw new Error("Invalid timesheet period key.");
    }

    const startKey = range.startDate.toISOString().slice(0, 10);
    if (startKey !== input.key) {
      throw new Error("Timesheet periods must start on a valid week boundary.");
    }

    const existing = await db.timesheetPeriod.findFirst({
      where: {
        tenantId: session.tenant.id,
        key: input.key,
      },
    });
    if (existing) {
      throw new Error("Timesheet period already exists.");
    }

    const created = await db.timesheetPeriod.create({
      data: {
        tenantId: session.tenant.id,
        key: input.key,
        label: getPeriodLabel(
          input.key,
          range.endDate.toISOString().slice(0, 10),
        ),
        startDate: range.startDate,
        endDate: range.endDate,
        createdBy: session.user.id,
      },
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "timesheets.period.create",
        entityType: "timesheet_period",
        entityId: created.id,
        payload: JSON.stringify(input),
      },
    });

    return created;
  },

  async createEntry(session: RequestSession, input: CreateTimesheetEntryInput) {
    if (input.projectId) {
      const project = await db.project.findFirst({
        where: {
          id: input.projectId,
          tenantId: session.tenant.id,
        },
        select: {
          id: true,
          status: true,
        },
      });

      if (!project) {
        throw new Error("Selected project was not found.");
      }

      if (project.status === "ARCHIVED") {
        throw new Error(
          "Archived projects cannot receive new timesheet entries.",
        );
      }
    }

    const periodKey = getWeekStartKey(input.workDate);
    const periodLookup = await db.timesheetPeriod.findFirst({
      where: {
        tenantId: session.tenant.id,
        key: periodKey,
      },
    });

    if (periodLookup?.status === "LOCKED") {
      throw new Error("This timesheet period is locked.");
    }

    const created = await db.timesheetEntry.create({
      data: {
        tenantId: session.tenant.id,
        userId: session.user.id,
        projectId: input.projectId,
        periodId: periodLookup?.id,
        periodKey,
        workDate: new Date(input.workDate),
        hours: input.hours,
        description: input.description,
        billable: input.billable,
      },
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "timesheets.entry.create",
        entityType: "timesheet_entry",
        entityId: created.id,
      },
    });

    await atmaIngestService.addPersonalMemory(session, {
      source: "TIMESHEET",
      title: `Timesheet logged: ${created.hours}h`,
      content: created.description,
      tags: [
        "timesheets",
        created.billable ? "billable" : "internal",
        periodKey,
      ],
    });

    return created;
  },

  async updateStatus(
    session: RequestSession,
    entryId: string,
    input: UpdateTimesheetStatusInput,
  ) {
    const existing = await db.timesheetEntry.findFirst({
      where: { id: entryId, tenantId: session.tenant.id },
    });
    if (!existing) {
      throw new Error("Timesheet entry not found.");
    }

    const [entryUser] = await enrichEntries(session.tenant.id, [existing]);
    if (entryUser.period?.status === "LOCKED") {
      throw new Error("This timesheet period is locked.");
    }

    if (existing.status === "APPROVED" && input.status !== "APPROVED") {
      throw new Error("Approved timesheet entries are locked.");
    }

    if (input.status === "SUBMITTED" && !canSubmitEntry(session, entryUser)) {
      throw new Error(
        "Only the entry owner can submit or resubmit this timesheet.",
      );
    }

    if (["APPROVED", "REJECTED"].includes(input.status)) {
      if (!canReviewEntry(session, entryUser)) {
        throw new Error(
          "Only the assigned manager, admin, or owner can review this timesheet.",
        );
      }
      if (existing.status !== "SUBMITTED") {
        throw new Error(
          "Only submitted timesheet entries can be approved or rejected.",
        );
      }
    }

    const updated = await db.timesheetEntry.update({
      where: { id: existing.id },
      data: {
        status: input.status,
        approvedBy:
          input.status === "APPROVED"
            ? session.user.id
            : input.status === "REJECTED"
              ? null
              : existing.approvedBy,
        payrollSyncStatus:
          input.status === "APPROVED" ? "READY" : existing.payrollSyncStatus,
        projectBillingSyncStatus:
          input.status === "APPROVED" && existing.billable
            ? "READY"
            : existing.projectBillingSyncStatus,
      },
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "timesheets.entry.update",
        entityType: "timesheet_entry",
        entityId: updated.id,
        payload: JSON.stringify(input),
      },
    });

    return updated;
  },

  async updatePeriodStatus(
    session: RequestSession,
    periodId: string,
    input: UpdateTimesheetPeriodStatusInput,
  ) {
    const period = await getPeriodOrThrow(session, periodId);
    const summary = await summarizePeriodEntries(session.tenant.id, period.key);

    if (input.status === "LOCKED" && summary.blockedEntries > 0) {
      throw new Error("Approve all entries in this period before locking it.");
    }

    const updated = await db.timesheetPeriod.update({
      where: { id: period.id },
      data: {
        status: input.status,
        lockedAt: input.status === "LOCKED" ? new Date() : null,
        lockedBy: input.status === "LOCKED" ? session.user.id : null,
      },
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "timesheets.period.status",
        entityType: "timesheet_period",
        entityId: updated.id,
        payload: JSON.stringify(input),
      },
    });

    return updated;
  },

  async queueReminder(
    session: RequestSession,
    periodId: string,
    input: QueueTimesheetReminderInput,
  ) {
    const period = await getPeriodOrThrow(session, periodId);
    const reminderAt = new Date();

    await db.timesheetEntry.updateMany({
      where: {
        tenantId: session.tenant.id,
        periodKey: period.key,
        status: { not: "APPROVED" },
      },
      data: {
        reminderState: "QUEUED",
        reminderSentAt: reminderAt,
      },
    });

    const updated = await db.timesheetPeriod.update({
      where: { id: period.id },
      data: {
        reminderState: "QUEUED",
        reminderNote: input.note ?? period.reminderNote,
      },
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "timesheets.period.remind",
        entityType: "timesheet_period",
        entityId: updated.id,
        payload: JSON.stringify(input),
      },
    });

    return updated;
  },

  async syncPeriod(
    session: RequestSession,
    periodId: string,
    input: SyncTimesheetPeriodInput,
  ) {
    const period = await getPeriodOrThrow(session, periodId);
    const summary = await summarizePeriodEntries(session.tenant.id, period.key);

    if (period.status !== "LOCKED") {
      throw new Error(
        "Lock the period before syncing payroll or project billing.",
      );
    }

    if (summary.blockedEntries > 0) {
      throw new Error("Approve all entries in this period before syncing.");
    }

    if (!summary.entryCount) {
      throw new Error("This timesheet period has no entries to sync.");
    }

    const syncedAt = new Date();
    if (input.target === "PAYROLL") {
      await db.timesheetEntry.updateMany({
        where: {
          tenantId: session.tenant.id,
          periodKey: period.key,
        },
        data: {
          payrollSyncStatus: "SYNCED",
        },
      });
    } else {
      await db.timesheetEntry.updateMany({
        where: {
          tenantId: session.tenant.id,
          periodKey: period.key,
          billable: true,
        },
        data: {
          projectBillingSyncStatus: "SYNCED",
        },
      });
    }

    const updated = await db.timesheetPeriod.update({
      where: { id: period.id },
      data:
        input.target === "PAYROLL"
          ? {
              payrollSyncState: "SYNCED",
              syncedAt,
            }
          : {
              projectBillingSyncState: "SYNCED",
              syncedAt,
            },
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action:
          input.target === "PAYROLL"
            ? "timesheets.period.sync.payroll"
            : "timesheets.period.sync.project_billing",
        entityType: "timesheet_period",
        entityId: updated.id,
        payload: JSON.stringify(input),
      },
    });

    return updated;
  },
};
