import { prisma } from "../../lib/prisma";
import type { RequestSession } from "../../types/fastify";
import { checkoutService } from "../checkout/checkout.service";
import type {
  BillingOpsQueryInput,
  CreateBillingCollectionLinkInput,
  CreateBillingSubscriptionInput,
  CreateBillingPlanInput,
  ExportBillingQueryInput,
  ListBillingPlansQueryInput,
  RenewBillingSubscriptionInput,
  UpdateBillingSubscriptionInput,
  UpdateBillingPlanInput,
  UpdateBillingPlanStatusInput,
} from "./billing.schema";

const db = prisma as any;
const BILLING_RECEIVABLE_ACCOUNT_CODE = "1100";
const BILLING_REVENUE_ACCOUNT_CODE = "4100";

async function ensureBookAccount(
  tx: any,
  tenantId: string,
  createdBy: string,
  input: { code: string; name: string; type: string; category: string },
) {
  const existing = await tx.bookAccount.findFirst({
    where: {
      tenantId,
      code: input.code,
    },
  });

  if (existing) {
    return existing;
  }

  return tx.bookAccount.create({
    data: {
      tenantId,
      code: input.code,
      name: input.name,
      type: input.type,
      category: input.category,
      createdBy,
    },
  });
}

async function postLedgerEntry(
  tx: any,
  tenantId: string,
  accountId: string,
  description: string,
  reference: string,
  debit: number,
  credit: number,
) {
  await tx.ledgerEntry.create({
    data: {
      tenantId,
      accountId,
      description,
      reference,
      debit,
      credit,
    },
  });

  await tx.bookAccount.update({
    where: { id: accountId },
    data: {
      balance: {
        increment: debit - credit,
      },
    },
  });
}

async function postBillingReceivable(
  session: RequestSession,
  input: {
    subscriptionId: string;
    planName: string;
    customerName: string;
    amount: number;
    reference: string;
  },
) {
  if (input.amount <= 0) {
    return;
  }

  const existing = await db.ledgerEntry.findFirst({
    where: {
      tenantId: session.tenant.id,
      reference: input.reference,
    },
  });

  if (existing) {
    return;
  }

  await prisma.$transaction(async (tx) => {
    const [receivableAccount, revenueAccount] = await Promise.all([
      ensureBookAccount(tx, session.tenant.id, session.user.id, {
        code: BILLING_RECEIVABLE_ACCOUNT_CODE,
        name: "Accounts Receivable",
        type: "CURRENT_ASSET",
        category: "ASSET",
      }),
      ensureBookAccount(tx, session.tenant.id, session.user.id, {
        code: BILLING_REVENUE_ACCOUNT_CODE,
        name: "Subscription Revenue",
        type: "OPERATING_REVENUE",
        category: "REVENUE",
      }),
    ]);

    const description = `Subscription renewal billed for ${input.customerName} on ${input.planName}`;

    await postLedgerEntry(
      tx,
      session.tenant.id,
      receivableAccount.id,
      description,
      input.reference,
      input.amount,
      0,
    );

    await postLedgerEntry(
      tx,
      session.tenant.id,
      revenueAccount.id,
      description,
      input.reference,
      0,
      input.amount,
    );
  });
}

function calculateMrr(interval: string, price: number, subscribers: number) {
  if (interval === "Monthly") return price * subscribers;
  if (interval === "Quarterly") return (price / 3) * subscribers;
  if (interval === "Annual") return (price / 12) * subscribers;
  return 0;
}

function addInterval(date: Date, interval: string) {
  const next = new Date(date);
  if (interval === "Monthly") {
    next.setUTCMonth(next.getUTCMonth() + 1);
    return next;
  }
  if (interval === "Quarterly") {
    next.setUTCMonth(next.getUTCMonth() + 3);
    return next;
  }
  if (interval === "Annual") {
    next.setUTCFullYear(next.getUTCFullYear() + 1);
    return next;
  }
  next.setUTCDate(next.getUTCDate() + 1);
  return next;
}

function buildRenewalInsight(subscription: any, plan: any, now: Date) {
  const renewsAt = subscription.renewsAt
    ? new Date(subscription.renewsAt)
    : null;
  const daysUntilRenewal = renewsAt
    ? Math.ceil((renewsAt.getTime() - now.getTime()) / 86400000)
    : null;
  const amountAtRisk = plan ? plan.price * subscription.seats : 0;

  return {
    id: subscription.id,
    billingPlanId: subscription.billingPlanId,
    planName: plan?.name ?? "Unknown plan",
    customerName: subscription.customerName,
    customerEmail: subscription.customerEmail,
    seats: subscription.seats,
    status: subscription.status,
    renewsAt: subscription.renewsAt,
    daysUntilRenewal,
    amountAtRisk,
    recommendedAction:
      subscription.status === "PAST_DUE"
        ? "Collect payment or renew"
        : daysUntilRenewal !== null && daysUntilRenewal <= 3
          ? "Renew soon"
          : "Monitor",
  };
}

type BillingReadiness = {
  subscriptionId: string;
  blockers: string[];
  warnings: string[];
  recommendedActions: string[];
  canRenew: boolean;
  canCreateCollectionLink: boolean;
};

type BillingPlanReadiness = {
  planId: string;
  blockers: string[];
  warnings: string[];
  recommendedActions: string[];
  canActivate: boolean;
  canArchive: boolean;
  metrics: {
    configuredSubscribers: number;
    activeSubscriptions: number;
    liveSeats: number;
    calculatedMrr: number;
    hasRevenue: boolean;
  };
};

type BillingOpsItem = {
  id: string;
  customerName: string;
  customerEmail: string;
  planName: string;
  status: string;
  priority: "CRITICAL" | "HIGH" | "MEDIUM";
  reasons: string[];
  amountAtRisk: number;
};

type BillingAccountingLine = {
  accountId: string;
  code: string;
  name: string;
  category: string;
  debit: number;
  credit: number;
  balance: number;
};

type BillingAccountingJournal = {
  reference: string;
  description: string;
  entryDate: string;
  debit: number;
  credit: number;
  lines: BillingAccountingLine[];
};

type BillingSubscriptionAccountingSummary = {
  subscriptionId: string;
  customerName: string;
  planName: string;
  status: string;
  journalCount: number;
  totalDebit: number;
  totalCredit: number;
  references: string[];
  accountLines: BillingAccountingLine[];
  journals: BillingAccountingJournal[];
  revenueRecognition: {
    recognizedRevenue: number;
    deferredRevenue: number;
    recognizedThrough: string | null;
    nextRecognitionAt: string | null;
  };
};

type BillingPlanAccountingSummary = {
  planId: string;
  planName: string;
  status: string;
  subscriptionCount: number;
  journalCount: number;
  totalDebit: number;
  totalCredit: number;
  totalCollected: number;
  references: string[];
  accountLines: BillingAccountingLine[];
  journals: BillingAccountingJournal[];
};

type BillingRevenueRecognitionSummary = {
  subscriptionId: string;
  planName: string;
  customerName: string;
  interval: string;
  recognizedRevenue: number;
  deferredRevenue: number;
  recognizedThrough: string | null;
  nextRecognitionAt: string | null;
};

export function normalizeDunningReminderDays(
  days: Array<number | null | undefined>,
) {
  return Array.from(
    new Set(
      days
        .map((day) => Number(day ?? 0))
        .filter((day) => Number.isFinite(day) && day >= 0),
    ),
  ).sort((left, right) => left - right);
}

export function buildBillingRevenueRecognition(input: {
  interval: string;
  amount: number;
  collectedAt?: Date | string | null;
  now?: Date;
}) {
  const now = input.now ?? new Date();
  const collectedAt = input.collectedAt ? new Date(input.collectedAt) : null;
  if (
    !collectedAt ||
    Number.isNaN(collectedAt.getTime()) ||
    input.amount <= 0
  ) {
    return {
      recognizedRevenue: 0,
      deferredRevenue: 0,
      recognizedThrough: null,
      nextRecognitionAt: null,
    };
  }

  const months =
    input.interval === "Annual"
      ? 12
      : input.interval === "Quarterly"
        ? 3
        : input.interval === "Monthly"
          ? 1
          : 0;

  if (months <= 0) {
    return {
      recognizedRevenue: input.amount,
      deferredRevenue: 0,
      recognizedThrough: collectedAt.toISOString(),
      nextRecognitionAt: null,
    };
  }

  const monthAmount = input.amount / months;
  const elapsedMonths = Math.min(
    months,
    Math.max(
      0,
      (now.getUTCFullYear() - collectedAt.getUTCFullYear()) * 12 +
        (now.getUTCMonth() - collectedAt.getUTCMonth()) +
        1,
    ),
  );
  const recognizedRevenue = Number((monthAmount * elapsedMonths).toFixed(2));
  const deferredRevenue = Number(
    Math.max(0, input.amount - recognizedRevenue).toFixed(2),
  );
  const recognizedThrough = new Date(
    Date.UTC(
      collectedAt.getUTCFullYear(),
      collectedAt.getUTCMonth() + elapsedMonths,
      0,
    ),
  ).toISOString();
  const nextRecognitionAt =
    elapsedMonths < months
      ? new Date(
          Date.UTC(
            collectedAt.getUTCFullYear(),
            collectedAt.getUTCMonth() + elapsedMonths,
            collectedAt.getUTCDate(),
          ),
        ).toISOString()
      : null;

  return {
    recognizedRevenue,
    deferredRevenue,
    recognizedThrough,
    nextRecognitionAt,
  };
}

function differenceInDays(from: Date, to: Date) {
  return Math.floor((to.getTime() - from.getTime()) / (1000 * 60 * 60 * 24));
}

function buildSubscriptionReadiness(subscription: any) {
  const blockers: string[] = [];
  const warnings: string[] = [];
  const recommendedActions: string[] = [];
  const now = new Date();
  const renewsAt = subscription.renewsAt
    ? new Date(subscription.renewsAt)
    : null;
  const latestPage = subscription.latestCheckoutPage ?? null;
  const amountAtRisk =
    Number(subscription.billingPlan?.price ?? 0) *
    Number(subscription.seats ?? 0);

  if (
    subscription.billingPlan?.status !== "ACTIVE" &&
    subscription.status !== "CANCELLED"
  ) {
    blockers.push("Subscription is attached to a non-active billing plan.");
  }

  if (!renewsAt && subscription.status !== "CANCELLED") {
    warnings.push("Renewal date is missing.");
    recommendedActions.push(
      "Set the next renewal date to keep dunning predictable.",
    );
  }

  if (subscription.status === "PAST_DUE" && !latestPage) {
    warnings.push("Past-due subscription has no active collection link.");
    recommendedActions.push("Create a collection link for recovery.");
  }

  if (
    latestPage &&
    latestPage.status !== "PAID" &&
    latestPage.paymentLinkExpiresAt
  ) {
    const expiresAt = new Date(latestPage.paymentLinkExpiresAt);
    if (expiresAt <= now) {
      warnings.push("Latest collection link has expired.");
      recommendedActions.push("Generate a fresh collection link.");
    }
  }

  if (
    latestPage &&
    latestPage.status !== "PAID" &&
    latestPage.outstandingAmount > 0
  ) {
    warnings.push("Open checkout collection is still outstanding.");
  }

  if (
    subscription.status === "TRIAL" &&
    renewsAt &&
    differenceInDays(now, renewsAt) <= 3
  ) {
    warnings.push("Trial conversion is due within 3 days.");
  }

  if (
    subscription.status === "PAST_DUE" &&
    renewsAt &&
    differenceInDays(renewsAt, now) >= 7
  ) {
    warnings.push("Subscription has been past due for more than 7 days.");
  }

  return {
    subscriptionId: subscription.id,
    blockers,
    warnings,
    recommendedActions: Array.from(new Set(recommendedActions)),
    canRenew: blockers.length === 0 && subscription.status !== "CANCELLED",
    canCreateCollectionLink:
      blockers.length === 0 &&
      subscription.status !== "CANCELLED" &&
      amountAtRisk > 0,
  } satisfies BillingReadiness;
}

function buildPlanReadiness(plan: any, subscriptions: any[]) {
  const blockers: string[] = [];
  const warnings: string[] = [];
  const recommendedActions: string[] = [];

  const liveSubscriptions = subscriptions.filter((subscription: any) =>
    ["TRIAL", "ACTIVE", "PAST_DUE"].includes(subscription.status),
  );
  const activeSubscriptions = subscriptions.filter(
    (subscription: any) => subscription.status === "ACTIVE",
  );
  const liveSeats = liveSubscriptions.reduce(
    (sum: number, subscription: any) => sum + Number(subscription.seats ?? 0),
    0,
  );
  const calculatedMrr = calculateMrr(
    plan.interval,
    Number(plan.price ?? 0),
    liveSeats,
  );

  if (
    plan.status === "ACTIVE" &&
    Number(plan.price ?? 0) <= 0 &&
    liveSeats > 0
  ) {
    blockers.push(
      "Active billing plans with live subscribers need a positive price.",
    );
    recommendedActions.push(
      "Set a billable price before keeping this plan active.",
    );
  }

  if (plan.status === "ARCHIVED" && liveSubscriptions.length > 0) {
    blockers.push(
      "Archived billing plans cannot keep live subscriptions attached.",
    );
    recommendedActions.push(
      "Cancel or move live subscriptions before archiving the plan.",
    );
  }

  if (plan.status === "DRAFT" && liveSubscriptions.length > 0) {
    blockers.push(
      "Draft billing plans cannot keep live subscriptions attached.",
    );
    recommendedActions.push(
      "Activate the plan or retire the live subscriptions.",
    );
  }

  if (plan.status === "ACTIVE" && liveSubscriptions.length === 0) {
    warnings.push("Active plan has no live subscriptions.");
    recommendedActions.push("Review whether this plan should remain active.");
  }

  if (plan.status === "ACTIVE" && Number(plan.price ?? 0) <= 0) {
    warnings.push("Active plan is configured with zero revenue.");
    recommendedActions.push("Confirm this plan is intentionally free.");
  }

  if (Number(plan.subscribers ?? 0) !== liveSeats) {
    warnings.push(
      "Configured subscriber count does not match live seat usage.",
    );
    recommendedActions.push("Resave the plan after reviewing seat totals.");
  }

  if (Number(plan.mrr ?? 0) !== calculatedMrr) {
    warnings.push("Stored MRR is out of sync with live seat usage.");
    recommendedActions.push("Refresh plan totals before reporting revenue.");
  }

  return {
    planId: plan.id,
    blockers,
    warnings,
    recommendedActions: Array.from(new Set(recommendedActions)),
    canActivate: blockers.length === 0,
    canArchive: blockers.length === 0 && liveSubscriptions.length === 0,
    metrics: {
      configuredSubscribers: Number(plan.subscribers ?? 0),
      activeSubscriptions: activeSubscriptions.length,
      liveSeats,
      calculatedMrr,
      hasRevenue: Number(plan.price ?? 0) > 0,
    },
  } satisfies BillingPlanReadiness;
}

function getPlanDunningPolicy(plan: any) {
  return {
    reminderDays: normalizeDunningReminderDays(
      Array.isArray(plan.dunningReminderDays)
        ? plan.dunningReminderDays
        : [0, 3, 7],
    ),
    graceDays: Number(plan.dunningGraceDays ?? 0),
    cancelAfterDays:
      plan.dunningCancelAfterDays == null
        ? null
        : Number(plan.dunningCancelAfterDays),
  };
}

function getSubscriptionPastDueDays(subscription: any, now: Date) {
  const renewsAt = subscription.renewsAt
    ? new Date(subscription.renewsAt)
    : null;
  if (!renewsAt || subscription.status !== "PAST_DUE") {
    return null;
  }
  return Math.max(0, differenceInDays(renewsAt, now));
}

function getDunningStage(subscription: any, plan: any, now: Date) {
  const policy = getPlanDunningPolicy(plan);
  const pastDueDays = getSubscriptionPastDueDays(subscription, now);
  if (pastDueDays === null) {
    return {
      stage: null,
      nextReminderDay: null,
      shouldCancel: false,
    };
  }

  const nextReminderDay =
    policy.reminderDays.find((day) => day > pastDueDays) ?? null;
  const currentStage = policy.reminderDays
    .filter((day) => day <= pastDueDays)
    .slice(-1)[0];
  const shouldCancel =
    policy.cancelAfterDays !== null && pastDueDays >= policy.cancelAfterDays;

  return {
    stage: currentStage == null ? "DUE_NOW" : `DAY_${currentStage}`,
    nextReminderDay,
    shouldCancel,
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

function groupBillingAccountingEntries(
  entries: any[],
  fallbackReference: string,
) {
  const journalGroups = new Map<string, BillingAccountingJournal>();
  const accountGroups = new Map<string, BillingAccountingLine>();

  for (const entry of entries as any[]) {
    const resolvedReference = entry.reference ?? fallbackReference;
    const journalKey = [
      resolvedReference,
      entry.description,
      new Date(entry.entryDate).toISOString(),
    ].join("|");
    const existingJournal: BillingAccountingJournal = journalGroups.get(
      journalKey,
    ) ?? {
      reference: resolvedReference,
      description: entry.description,
      entryDate: new Date(entry.entryDate).toISOString(),
      debit: 0,
      credit: 0,
      lines: [],
    };

    const line: BillingAccountingLine = {
      accountId: entry.account.id,
      code: entry.account.code,
      name: entry.account.name,
      category: entry.account.category,
      debit: entry.debit,
      credit: entry.credit,
      balance: entry.account.balance,
    };

    existingJournal.debit += entry.debit;
    existingJournal.credit += entry.credit;
    existingJournal.lines.push(line);
    journalGroups.set(journalKey, existingJournal);

    const existingAccount: BillingAccountingLine = accountGroups.get(
      entry.account.id,
    ) ?? {
      accountId: entry.account.id,
      code: entry.account.code,
      name: entry.account.name,
      category: entry.account.category,
      debit: 0,
      credit: 0,
      balance: entry.account.balance,
    };
    existingAccount.debit += entry.debit;
    existingAccount.credit += entry.credit;
    existingAccount.balance = entry.account.balance;
    accountGroups.set(entry.account.id, existingAccount);
  }

  return {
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
  };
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

async function syncPlanTotals(planId: string) {
  const subscriptions = await db.billingSubscription.findMany({
    where: {
      billingPlanId: planId,
      status: { in: ["TRIAL", "ACTIVE", "PAST_DUE"] },
    },
  });

  const plan = await db.billingPlan.findFirst({
    where: { id: planId },
  });

  if (!plan) {
    return null;
  }

  const subscribers = subscriptions.reduce(
    (sum: number, subscription: any) => sum + subscription.seats,
    0,
  );
  return db.billingPlan.update({
    where: { id: planId },
    data: {
      subscribers,
      mrr: calculateMrr(plan.interval, plan.price, subscribers),
    },
  });
}

export const billingService = {
  async listPlans(session: RequestSession, query: ListBillingPlansQueryInput) {
    const where = {
      tenantId: session.tenant.id,
      ...(query.status ? { status: query.status } : {}),
      ...(query.interval ? { interval: query.interval } : {}),
      ...(query.q
        ? {
            OR: [{ name: { contains: query.q } }],
          }
        : {}),
    };

    const [plans, total] = await Promise.all([
      db.billingPlan.findMany({
        where,
        orderBy: { updatedAt: "desc" },
        skip: (query.page - 1) * query.pageSize,
        take: query.pageSize,
      }),
      db.billingPlan.count({ where }),
    ]);

    return {
      items: plans,
      meta: {
        total: total,
        page: query.page,
        pageSize: query.pageSize,
        pageCount: Math.max(1, Math.ceil(total / query.pageSize)),
        totalPlans: total,
        activePlans: plans.filter((plan: any) => plan.status === "ACTIVE")
          .length,
        draftPlans: plans.filter((plan: any) => plan.status === "DRAFT").length,
        archivedPlans: plans.filter((plan: any) => plan.status === "ARCHIVED")
          .length,
        totalSubscribers: plans.reduce(
          (sum: number, plan: any) => sum + plan.subscribers,
          0,
        ),
        totalMrr: plans.reduce((sum: number, plan: any) => sum + plan.mrr, 0),
      },
    };
  },

  async getSummary(session: RequestSession) {
    const [plans, subscriptions] = await Promise.all([
      db.billingPlan.findMany({
        where: { tenantId: session.tenant.id },
      }),
      db.billingSubscription.findMany({
        where: { tenantId: session.tenant.id },
      }),
    ]);

    const now = new Date();
    const last30Days = new Date(now.getTime() - 30 * 86400000);
    const renewalQueue = subscriptions.filter((subscription: any) => {
      if (!subscription.renewsAt || subscription.status === "CANCELLED") {
        return false;
      }
      const daysUntilRenewal = Math.ceil(
        (new Date(subscription.renewsAt).getTime() - now.getTime()) / 86400000,
      );
      return subscription.status === "PAST_DUE" || daysUntilRenewal <= 7;
    });

    return {
      totalPlans: plans.length,
      activePlans: plans.filter((plan: any) => plan.status === "ACTIVE").length,
      draftPlans: plans.filter((plan: any) => plan.status === "DRAFT").length,
      archivedPlans: plans.filter((plan: any) => plan.status === "ARCHIVED")
        .length,
      subscribers: plans.reduce(
        (sum: number, plan: any) => sum + plan.subscribers,
        0,
      ),
      mrr: plans.reduce((sum: number, plan: any) => sum + plan.mrr, 0),
      arr: plans.reduce((sum: number, plan: any) => sum + plan.mrr, 0) * 12,
      activeSubscriptions: subscriptions.filter(
        (subscription: any) => subscription.status === "ACTIVE",
      ).length,
      trialSubscriptions: subscriptions.filter(
        (subscription: any) => subscription.status === "TRIAL",
      ).length,
      pastDueSubscriptions: subscriptions.filter(
        (subscription: any) => subscription.status === "PAST_DUE",
      ).length,
      renewalsDueSoon: renewalQueue.filter(
        (subscription: any) => subscription.status !== "PAST_DUE",
      ).length,
      recentCollections: subscriptions.filter(
        (subscription: any) =>
          subscription.lastCollectedAt &&
          new Date(subscription.lastCollectedAt) >= last30Days,
      ).length,
      last30DayCollections: subscriptions.reduce(
        (sum: number, subscription: any) => {
          if (
            !subscription.lastCollectedAt ||
            new Date(subscription.lastCollectedAt) < last30Days
          ) {
            return sum;
          }
          return sum + Number(subscription.lastCollectedAmount ?? 0);
        },
        0,
      ),
      revenueAtRisk: (() => {
        // Bolt ⚡ O(N*M) lookup optimized to O(N+M)
        const planMap = new Map(plans.map((p: any) => [p.id, p]));
        return renewalQueue.reduce((sum: number, subscription: any) => {
          const plan = planMap.get(subscription.billingPlanId);
          return sum + ((plan as any)?.price ?? 0) * subscription.seats;
        }, 0);
      })(),
    };
  },

  async createPlan(session: RequestSession, input: CreateBillingPlanInput) {
    return db.billingPlan.create({
      data: {
        tenantId: session.tenant.id,
        createdBy: session.user.id,
        name: input.name,
        interval: input.interval,
        price: input.price,
        subscribers: input.subscribers,
        mrr: calculateMrr(input.interval, input.price, input.subscribers),
        status: input.status,
        dunningReminderDays: normalizeDunningReminderDays(
          input.dunningReminderDays,
        ),
        dunningGraceDays: input.dunningGraceDays,
        dunningCancelAfterDays: input.dunningCancelAfterDays ?? null,
      },
    });
  },

  async updateStatus(
    session: RequestSession,
    planId: string,
    input: UpdateBillingPlanStatusInput,
  ) {
    const existing = await db.billingPlan.findFirst({
      where: { id: planId, tenantId: session.tenant.id },
    });

    if (!existing) {
      throw new Error("Billing plan not found.");
    }

    const subscriptions = await db.billingSubscription.findMany({
      where: {
        tenantId: session.tenant.id,
        billingPlanId: existing.id,
      },
    });
    const readiness = buildPlanReadiness(
      { ...existing, status: input.status },
      subscriptions,
    );

    if (input.status === "ACTIVE" && !readiness.canActivate) {
      throw new Error(
        readiness.blockers[0] ?? "Billing plan is not ready to activate.",
      );
    }

    if (input.status === "ARCHIVED" && !readiness.canArchive) {
      throw new Error(
        readiness.blockers[0] ?? "Billing plan is not ready to archive.",
      );
    }

    return db.billingPlan.update({
      where: { id: existing.id },
      data: {
        status: input.status,
      },
    });
  },

  async updatePlan(
    session: RequestSession,
    planId: string,
    input: UpdateBillingPlanInput,
  ) {
    const existing = await db.billingPlan.findFirst({
      where: { id: planId, tenantId: session.tenant.id },
    });

    if (!existing) {
      throw new Error("Billing plan not found.");
    }

    const interval = input.interval ?? existing.interval;
    const price = input.price ?? existing.price;
    const subscribers = input.subscribers ?? existing.subscribers;
    const subscriptions = await db.billingSubscription.findMany({
      where: {
        tenantId: session.tenant.id,
        billingPlanId: existing.id,
      },
    });
    const readiness = buildPlanReadiness(
      {
        ...existing,
        interval,
        price,
        subscribers,
        status: input.status ?? existing.status,
      },
      subscriptions,
    );

    if (
      (input.status ?? existing.status) === "ACTIVE" &&
      !readiness.canActivate
    ) {
      throw new Error(
        readiness.blockers[0] ?? "Billing plan is not ready to activate.",
      );
    }

    if (
      (input.status ?? existing.status) === "ARCHIVED" &&
      !readiness.canArchive
    ) {
      throw new Error(
        readiness.blockers[0] ?? "Billing plan is not ready to archive.",
      );
    }

    return db.billingPlan.update({
      where: { id: existing.id },
      data: {
        ...(input.name !== undefined ? { name: input.name } : {}),
        ...(input.interval !== undefined ? { interval: input.interval } : {}),
        ...(input.price !== undefined ? { price: input.price } : {}),
        ...(input.subscribers !== undefined
          ? { subscribers: input.subscribers }
          : {}),
        ...(input.status !== undefined ? { status: input.status } : {}),
        ...(input.dunningReminderDays !== undefined
          ? {
              dunningReminderDays: normalizeDunningReminderDays(
                input.dunningReminderDays,
              ),
            }
          : {}),
        ...(input.dunningGraceDays !== undefined
          ? { dunningGraceDays: input.dunningGraceDays }
          : {}),
        ...(input.dunningCancelAfterDays !== undefined
          ? { dunningCancelAfterDays: input.dunningCancelAfterDays }
          : {}),
        mrr: calculateMrr(interval, price, subscribers),
      },
    });
  },

  async listSubscriptions(session: RequestSession, planId: string) {
    const plan = await db.billingPlan.findFirst({
      where: { id: planId, tenantId: session.tenant.id },
    });

    if (!plan) {
      throw new Error("Billing plan not found.");
    }

    return db.billingSubscription.findMany({
      where: {
        tenantId: session.tenant.id,
        billingPlanId: planId,
      },
      orderBy: { updatedAt: "desc" },
    });
  },

  async listDunningQueue(session: RequestSession) {
    const [subscriptions, plans] = await Promise.all([
      db.billingSubscription.findMany({
        where: {
          tenantId: session.tenant.id,
          status: { in: ["TRIAL", "ACTIVE", "PAST_DUE"] },
        },
        orderBy: { renewsAt: "asc" },
      }),
      db.billingPlan.findMany({
        where: { tenantId: session.tenant.id },
      }),
    ]);

    const now = new Date();

    // Bolt ⚡ O(N*M) lookup optimized to O(N+M)
    const planMap = new Map(plans.map((p: any) => [p.id, p]));

    return subscriptions
      .map((subscription: any) => {
        const plan = planMap.get(subscription.billingPlanId);
        const insight = buildRenewalInsight(subscription, plan, now);
        const dunning = getDunningStage(subscription, plan, now);
        return {
          ...insight,
          dunningStage: subscription.dunningStage ?? dunning.stage,
          nextReminderDay: dunning.nextReminderDay,
          shouldCancel: dunning.shouldCancel,
        };
      })
      .filter(
        (item: any) =>
          item.status === "PAST_DUE" ||
          (item.daysUntilRenewal !== null && item.daysUntilRenewal <= 7),
      );
  },
  async getDunningDrilldown(session: RequestSession) {
    const [subscriptions, plans] = await Promise.all([
      db.billingSubscription.findMany({
        where: {
          tenantId: session.tenant.id,
          status: { in: ["TRIAL", "ACTIVE", "PAST_DUE"] },
        },
        orderBy: { renewsAt: "asc" },
      }),
      db.billingPlan.findMany({
        where: { tenantId: session.tenant.id },
      }),
    ]);

    const now = new Date();
    // Bolt ⚡ O(N*M) lookup optimized to O(N+M)
    const planMap = new Map(plans.map((p: any) => [p.id, p]));

    const items = subscriptions.map((subscription: any) => {
      const plan = planMap.get(subscription.billingPlanId);
      const dunning = getDunningStage(subscription, plan, now);
      const recognition = buildBillingRevenueRecognition({
        interval: (plan as any)?.interval ?? "Monthly",
        amount: Number(subscription.lastCollectedAmount ?? 0),
        collectedAt: subscription.lastCollectedAt,
        now,
      });

      return {
        id: subscription.id,
        customerName: subscription.customerName,
        customerEmail: subscription.customerEmail,
        planName: (plan as any)?.name ?? "Unknown plan",
        status: subscription.status,
        renewsAt: subscription.renewsAt,
        latestDunningAt: subscription.latestDunningAt,
        nextDunningAt: subscription.nextDunningAt,
        dunningStage: subscription.dunningStage ?? dunning.stage,
        shouldCancel: dunning.shouldCancel,
        recognizedRevenue: recognition.recognizedRevenue,
        deferredRevenue: recognition.deferredRevenue,
        nextRecognitionAt: recognition.nextRecognitionAt,
      };
    });

    return {
      items,
      summary: {
        total: items.length,
        pendingDunning: items.filter((item: any) => item.status === "PAST_DUE")
          .length,
        cancellationCandidates: items.filter((item: any) => item.shouldCancel)
          .length,
        deferredRevenue: items.reduce(
          (sum: number, item: any) => sum + item.deferredRevenue,
          0,
        ),
        recognizedRevenue: items.reduce(
          (sum: number, item: any) => sum + item.recognizedRevenue,
          0,
        ),
      },
    };
  },

  async getPlanReadiness(session: RequestSession, planId: string) {
    const plan = await db.billingPlan.findFirst({
      where: { id: planId, tenantId: session.tenant.id },
    });

    if (!plan) {
      throw new Error("Billing plan not found.");
    }

    const subscriptions = await db.billingSubscription.findMany({
      where: {
        tenantId: session.tenant.id,
        billingPlanId: plan.id,
      },
      orderBy: { updatedAt: "desc" },
    });

    return buildPlanReadiness(plan, subscriptions);
  },

  async getOpsQueue(session: RequestSession, query: BillingOpsQueryInput) {
    const subscriptions = await db.billingSubscription.findMany({
      where: {
        tenantId: session.tenant.id,
        ...(query.status ? { status: query.status } : {}),
      },
      include: {
        billingPlan: true,
        latestCheckoutPage: true,
      },
      orderBy: { updatedAt: "desc" },
      take: 100,
    });

    const items = subscriptions
      .map((subscription: any) => {
        const readiness = buildSubscriptionReadiness(subscription);
        const reasons = [...readiness.blockers, ...readiness.warnings];
        if (!reasons.length) {
          return null;
        }

        return {
          id: subscription.id,
          customerName: subscription.customerName,
          customerEmail: subscription.customerEmail,
          planName: subscription.billingPlan?.name ?? "Unknown plan",
          status: subscription.status,
          priority: readiness.blockers.length
            ? "CRITICAL"
            : subscription.status === "PAST_DUE"
              ? "HIGH"
              : "MEDIUM",
          reasons,
          amountAtRisk:
            Number(subscription.billingPlan?.price ?? 0) *
            Number(subscription.seats ?? 0),
        } satisfies BillingOpsItem;
      })
      .filter((item: BillingOpsItem | null): item is BillingOpsItem =>
        Boolean(item),
      )
      .sort((left: BillingOpsItem, right: BillingOpsItem) => {
        const rank = { CRITICAL: 0, HIGH: 1, MEDIUM: 2 };
        return rank[left.priority] - rank[right.priority];
      });

    return {
      items,
      total: items.length,
      critical: items.filter(
        (item: BillingOpsItem) => item.priority === "CRITICAL",
      ).length,
      high: items.filter((item: BillingOpsItem) => item.priority === "HIGH")
        .length,
      medium: items.filter((item: BillingOpsItem) => item.priority === "MEDIUM")
        .length,
    };
  },

  async getSubscriptionReadiness(
    session: RequestSession,
    subscriptionId: string,
  ) {
    const subscription = await db.billingSubscription.findFirst({
      where: { id: subscriptionId, tenantId: session.tenant.id },
      include: {
        billingPlan: true,
        latestCheckoutPage: true,
      },
    });

    if (!subscription) {
      throw new Error("Billing subscription not found.");
    }

    return buildSubscriptionReadiness(subscription);
  },

  async getSubscriptionAccountingSummary(
    session: RequestSession,
    subscriptionId: string,
  ) {
    const subscription = await db.billingSubscription.findFirst({
      where: { id: subscriptionId, tenantId: session.tenant.id },
      include: {
        billingPlan: true,
      },
    });

    if (!subscription) {
      throw new Error("Billing subscription not found.");
    }

    const references = Array.from(
      new Set(
        [
          subscription.lastCollectionReference,
          `BILLING-${subscription.id}`,
        ].filter((value): value is string => Boolean(value)),
      ),
    );

    const entries = await db.ledgerEntry.findMany({
      where: {
        tenantId: session.tenant.id,
        OR: [
          ...(subscription.lastCollectionReference
            ? [{ reference: subscription.lastCollectionReference }]
            : []),
          { reference: { startsWith: `BILLING-${subscription.id}` } },
        ],
      },
      include: {
        account: true,
      },
      orderBy: [{ entryDate: "desc" }, { createdAt: "desc" }],
    });

    const accountingGroups = groupBillingAccountingEntries(
      entries,
      `BILLING-${subscription.id}`,
    );

    const revenueRecognition = buildBillingRevenueRecognition({
      interval: subscription.billingPlan?.interval ?? "Monthly",
      amount: Number(subscription.lastCollectedAmount ?? 0),
      collectedAt: subscription.lastCollectedAt,
    });

    return {
      subscriptionId: subscription.id,
      customerName: subscription.customerName,
      planName: subscription.billingPlan?.name ?? "Unknown plan",
      status: subscription.status,
      journalCount: accountingGroups.journalCount,
      totalDebit: accountingGroups.totalDebit,
      totalCredit: accountingGroups.totalCredit,
      references,
      accountLines: accountingGroups.accountLines,
      journals: accountingGroups.journals,
      revenueRecognition,
    } satisfies BillingSubscriptionAccountingSummary;
  },

  async getPlanAccountingSummary(session: RequestSession, planId: string) {
    const plan = await db.billingPlan.findFirst({
      where: { id: planId, tenantId: session.tenant.id },
    });

    if (!plan) {
      throw new Error("Billing plan not found.");
    }

    const subscriptions = await db.billingSubscription.findMany({
      where: {
        tenantId: session.tenant.id,
        billingPlanId: plan.id,
      },
      orderBy: { updatedAt: "desc" },
    });

    const entries = await db.ledgerEntry.findMany({
      where: {
        tenantId: session.tenant.id,
        OR: subscriptions.flatMap((subscription: any) => {
          const referenceFilters: any[] = [
            { reference: { startsWith: `BILLING-${subscription.id}` } },
          ];
          if (subscription.lastCollectionReference) {
            referenceFilters.push({
              reference: subscription.lastCollectionReference,
            });
          }
          return referenceFilters;
        }),
      },
      include: {
        account: true,
      },
      orderBy: [{ entryDate: "desc" }, { createdAt: "desc" }],
    });

    const references: string[] = Array.from(
      new Set<string>(
        entries
          .map((entry: any) => entry.reference)
          .filter(
            (value: unknown): value is string =>
              typeof value === "string" && value.length > 0,
          ),
      ),
    );

    const accountingGroups = groupBillingAccountingEntries(
      entries,
      `PLAN-${plan.id}`,
    );
    const totalCollected = subscriptions.reduce(
      (sum: number, subscription: any) =>
        sum + Number(subscription.lastCollectedAmount ?? 0),
      0,
    );

    return {
      planId: plan.id,
      planName: plan.name,
      status: plan.status,
      subscriptionCount: subscriptions.length,
      journalCount: accountingGroups.journalCount,
      totalDebit: accountingGroups.totalDebit,
      totalCredit: accountingGroups.totalCredit,
      totalCollected,
      references,
      accountLines: accountingGroups.accountLines,
      journals: accountingGroups.journals,
    } satisfies BillingPlanAccountingSummary;
  },

  async exportData(session: RequestSession, query: ExportBillingQueryInput) {
    const [plans, summary, dunningQueue] = await Promise.all([
      this.listPlans(session, query),
      this.getSummary(session),
      this.listDunningQueue(session),
    ]);

    const subscriptionsByPlanId = new Map<string, any[]>();
    await Promise.all(
      plans.items.map(async (plan: any) => {
        const subscriptions = await this.listSubscriptions(session, plan.id);
        subscriptionsByPlanId.set(plan.id, subscriptions);
      }),
    );

    if (query.format === "json") {
      return {
        format: "json",
        generatedAt: new Date().toISOString(),
        data: {
          filters: {
            q: query.q ?? null,
            status: query.status ?? "ALL",
            interval: query.interval ?? "ALL",
          },
          summary,
          dunningQueue,
          plans: plans.items.map((plan: any) => ({
            ...plan,
            subscriptions: subscriptionsByPlanId.get(plan.id) ?? [],
          })),
        },
      };
    }

    const rows = plans.items.flatMap((plan: any) => {
      const subscriptions = subscriptionsByPlanId.get(plan.id) ?? [];
      if (!subscriptions.length) {
        return [
          {
            planName: plan.name,
            interval: plan.interval,
            planStatus: plan.status,
            planPrice: plan.price,
            planSubscribers: plan.subscribers,
            planMrr: plan.mrr,
            customerName: "",
            customerEmail: "",
            seats: "",
            subscriptionStatus: "",
            renewsAt: "",
            lastCollectedAt: "",
            lastCollectedAmount: "",
            lastCollectionReference: "",
            inDunningQueue: false,
          },
        ];
      }

      return subscriptions.map((subscription: any) => ({
        planName: plan.name,
        interval: plan.interval,
        planStatus: plan.status,
        planPrice: plan.price,
        planSubscribers: plan.subscribers,
        planMrr: plan.mrr,
        customerName: subscription.customerName,
        customerEmail: subscription.customerEmail,
        seats: subscription.seats,
        subscriptionStatus: subscription.status,
        renewsAt: subscription.renewsAt,
        lastCollectedAt: subscription.lastCollectedAt ?? "",
        lastCollectedAmount: subscription.lastCollectedAmount ?? "",
        lastCollectionReference: subscription.lastCollectionReference ?? "",
        inDunningQueue: dunningQueue.some(
          (item: any) => item.id === subscription.id,
        ),
      }));
    });

    return {
      format: "csv",
      generatedAt: new Date().toISOString(),
      summary,
      dunningQueue: {
        total: dunningQueue.length,
      },
      data: toCsv(rows),
    };
  },

  async runRenewalSweep(session: RequestSession) {
    const now = new Date();
    const dueSubscriptions = await db.billingSubscription.findMany({
      where: {
        tenantId: session.tenant.id,
        status: { in: ["TRIAL", "ACTIVE"] },
        renewsAt: { lt: now },
      },
    });

    if (!dueSubscriptions.length) {
      return {
        updated: 0,
      };
    }

    await db.billingSubscription.updateMany({
      where: {
        tenantId: session.tenant.id,
        id: {
          in: dueSubscriptions.map((subscription: any) => subscription.id),
        },
      },
      data: {
        status: "PAST_DUE",
      },
    });

    const impactedPlanIds: string[] = Array.from(
      new Set<string>(
        dueSubscriptions
          .map((subscription: any) => subscription.billingPlanId)
          .filter(
            (planId: unknown): planId is string =>
              typeof planId === "string" && planId.length > 0,
          ),
      ),
    );
    await Promise.all(
      impactedPlanIds.map((planId: string) => syncPlanTotals(planId)),
    );

    return {
      updated: dueSubscriptions.length,
    };
  },
  async runDunningSweep(session: RequestSession) {
    const [subscriptions, plans] = await Promise.all([
      db.billingSubscription.findMany({
        where: {
          tenantId: session.tenant.id,
          status: { in: ["TRIAL", "ACTIVE", "PAST_DUE"] },
        },
      }),
      db.billingPlan.findMany({
        where: { tenantId: session.tenant.id },
      }),
    ]);

    const now = new Date();
    const updated: any[] = [];

    // Bolt ⚡ O(N*M) lookup optimized to O(N+M)
    const planMap = new Map(plans.map((p: any) => [p.id, p]));

    for (const subscription of subscriptions as any[]) {
      const plan = planMap.get(subscription.billingPlanId);
      const dunning = getDunningStage(subscription, plan, now);
      if (!dunning.stage && !dunning.shouldCancel) {
        continue;
      }

      const nextDunningAt =
        dunning.nextReminderDay !== null && subscription.renewsAt
          ? new Date(
              new Date(subscription.renewsAt).getTime() +
                dunning.nextReminderDay * 86400000,
            )
          : null;

      const nextStatus = dunning.shouldCancel
        ? "CANCELLED"
        : subscription.status === "ACTIVE"
          ? "PAST_DUE"
          : subscription.status;
      const record = await db.billingSubscription.update({
        where: { id: subscription.id },
        data: {
          status: nextStatus,
          cancelledAt: dunning.shouldCancel ? now : subscription.cancelledAt,
          latestDunningAt: now,
          nextDunningAt,
          dunningStage: dunning.stage ?? subscription.dunningStage,
        },
      });
      updated.push(record);
    }

    return {
      checked: subscriptions.length,
      updated: updated.length,
      cancelled: updated.filter((item: any) => item.status === "CANCELLED")
        .length,
    };
  },

  async createSubscription(
    session: RequestSession,
    planId: string,
    input: CreateBillingSubscriptionInput,
  ) {
    const plan = await db.billingPlan.findFirst({
      where: { id: planId, tenantId: session.tenant.id },
    });

    if (!plan) {
      throw new Error("Billing plan not found.");
    }

    if (plan.status !== "ACTIVE" && input.status !== "CANCELLED") {
      throw new Error(
        "Subscriptions can only be created on active billing plans.",
      );
    }

    const subscription = await db.billingSubscription.create({
      data: {
        tenantId: session.tenant.id,
        billingPlanId: plan.id,
        customerName: input.customerName,
        customerEmail: input.customerEmail,
        seats: input.seats,
        status: input.status,
        renewsAt: input.renewsAt ? new Date(input.renewsAt) : null,
        createdBy: session.user.id,
      },
    });

    await syncPlanTotals(plan.id);
    return subscription;
  },

  async updateSubscription(
    session: RequestSession,
    subscriptionId: string,
    input: UpdateBillingSubscriptionInput,
  ) {
    const existing = await db.billingSubscription.findFirst({
      where: { id: subscriptionId, tenantId: session.tenant.id },
      include: { billingPlan: true },
    });

    if (!existing) {
      throw new Error("Billing subscription not found.");
    }

    if (
      input.status &&
      ["TRIAL", "ACTIVE", "PAST_DUE"].includes(input.status) &&
      existing.billingPlan?.status !== "ACTIVE"
    ) {
      throw new Error(
        "Only subscriptions on active plans can stay trial, active, or past due.",
      );
    }

    const updated = await db.billingSubscription.update({
      where: { id: existing.id },
      data: {
        ...(input.seats !== undefined ? { seats: input.seats } : {}),
        ...(input.status !== undefined
          ? {
              status: input.status,
              cancelledAt: input.status === "CANCELLED" ? new Date() : null,
            }
          : {}),
        ...(input.renewsAt !== undefined
          ? { renewsAt: input.renewsAt ? new Date(input.renewsAt) : null }
          : {}),
      },
    });

    await syncPlanTotals(existing.billingPlanId);
    return updated;
  },

  async renewSubscription(
    session: RequestSession,
    subscriptionId: string,
    input: RenewBillingSubscriptionInput,
  ) {
    const existing = await db.billingSubscription.findFirst({
      where: { id: subscriptionId, tenantId: session.tenant.id },
      include: {
        billingPlan: true,
      },
    });

    if (!existing) {
      throw new Error("Billing subscription not found.");
    }

    if (existing.status === "CANCELLED") {
      throw new Error("Cancelled subscriptions cannot be renewed.");
    }

    if (existing.billingPlan?.status !== "ACTIVE") {
      throw new Error("Subscriptions on non-active plans cannot be renewed.");
    }

    const baseDate = input.effectiveAt
      ? new Date(input.effectiveAt)
      : existing.renewsAt
        ? new Date(existing.renewsAt)
        : new Date();
    const nextRenewal = addInterval(baseDate, existing.billingPlan.interval);

    const updated = await db.billingSubscription.update({
      where: { id: existing.id },
      data: {
        status: "ACTIVE",
        renewsAt: nextRenewal,
        cancelledAt: null,
      },
    });

    await syncPlanTotals(existing.billingPlanId);
    return updated;
  },

  async createCollectionLink(
    session: RequestSession,
    subscriptionId: string,
    input: CreateBillingCollectionLinkInput,
  ) {
    const existing = await db.billingSubscription.findFirst({
      where: { id: subscriptionId, tenantId: session.tenant.id },
      include: {
        billingPlan: true,
      },
    });

    if (!existing) {
      throw new Error("Billing subscription not found.");
    }

    if (existing.status === "CANCELLED") {
      throw new Error(
        "Cancelled subscriptions cannot receive collection links.",
      );
    }

    if (existing.billingPlan?.status !== "ACTIVE") {
      throw new Error(
        "Only subscriptions on active plans can receive collection links.",
      );
    }

    const amount = existing.billingPlan.price * existing.seats;
    if (amount <= 0) {
      throw new Error("Only paid billing plans can create collection links.");
    }

    const billingReference = `BILLING-${existing.id}-${Date.now().toString().slice(-6)}`;

    const createdPage = await db.checkoutPage.create({
      data: {
        tenantId: session.tenant.id,
        billingSubscriptionId: existing.id,
        createdBy: session.user.id,
        name: `${existing.billingPlan.name} renewal ${Date.now().toString().slice(-6)}`,
        purpose: `Subscription renewal for ${existing.customerName}`,
        amount,
        currency: "INR",
        receiptMode: "Tax receipt",
        status: "LIVE",
      },
    });

    await postBillingReceivable(session, {
      subscriptionId: existing.id,
      planName: existing.billingPlan.name,
      customerName: existing.customerName,
      amount,
      reference: billingReference,
    });

    const linkedPage = await checkoutService.createPaymentLink(
      session,
      createdPage.id,
      {
        expiresInDays: input.expiresInDays,
        customerName: existing.customerName,
        customerEmail: existing.customerEmail,
        allowPartial: false,
      },
    );

    await db.billingSubscription.update({
      where: { id: existing.id },
      data: {
        latestCheckoutPageId: linkedPage.id,
        latestCheckoutPageUrl: linkedPage.paymentLinkUrl,
      },
    });

    return {
      subscriptionId: existing.id,
      checkoutPageId: linkedPage.id,
      paymentLinkUrl: linkedPage.paymentLinkUrl,
      paymentLinkStatus: linkedPage.paymentLinkStatus,
      paymentProvider: linkedPage.paymentProvider,
    };
  },

  async getRevenueRecognitionSummary(session: RequestSession) {
    const subscriptions = await db.billingSubscription.findMany({
      where: { tenantId: session.tenant.id },
      include: { billingPlan: true },
    });

    const items = subscriptions.map((sub: any) => {
      const recognition = buildBillingRevenueRecognition({
        interval: sub.billingPlan?.interval ?? "Monthly",
        amount: Number(sub.lastCollectedAmount ?? 0),
        collectedAt: sub.lastCollectedAt,
      });
      return {
        subscriptionId: sub.id,
        customerName: sub.customerName,
        planName: sub.billingPlan?.name ?? "Unknown plan",
        interval: sub.billingPlan?.interval ?? "Monthly",
        ...recognition,
      };
    });

    return {
      items,
      totals: {
        recognizedRevenue: items.reduce(
          (sum: number, item: any) => sum + item.recognizedRevenue,
          0,
        ),
        deferredRevenue: items.reduce(
          (sum: number, item: any) => sum + item.deferredRevenue,
          0,
        ),
      },
    };
  },

  async recognizeRevenue(
    session: RequestSession,
    subscriptionId: string,
    input: import("./billing.schema").RevenueRecognitionInput,
  ) {
    const existing = await db.billingSubscription.findFirst({
      where: { id: subscriptionId, tenantId: session.tenant.id },
      include: { billingPlan: true },
    });

    if (!existing) {
      throw new Error("Billing subscription not found.");
    }

    const recognizedThrough = input.recognizedThrough
      ? new Date(input.recognizedThrough)
      : new Date();
    const amount =
      input.overrideAmount ?? Number(existing.lastCollectedAmount ?? 0);

    const updated = await db.billingSubscription.update({
      where: { id: existing.id },
      data: {
        lastCollectedAt: recognizedThrough,
        lastCollectedAmount: amount,
      },
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "billing.revenue.recognize",
        entityType: "billing_subscription",
        entityId: updated.id,
        payload: JSON.stringify({
          recognizedThrough: recognizedThrough.toISOString(),
          amount,
        }),
      },
    });

    return {
      subscriptionId: updated.id,
      recognizedThrough: recognizedThrough.toISOString(),
      amount,
      revenueRecognition: buildBillingRevenueRecognition({
        interval: existing.billingPlan?.interval ?? "Monthly",
        amount,
        collectedAt: recognizedThrough,
      }),
    };
  },

  async applySubscriptionLifecycle(
    session: RequestSession,
    subscriptionId: string,
    input: import("./billing.schema").SubscriptionLifecycleInput,
  ) {
    const existing = await db.billingSubscription.findFirst({
      where: { id: subscriptionId, tenantId: session.tenant.id },
      include: { billingPlan: true },
    });

    if (!existing) {
      throw new Error("Billing subscription not found.");
    }

    const now = new Date();
    let updateData: Record<string, unknown> = {};

    if (input.action === "CANCEL") {
      updateData = { status: "CANCELLED", cancelledAt: now };
    } else if (input.action === "SUSPEND") {
      updateData = { status: "PAST_DUE" };
    } else if (input.action === "REACTIVATE") {
      updateData = { status: "ACTIVE", cancelledAt: null };
    } else if (input.action === "CONVERT_TRIAL") {
      updateData = { status: "ACTIVE", startedAt: now };
    }

    const updated = await db.billingSubscription.update({
      where: { id: existing.id },
      data: updateData,
    });

    await syncPlanTotals(existing.billingPlanId);

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: `billing.subscription.lifecycle.${input.action.toLowerCase()}`,
        entityType: "billing_subscription",
        entityId: updated.id,
        payload: JSON.stringify({
          reason: input.reason,
          previousStatus: existing.status,
        }),
      },
    });

    return {
      subscriptionId: updated.id,
      previousStatus: existing.status,
      currentStatus: updated.status,
      action: input.action,
      reason: input.reason ?? null,
    };
  },

  async clonePlan(
    session: RequestSession,
    planId: string,
    input: import("./billing.schema").CloneBillingPlanInput,
  ) {
    const existing = await db.billingPlan.findFirst({
      where: { id: planId, tenantId: session.tenant.id },
    });

    if (!existing) {
      throw new Error("Billing plan not found.");
    }

    const cloned = await db.billingPlan.create({
      data: {
        tenantId: session.tenant.id,
        createdBy: session.user.id,
        name: input.name,
        interval: existing.interval,
        price: existing.price,
        subscribers: 0,
        mrr: 0,
        status: "DRAFT",
        dunningReminderDays: existing.dunningReminderDays,
        dunningGraceDays: existing.dunningGraceDays,
        dunningCancelAfterDays: existing.dunningCancelAfterDays,
      },
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "billing.plan.clone",
        entityType: "billing_plan",
        entityId: cloned.id,
        payload: JSON.stringify({
          sourcePlanId: existing.id,
          sourcePlanName: existing.name,
        }),
      },
    });

    return cloned;
  },
};
