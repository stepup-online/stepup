import { prisma } from "../../lib/prisma";
import { filesService } from "../files/files.service";
import type { RequestSession } from "../../types/fastify";
import type {
  ApplySpendToBudgetInput,
  AttachSpendReceiptInput,
  CreateSpendRequestInput,
  ExportSpendRequestsQueryInput,
  ListSpendRequestsQueryInput,
  SpendOpsQueryInput,
  UpdateSpendRequestStatusInput
} from "./spend.schema";

const db = prisma as any;
const REIMBURSEMENT_PAYABLE_CODE = "LIAB-EMP-REIMB";
const CASH_ACCOUNT_CODE = "ASSET-BANK-OPS";
const RECEIPT_REQUIRED_THRESHOLD = 1500;
const AUTO_REVIEW_THRESHOLD = 10000;

function normalizeCategory(category: string) {
  return category
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 20) || "GENERAL";
}

async function ensureBookAccount(
  session: RequestSession,
  input: { code: string; name: string; type: string; category: string }
) {
  const existing = await db.bookAccount.findFirst({
    where: {
      tenantId: session.tenant.id,
      code: input.code
    }
  });

  if (existing) {
    return existing;
  }

  return db.bookAccount.create({
    data: {
      tenantId: session.tenant.id,
      code: input.code,
      name: input.name,
      type: input.type,
      category: input.category
    }
  });
}

async function ledgerPostingExists(session: RequestSession, reference: string) {
  const existing = await db.ledgerEntry.findFirst({
    where: {
      tenantId: session.tenant.id,
      reference
    }
  });

  return Boolean(existing);
}

async function createBalancedEntry(
  session: RequestSession,
  input: {
    primaryAccountId: string;
    counterAccountId: string;
    description: string;
    reference: string;
    amount: number;
  }
) {
  if (input.amount <= 0) {
    return;
  }

  await prisma.$transaction(async (tx) => {
    await tx.ledgerEntry.create({
      data: {
        tenantId: session.tenant.id,
        accountId: input.primaryAccountId,
        description: input.description,
        debit: input.amount,
        credit: 0,
        reference: input.reference
      }
    });

    await tx.ledgerEntry.create({
      data: {
        tenantId: session.tenant.id,
        accountId: input.counterAccountId,
        description: input.description,
        debit: 0,
        credit: input.amount,
        reference: input.reference
      }
    });

    await tx.bookAccount.update({
      where: { id: input.primaryAccountId },
      data: {
        balance: { increment: input.amount }
      }
    });

    await tx.bookAccount.update({
      where: { id: input.counterAccountId },
      data: {
        balance: { increment: -input.amount }
      }
    });
  });
}

async function ensureSpendAccounts(session: RequestSession, category: string) {
  const normalizedCategory = normalizeCategory(category);
  const expenseAccount = await ensureBookAccount(session, {
    code: `EXP-${normalizedCategory}`,
    name: `${category} Expense`,
    type: "OPERATING_EXPENSE",
    category: "EXPENSE"
  });
  const reimbursementPayable = await ensureBookAccount(session, {
    code: REIMBURSEMENT_PAYABLE_CODE,
    name: "Employee Reimbursements Payable",
    type: "CURRENT_LIABILITY",
    category: "LIABILITY"
  });
  const operatingBank = await ensureBookAccount(session, {
    code: CASH_ACCOUNT_CODE,
    name: "Operating Bank Account",
    type: "CURRENT_ASSET",
    category: "ASSET"
  });

  return {
    expenseAccount,
    reimbursementPayable,
    operatingBank
  };
}

async function postApprovalAccrual(session: RequestSession, request: any) {
  const reference = `SPEND-APPROVAL-${request.id}`;
  if (await ledgerPostingExists(session, reference)) {
    return;
  }

  const accounts = await ensureSpendAccounts(session, request.category);
  await createBalancedEntry(session, {
    primaryAccountId: accounts.expenseAccount.id,
    counterAccountId: accounts.reimbursementPayable.id,
    description: `Spend approved for ${request.employee} at ${request.merchant}`,
    reference,
    amount: request.amount
  });
}

async function postReimbursementSettlement(session: RequestSession, request: any) {
  const reference = `SPEND-REIMBURSE-${request.id}`;
  if (await ledgerPostingExists(session, reference)) {
    return;
  }

  const accounts = await ensureSpendAccounts(session, request.category);
  await createBalancedEntry(session, {
    primaryAccountId: accounts.reimbursementPayable.id,
    counterAccountId: accounts.operatingBank.id,
    description: `Spend reimbursed for ${request.employee} at ${request.merchant}`,
    reference,
    amount: request.amount
  });
}

function assertValidTransition(fromStatus: string, toStatus: string) {
  const allowedTransitions: Record<string, string[]> = {
    PENDING: ["APPROVED", "FLAGGED"],
    FLAGGED: ["PENDING", "APPROVED"],
    APPROVED: ["FLAGGED", "REIMBURSED"],
    REIMBURSED: []
  };

  if (fromStatus === toStatus) {
    return;
  }

  if (!allowedTransitions[fromStatus]?.includes(toStatus)) {
    throw new Error(`Spend request cannot move from ${fromStatus} to ${toStatus}.`);
  }
}

function buildSpendWhere(session: RequestSession, query?: ListSpendRequestsQueryInput) {
  const search = query?.q?.trim();
  const category = query?.category?.trim();
  const filters: any[] = [{ tenantId: session.tenant.id }];

  if (query?.status) {
    filters.push({ status: query.status });
  }

  if (category) {
    filters.push({ category: { contains: category, mode: "insensitive" } });
  }

  if (search) {
    filters.push({
      OR: [
        { employee: { contains: search, mode: "insensitive" } },
        { merchant: { contains: search, mode: "insensitive" } },
        { category: { contains: search, mode: "insensitive" } },
        { policyNote: { contains: search, mode: "insensitive" } }
      ]
    });
  }

  return { AND: filters };
}

function normalizePolicyReason(input: string) {
  return input.trim();
}

export function evaluateSpendPolicy(input: {
  amount: number;
  category: string;
  receiptAssetId?: string | null;
  policyNote?: string | null;
  spendMode?: string | null;
  cardLabel?: string | null;
  cardLast4?: string | null;
}) {
  const category = input.category.trim().toLowerCase();
  const reasons: string[] = [];

  if (input.amount >= RECEIPT_REQUIRED_THRESHOLD && !input.receiptAssetId) {
    reasons.push(`Receipt required for spends above INR ${RECEIPT_REQUIRED_THRESHOLD}.`);
  }

  if (input.amount >= AUTO_REVIEW_THRESHOLD) {
    reasons.push(`Finance review required for spends above INR ${AUTO_REVIEW_THRESHOLD}.`);
  }

  if (/(gift|alcohol|personal|luxury)/i.test(category)) {
    reasons.push("Category requires manual policy review.");
  }

  if (input.policyNote && input.policyNote.trim().length > 280) {
    reasons.push("Policy note is unusually long and should be reviewed.");
  }

  if (input.spendMode === "CARD" && (!input.cardLabel || !input.cardLast4)) {
    reasons.push("Corporate card spend should include card identity for audit traceability.");
  }

  const normalizedReasons = reasons.map(normalizePolicyReason);
  const policyStatus = normalizedReasons.some((reason) => reason.includes("Receipt required"))
    ? "RECEIPT_REQUIRED"
    : normalizedReasons.length
      ? "REVIEW"
      : "CLEAR";

  return {
    policyStatus,
    policyReasons: normalizedReasons,
    normalizedPolicyNote: normalizedReasons.length
      ? [input.policyNote?.trim(), ...normalizedReasons].filter(Boolean).join(" ")
      : input.policyNote?.trim() || null
  };
}

export function buildSpendReceiptExtraction(input: {
  name: string;
  contentType: string;
  merchant: string;
  amount: number;
  category: string;
}) {
  const contentType = input.contentType.toLowerCase();
  const confidence = contentType.includes("pdf") ? 0.82 : contentType.startsWith("image/") ? 0.74 : 0.55;

  return {
    sourceName: input.name,
    contentType: input.contentType,
    extractedMerchant: input.merchant,
    extractedAmount: input.amount,
    extractedCategory: normalizeCategory(input.category),
    confidence,
    extractedAt: new Date().toISOString()
  };
}

export function deriveSpendAutomationState(input: {
  status: string;
  policyStatus: string;
  receiptAssetId?: string | null;
  approvedAt?: Date | string | null;
  reimbursedAt?: Date | string | null;
}) {
  if (input.status === "REIMBURSED" || input.reimbursedAt) {
    return "COMPLETE";
  }
  if (input.policyStatus === "RECEIPT_REQUIRED" && !input.receiptAssetId) {
    return "RECEIPT_MISSING";
  }
  if (input.status === "FLAGGED" || input.policyStatus === "REVIEW") {
    return "REVIEW_REQUIRED";
  }
  if (input.status === "APPROVED" || input.approvedAt) {
    return "READY_FOR_REIMBURSEMENT";
  }
  return "READY_FOR_APPROVAL";
}

function deriveBudgetRiskLevel(item: {
  allocated: number;
  committed: number;
  actual: number;
  status?: string;
}) {
  const totalUsed = item.actual + item.committed;
  const utilizationPercent = item.allocated > 0 ? Math.round((totalUsed / item.allocated) * 100) : 0;

  if (totalUsed > item.allocated || utilizationPercent >= 100) {
    return "HIGH";
  }

  if (utilizationPercent >= 85 || item.status === "LOCKED") {
    return "MEDIUM";
  }

  return "LOW";
}

async function hydrateBudgetLinks(session: RequestSession, requests: any[]) {
  if (!requests.length) {
    return requests;
  }

  const requestIds = requests.map((request) => request.id);
  const links = await db.budgetAllocationSpendLink.findMany({
    where: {
      tenantId: session.tenant.id,
      spendRequestId: { in: requestIds }
    },
    orderBy: { createdAt: "desc" }
  });

  const allocationIds = [...new Set(links.map((link: any) => link.budgetAllocationId))];
  const allocations = allocationIds.length
    ? await db.budgetAllocation.findMany({
        where: {
          tenantId: session.tenant.id,
          id: { in: allocationIds }
        },
        select: {
          id: true,
          team: true,
          owner: true,
          period: true
        }
      })
    : [];
  const allocationMap = new Map<string, any>(allocations.map((allocation: any) => [allocation.id, allocation]));
  const linksByRequestId = new Map<string, any[]>();

  for (const link of links) {
    const bucket = linksByRequestId.get(link.spendRequestId) ?? [];
    const allocation: any = allocationMap.get(link.budgetAllocationId) ?? null;
    bucket.push({
      id: link.id,
      budgetAllocationId: link.budgetAllocationId,
      appliedMode: link.appliedMode,
      amount: link.amount,
      releasedAt: link.releasedAt,
      budgetTeam: allocation?.team ?? null,
      budgetOwner: allocation?.owner ?? null,
      budgetPeriod: allocation?.period ?? null
    });
    linksByRequestId.set(link.spendRequestId, bucket);
  }

  return requests.map((request) => ({
    ...request,
    budgetLinks: linksByRequestId.get(request.id) ?? []
  }));
}

type SpendReadiness = {
  requestId: string;
  blockers: string[];
  warnings: string[];
  recommendedActions: string[];
  canApprove: boolean;
  canReimburse: boolean;
};

type SpendOpsItem = {
  id: string;
  employee: string;
  merchant: string;
  category: string;
  status: string;
  priority: "CRITICAL" | "HIGH" | "MEDIUM";
  reasons: string[];
  amount: number;
};

type SpendAccountingSummary = {
  requestId: string;
  employee: string;
  merchant: string;
  category: string;
  status: string;
  references: string[];
  journalCount: number;
  totalDebit: number;
  totalCredit: number;
  journals: Array<{
    reference: string;
    description: string;
    entryDate: string;
    debit: number;
    credit: number;
    lines: Array<{
      accountId: string;
      code: string;
      name: string;
      category: string;
      debit: number;
      credit: number;
      balance: number;
    }>;
  }>;
};

function differenceInDays(from: Date, to: Date) {
  return Math.floor((to.getTime() - from.getTime()) / (1000 * 60 * 60 * 24));
}

function buildSpendReadiness(request: any): SpendReadiness {
  const blockers: string[] = [];
  const warnings: string[] = [];
  const recommendedActions: string[] = [];
  const activeBudgetLinks = (request.budgetLinks ?? []).filter((link: any) => !link.releasedAt);
  const hasCommittedLink = activeBudgetLinks.some((link: any) => link.appliedMode === "COMMITTED");
  const hasActualLink = activeBudgetLinks.some((link: any) => link.appliedMode === "ACTUAL");
  const now = new Date();

  if (request.policyStatus === "RECEIPT_REQUIRED" && !request.receiptAssetId) {
    blockers.push("Receipt is required before this spend can move forward.");
    recommendedActions.push("Attach the receipt before approval.");
  }

  if (request.spendMode === "CARD" && (!request.cardLabel || !request.cardLast4)) {
    blockers.push("Card spend requires card label and last four digits.");
    recommendedActions.push("Record the corporate card identity before approval.");
  }

  if (request.receiptAssetId && !request.receiptExtraction) {
    warnings.push("Receipt is attached but extraction metadata has not been captured yet.");
    recommendedActions.push("Run spend automation to refresh receipt extraction and policy posture.");
  }

  if (request.status === "REIMBURSED" && !request.approvedAt) {
    blockers.push("Reimbursement is blocked until the request has an approval record.");
  }

  if (hasActualLink && !["APPROVED", "REIMBURSED"].includes(request.status)) {
    blockers.push("Actual budget posting exists while the spend request is not yet approved.");
  }

  if (request.status === "APPROVED" && !activeBudgetLinks.length) {
    warnings.push("Approved spend is not linked to any budget line yet.");
    recommendedActions.push("Reserve or post the approved spend into the correct budget.");
  }

  if (request.status === "FLAGGED" && request.flaggedAt && differenceInDays(new Date(request.flaggedAt), now) >= 3) {
    warnings.push("Flagged spend has been waiting for finance follow-up for more than 3 days.");
  }

  if (request.status === "APPROVED" && request.approvedAt && differenceInDays(new Date(request.approvedAt), now) >= 5) {
    warnings.push("Approved spend is waiting on reimbursement for more than 5 days.");
    recommendedActions.push("Complete reimbursement or document the payout delay.");
  }

  if (request.status === "PENDING" && request.policyStatus === "REVIEW") {
    warnings.push("Finance review is still pending on this spend request.");
  }

  if (request.automationState === "REVIEW_REQUIRED") {
    warnings.push("Policy automation still expects finance review on this spend.");
  }

  if (hasCommittedLink && !hasActualLink && request.status === "REIMBURSED") {
    warnings.push("Committed budget has not yet been converted into actual spend.");
    recommendedActions.push("Post actual spend into budget to close the control loop.");
  }

  return {
    requestId: request.id,
    blockers,
    warnings,
    recommendedActions: Array.from(new Set(recommendedActions)),
    canApprove: blockers.length === 0 && ["PENDING", "FLAGGED"].includes(request.status),
    canReimburse:
      blockers.length === 0 &&
      request.status === "APPROVED" &&
      (hasActualLink || activeBudgetLinks.length === 0)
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
    }, new Set<string>())
  );

  const escape = (value: unknown) => `"${stringifyExportValue(value).replace(/"/g, "\"\"")}"`;
  const body = rows.map((row) => headers.map((header) => escape(row[header])).join(","));

  return [headers.join(","), ...body].join("\n");
}

export const spendService = {
  async listRequests(session: RequestSession, query: ListSpendRequestsQueryInput) {
    const page = query.page ?? 1;
    const pageSize = query.pageSize ?? 12;
    const where = buildSpendWhere(session, query);
    const [items, total] = await Promise.all([
      db.spendRequest.findMany({
        where,
        orderBy: { updatedAt: "desc" },
        skip: (page - 1) * pageSize,
        take: pageSize
      }),
      db.spendRequest.count({ where })
    ]);

    return {
      items: await hydrateBudgetLinks(session, items),
      meta: {
        page,
        pageSize,
        total,
        hasNextPage: page * pageSize < total
      }
    };
  },

  async getSummary(session: RequestSession) {
    const where = { tenantId: session.tenant.id };

    // Offload heavy calculation (sums, averages, counts) directly to the database
    // instead of fetching all records into application memory to prevent O(N) memory allocations
    const [aggregations, statusGroups, policyGroups, largestRequest] = await Promise.all([
      db.spendRequest.aggregate({
        where,
        _sum: { amount: true },
        _avg: { amount: true },
        _count: { id: true }
      }),
      db.spendRequest.groupBy({
        by: ["status"],
        where,
        _sum: { amount: true },
        _count: { id: true }
      }),
      db.spendRequest.groupBy({
        by: ["policyStatus"],
        where,
        _count: { id: true }
      }),
      db.spendRequest.findFirst({
        where,
        orderBy: { amount: "desc" },
        select: { merchant: true, amount: true }
      })
    ]);

    const totalRequests = aggregations._count.id;

    const getStatusCount = (status: string) => statusGroups.find((g: any) => g.status === status)?._count.id ?? 0;
    const getStatusAmount = (status: string) => statusGroups.find((g: any) => g.status === status)?._sum.amount ?? 0;
    const getPolicyCount = (status: string) => policyGroups.find((g: any) => g.policyStatus === status)?._count.id ?? 0;

    const approvedCount = getStatusCount("APPROVED");
    const flaggedCount = getStatusCount("FLAGGED");
    const clearPolicyCount = getPolicyCount("CLEAR");

    return {
      totalAmount: aggregations._sum.amount ?? 0,
      totalRequests,
      pending: getStatusCount("PENDING"),
      approved: approvedCount,
      flagged: flaggedCount,
      reimbursed: getStatusCount("REIMBURSED"),
      receiptRequired: getPolicyCount("RECEIPT_REQUIRED"),
      underReview: getPolicyCount("REVIEW"),
      pendingAmount: getStatusAmount("PENDING"),
      approvedAmount: getStatusAmount("APPROVED"),
      flaggedAmount: getStatusAmount("FLAGGED"),
      reimbursedAmount: getStatusAmount("REIMBURSED"),
      averageAmount: aggregations._avg.amount ?? 0,
      approvalRate: totalRequests ? Math.round((approvedCount / totalRequests) * 100) : 0,
      flaggedRate: totalRequests ? Math.round((flaggedCount / totalRequests) * 100) : 0,
      largestRequestMerchant: largestRequest?.merchant ?? null,
      largestRequestAmount: largestRequest?.amount ?? 0,
      policyClearRate: totalRequests ? Math.round((clearPolicyCount / totalRequests) * 100) : 0
    };
  },

  async getOpsQueue(session: RequestSession, query: SpendOpsQueryInput) {
    const requests = await hydrateBudgetLinks(
      session,
      await db.spendRequest.findMany({
        where: buildSpendWhere(session, {
          page: 1,
          pageSize: 100,
          status: query.status,
          category: query.category
        }),
        orderBy: { updatedAt: "desc" },
        take: 100
      })
    );

    const items = requests
      .map((request: any) => {
        const readiness = buildSpendReadiness(request);
        const reasons = [...readiness.blockers, ...readiness.warnings];
        if (!reasons.length) {
          return null;
        }

        const priority: SpendOpsItem["priority"] = readiness.blockers.length
          ? "CRITICAL"
          : request.status === "FLAGGED" || request.policyStatus === "REVIEW"
            ? "HIGH"
            : "MEDIUM";

        return {
          id: request.id,
          employee: request.employee,
          merchant: request.merchant,
          category: request.category,
          status: request.status,
          priority,
          reasons,
          amount: request.amount
        };
      })
      .filter((item): item is SpendOpsItem => Boolean(item))
      .sort((left: SpendOpsItem, right: SpendOpsItem) => {
        const rank = { CRITICAL: 0, HIGH: 1, MEDIUM: 2 };
        return rank[left.priority] - rank[right.priority];
      });

    return {
      items,
      total: items.length,
      critical: items.filter((item: SpendOpsItem) => item.priority === "CRITICAL").length,
      high: items.filter((item: SpendOpsItem) => item.priority === "HIGH").length,
      medium: items.filter((item: SpendOpsItem) => item.priority === "MEDIUM").length
    };
  },

  async getRequestReadiness(session: RequestSession, requestId: string) {
    const request = await db.spendRequest.findFirst({
      where: { id: requestId, tenantId: session.tenant.id }
    });

    if (!request) {
      throw new Error("Spend request not found.");
    }

    const [hydrated] = await hydrateBudgetLinks(session, [request]);
    return buildSpendReadiness(hydrated);
  },

  async getRequestAccountingSummary(session: RequestSession, requestId: string) {
    const request = await db.spendRequest.findFirst({
      where: { id: requestId, tenantId: session.tenant.id }
    });

    if (!request) {
      throw new Error("Spend request not found.");
    }

    const references = [`SPEND-APPROVAL-${request.id}`, `SPEND-REIMBURSE-${request.id}`];
    const entries = await db.ledgerEntry.findMany({
      where: {
        tenantId: session.tenant.id,
        reference: { in: references }
      },
      include: {
        account: true
      },
      orderBy: [{ entryDate: "desc" }, { createdAt: "desc" }]
    });

    const journalGroups = new Map<string, SpendAccountingSummary["journals"][number]>();

    for (const entry of entries as any[]) {
      const journalKey = [entry.reference, entry.description, new Date(entry.entryDate).toISOString()].join("|");
      const journal = journalGroups.get(journalKey) ?? {
        reference: entry.reference,
        description: entry.description,
        entryDate: new Date(entry.entryDate).toISOString(),
        debit: 0,
        credit: 0,
        lines: [] as SpendAccountingSummary["journals"][number]["lines"]
      };

      journal.debit += entry.debit;
      journal.credit += entry.credit;
      journal.lines.push({
        accountId: entry.account.id,
        code: entry.account.code,
        name: entry.account.name,
        category: entry.account.category,
        debit: entry.debit,
        credit: entry.credit,
        balance: entry.account.balance
      });
      journalGroups.set(journalKey, journal);
    }

    return {
      requestId: request.id,
      employee: request.employee,
      merchant: request.merchant,
      category: request.category,
      status: request.status,
      references,
      journalCount: journalGroups.size,
      totalDebit: entries.reduce((sum: number, entry: any) => sum + entry.debit, 0),
      totalCredit: entries.reduce((sum: number, entry: any) => sum + entry.credit, 0),
      journals: Array.from(journalGroups.values())
    } satisfies SpendAccountingSummary;
  },

  async exportRequests(session: RequestSession, query: ExportSpendRequestsQueryInput) {
    const requests = await this.listRequests(session, query);
    const summary = await this.getSummary(session);

    if (query.format === "json") {
      return {
        format: "json",
        generatedAt: new Date().toISOString(),
        data: {
          filters: {
            q: query.q ?? null,
            status: query.status ?? "ALL",
            category: query.category ?? null
          },
          summary,
          requests
        }
      };
    }

    const rows = requests.items.map((request: any) => ({
      employee: request.employee,
      merchant: request.merchant,
      category: request.category,
      amount: request.amount,
      status: request.status,
      policyStatus: request.policyStatus,
      receiptAttached: Boolean(request.receiptAssetId),
      submittedAt: request.submittedAt,
      approvedAt: request.approvedAt,
      flaggedAt: request.flaggedAt,
      reimbursedAt: request.reimbursedAt,
      budgetLinks: (request.budgetLinks ?? [])
        .map((link: any) => `${link.appliedMode}:${link.budgetTeam ?? "Budget"}:${link.budgetOwner ?? "Owner"}${link.releasedAt ? ":released" : ""}`)
        .join(" | "),
      policyReasons: (request.policyReasons ?? []).join(" | "),
      policyNote: request.policyNote ?? ""
    }));

    return {
      format: "csv",
      generatedAt: new Date().toISOString(),
      summary,
      data: toCsv(rows)
    };
  },

  async createRequest(session: RequestSession, input: CreateSpendRequestInput) {
    const policyEvaluation = evaluateSpendPolicy({
      amount: input.amount,
      category: input.category,
      policyNote: input.policyNote,
      spendMode: input.spendMode,
      cardLabel: input.cardLabel,
      cardLast4: input.cardLast4
    });
    const created = await db.spendRequest.create({
      data: {
        tenantId: session.tenant.id,
        createdBy: session.user.id,
        employee: input.employee,
        merchant: input.merchant,
        category: input.category,
        amount: input.amount,
        spendMode: input.spendMode,
        cardLabel: input.cardLabel?.trim() || null,
        cardLast4: input.cardLast4?.trim() || null,
        policyNote: policyEvaluation.normalizedPolicyNote,
        policyStatus: policyEvaluation.policyStatus,
        policyReasons: policyEvaluation.policyReasons,
        automationState: deriveSpendAutomationState({
          status: "PENDING",
          policyStatus: policyEvaluation.policyStatus,
          receiptAssetId: null
        }),
        policyEvaluatedAt: new Date(),
        submittedAt: new Date()
      }
    });

    await db.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "spend.request.create",
        entityType: "spend_request",
        entityId: created.id
      }
    });

    return created;
  },

  async attachReceipt(session: RequestSession, requestId: string, input: AttachSpendReceiptInput) {
    const existing = await db.spendRequest.findFirst({
      where: { id: requestId, tenantId: session.tenant.id }
    });

    if (!existing) {
      throw new Error("Spend request not found.");
    }

    const asset = await filesService.uploadAsset(session, {
      folder: "spend-receipts",
      name: input.name,
      contentType: input.contentType,
      contentBase64: input.contentBase64,
      sizeBytes: input.sizeBytes ?? 0,
      entityType: "spend_request",
      entityId: existing.id
    });

    const extraction = buildSpendReceiptExtraction({
      name: input.name,
      contentType: input.contentType,
      merchant: existing.merchant,
      amount: existing.amount,
      category: existing.category
    });

    const policyEvaluation = evaluateSpendPolicy({
      amount: existing.amount,
      category: existing.category,
      receiptAssetId: asset.id,
      policyNote: existing.policyNote,
      spendMode: existing.spendMode,
      cardLabel: existing.cardLabel,
      cardLast4: existing.cardLast4
    });

    const updated = await db.spendRequest.update({
      where: { id: existing.id },
      data: {
        receiptAssetId: asset.id,
        receiptExtraction: extraction,
        policyStatus: policyEvaluation.policyStatus,
        policyReasons: policyEvaluation.policyReasons,
        policyNote: policyEvaluation.normalizedPolicyNote,
        automationState: deriveSpendAutomationState({
          status: existing.status,
          policyStatus: policyEvaluation.policyStatus,
          receiptAssetId: asset.id,
          approvedAt: existing.approvedAt,
          reimbursedAt: existing.reimbursedAt
        }),
        policyEvaluatedAt: new Date()
      }
    });

    await db.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "spend.request.attach_receipt",
        entityType: "spend_request",
        entityId: updated.id,
        payload: JSON.stringify({ receiptAssetId: asset.id })
      }
    });

    return {
      request: updated,
      asset
    };
  },

  async updateStatus(session: RequestSession, requestId: string, input: UpdateSpendRequestStatusInput) {
    const existing = await db.spendRequest.findFirst({
      where: { id: requestId, tenantId: session.tenant.id }
    });

    if (!existing) {
      throw new Error("Spend request not found.");
    }

    assertValidTransition(existing.status, input.status);

    const decisionNote = input.note?.trim();

    if (input.status === "FLAGGED" && !decisionNote) {
      throw new Error("Flagged spend requests require a finance note.");
    }

    if (existing.status === "FLAGGED" && input.status === "APPROVED" && !decisionNote) {
      throw new Error("Resolving a flagged spend request requires a finance note.");
    }

    if (input.status === "APPROVED" && existing.policyStatus === "RECEIPT_REQUIRED") {
      throw new Error("Attach a receipt before approving this spend request.");
    }

    const [hydrated] = await hydrateBudgetLinks(session, [existing]);
    const activeBudgetLinks = (hydrated.budgetLinks ?? []).filter((link: any) => !link.releasedAt);
    const hasActualLink = activeBudgetLinks.some((link: any) => link.appliedMode === "ACTUAL");

    if (input.status === "APPROVED") {
      await postApprovalAccrual(session, existing);
    }

    if (input.status === "REIMBURSED") {
      if (existing.status !== "APPROVED") {
        throw new Error("Only approved spend requests can be reimbursed.");
      }
      if (activeBudgetLinks.length > 0 && !hasActualLink) {
        throw new Error("Convert committed budget into actual spend before reimbursement.");
      }
      await postReimbursementSettlement(session, existing);
    }

    const nextPolicyNote = decisionNote
      ? [existing.policyNote?.trim(), decisionNote].filter(Boolean).join(" ").slice(0, 500)
      : existing.policyNote;
    const nextAutomationState = deriveSpendAutomationState({
      status: input.status,
      policyStatus: existing.policyStatus,
      receiptAssetId: existing.receiptAssetId,
      approvedAt: input.status === "APPROVED" ? new Date() : existing.approvedAt,
      reimbursedAt: input.status === "REIMBURSED" ? new Date() : existing.reimbursedAt
    });

    const updated = await db.spendRequest.update({
      where: { id: existing.id },
      data: {
        status: input.status,
        policyNote: nextPolicyNote,
        approvedAt: input.status === "APPROVED" ? new Date() : existing.approvedAt,
        reimbursedAt: input.status === "REIMBURSED" ? new Date() : existing.reimbursedAt,
        flaggedAt: input.status === "FLAGGED" ? new Date() : null,
        financeReference: input.financeReference?.trim() || existing.financeReference,
        automationState: nextAutomationState,
        policyEvaluatedAt: new Date()
      }
    });

    await db.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "spend.request.update_status",
        entityType: "spend_request",
        entityId: updated.id,
        payload: JSON.stringify({
          status: input.status,
          note: decisionNote ?? null,
          financeReference: input.financeReference?.trim() || null
        })
      }
    });

    return updated;
  },

  async runAutomationSweep(session: RequestSession) {
    const requests = await db.spendRequest.findMany({
      where: { tenantId: session.tenant.id },
      orderBy: { updatedAt: "desc" },
      take: 200
    });

    let refreshed = 0;
    let flagged = 0;

    for (const request of requests) {
      const policyEvaluation = evaluateSpendPolicy({
        amount: request.amount,
        category: request.category,
        receiptAssetId: request.receiptAssetId,
        policyNote: request.policyNote,
        spendMode: request.spendMode,
        cardLabel: request.cardLabel,
        cardLast4: request.cardLast4
      });

      const nextAutomationState = deriveSpendAutomationState({
        status:
          request.status === "PENDING" && policyEvaluation.policyStatus === "REVIEW"
            ? "FLAGGED"
            : request.status,
        policyStatus: policyEvaluation.policyStatus,
        receiptAssetId: request.receiptAssetId,
        approvedAt: request.approvedAt,
        reimbursedAt: request.reimbursedAt
      });

      const nextStatus =
        request.status === "PENDING" && policyEvaluation.policyStatus === "REVIEW" ? "FLAGGED" : request.status;

      const needsUpdate =
        request.policyStatus !== policyEvaluation.policyStatus ||
        JSON.stringify(request.policyReasons ?? []) !== JSON.stringify(policyEvaluation.policyReasons) ||
        request.automationState !== nextAutomationState ||
        request.status !== nextStatus;

      if (!needsUpdate) {
        continue;
      }

      refreshed += 1;
      if (request.status !== nextStatus && nextStatus === "FLAGGED") {
        flagged += 1;
      }

      await db.spendRequest.update({
        where: { id: request.id },
        data: {
          status: nextStatus,
          policyStatus: policyEvaluation.policyStatus,
          policyReasons: policyEvaluation.policyReasons,
          policyNote: policyEvaluation.normalizedPolicyNote,
          automationState: nextAutomationState,
          policyEvaluatedAt: new Date(),
          flaggedAt: nextStatus === "FLAGGED" && request.flaggedAt == null ? new Date() : request.flaggedAt
        }
      });
    }

    return {
      refreshed,
      autoFlagged: flagged,
      scanned: requests.length
    };
  },

  async applyToBudget(session: RequestSession, requestId: string, input: ApplySpendToBudgetInput) {
    const [request, allocation] = await Promise.all([
      db.spendRequest.findFirst({
        where: { id: requestId, tenantId: session.tenant.id }
      }),
      db.budgetAllocation.findFirst({
        where: {
          id: input.allocationId,
          tenantId: session.tenant.id
        }
      })
    ]);

    if (!request) {
      throw new Error("Spend request not found.");
    }

    if (!allocation) {
      throw new Error("Budget allocation not found.");
    }

    if (allocation.status === "ARCHIVED") {
      throw new Error("Archived budget allocations cannot receive spend.");
    }

    if (allocation.status !== "ACTIVE") {
      throw new Error("Only active budget allocations can receive spend.");
    }

    if (input.mode === "ACTUAL" && !["APPROVED", "REIMBURSED"].includes(request.status)) {
      throw new Error("Only approved spend requests can be posted into budget actuals.");
    }

    if (input.mode === "COMMITTED" && request.status === "FLAGGED") {
      throw new Error("Resolve the flagged review before reserving budget for this spend.");
    }

    const existingActiveLink = await db.budgetAllocationSpendLink.findFirst({
      where: {
        tenantId: session.tenant.id,
        spendRequestId: request.id,
        budgetAllocationId: allocation.id,
        appliedMode: input.mode,
        releasedAt: null
      }
    });

    if (existingActiveLink) {
      throw new Error(`Spend request already applied to this budget as ${input.mode}.`);
    }

    const committedLink = await db.budgetAllocationSpendLink.findFirst({
      where: {
        tenantId: session.tenant.id,
        spendRequestId: request.id,
        budgetAllocationId: allocation.id,
        appliedMode: "COMMITTED",
        releasedAt: null
      }
    });

    const nextCommitted =
      input.mode === "COMMITTED"
        ? allocation.committed + request.amount
        : committedLink
          ? Math.max(0, allocation.committed - committedLink.amount)
          : allocation.committed;
    const nextActual = input.mode === "ACTUAL" ? allocation.actual + request.amount : allocation.actual;
    const nextRiskLevel = deriveBudgetRiskLevel({
      allocated: allocation.allocated,
      committed: nextCommitted,
      actual: nextActual,
      status: allocation.status
    });

    await prisma.$transaction(async (tx) => {
      const runtimeTx = tx as any;

      if (input.mode === "ACTUAL" && committedLink) {
        await runtimeTx.budgetAllocationSpendLink.update({
          where: { id: committedLink.id },
          data: { releasedAt: new Date() }
        });
      }

      await runtimeTx.budgetAllocationSpendLink.create({
        data: {
          tenantId: session.tenant.id,
          spendRequestId: request.id,
          budgetAllocationId: allocation.id,
          appliedMode: input.mode,
          amount: request.amount,
          createdBy: session.user.id
        }
      });

      await runtimeTx.budgetAllocation.update({
        where: { id: allocation.id },
        data: {
          committed: nextCommitted,
          actual: nextActual,
          riskLevel: nextRiskLevel,
          reviewNote: [
            allocation.reviewNote?.trim(),
            input.mode === "COMMITTED"
              ? `Spend ${request.merchant} reserved for ${request.employee} (${request.amount}).`
              : `Spend ${request.merchant} posted as actual for ${request.employee} (${request.amount}).`
          ]
            .filter(Boolean)
            .join(" ")
            .slice(0, 500)
        }
      });

      await runtimeTx.auditLog.create({
        data: {
          tenantId: session.tenant.id,
          actorId: session.user.id,
          action: "spend.request.apply_budget",
          entityType: "spend_request",
          entityId: request.id,
          payload: JSON.stringify({
            budgetAllocationId: allocation.id,
            mode: input.mode,
            amount: request.amount
          })
        }
      });
    });

    return {
      success: true,
      allocationId: allocation.id,
      mode: input.mode
    };
  }
};
