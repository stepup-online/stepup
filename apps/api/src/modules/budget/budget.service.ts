import { prisma } from "../../lib/prisma";
import { notificationsService } from "../notifications/notifications.service";
import type { RequestSession } from "../../types/fastify";
import { selectBudgetAlertCandidates } from "./budget.alerts";
import type {
  BudgetAlertSweepInput,
  BudgetOpsQueryInput,
  CreateBudgetAllocationInput,
  ExportBudgetQueryInput,
  ListBudgetAllocationsQueryInput,
  ReviewBudgetSweepInput,
  UpdateBudgetAllocationInput,
} from "./budget.schema";

const db = prisma as any;

function calculateBudgetMetrics(item: {
  allocated: number;
  committed: number;
  actual: number;
}) {
  const totalUsed = item.actual + item.committed;
  const variance = item.allocated - item.actual;
  const utilizationPercent =
    item.allocated > 0 ? Math.round((totalUsed / item.allocated) * 100) : 0;
  const spendPercent =
    item.allocated > 0 ? Math.round((item.actual / item.allocated) * 100) : 0;

  return {
    variance,
    utilizationPercent,
    spendPercent,
    overAllocated: item.actual > item.allocated,
    overCommitted: totalUsed > item.allocated,
  };
}

export function calculateBudgetForecastMetrics(item: {
  allocated: number;
  forecastCommitted: number;
  forecastActual: number;
}) {
  const forecastUsed = item.forecastCommitted + item.forecastActual;
  const forecastVariance = item.allocated - item.forecastActual;
  const forecastUtilizationPercent =
    item.allocated > 0 ? Math.round((forecastUsed / item.allocated) * 100) : 0;

  return {
    forecastVariance,
    forecastUtilizationPercent,
    forecastOverAllocated: item.forecastActual > item.allocated,
    forecastOverCommitted: forecastUsed > item.allocated,
  };
}

function deriveRiskLevel(item: {
  allocated: number;
  committed: number;
  actual: number;
  status?: string;
}) {
  const metrics = calculateBudgetMetrics(item);

  if (metrics.overCommitted || metrics.utilizationPercent >= 100) {
    return "HIGH";
  }

  if (metrics.utilizationPercent >= 85 || item.status === "LOCKED") {
    return "MEDIUM";
  }

  return "LOW";
}

function buildBudgetWhere(
  session: RequestSession,
  query?: ListBudgetAllocationsQueryInput,
) {
  const search = query?.q?.trim();
  const filters: any[] = [{ tenantId: session.tenant.id }];

  if (query?.status) {
    filters.push({ status: query.status });
  }

  if (query?.period && query.period !== "ALL") {
    filters.push({ period: query.period });
  }

  if (query?.risk && query.risk !== "ALL") {
    filters.push({ riskLevel: query.risk });
  }

  if (search) {
    filters.push({
      OR: [
        { team: { contains: search, mode: "insensitive" } },
        { owner: { contains: search, mode: "insensitive" } },
        { reviewNote: { contains: search, mode: "insensitive" } },
      ],
    });
  }

  return { AND: filters };
}

function assertValidStatusTransition(fromStatus: string, toStatus: string) {
  const allowedTransitions: Record<string, string[]> = {
    ACTIVE: ["LOCKED", "ARCHIVED"],
    LOCKED: ["ACTIVE", "ARCHIVED"],
    ARCHIVED: [],
  };

  if (fromStatus === toStatus) {
    return;
  }

  if (!allowedTransitions[fromStatus]?.includes(toStatus)) {
    throw new Error(
      `Budget allocation cannot move from ${fromStatus} to ${toStatus}.`,
    );
  }
}

function mapBudgetLine(item: any) {
  return {
    ...item,
    ...calculateBudgetMetrics(item),
    ...calculateBudgetForecastMetrics({
      allocated: item.allocated,
      forecastCommitted: item.forecastCommitted ?? item.committed ?? 0,
      forecastActual: item.forecastActual ?? item.actual ?? 0,
    }),
  };
}

async function createBudgetVersion(
  session: RequestSession,
  allocation: any,
  changeNote?: string | null,
) {
  await db.budgetAllocationVersion.create({
    data: {
      tenantId: session.tenant.id,
      budgetAllocationId: allocation.id,
      versionNumber: allocation.versionNumber,
      snapshotJson: {
        team: allocation.team,
        owner: allocation.owner,
        period: allocation.period,
        allocated: allocation.allocated,
        committed: allocation.committed,
        actual: allocation.actual,
        forecastCommitted: allocation.forecastCommitted ?? 0,
        forecastActual: allocation.forecastActual ?? 0,
        status: allocation.status,
        riskLevel: allocation.riskLevel,
        reviewNote: allocation.reviewNote ?? null,
        approvedAt: allocation.approvedAt
          ? new Date(allocation.approvedAt).toISOString()
          : null,
        lockedAt: allocation.lockedAt
          ? new Date(allocation.lockedAt).toISOString()
          : null,
        archivedAt: allocation.archivedAt
          ? new Date(allocation.archivedAt).toISOString()
          : null,
      },
      changeNote: changeNote?.trim() || null,
      createdBy: session.user.id,
    },
  });
}

type BudgetReadiness = {
  allocationId: string;
  blockers: string[];
  warnings: string[];
  recommendedActions: string[];
  canLock: boolean;
  canArchive: boolean;
};

type BudgetOpsItem = {
  id: string;
  team: string;
  owner: string;
  period: string;
  status: string;
  riskLevel: string;
  priority: "CRITICAL" | "HIGH" | "MEDIUM";
  reasons: string[];
  utilizationPercent: number;
  variance: number;
};

type BudgetAccountingLine = {
  accountId: string;
  code: string;
  name: string;
  category: string;
  debit: number;
  credit: number;
  balance: number;
};

type BudgetAccountingJournal = {
  reference: string;
  description: string;
  entryDate: string;
  debit: number;
  credit: number;
  lines: BudgetAccountingLine[];
};

type BudgetAllocationAccountingSummary = {
  allocationId: string;
  team: string;
  owner: string;
  period: string;
  status: string;
  linkedSpendCount: number;
  committedLinkCount: number;
  actualLinkCount: number;
  references: string[];
  journalCount: number;
  totalDebit: number;
  totalCredit: number;
  accountLines: BudgetAccountingLine[];
  journals: BudgetAccountingJournal[];
};

function buildBudgetReadiness(item: any): BudgetReadiness {
  const blockers: string[] = [];
  const warnings: string[] = [];
  const recommendedActions: string[] = [];
  const activeLinkedSpend = (item.linkedSpend ?? []).filter(
    (link: any) => !link.releasedAt,
  );

  if (item.allocated <= 0) {
    blockers.push("Allocated amount must be greater than zero.");
  }

  if (item.overCommitted) {
    blockers.push("Committed plus actual spend is above the allocation.");
    recommendedActions.push(
      "Reforecast or release linked spend before the period is locked.",
    );
  }

  if (item.forecastOverCommitted) {
    warnings.push(
      "Forecasted committed plus actual spend is above the allocation.",
    );
    recommendedActions.push(
      "Adjust the forecast or raise the allocation before the next lock review.",
    );
  }

  if (item.status === "LOCKED" && !item.reviewNote?.trim()) {
    blockers.push("Locked budget lines need a finance review note.");
  }

  if (item.status === "ARCHIVED" && activeLinkedSpend.length) {
    blockers.push("Archive is blocked while active linked spend still exists.");
  }

  if (
    !item.reviewNote?.trim() &&
    (item.riskLevel === "HIGH" || item.status !== "ACTIVE")
  ) {
    warnings.push("Finance context is missing on a watched budget line.");
    recommendedActions.push(
      "Add a review note so the lock or archive decision is auditable.",
    );
  }

  if (!item.approvedAt) {
    warnings.push("Budget line has not been explicitly reviewed yet.");
  }

  if (!activeLinkedSpend.length && item.actual > 0) {
    warnings.push(
      "Actual spend exists without any active spend link for traceability.",
    );
    recommendedActions.push(
      "Link the underlying spend requests or add a control note.",
    );
  }

  if (item.utilizationPercent >= 90 && item.status === "ACTIVE") {
    warnings.push("Utilization is close to the allocation cap.");
    recommendedActions.push("Consider locking the line after finance review.");
  }

  if ((item.versionNumber ?? 1) <= 1 && !item.approvedAt) {
    warnings.push("Budget line has no recorded revision history yet.");
    recommendedActions.push(
      "Update forecasts or review notes so the budget line has an auditable revision trail.",
    );
  }

  return {
    allocationId: item.id,
    blockers,
    warnings,
    recommendedActions: Array.from(new Set(recommendedActions)),
    canLock: blockers.length === 0 && Boolean(item.reviewNote?.trim()),
    canArchive: blockers.length === 0 && activeLinkedSpend.length === 0,
  };
}

function stringifyExportValue(value: unknown) {
  if (value === null || value === undefined) {
    return "";
  }

  if (typeof value === "string") {
    return value;
  }

  if (typeof value === "number" || typeof value === "boolean") {
    return String(value);
  }

  return JSON.stringify(value);
}

function toCsv(rows: Array<Record<string, unknown>>) {
  if (!rows.length) {
    return "";
  }

  const headers = Array.from(
    rows.reduce((set, row) => {
      Object.keys(row).forEach((key) => set.add(key));
      return set;
    }, new Set<string>()),
  );

  const escape = (value: unknown) =>
    `"${stringifyExportValue(value).replace(/"/g, '""')}"`;
  const body = rows.map((row) =>
    headers.map((header) => escape(row[header])).join(","),
  );

  return [headers.join(","), ...body].join("\n");
}

async function hydrateSpendLinks(session: RequestSession, allocations: any[]) {
  if (!allocations.length) {
    return allocations;
  }

  const allocationIds = allocations.map((item) => item.id);
  const links = await db.budgetAllocationSpendLink.findMany({
    where: {
      tenantId: session.tenant.id,
      budgetAllocationId: { in: allocationIds },
    },
    orderBy: { createdAt: "desc" },
  });

  const requestIds = [
    ...new Set(links.map((link: any) => link.spendRequestId)),
  ];
  const spendRequests = requestIds.length
    ? await db.spendRequest.findMany({
        where: {
          tenantId: session.tenant.id,
          id: { in: requestIds },
        },
        select: {
          id: true,
          employee: true,
          merchant: true,
          category: true,
          status: true,
        },
      })
    : [];

  const requestMap = new Map<string, any>(
    spendRequests.map((item: any) => [item.id, item]),
  );
  const linksByAllocationId = new Map<string, any[]>();

  for (const link of links) {
    const request: any = requestMap.get(link.spendRequestId) ?? null;
    const bucket = linksByAllocationId.get(link.budgetAllocationId) ?? [];
    bucket.push({
      id: link.id,
      spendRequestId: link.spendRequestId,
      appliedMode: link.appliedMode,
      amount: link.amount,
      releasedAt: link.releasedAt,
      createdAt: link.createdAt,
      employee: request?.employee ?? null,
      merchant: request?.merchant ?? null,
      category: request?.category ?? null,
      spendStatus: request?.status ?? null,
    });
    linksByAllocationId.set(link.budgetAllocationId, bucket);
  }

  return allocations.map((allocation: any) => {
    const linkedSpend = linksByAllocationId.get(allocation.id) ?? [];
    const activeLinkedSpend = linkedSpend.filter((item) => !item.releasedAt);

    return {
      ...allocation,
      linkedSpend,
      linkedSpendPreview: activeLinkedSpend.slice(0, 3),
      committedSpendCount: activeLinkedSpend.filter(
        (item) => item.appliedMode === "COMMITTED",
      ).length,
      actualSpendCount: activeLinkedSpend.filter(
        (item) => item.appliedMode === "ACTUAL",
      ).length,
    };
  });
}

async function hydrateVersionPreview(
  session: RequestSession,
  allocations: any[],
) {
  if (!allocations.length) {
    return allocations;
  }

  const allocationIds = allocations.map((allocation) => allocation.id);
  const versions = await db.budgetAllocationVersion.findMany({
    where: {
      tenantId: session.tenant.id,
      budgetAllocationId: { in: allocationIds },
    },
    orderBy: [{ budgetAllocationId: "asc" }, { versionNumber: "desc" }],
  });

  const versionsByAllocationId = new Map<string, any[]>();
  for (const version of versions) {
    const bucket = versionsByAllocationId.get(version.budgetAllocationId) ?? [];
    bucket.push({
      id: version.id,
      versionNumber: version.versionNumber,
      changeNote: version.changeNote ?? null,
      createdAt: version.createdAt,
      snapshotJson: version.snapshotJson,
    });
    versionsByAllocationId.set(version.budgetAllocationId, bucket);
  }

  return allocations.map((allocation) => ({
    ...allocation,
    versionPreview: (versionsByAllocationId.get(allocation.id) ?? []).slice(
      0,
      3,
    ),
  }));
}

export const budgetService = {
  async listAllocations(
    session: RequestSession,
    query: ListBudgetAllocationsQueryInput,
  ) {
    const page = query.page ?? 1;
    const pageSize = query.pageSize ?? 12;
    const where = buildBudgetWhere(session, query);
    const [items, total] = await Promise.all([
      db.budgetAllocation.findMany({
        where,
        orderBy: [{ riskLevel: "desc" }, { updatedAt: "desc" }],
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      db.budgetAllocation.count({ where }),
    ]);

    const hydrated = await hydrateVersionPreview(
      session,
      await hydrateSpendLinks(session, items.map(mapBudgetLine)),
    );

    return {
      items: hydrated,
      meta: {
        page,
        pageSize,
        total,
        hasNextPage: page * pageSize < total,
      },
    };
  },

  async getSummary(session: RequestSession) {
    const items = await hydrateSpendLinks(
      session,
      (
        await db.budgetAllocation.findMany({
          where: { tenantId: session.tenant.id },
        })
      ).map(mapBudgetLine),
    );
    const locked = items.filter((item: any) => item.status === "LOCKED");
    const archived = items.filter((item: any) => item.status === "ARCHIVED");
    const active = items.filter((item: any) => item.status === "ACTIVE");
    const overAllocated = items.filter((item: any) => item.overAllocated);
    const highRisk = items.filter((item: any) => item.riskLevel === "HIGH");
    const mediumRisk = items.filter((item: any) => item.riskLevel === "MEDIUM");
    const approved = items.filter((item: any) => item.approvedAt);
    const totalVariance = items.reduce(
      (sum: number, item: any) => sum + item.variance,
      0,
    );
    const utilizationPercent = items.length
      ? Math.round(
          (items.reduce((sum: number, item: any) => sum + item.actual, 0) /
            Math.max(
              items.reduce((sum: number, item: any) => sum + item.allocated, 0),
              1,
            )) *
            100,
        )
      : 0;

    return {
      totalAllocations: items.length,
      allocated: items.reduce(
        (sum: number, item: any) => sum + item.allocated,
        0,
      ),
      committed: items.reduce(
        (sum: number, item: any) => sum + item.committed,
        0,
      ),
      actual: items.reduce((sum: number, item: any) => sum + item.actual, 0),
      forecastCommitted: items.reduce(
        (sum: number, item: any) => sum + (item.forecastCommitted ?? 0),
        0,
      ),
      forecastActual: items.reduce(
        (sum: number, item: any) => sum + (item.forecastActual ?? 0),
        0,
      ),
      locked: locked.length,
      active: active.length,
      archived: archived.length,
      approved: approved.length,
      highRisk: highRisk.length,
      mediumRisk: mediumRisk.length,
      overAllocated: overAllocated.length,
      totalVariance,
      utilizationPercent,
      reviewCoverage: items.length
        ? Math.round((approved.length / items.length) * 100)
        : 0,
    };
  },

  async listReviewQueue(
    session: RequestSession,
    input: ReviewBudgetSweepInput,
  ) {
    const where = buildBudgetWhere(session, {
      page: 1,
      pageSize: 50,
      period: input.period,
      risk: input.risk ?? "ALL",
    });

    const items = await hydrateSpendLinks(
      session,
      (
        await db.budgetAllocation.findMany({
          where,
          orderBy: [{ riskLevel: "desc" }, { updatedAt: "desc" }],
          take: 50,
        })
      )
        .map(mapBudgetLine)
        .filter(
          (item: any) => item.riskLevel !== "LOW" || item.status === "LOCKED",
        ),
    );

    return {
      items,
      total: items.length,
    };
  },

  async getOpsQueue(session: RequestSession, query: BudgetOpsQueryInput) {
    const where = buildBudgetWhere(session, {
      page: 1,
      pageSize: 100,
      period: query.period,
      risk: query.risk,
    });

    const allocations = await hydrateSpendLinks(
      session,
      (
        await db.budgetAllocation.findMany({
          where,
          orderBy: [{ riskLevel: "desc" }, { updatedAt: "desc" }],
          take: 100,
        })
      ).map(mapBudgetLine),
    );

    const items = allocations
      .map((item: any) => {
        const readiness = buildBudgetReadiness(item);
        const reasons = [...readiness.blockers, ...readiness.warnings];

        if (!reasons.length) {
          return null;
        }

        const priority: BudgetOpsItem["priority"] = readiness.blockers.length
          ? "CRITICAL"
          : item.riskLevel === "HIGH"
            ? "HIGH"
            : "MEDIUM";

        return {
          id: item.id,
          team: item.team,
          owner: item.owner,
          period: item.period,
          status: item.status,
          riskLevel: item.riskLevel,
          priority,
          reasons,
          utilizationPercent: item.utilizationPercent,
          variance: item.variance,
        };
      })
      .filter((item): item is BudgetOpsItem => Boolean(item))
      .sort((left: BudgetOpsItem, right: BudgetOpsItem) => {
        const rank = { CRITICAL: 0, HIGH: 1, MEDIUM: 2 };
        return rank[left.priority] - rank[right.priority];
      });

    return {
      items,
      total: items.length,
      critical: items.filter(
        (item: BudgetOpsItem) => item.priority === "CRITICAL",
      ).length,
      high: items.filter((item: BudgetOpsItem) => item.priority === "HIGH")
        .length,
      medium: items.filter((item: BudgetOpsItem) => item.priority === "MEDIUM")
        .length,
    };
  },

  async getAllocationReadiness(session: RequestSession, allocationId: string) {
    const allocation = await db.budgetAllocation.findFirst({
      where: { id: allocationId, tenantId: session.tenant.id },
    });

    if (!allocation) {
      throw new Error("Budget allocation not found.");
    }

    const [hydrated] = await hydrateSpendLinks(session, [
      mapBudgetLine(allocation),
    ]);
    return buildBudgetReadiness(hydrated);
  },

  async getAllocationAccountingSummary(
    session: RequestSession,
    allocationId: string,
  ) {
    const allocation = await db.budgetAllocation.findFirst({
      where: { id: allocationId, tenantId: session.tenant.id },
    });

    if (!allocation) {
      throw new Error("Budget allocation not found.");
    }

    const links = await db.budgetAllocationSpendLink.findMany({
      where: {
        tenantId: session.tenant.id,
        budgetAllocationId: allocation.id,
      },
      orderBy: { createdAt: "desc" },
    });

    const requestIds: string[] = Array.from(
      new Set(links.map((link: any) => String(link.spendRequestId))),
    );
    const references: string[] = Array.from(
      new Set(
        requestIds.flatMap((requestId: string) => [
          `SPEND-APPROVAL-${requestId}`,
          `SPEND-REIMBURSE-${requestId}`,
        ]),
      ),
    );

    const entries = references.length
      ? await db.ledgerEntry.findMany({
          where: {
            tenantId: session.tenant.id,
            reference: { in: references },
          },
          include: {
            account: true,
          },
          orderBy: [{ entryDate: "desc" }, { createdAt: "desc" }],
        })
      : [];

    const journalGroups = new Map<string, BudgetAccountingJournal>();
    const accountGroups = new Map<string, BudgetAccountingLine>();

    for (const entry of entries as any[]) {
      const journalKey = [
        entry.reference ?? allocation.id,
        entry.description,
        new Date(entry.entryDate).toISOString(),
      ].join("|");
      const journal = journalGroups.get(journalKey) ?? {
        reference: entry.reference ?? allocation.id,
        description: entry.description,
        entryDate: new Date(entry.entryDate).toISOString(),
        debit: 0,
        credit: 0,
        lines: [] as BudgetAccountingLine[],
      };

      const line: BudgetAccountingLine = {
        accountId: entry.account.id,
        code: entry.account.code,
        name: entry.account.name,
        category: entry.account.category,
        debit: entry.debit,
        credit: entry.credit,
        balance: entry.account.balance,
      };

      journal.debit += entry.debit;
      journal.credit += entry.credit;
      journal.lines.push(line);
      journalGroups.set(journalKey, journal);

      const account = accountGroups.get(entry.account.id) ?? {
        accountId: entry.account.id,
        code: entry.account.code,
        name: entry.account.name,
        category: entry.account.category,
        debit: 0,
        credit: 0,
        balance: entry.account.balance,
      };
      account.debit += entry.debit;
      account.credit += entry.credit;
      account.balance = entry.account.balance;
      accountGroups.set(entry.account.id, account);
    }

    return {
      allocationId: allocation.id,
      team: allocation.team,
      owner: allocation.owner,
      period: allocation.period,
      status: allocation.status,
      linkedSpendCount: requestIds.length,
      committedLinkCount: links.filter(
        (link: any) => link.appliedMode === "COMMITTED" && !link.releasedAt,
      ).length,
      actualLinkCount: links.filter(
        (link: any) => link.appliedMode === "ACTUAL" && !link.releasedAt,
      ).length,
      references,
      journalCount: journalGroups.size,
      totalDebit: entries.reduce(
        (sum: number, entry: any) => sum + entry.debit,
        0,
      ),
      totalCredit: entries.reduce(
        (sum: number, entry: any) => sum + entry.credit,
        0,
      ),
      accountLines: Array.from(accountGroups.values()).sort((left, right) =>
        left.code.localeCompare(right.code),
      ),
      journals: Array.from(journalGroups.values()),
    } satisfies BudgetAllocationAccountingSummary;
  },

  async exportAllocations(
    session: RequestSession,
    query: ExportBudgetQueryInput,
  ) {
    const allocations = await this.listAllocations(session, query);
    const summary = await this.getSummary(session);
    const reviewQueue = await this.listReviewQueue(session, {
      period: query.period,
      risk: query.risk,
    });

    if (query.format === "json") {
      return {
        format: "json",
        generatedAt: new Date().toISOString(),
        data: {
          filters: {
            q: query.q ?? null,
            status: query.status ?? "ALL",
            period: query.period,
            risk: query.risk,
          },
          summary,
          reviewQueue,
          allocations,
        },
      };
    }

    const rows = allocations.items.map((item: any) => ({
      team: item.team,
      owner: item.owner,
      period: item.period,
      status: item.status,
      riskLevel: item.riskLevel,
      allocated: item.allocated,
      committed: item.committed,
      actual: item.actual,
      forecastCommitted: item.forecastCommitted ?? 0,
      forecastActual: item.forecastActual ?? 0,
      variance: item.variance,
      forecastVariance: item.forecastVariance ?? 0,
      utilizationPercent: item.utilizationPercent,
      forecastUtilizationPercent: item.forecastUtilizationPercent ?? 0,
      spendPercent: item.spendPercent,
      versionNumber: item.versionNumber ?? 1,
      approvedAt: item.approvedAt,
      lastReviewedAt: item.lastReviewedAt,
      lockedAt: item.lockedAt,
      archivedAt: item.archivedAt,
      committedSpendCount: item.committedSpendCount ?? 0,
      actualSpendCount: item.actualSpendCount ?? 0,
      reviewNote: item.reviewNote ?? "",
    }));

    return {
      format: "csv",
      generatedAt: new Date().toISOString(),
      summary,
      reviewQueue: {
        total: reviewQueue.total,
      },
      data: toCsv(rows),
    };
  },

  async runAlertSweep(session: RequestSession, input: BudgetAlertSweepInput) {
    const reviewQueue = await this.listReviewQueue(session, {
      period: input.period,
      risk: input.risk,
    });

    const alertCandidates = selectBudgetAlertCandidates(reviewQueue.items);

    if (!alertCandidates.length) {
      return {
        alertsCreated: 0,
        recipientCount: 0,
        linesReviewed: reviewQueue.total,
      };
    }

    const recipients = input.notifyAllAdmins
      ? await db.user.findMany({
          where: {
            tenantId: session.tenant.id,
            isActive: true,
            role: { in: ["OWNER", "ADMIN"] },
          },
          select: { id: true },
        })
      : [{ id: session.user.id }];

    const userIds = Array.from(
      new Set<string>(
        recipients.map((user: any) => String(user.id)).filter(Boolean),
      ),
    );
    const topRisk = alertCandidates.slice(0, 5).map((item: any) => ({
      id: item.id,
      team: item.team,
      owner: item.owner,
      period: item.period,
      riskLevel: item.riskLevel,
      utilizationPercent: item.utilizationPercent,
      linkedSpendCount: item.linkedSpendPreview?.length ?? 0,
    }));

    if (userIds.length) {
      await notificationsService.createForUsers({
        tenantId: session.tenant.id,
        userIds,
        title: `Budget alert sweep for ${session.tenant.name}`,
        body: `${alertCandidates.length} budget lines need finance attention. Highest-risk teams: ${topRisk
          .map((item: any) => item.team)
          .join(", ")}.`,
        type: "WARNING",
        category: "FINANCE",
        actionLabel: "Open Budget",
        actionUrl: "/workspace/budget",
        sourceType: "budget_alert_sweep",
        sourceId: session.tenant.id,
        metadataJson: {
          linesReviewed: reviewQueue.total,
          alertCandidates: topRisk,
        },
        createdBy: session.user.id,
      });
    }

    await db.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "budget.alert_sweep.run",
        entityType: "budget_allocation",
        entityId: alertCandidates[0]?.id ?? session.tenant.id,
        payload: JSON.stringify({
          period: input.period,
          risk: input.risk,
          alertsCreated: alertCandidates.length,
          recipientCount: userIds.length,
        }),
      },
    });

    return {
      alertsCreated: alertCandidates.length,
      recipientCount: userIds.length,
      linesReviewed: reviewQueue.total,
      topRisk,
    };
  },

  async createAllocation(
    session: RequestSession,
    input: CreateBudgetAllocationInput,
  ) {
    const riskLevel = deriveRiskLevel({
      allocated: input.allocated,
      committed: input.committed,
      actual: input.actual,
    });

    const created = await db.budgetAllocation.create({
      data: {
        tenantId: session.tenant.id,
        createdBy: session.user.id,
        team: input.team,
        owner: input.owner,
        period: input.period,
        allocated: input.allocated,
        committed: input.committed,
        actual: input.actual,
        forecastCommitted: input.forecastCommitted,
        forecastActual: input.forecastActual,
        reviewNote: input.reviewNote,
        riskLevel,
      },
    });

    await createBudgetVersion(session, created, "Initial allocation created.");

    await db.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "budget.allocation.create",
        entityType: "budget_allocation",
        entityId: created.id,
      },
    });

    return mapBudgetLine(created);
  },

  async updateAllocation(
    session: RequestSession,
    allocationId: string,
    input: UpdateBudgetAllocationInput,
  ) {
    const existing = await db.budgetAllocation.findFirst({
      where: { id: allocationId, tenantId: session.tenant.id },
    });

    if (!existing) {
      throw new Error("Budget allocation not found.");
    }

    if (input.status) {
      assertValidStatusTransition(existing.status, input.status);
    }

    const nextValues = {
      allocated: input.allocated ?? existing.allocated,
      committed: input.committed ?? existing.committed,
      actual: input.actual ?? existing.actual,
      forecastCommitted:
        input.forecastCommitted ??
        existing.forecastCommitted ??
        existing.committed,
      forecastActual:
        input.forecastActual ?? existing.forecastActual ?? existing.actual,
      status: input.status ?? existing.status,
    };

    const nextReviewNote = input.reviewNote ?? existing.reviewNote;
    const activeLinksCount = await db.budgetAllocationSpendLink.count({
      where: {
        tenantId: session.tenant.id,
        budgetAllocationId: existing.id,
        releasedAt: null,
      },
    });

    if (nextValues.status === "LOCKED" && !nextReviewNote?.trim()) {
      throw new Error(
        "Locked budget allocations require a finance review note.",
      );
    }

    if (nextValues.status === "ARCHIVED" && activeLinksCount > 0) {
      throw new Error(
        "Release active linked spend before archiving this budget allocation.",
      );
    }

    const updated = await db.budgetAllocation.update({
      where: { id: existing.id },
      data: {
        period: input.period ?? existing.period,
        allocated: nextValues.allocated,
        committed: nextValues.committed,
        actual: nextValues.actual,
        forecastCommitted: nextValues.forecastCommitted,
        forecastActual: nextValues.forecastActual,
        status: nextValues.status,
        reviewNote: nextReviewNote,
        riskLevel: deriveRiskLevel(nextValues),
        versionNumber: { increment: 1 },
        approvedAt:
          nextValues.status === "ACTIVE" && existing.status !== "ACTIVE"
            ? new Date()
            : existing.approvedAt,
        lastReviewedAt: input.reviewNote?.trim()
          ? new Date()
          : existing.lastReviewedAt,
        lockedAt:
          nextValues.status === "LOCKED"
            ? new Date()
            : nextValues.status === "ACTIVE"
              ? null
              : existing.lockedAt,
        archivedAt:
          nextValues.status === "ARCHIVED" ? new Date() : existing.archivedAt,
      },
    });

    await createBudgetVersion(
      session,
      updated,
      input.reviewNote?.trim() ||
        `Budget allocation updated to ${updated.status}.`,
    );

    await db.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "budget.allocation.update",
        entityType: "budget_allocation",
        entityId: updated.id,
        payload: JSON.stringify(input),
      },
    });

    return mapBudgetLine(updated);
  },
};
