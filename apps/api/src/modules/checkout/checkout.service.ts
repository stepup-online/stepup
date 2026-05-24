import { createHmac } from "node:crypto";
import Razorpay from "razorpay";
import { env } from "../../config/env";
import { prisma } from "../../lib/prisma";
import {
  buildRazorpayIdempotencyKey,
  extractRazorpaySettlementContext,
  verifyRazorpayWebhookSignature,
} from "../payments/razorpay-webhook";
import type { RequestSession } from "../../types/fastify";
import type {
  CheckoutCollectionSweepInput,
  CheckoutOpsQueryInput,
  CheckoutSettlementQueryInput,
  CheckoutSettlePageInput,
  CreateCheckoutPaymentLinkInput,
  CreateCheckoutReceiptInput,
  CreateCheckoutPageInput,
  ExportCheckoutQueryInput,
  ListCheckoutPagesQueryInput,
  UpdateCheckoutPageInput,
  UpdateCheckoutPageStatusInput,
  VerifyCheckoutPaymentInput,
} from "./checkout.schema";

const db = prisma as any;
const CHECKOUT_BANK_ACCOUNT_CODE = "ASSET-BANK-CHECKOUT";
const CHECKOUT_REVENUE_ACCOUNT_CODE = "REV-CHECKOUT-COLLECTIONS";
const CHECKOUT_RECEIVABLE_ACCOUNT_CODE = "1100";

async function getTenantRazorpayConfig(tenantId: string) {
  const integration = await db.tenantIntegration.findFirst({
    where: {
      tenantId,
      provider: "RAZORPAY",
      integrationType: "PAYMENTS",
      status: "ACTIVE",
    },
    orderBy: { updatedAt: "desc" },
  });

  const credentials = (integration?.credentialsJson ?? {}) as {
    keyId?: string;
    keySecret?: string;
  };

  const keyId = String(credentials.keyId ?? env.RAZORPAY_KEY_ID ?? "").trim();
  const keySecret = String(
    credentials.keySecret ?? env.RAZORPAY_KEY_SECRET ?? "",
  ).trim();

  if (!keyId || !keySecret) {
    return {
      provider: "MOCK" as const,
      integrationId: integration?.id ?? null,
      keySecret: "",
      client: null,
    };
  }

  return {
    provider: "RAZORPAY" as const,
    integrationId: integration?.id ?? null,
    keySecret,
    client: new Razorpay({
      key_id: keyId,
      key_secret: keySecret,
    }),
  };
}

function buildMockPaymentLink(appOrigin: string, pageId: string) {
  const baseUrl = appOrigin.endsWith("/") ? appOrigin.slice(0, -1) : appOrigin;
  return `${baseUrl}/checkout/${encodeURIComponent(pageId)}?payment=mock`;
}

function buildCheckoutCallbackUrl(appOrigin: string, pageId: string) {
  const baseUrl = appOrigin.endsWith("/") ? appOrigin.slice(0, -1) : appOrigin;
  return `${baseUrl}/checkout/${encodeURIComponent(pageId)}?verify=1`;
}

async function fetchRazorpayPaymentLinkSnapshot(
  tenantId: string,
  paymentLinkId: string,
) {
  const providerConfig = await getTenantRazorpayConfig(tenantId);
  const paymentLinkApi = ((providerConfig.client as any)?.paymentLink ??
    (providerConfig.client as any)?.paymentLinks) as
    | { fetch?: (id: string) => Promise<Record<string, unknown>> }
    | undefined;

  if (!paymentLinkApi?.fetch) {
    return null;
  }

  const response = await paymentLinkApi.fetch(paymentLinkId);
  return {
    status: String(response?.status ?? "")
      .trim()
      .toUpperCase(),
    amountPaid:
      Number(response?.amount_paid ?? response?.amountPaid ?? 0) / 100,
  };
}

function addBillingInterval(date: Date, interval: string) {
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

async function ensureBookAccount(
  session: RequestSession,
  input: { code: string; name: string; type: string; category: string },
) {
  const existing = await db.bookAccount.findFirst({
    where: {
      tenantId: session.tenant.id,
      code: input.code,
    },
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
      category: input.category,
    },
  });
}

async function postCheckoutCollection(
  session: RequestSession,
  input: {
    pageId: string;
    pageName: string;
    billingSubscriptionId?: string | null;
    amount: number;
    reference?: string | null;
  },
) {
  const bankAccount = await ensureBookAccount(session, {
    code: CHECKOUT_BANK_ACCOUNT_CODE,
    name: "Checkout Collections Bank",
    type: "CURRENT_ASSET",
    category: "ASSET",
  });
  const revenueAccount = await ensureBookAccount(session, {
    code: CHECKOUT_REVENUE_ACCOUNT_CODE,
    name: "Checkout Collections Revenue",
    type: "OPERATING_REVENUE",
    category: "REVENUE",
  });
  const receivableAccount = input.billingSubscriptionId
    ? await ensureBookAccount(session, {
        code: CHECKOUT_RECEIVABLE_ACCOUNT_CODE,
        name: "Accounts Receivable",
        type: "CURRENT_ASSET",
        category: "ASSET",
      })
    : null;

  const reference = input.reference ?? `CHECKOUT-${input.pageId}`;
  const offsetAccount = receivableAccount ?? revenueAccount;
  const description = input.billingSubscriptionId
    ? `Billing collection for ${input.pageName}`
    : `Checkout collection for ${input.pageName}`;

  await prisma.$transaction(async (tx) => {
    await tx.ledgerEntry.create({
      data: {
        tenantId: session.tenant.id,
        accountId: bankAccount.id,
        description,
        debit: input.amount,
        credit: 0,
        reference,
      },
    });

    await tx.ledgerEntry.create({
      data: {
        tenantId: session.tenant.id,
        accountId: offsetAccount.id,
        description,
        debit: 0,
        credit: input.amount,
        reference,
      },
    });

    await tx.bookAccount.update({
      where: { id: bankAccount.id },
      data: {
        balance: { increment: input.amount },
      },
    });

    await tx.bookAccount.update({
      where: { id: offsetAccount.id },
      data: {
        balance: { increment: -input.amount },
      },
    });
  });
}

async function getCollectedAmount(pageId: string) {
  const receipts = await db.checkoutReceipt.findMany({
    where: { checkoutPageId: pageId },
  });
  return receipts.reduce(
    (sum: number, receipt: any) => sum + receipt.amount,
    0,
  );
}

async function buildPageMetrics(page: any) {
  const collectedAmount = await getCollectedAmount(page.id);
  const outstandingAmount = Math.max(0, page.amount - collectedAmount);

  return {
    ...page,
    collectedAmount,
    outstandingAmount,
    collectionStatus:
      outstandingAmount <= 0
        ? "COLLECTED"
        : collectedAmount > 0
          ? "PARTIAL"
          : "OPEN",
  };
}

async function syncCheckoutControlState(
  page: any,
  input: {
    providerLastSyncedAt?: Date | null;
    lastCollectionFollowUpAt?: Date | null;
  } = {},
) {
  const metrics = await buildPageMetrics(page);
  const reconciliation = buildCheckoutReconciliationAssessment({
    status: metrics.status,
    paymentProvider: metrics.paymentProvider,
    paymentReference: metrics.paymentReference,
    paymentLinkStatus: metrics.paymentLinkStatus,
    providerAmountPaid: page.providerAmountPaid,
    collectedAmount: metrics.collectedAmount,
    outstandingAmount: metrics.outstandingAmount,
    providerLastSyncedAt:
      input.providerLastSyncedAt ?? page.providerLastSyncedAt,
  });
  const followUp = buildCheckoutCollectionFollowUp({
    status: metrics.status,
    collectedAmount: metrics.collectedAmount,
    outstandingAmount: metrics.outstandingAmount,
    createdAt: metrics.createdAt,
    paymentLinkExpiresAt: metrics.paymentLinkExpiresAt,
    lastCollectionFollowUpAt:
      input.lastCollectionFollowUpAt ?? page.lastCollectionFollowUpAt,
  });

  return db.checkoutPage.update({
    where: { id: page.id },
    data: {
      reconciliationStatus: reconciliation.status,
      collectionFollowUpStage: followUp.stage,
      nextCollectionFollowUpAt: followUp.nextFollowUpAt,
      ...(input.providerLastSyncedAt !== undefined
        ? { providerLastSyncedAt: input.providerLastSyncedAt }
        : {}),
      ...(input.lastCollectionFollowUpAt !== undefined
        ? { lastCollectionFollowUpAt: input.lastCollectionFollowUpAt }
        : {}),
    },
  });
}

type CheckoutReadiness = {
  pageId: string;
  blockers: string[];
  warnings: string[];
  recommendedActions: string[];
  canGoLive: boolean;
  canCreatePaymentLink: boolean;
};

type CheckoutOpsItem = {
  id: string;
  name: string;
  status: string;
  priority: "CRITICAL" | "HIGH" | "MEDIUM";
  reasons: string[];
  outstandingAmount: number;
};

type CheckoutAccountingLine = {
  accountId: string;
  code: string;
  name: string;
  category: string;
  debit: number;
  credit: number;
  balance: number;
};

type CheckoutAccountingJournal = {
  reference: string;
  description: string;
  entryDate: string;
  debit: number;
  credit: number;
  lines: CheckoutAccountingLine[];
};

type CheckoutPageAccountingSummary = {
  pageId: string;
  name: string;
  status: string;
  purpose: string;
  amount: number;
  collectedAmount: number;
  outstandingAmount: number;
  billingLinked: boolean;
  receiptCount: number;
  references: string[];
  journalCount: number;
  totalDebit: number;
  totalCredit: number;
  accountLines: CheckoutAccountingLine[];
  journals: CheckoutAccountingJournal[];
};

type CheckoutReconciliationItem = {
  id: string;
  name: string;
  status: string;
  paymentProvider: string | null;
  paymentReference: string | null;
  paymentLinkStatus: string | null;
  reconciliationStatus: string;
  followUpStage: string;
  providerAmountPaid: number;
  collectedAmount: number;
  outstandingAmount: number;
  lastSyncedAt: string | null;
  nextFollowUpAt: string | null;
  reasons: string[];
  suggestedAction: string;
};

type CheckoutReconciliationDrilldown = {
  total: number;
  matched: number;
  needsAttention: number;
  staleProviderSync: number;
  dueFollowUp: number;
  providerPaidUnposted: number;
  expiredOpen: number;
  items: CheckoutReconciliationItem[];
};

type CheckoutCollectionSweepResult = {
  processed: number;
  refreshedLinks: number;
  queuedFollowUps: number;
  settled: number;
  items: Array<{
    pageId: string;
    action: string;
    stage: string;
  }>;
};

type CheckoutReconciliationAssessment = {
  status: "MATCHED" | "ATTENTION" | "UNLINKED";
  reasons: string[];
  suggestedAction: string;
};

type CheckoutFollowUpAssessment = {
  stage: string;
  nextFollowUpAt: Date | null;
  shouldQueueNow: boolean;
};

function differenceInDays(from: Date, to: Date) {
  return Math.floor((to.getTime() - from.getTime()) / (1000 * 60 * 60 * 24));
}

function addDays(date: Date, days: number) {
  const next = new Date(date);
  next.setUTCDate(next.getUTCDate() + days);
  return next;
}

export function buildCheckoutReconciliationAssessment(input: {
  status: string;
  paymentProvider?: string | null;
  paymentReference?: string | null;
  paymentLinkStatus?: string | null;
  providerAmountPaid?: number | null;
  collectedAmount: number;
  outstandingAmount: number;
  providerLastSyncedAt?: string | Date | null;
}) {
  const reasons: string[] = [];
  const paymentLinkStatus = String(input.paymentLinkStatus ?? "")
    .trim()
    .toUpperCase();
  const providerAmountPaid = Number(input.providerAmountPaid ?? 0);
  const hasProviderLink = Boolean(
    input.paymentProvider && input.paymentReference,
  );

  if (
    !hasProviderLink &&
    input.outstandingAmount > 0 &&
    input.status !== "DRAFT"
  ) {
    reasons.push(
      "Open collection is not linked to a provider-backed payment reference.",
    );
  }

  if (hasProviderLink && !input.providerLastSyncedAt) {
    reasons.push(
      "Provider status has never been reconciled after link creation.",
    );
  }

  if (
    paymentLinkStatus === "PAID" &&
    providerAmountPaid > input.collectedAmount
  ) {
    reasons.push(
      "Provider reports paid funds beyond the receipts recorded in Checkout.",
    );
  }

  if (paymentLinkStatus === "EXPIRED" && input.outstandingAmount > 0) {
    reasons.push("Payment link expired while collection is still outstanding.");
  }

  if (input.status === "PAID" && input.outstandingAmount > 0) {
    reasons.push(
      "Checkout page is marked paid while balance is still outstanding.",
    );
  }

  if (
    input.outstandingAmount <= 0 &&
    providerAmountPaid < input.collectedAmount
  ) {
    reasons.push(
      "Internal receipts exceed the last synced provider-paid amount.",
    );
  }

  const suggestedAction = reasons.some((reason) => {
    const normalized = reason.toLowerCase();
    return (
      normalized.includes("never been reconciled") ||
      normalized.includes("provider reports paid")
    );
  })
    ? "SYNC_PROVIDER"
    : reasons.some((reason) => reason.toLowerCase().includes("expired"))
      ? "REFRESH_LINK"
      : reasons.length
        ? "REVIEW_COLLECTION"
        : "NONE";

  const status: CheckoutReconciliationAssessment["status"] =
    !hasProviderLink && input.outstandingAmount > 0 && input.status !== "DRAFT"
      ? "UNLINKED"
      : reasons.length
        ? "ATTENTION"
        : "MATCHED";

  return {
    status,
    reasons,
    suggestedAction,
  } satisfies CheckoutReconciliationAssessment;
}

export function buildCheckoutCollectionFollowUp(input: {
  status: string;
  collectedAmount: number;
  outstandingAmount: number;
  createdAt?: string | Date | null;
  paymentLinkExpiresAt?: string | Date | null;
  lastCollectionFollowUpAt?: string | Date | null;
  staleCollectionDays?: number;
  followUpLeadDays?: number;
  now?: Date;
}) {
  const now = input.now ?? new Date();
  const staleCollectionDays = input.staleCollectionDays ?? 7;
  const followUpLeadDays = input.followUpLeadDays ?? 2;
  const createdAt = input.createdAt ? new Date(input.createdAt) : now;
  const lastFollowUpAt = input.lastCollectionFollowUpAt
    ? new Date(input.lastCollectionFollowUpAt)
    : null;
  const expiresAt = input.paymentLinkExpiresAt
    ? new Date(input.paymentLinkExpiresAt)
    : null;

  if (input.outstandingAmount <= 0) {
    return {
      stage: "SETTLED",
      nextFollowUpAt: null,
      shouldQueueNow: false,
    } satisfies CheckoutFollowUpAssessment;
  }

  if (input.status === "DRAFT") {
    return {
      stage: "GO_LIVE",
      nextFollowUpAt: null,
      shouldQueueNow: false,
    } satisfies CheckoutFollowUpAssessment;
  }

  if (expiresAt && expiresAt <= now) {
    return {
      stage: "REFRESH_LINK",
      nextFollowUpAt: now,
      shouldQueueNow: true,
    } satisfies CheckoutFollowUpAssessment;
  }

  if (expiresAt && differenceInDays(now, expiresAt) <= followUpLeadDays) {
    return {
      stage: "LINK_EXPIRING",
      nextFollowUpAt: now,
      shouldQueueNow: true,
    } satisfies CheckoutFollowUpAssessment;
  }

  if (input.collectedAmount > 0) {
    return {
      stage: "PARTIAL_BALANCE",
      nextFollowUpAt: lastFollowUpAt
        ? addDays(lastFollowUpAt, followUpLeadDays)
        : now,
      shouldQueueNow:
        !lastFollowUpAt ||
        differenceInDays(lastFollowUpAt, now) >= followUpLeadDays,
    } satisfies CheckoutFollowUpAssessment;
  }

  return {
    stage: "COLLECTION_FOLLOW_UP",
    nextFollowUpAt: addDays(createdAt, staleCollectionDays),
    shouldQueueNow:
      differenceInDays(createdAt, now) >= staleCollectionDays &&
      (!lastFollowUpAt ||
        differenceInDays(lastFollowUpAt, now) >= followUpLeadDays),
  } satisfies CheckoutFollowUpAssessment;
}

function serializeDate(value?: Date | string | null) {
  if (!value) {
    return null;
  }
  return new Date(value).toISOString();
}

function buildCheckoutReadiness(page: any) {
  const blockers: string[] = [];
  const warnings: string[] = [];
  const recommendedActions: string[] = [];
  const now = new Date();

  if (page.amount <= 0) {
    blockers.push("Checkout amount must be greater than zero.");
  }

  if (
    page.status === "LIVE" &&
    !page.paymentLinkUrl &&
    page.outstandingAmount > 0
  ) {
    warnings.push("Live page has no payment link yet.");
    recommendedActions.push("Generate a payment link or collect manually.");
  }

  if (
    page.paymentLinkExpiresAt &&
    new Date(page.paymentLinkExpiresAt) <= now &&
    page.outstandingAmount > 0
  ) {
    warnings.push("Payment link has expired while collection is still open.");
    recommendedActions.push("Generate a fresh payment link.");
  }

  if (page.status === "PAID" && page.outstandingAmount > 0) {
    blockers.push("Page is marked paid but still has outstanding balance.");
  }

  if (
    page.status === "LIVE" &&
    page.createdAt &&
    differenceInDays(new Date(page.createdAt), now) >= 7 &&
    page.outstandingAmount > 0
  ) {
    warnings.push("Collection has been open for more than 7 days.");
  }

  if (page.collectionStatus === "PARTIAL") {
    warnings.push("Collection is only partially settled.");
  }

  return {
    pageId: page.id,
    blockers,
    warnings,
    recommendedActions: Array.from(new Set(recommendedActions)),
    canGoLive: blockers.length === 0 && page.status === "DRAFT",
    canCreatePaymentLink:
      blockers.length === 0 &&
      page.status !== "EXPIRED" &&
      page.outstandingAmount > 0,
  } satisfies CheckoutReadiness;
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

async function syncBillingSubscriptionCollection(page: any, receipt: any) {
  if (!page.billingSubscriptionId) {
    return null;
  }

  const subscription = await db.billingSubscription.findFirst({
    where: {
      id: page.billingSubscriptionId,
      tenantId: page.tenantId,
    },
    include: {
      billingPlan: true,
    },
  });

  if (!subscription?.billingPlan) {
    return null;
  }

  const baseDate =
    subscription.renewsAt &&
    new Date(subscription.renewsAt).getTime() > Date.now()
      ? new Date(subscription.renewsAt)
      : new Date();

  const nextRenewal = addBillingInterval(
    baseDate,
    subscription.billingPlan.interval,
  );

  return db.billingSubscription.update({
    where: { id: subscription.id },
    data: {
      status: "ACTIVE",
      cancelledAt: null,
      renewsAt: nextRenewal,
      latestCheckoutPageId: page.id,
      latestCheckoutPageUrl: page.paymentLinkUrl ?? null,
      lastCollectedAt: receipt.createdAt,
      lastCollectedAmount: receipt.amount,
      lastCollectionReference: receipt.reference ?? null,
    },
  });
}

async function settleCheckoutReceiptForPage(
  page: any,
  input: {
    payerName: string;
    payerEmail?: string | null;
    amount?: number;
    currency?: string;
    reference?: string | null;
    notes?: string | null;
    createdBy: string;
    settlementKey?: string | null;
    settlementEventKey?: string | null;
    settlementPayload?: unknown;
  },
) {
  if (page.status === "DRAFT" || page.status === "EXPIRED") {
    throw new Error("Only live checkout pages can collect receipts.");
  }

  const alreadyCollected = await getCollectedAmount(page.id);
  const requestedAmount = input.amount ?? page.amount;
  const outstandingAmount = Math.max(0, page.amount - alreadyCollected);

  if (requestedAmount <= 0) {
    throw new Error("Receipt amount must be greater than zero.");
  }

  if (requestedAmount > outstandingAmount) {
    throw new Error("Receipt amount exceeds outstanding collection amount.");
  }

  const receiptResult = await prisma.$transaction(async (tx) => {
    const transaction = tx as any;

    if (input.reference) {
      const existingReceipt = await transaction.checkoutReceipt.findFirst({
        where: {
          tenantId: page.tenantId,
          checkoutPageId: page.id,
          reference: input.reference,
        },
      });

      if (existingReceipt) {
        return {
          receipt: existingReceipt,
          isNew: false,
        };
      }
    }

    if (input.settlementKey) {
      try {
        await transaction.paymentWebhookEvent.create({
          data: {
            tenantId: page.tenantId,
            provider: String(page.paymentProvider ?? "CHECKOUT").toUpperCase(),
            eventKey: input.settlementEventKey ?? null,
            idempotencyKey: input.settlementKey,
            payload: (input.settlementPayload as any) ?? {},
            status: "PROCESSED",
            processedAt: new Date(),
          },
        });
      } catch (error) {
        const maybeDuplicate = error as { code?: string };
        if (maybeDuplicate?.code === "P2002") {
          const existingReceipt = input.reference
            ? await transaction.checkoutReceipt.findFirst({
                where: {
                  tenantId: page.tenantId,
                  checkoutPageId: page.id,
                  reference: input.reference,
                },
              })
            : null;

          if (existingReceipt) {
            return {
              receipt: existingReceipt,
              isNew: false,
            };
          }
        }
        throw error;
      }
    }

    const receipt = await transaction.checkoutReceipt.create({
      data: {
        tenantId: page.tenantId,
        checkoutPageId: page.id,
        payerName: input.payerName,
        payerEmail: input.payerEmail ?? null,
        amount: requestedAmount,
        currency: input.currency ?? page.currency,
        reference: input.reference ?? null,
        notes: input.notes ?? null,
        createdBy: input.createdBy,
      },
    });

    return {
      receipt,
      isNew: true,
    };
  });

  if (!receiptResult.isNew) {
    return receiptResult.receipt;
  }

  const receipt = receiptResult.receipt;

  await postCheckoutCollection(
    {
      tenant: { id: page.tenantId },
      user: { id: input.createdBy },
    } as RequestSession,
    {
      pageId: page.id,
      pageName: page.name,
      billingSubscriptionId: page.billingSubscriptionId ?? null,
      amount: requestedAmount,
      reference: receipt.reference,
    },
  );

  const updatedCollected = alreadyCollected + requestedAmount;
  const updatedPage = await db.checkoutPage.update({
    where: { id: page.id },
    data: {
      status: updatedCollected >= page.amount ? "PAID" : "LIVE",
      paymentLinkStatus:
        updatedCollected >= page.amount ? "PAID" : page.paymentLinkStatus,
      providerAmountPaid: Math.max(
        Number(page.providerAmountPaid ?? 0),
        updatedCollected,
      ),
      reconciliationStatus: "MATCHED",
      collectionFollowUpStage:
        updatedCollected >= page.amount ? "SETTLED" : "PARTIAL_BALANCE",
      nextCollectionFollowUpAt:
        updatedCollected >= page.amount ? null : addDays(new Date(), 2),
    },
  });

  await syncBillingSubscriptionCollection(page, receipt);
  await syncCheckoutControlState(updatedPage);

  return receipt;
}

export const checkoutService = {
  async listPages(session: RequestSession, query: ListCheckoutPagesQueryInput) {
    const where = {
      tenantId: session.tenant.id,
      ...(query.status ? { status: query.status } : {}),
      ...(query.q
        ? {
            OR: [
              { name: { contains: query.q } },
              { purpose: { contains: query.q } },
            ],
          }
        : {}),
    };

    const [pages, total] = await Promise.all([
      db.checkoutPage.findMany({
        where,
        orderBy: { updatedAt: "desc" },
        skip: (query.page - 1) * query.pageSize,
        take: query.pageSize,
      }),
      db.checkoutPage.count({ where }),
    ]);

    const pageIds = pages.map((p: any) => p.id);
    const receipts = await db.checkoutReceipt.findMany({
      where: { checkoutPageId: { in: pageIds } },
      select: { checkoutPageId: true, amount: true },
    });

    const receiptsByPage = receipts.reduce(
      (acc: Record<string, number>, receipt: any) => {
        acc[receipt.checkoutPageId] =
          (acc[receipt.checkoutPageId] || 0) + receipt.amount;
        return acc;
      },
      {},
    );

    const items = pages.map((page: any) => {
      const collectedAmount = receiptsByPage[page.id] || 0;
      const outstandingAmount = Math.max(0, page.amount - collectedAmount);
      return {
        ...page,
        collectedAmount,
        outstandingAmount,
        collectionStatus:
          outstandingAmount <= 0
            ? "COLLECTED"
            : collectedAmount > 0
              ? "PARTIAL"
              : "OPEN",
      };
    });

    return {
      items,
      meta: {
        total: total,
        page: query.page,
        pageSize: query.pageSize,
        pageCount: Math.max(1, Math.ceil(total / query.pageSize)),
        totalPages: total,
        draftPages: pages.filter((page: any) => page.status === "DRAFT").length,
        livePages: pages.filter((page: any) => page.status === "LIVE").length,
        paidPages: pages.filter((page: any) => page.status === "PAID").length,
        totalAmount: pages.reduce(
          (sum: number, page: any) => sum + page.amount,
          0,
        ),
      },
    };
  },

  async getSummary(session: RequestSession) {
    const [pages, receipts] = await Promise.all([
      db.checkoutPage.findMany({
        where: { tenantId: session.tenant.id },
      }),
      db.checkoutReceipt.findMany({
        where: { tenantId: session.tenant.id },
      }),
    ]);

    const receiptsByPage = receipts.reduce(
      (acc: Record<string, number>, receipt: any) => {
        acc[receipt.checkoutPageId] =
          (acc[receipt.checkoutPageId] || 0) + receipt.amount;
        return acc;
      },
      {},
    );

    const openCollectionPages = pages.map((page: any) => {
      const collectedAmount = receiptsByPage[page.id] || 0;
      const outstandingAmount = Math.max(0, page.amount - collectedAmount);
      return {
        ...page,
        outstandingAmount,
      };
    });

    return {
      totalPages: pages.length,
      draftPages: pages.filter((page: any) => page.status === "DRAFT").length,
      livePages: pages.filter((page: any) => page.status === "LIVE").length,
      paidPages: pages.filter((page: any) => page.status === "PAID").length,
      expiredPages: pages.filter((page: any) => page.status === "EXPIRED")
        .length,
      grossAmount: pages.reduce(
        (sum: number, page: any) => sum + page.amount,
        0,
      ),
      collectedAmount: receipts.reduce(
        (sum: number, receipt: any) => sum + receipt.amount,
        0,
      ),
      receiptsIssued: receipts.length,
      openCollections: openCollectionPages.filter(
        (page: any) => page.outstandingAmount > 0,
      ).length,
      outstandingAmount: openCollectionPages.reduce(
        (sum: number, page: any) => sum + page.outstandingAmount,
        0,
      ),
    };
  },

  async listCollectionQueue(session: RequestSession) {
    const pages = await db.checkoutPage.findMany({
      where: {
        tenantId: session.tenant.id,
        status: { in: ["LIVE", "PAID", "EXPIRED"] },
      },
      orderBy: { updatedAt: "desc" },
    });

    const pageIds = pages.map((p: any) => p.id);
    const receipts = await db.checkoutReceipt.findMany({
      where: { checkoutPageId: { in: pageIds } },
      select: { checkoutPageId: true, amount: true },
    });

    const receiptsByPage = receipts.reduce(
      (acc: Record<string, number>, receipt: any) => {
        acc[receipt.checkoutPageId] =
          (acc[receipt.checkoutPageId] || 0) + receipt.amount;
        return acc;
      },
      {},
    );

    const withMetrics = pages.map((page: any) => {
      const collectedAmount = receiptsByPage[page.id] || 0;
      const outstandingAmount = Math.max(0, page.amount - collectedAmount);
      return {
        ...page,
        collectedAmount,
        outstandingAmount,
        collectionStatus:
          outstandingAmount <= 0
            ? "COLLECTED"
            : collectedAmount > 0
              ? "PARTIAL"
              : "OPEN",
      };
    });
    return withMetrics.filter((page: any) => page.outstandingAmount > 0);
  },

  async getOpsQueue(session: RequestSession, query: CheckoutOpsQueryInput) {
    const pages = await db.checkoutPage.findMany({
      where: {
        tenantId: session.tenant.id,
        ...(query.status ? { status: query.status } : {}),
      },
      orderBy: { updatedAt: "desc" },
      take: 100,
    });

    const pageIds = pages.map((p: any) => p.id);
    const receipts = await db.checkoutReceipt.findMany({
      where: { checkoutPageId: { in: pageIds } },
      select: { checkoutPageId: true, amount: true },
    });

    const receiptsByPage = receipts.reduce(
      (acc: Record<string, number>, receipt: any) => {
        acc[receipt.checkoutPageId] =
          (acc[receipt.checkoutPageId] || 0) + receipt.amount;
        return acc;
      },
      {},
    );

    const pagesWithMetrics = pages.map((page: any) => {
      const collectedAmount = receiptsByPage[page.id] || 0;
      const outstandingAmount = Math.max(0, page.amount - collectedAmount);
      return {
        ...page,
        collectedAmount,
        outstandingAmount,
        collectionStatus:
          outstandingAmount <= 0
            ? "COLLECTED"
            : collectedAmount > 0
              ? "PARTIAL"
              : "OPEN",
      };
    });

    const items = pagesWithMetrics
      .map((page: any) => {
        const readiness = buildCheckoutReadiness(page);
        const reasons = [...readiness.blockers, ...readiness.warnings];
        if (!reasons.length) {
          return null;
        }
        return {
          id: page.id,
          name: page.name,
          status: page.status,
          priority: readiness.blockers.length
            ? "CRITICAL"
            : page.outstandingAmount > 0
              ? "HIGH"
              : "MEDIUM",
          reasons,
          outstandingAmount: page.outstandingAmount,
        } satisfies CheckoutOpsItem;
      })
      .filter((item: CheckoutOpsItem | null): item is CheckoutOpsItem =>
        Boolean(item),
      )
      .sort((left: CheckoutOpsItem, right: CheckoutOpsItem) => {
        const rank = { CRITICAL: 0, HIGH: 1, MEDIUM: 2 };
        return rank[left.priority] - rank[right.priority];
      });

    return {
      items,
      total: items.length,
      critical: items.filter(
        (item: CheckoutOpsItem) => item.priority === "CRITICAL",
      ).length,
      high: items.filter((item: CheckoutOpsItem) => item.priority === "HIGH")
        .length,
      medium: items.filter(
        (item: CheckoutOpsItem) => item.priority === "MEDIUM",
      ).length,
    };
  },

  async getReconciliationDrilldown(session: RequestSession) {
    const pages = await db.checkoutPage.findMany({
      where: { tenantId: session.tenant.id },
      orderBy: { updatedAt: "desc" },
      take: 100,
    });

    const items = (
      await Promise.all(
        pages.map(async (page: any) => {
          const metrics = await buildPageMetrics(page);
          const reconciliation = buildCheckoutReconciliationAssessment({
            status: metrics.status,
            paymentProvider: metrics.paymentProvider,
            paymentReference: metrics.paymentReference,
            paymentLinkStatus: metrics.paymentLinkStatus,
            providerAmountPaid: page.providerAmountPaid,
            collectedAmount: metrics.collectedAmount,
            outstandingAmount: metrics.outstandingAmount,
            providerLastSyncedAt: page.providerLastSyncedAt,
          });
          const followUp = buildCheckoutCollectionFollowUp({
            status: metrics.status,
            collectedAmount: metrics.collectedAmount,
            outstandingAmount: metrics.outstandingAmount,
            createdAt: metrics.createdAt,
            paymentLinkExpiresAt: metrics.paymentLinkExpiresAt,
            lastCollectionFollowUpAt: page.lastCollectionFollowUpAt,
          });

          return {
            id: metrics.id,
            name: metrics.name,
            status: metrics.status,
            paymentProvider: metrics.paymentProvider ?? null,
            paymentReference: metrics.paymentReference ?? null,
            paymentLinkStatus: metrics.paymentLinkStatus ?? null,
            reconciliationStatus: reconciliation.status,
            followUpStage: followUp.stage,
            providerAmountPaid: Number(page.providerAmountPaid ?? 0),
            collectedAmount: metrics.collectedAmount,
            outstandingAmount: metrics.outstandingAmount,
            lastSyncedAt: serializeDate(page.providerLastSyncedAt),
            nextFollowUpAt: serializeDate(
              page.nextCollectionFollowUpAt ?? followUp.nextFollowUpAt,
            ),
            reasons: reconciliation.reasons,
            suggestedAction: reconciliation.suggestedAction,
          } satisfies CheckoutReconciliationItem;
        }),
      )
    ).filter((item) => item.outstandingAmount > 0 || item.reasons.length);

    return {
      total: items.length,
      matched: items.filter((item) => item.reconciliationStatus === "MATCHED")
        .length,
      needsAttention: items.filter(
        (item) => item.reconciliationStatus === "ATTENTION",
      ).length,
      staleProviderSync: items.filter(
        (item) => item.suggestedAction === "SYNC_PROVIDER",
      ).length,
      dueFollowUp: items.filter(
        (item) =>
          item.nextFollowUpAt && new Date(item.nextFollowUpAt) <= new Date(),
      ).length,
      providerPaidUnposted: items.filter((item) =>
        item.reasons.some((reason: string) =>
          reason.includes("Provider reports paid funds"),
        ),
      ).length,
      expiredOpen: items.filter((item) => item.followUpStage === "REFRESH_LINK")
        .length,
      items,
    } satisfies CheckoutReconciliationDrilldown;
  },

  async runCollectionSweep(
    session: RequestSession,
    input: CheckoutCollectionSweepInput,
  ) {
    const pages = await db.checkoutPage.findMany({
      where: {
        tenantId: session.tenant.id,
        status: { in: ["LIVE", "EXPIRED", "PAID"] },
      },
      orderBy: { updatedAt: "desc" },
    });

    const result: CheckoutCollectionSweepResult = {
      processed: 0,
      refreshedLinks: 0,
      queuedFollowUps: 0,
      settled: 0,
      items: [],
    };

    for (const page of pages as any[]) {
      const metrics = await buildPageMetrics(page);
      const followUp = buildCheckoutCollectionFollowUp({
        status: metrics.status,
        collectedAmount: metrics.collectedAmount,
        outstandingAmount: metrics.outstandingAmount,
        createdAt: metrics.createdAt,
        paymentLinkExpiresAt: metrics.paymentLinkExpiresAt,
        lastCollectionFollowUpAt: page.lastCollectionFollowUpAt,
        staleCollectionDays: input.staleCollectionDays,
        followUpLeadDays: input.followUpLeadDays,
      });

      result.processed += 1;

      if (followUp.stage === "SETTLED") {
        await syncCheckoutControlState(page);
        result.settled += 1;
        result.items.push({
          pageId: page.id,
          action: "NONE",
          stage: followUp.stage,
        });
        continue;
      }

      if (
        followUp.stage === "REFRESH_LINK" &&
        input.autoRefreshExpiredLinks &&
        metrics.outstandingAmount > 0
      ) {
        if (page.status === "EXPIRED") {
          await db.checkoutPage.update({
            where: { id: page.id },
            data: { status: "LIVE" },
          });
        }

        await checkoutService.createPaymentLink(session, page.id, {
          expiresInDays: 7,
          allowPartial: true,
        });
        result.refreshedLinks += 1;
        result.items.push({
          pageId: page.id,
          action: "REFRESH_LINK",
          stage: followUp.stage,
        });
        continue;
      }

      if (followUp.shouldQueueNow) {
        const now = new Date();
        await syncCheckoutControlState(page, { lastCollectionFollowUpAt: now });
        result.queuedFollowUps += 1;
        result.items.push({
          pageId: page.id,
          action: "QUEUE_FOLLOW_UP",
          stage: followUp.stage,
        });
        continue;
      }

      await syncCheckoutControlState(page);
      result.items.push({
        pageId: page.id,
        action: "NONE",
        stage: followUp.stage,
      });
    }

    return result;
  },

  async getPageReadiness(session: RequestSession, pageId: string) {
    const page = await db.checkoutPage.findFirst({
      where: { id: pageId, tenantId: session.tenant.id },
    });

    if (!page) {
      throw new Error("Checkout page not found.");
    }

    return buildCheckoutReadiness(await buildPageMetrics(page));
  },

  async getPageAccountingSummary(session: RequestSession, pageId: string) {
    const page = await db.checkoutPage.findFirst({
      where: { id: pageId, tenantId: session.tenant.id },
    });

    if (!page) {
      throw new Error("Checkout page not found.");
    }

    const metrics = await buildPageMetrics(page);
    const receipts = await db.checkoutReceipt.findMany({
      where: {
        tenantId: session.tenant.id,
        checkoutPageId: page.id,
      },
      orderBy: { createdAt: "desc" },
    });

    const references: string[] = Array.from(
      new Set(
        receipts
          .map((receipt: any) => String(receipt.reference ?? "").trim())
          .filter((value: string) => value.length > 0),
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

    const journalGroups = new Map<string, CheckoutAccountingJournal>();
    const accountGroups = new Map<string, CheckoutAccountingLine>();

    for (const entry of entries as any[]) {
      const journalKey = [
        entry.reference ?? page.id,
        entry.description,
        new Date(entry.entryDate).toISOString(),
      ].join("|");
      const journal = journalGroups.get(journalKey) ?? {
        reference: entry.reference ?? page.id,
        description: entry.description,
        entryDate: new Date(entry.entryDate).toISOString(),
        debit: 0,
        credit: 0,
        lines: [] as CheckoutAccountingLine[],
      };

      const line: CheckoutAccountingLine = {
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
      pageId: page.id,
      name: page.name,
      status: page.status,
      purpose: page.purpose,
      amount: page.amount,
      collectedAmount: metrics.collectedAmount,
      outstandingAmount: metrics.outstandingAmount,
      billingLinked: Boolean(page.billingSubscriptionId),
      receiptCount: receipts.length,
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
    } satisfies CheckoutPageAccountingSummary;
  },

  async exportData(session: RequestSession, query: ExportCheckoutQueryInput) {
    const [pages, summary, collectionQueue] = await Promise.all([
      this.listPages(session, query),
      this.getSummary(session),
      this.listCollectionQueue(session),
    ]);

    const receiptsByPageId = new Map<string, any[]>();
    await Promise.all(
      pages.items.map(async (page: any) => {
        const receipts = await this.listReceipts(session, page.id);
        receiptsByPageId.set(page.id, receipts);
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
          },
          summary,
          collectionQueue,
          pages: pages.items.map((page: any) => ({
            ...page,
            receipts: receiptsByPageId.get(page.id) ?? [],
          })),
        },
      };
    }

    const rows = pages.items.flatMap((page: any) => {
      const receipts = receiptsByPageId.get(page.id) ?? [];
      if (!receipts.length) {
        return [
          {
            pageName: page.name,
            purpose: page.purpose,
            status: page.status,
            collectionStatus: page.collectionStatus,
            currency: page.currency,
            amount: page.amount,
            collectedAmount: page.collectedAmount,
            outstandingAmount: page.outstandingAmount,
            paymentProvider: page.paymentProvider ?? "",
            paymentLinkStatus: page.paymentLinkStatus ?? "",
            payerName: "",
            payerEmail: "",
            receiptAmount: "",
            receiptReference: "",
            receiptCreatedAt: "",
            inCollectionQueue: collectionQueue.some(
              (item: any) => item.id === page.id,
            ),
          },
        ];
      }

      return receipts.map((receipt: any) => ({
        pageName: page.name,
        purpose: page.purpose,
        status: page.status,
        collectionStatus: page.collectionStatus,
        currency: page.currency,
        amount: page.amount,
        collectedAmount: page.collectedAmount,
        outstandingAmount: page.outstandingAmount,
        paymentProvider: page.paymentProvider ?? "",
        paymentLinkStatus: page.paymentLinkStatus ?? "",
        payerName: receipt.payerName,
        payerEmail: receipt.payerEmail ?? "",
        receiptAmount: receipt.amount,
        receiptReference: receipt.reference ?? "",
        receiptCreatedAt: receipt.createdAt,
        inCollectionQueue: collectionQueue.some(
          (item: any) => item.id === page.id,
        ),
      }));
    });

    return {
      format: "csv",
      generatedAt: new Date().toISOString(),
      summary,
      collectionQueue: {
        total: collectionQueue.length,
      },
      data: toCsv(rows),
    };
  },

  async createPage(session: RequestSession, input: CreateCheckoutPageInput) {
    const created = await db.checkoutPage.create({
      data: {
        tenantId: session.tenant.id,
        createdBy: session.user.id,
        name: input.name,
        purpose: input.purpose,
        amount: input.amount,
        currency: input.currency,
        receiptMode: input.receiptMode,
        paymentLinkUrl: input.paymentLinkUrl ?? null,
        reconciliationStatus: input.paymentLinkUrl ? "UNLINKED" : "MATCHED",
        collectionFollowUpStage: "GO_LIVE",
      },
    });

    return created;
  },

  async updateStatus(
    session: RequestSession,
    pageId: string,
    input: UpdateCheckoutPageStatusInput,
  ) {
    const existing = await db.checkoutPage.findFirst({
      where: { id: pageId, tenantId: session.tenant.id },
    });

    if (!existing) {
      throw new Error("Checkout page not found.");
    }

    const metrics = await buildPageMetrics(existing);
    const readiness = buildCheckoutReadiness(metrics);
    const allowedTransition =
      (existing.status === "DRAFT" && input.status === "LIVE") ||
      (existing.status === "LIVE" && input.status === "EXPIRED") ||
      (existing.status === "EXPIRED" && input.status === "LIVE");

    if (!allowedTransition) {
      throw new Error(
        "Checkout pages can only be moved from draft to live, from live to expired, or from expired back to live.",
      );
    }

    if (input.status === "LIVE" && readiness.blockers.length) {
      throw new Error(
        readiness.blockers[0] ?? "Checkout page is not ready to go live.",
      );
    }

    if (
      existing.status === "EXPIRED" &&
      input.status === "LIVE" &&
      metrics.outstandingAmount <= 0
    ) {
      throw new Error(
        "Fully collected checkout pages do not need to be reopened.",
      );
    }

    return db.checkoutPage.update({
      where: { id: existing.id },
      data: {
        status: input.status,
      },
    });
  },

  async updatePage(
    session: RequestSession,
    pageId: string,
    input: UpdateCheckoutPageInput,
  ) {
    const existing = await db.checkoutPage.findFirst({
      where: { id: pageId, tenantId: session.tenant.id },
    });

    if (!existing) {
      throw new Error("Checkout page not found.");
    }

    return db.checkoutPage.update({
      where: { id: existing.id },
      data: {
        ...(input.name !== undefined ? { name: input.name } : {}),
        ...(input.purpose !== undefined ? { purpose: input.purpose } : {}),
        ...(input.amount !== undefined ? { amount: input.amount } : {}),
        ...(input.currency !== undefined ? { currency: input.currency } : {}),
        ...(input.receiptMode !== undefined
          ? { receiptMode: input.receiptMode }
          : {}),
        ...(input.paymentLinkUrl !== undefined
          ? { paymentLinkUrl: input.paymentLinkUrl }
          : {}),
        ...(input.paymentLinkUrl === null
          ? {
              paymentProvider: null,
              paymentReference: null,
              paymentLinkStatus: null,
              paymentLinkExpiresAt: null,
              providerLastSyncedAt: null,
              providerAmountPaid: 0,
              reconciliationStatus: "UNLINKED",
            }
          : {}),
      },
    });
  },

  async createPaymentLink(
    session: RequestSession,
    pageId: string,
    input: CreateCheckoutPaymentLinkInput,
  ) {
    const page = await db.checkoutPage.findFirst({
      where: { id: pageId, tenantId: session.tenant.id },
    });

    if (!page) {
      throw new Error("Checkout page not found.");
    }

    if (page.status === "EXPIRED") {
      throw new Error(
        "Expired checkout pages cannot receive new payment links.",
      );
    }

    const alreadyCollected = await getCollectedAmount(page.id);
    const outstandingAmount = Math.max(0, page.amount - alreadyCollected);
    if (outstandingAmount <= 0) {
      throw new Error(
        "Fully collected checkout pages do not need a payment link.",
      );
    }

    const providerConfig = await getTenantRazorpayConfig(session.tenant.id);
    const expiresAt = new Date(
      Date.now() + input.expiresInDays * 24 * 60 * 60 * 1000,
    );
    let paymentReference = `mock_checkout_${page.id}_${Date.now()}`;
    let paymentLinkUrl = buildMockPaymentLink(env.APP_ORIGIN, page.id);
    let paymentLinkStatus = "CREATED";

    if (providerConfig.client) {
      const paymentLinkApi = ((providerConfig.client as any).paymentLink ??
        (providerConfig.client as any).paymentLinks) as
        | {
            create: (
              payload: Record<string, unknown>,
            ) => Promise<Record<string, unknown>>;
          }
        | undefined;

      if (!paymentLinkApi?.create) {
        throw new Error(
          "Configured Razorpay client does not support payment links.",
        );
      }

      const response = await paymentLinkApi.create({
        amount: Math.round(outstandingAmount * 100),
        currency: page.currency,
        accept_partial: input.allowPartial && outstandingAmount > 0,
        expire_by: Math.floor(expiresAt.getTime() / 1000),
        description: `${page.name} - ${page.purpose}`,
        reference_id: page.id,
        callback_url: buildCheckoutCallbackUrl(env.APP_ORIGIN, page.id),
        callback_method: "get",
        customer: {
          name: input.customerName,
          email: input.customerEmail,
          contact: input.customerContact,
        },
        notify: {
          email: Boolean(input.customerEmail),
          sms: Boolean(input.customerContact),
        },
        reminder_enable: true,
        notes: {
          checkoutPageId: page.id,
          tenantId: session.tenant.id,
          purpose: page.purpose,
        },
      });

      paymentReference = String(response.id ?? paymentReference);
      paymentLinkUrl = String(
        response.short_url ??
          response.shortUrl ??
          response.url ??
          paymentLinkUrl,
      );
      paymentLinkStatus = String(
        response.status ?? paymentLinkStatus,
      ).toUpperCase();
    }

    return db.checkoutPage.update({
      where: { id: page.id },
      data: {
        paymentProvider: providerConfig.provider,
        paymentReference,
        paymentLinkUrl,
        paymentLinkStatus,
        paymentLinkExpiresAt: expiresAt,
        status: page.status === "DRAFT" ? "LIVE" : page.status,
        providerLastSyncedAt: new Date(),
        providerAmountPaid: 0,
        reconciliationStatus: "MATCHED",
        collectionFollowUpStage: "COLLECTION_FOLLOW_UP",
        lastCollectionFollowUpAt: null,
        nextCollectionFollowUpAt: addDays(
          new Date(),
          Math.min(input.expiresInDays, 2),
        ),
      },
    });
  },

  async listReceipts(session: RequestSession, pageId: string) {
    const page = await db.checkoutPage.findFirst({
      where: { id: pageId, tenantId: session.tenant.id },
    });

    if (!page) {
      throw new Error("Checkout page not found.");
    }

    return db.checkoutReceipt.findMany({
      where: {
        tenantId: session.tenant.id,
        checkoutPageId: pageId,
      },
      orderBy: { createdAt: "desc" },
    });
  },

  async createReceipt(
    session: RequestSession,
    pageId: string,
    input: CreateCheckoutReceiptInput,
  ) {
    const page = await db.checkoutPage.findFirst({
      where: { id: pageId, tenantId: session.tenant.id },
    });

    if (!page) {
      throw new Error("Checkout page not found.");
    }
    return settleCheckoutReceiptForPage(page, {
      payerName: input.payerName,
      payerEmail: input.payerEmail ?? null,
      amount: input.amount,
      currency: input.currency ?? page.currency,
      reference: input.reference ?? null,
      notes: input.notes ?? null,
      createdBy: session.user.id,
    });
  },

  async getPublicPage(pageId: string) {
    const page = await db.checkoutPage.findFirst({
      where: { id: pageId },
      orderBy: { createdAt: "desc" },
    });

    if (!page) {
      throw new Error("Checkout page not found.");
    }

    const metrics = await buildPageMetrics(page);
    return {
      id: metrics.id,
      name: metrics.name,
      purpose: metrics.purpose,
      amount: metrics.amount,
      currency: metrics.currency,
      status: metrics.status,
      receiptMode: metrics.receiptMode,
      paymentProvider: metrics.paymentProvider ?? "MOCK",
      paymentReference: metrics.paymentReference,
      paymentLinkUrl: metrics.paymentLinkUrl,
      paymentLinkStatus: metrics.paymentLinkStatus,
      paymentLinkExpiresAt: metrics.paymentLinkExpiresAt,
      collectedAmount: metrics.collectedAmount,
      outstandingAmount: metrics.outstandingAmount,
      collectionStatus: metrics.collectionStatus,
    };
  },

  async verifyPublicPayment(pageId: string, input: VerifyCheckoutPaymentInput) {
    const page = await db.checkoutPage.findFirst({
      where: { id: pageId },
    });

    if (!page) {
      throw new Error("Checkout page not found.");
    }

    if (!page.paymentReference || !page.paymentProvider) {
      throw new Error("Checkout page does not have a payment link yet.");
    }

    if (page.status === "PAID") {
      const metrics = await buildPageMetrics(page);
      return {
        verified: true,
        provider: page.paymentProvider,
        paymentReference: page.paymentReference,
        receipt: null,
        page: metrics,
      };
    }

    let paymentReference =
      input.reference?.trim() || `mock_checkout_payment_${page.id}`;
    let paymentLinkStatus = (
      input.razorpayPaymentLinkStatus?.trim() || "paid"
    ).toUpperCase();

    if (page.paymentProvider === "RAZORPAY") {
      const providerConfig = await getTenantRazorpayConfig(page.tenantId);
      const keySecret = String(providerConfig.keySecret ?? "").trim();
      const paymentLinkId =
        input.razorpayPaymentLinkId?.trim() || page.paymentReference;
      const paymentLinkReferenceId =
        input.razorpayPaymentLinkReferenceId?.trim() || page.id;
      const normalizedStatus = (
        input.razorpayPaymentLinkStatus?.trim() || "paid"
      ).toLowerCase();
      const signature = input.razorpaySignature?.trim();
      const paymentId = input.razorpayPaymentId?.trim();

      if (!signature || !paymentId || !keySecret) {
        throw new Error(
          "Razorpay checkout verification requires payment id, signature, and configured keys.",
        );
      }

      const payload = [
        paymentLinkId,
        paymentLinkReferenceId,
        normalizedStatus,
        paymentId,
      ].join("|");
      const expectedSignature = createHmac("sha256", keySecret)
        .update(payload)
        .digest("hex");
      if (signature !== expectedSignature) {
        throw new Error("Invalid Razorpay payment signature.");
      }

      paymentReference = paymentId;
      paymentLinkStatus = normalizedStatus.toUpperCase();
    }

    const receipt = await settleCheckoutReceiptForPage(page, {
      payerName: input.payerName?.trim() || "Checkout customer",
      payerEmail: input.payerEmail?.trim() || null,
      amount: input.amount,
      currency: page.currency,
      reference: paymentReference,
      notes:
        input.notes ?? `Verified ${page.paymentProvider} checkout settlement.`,
      createdBy: page.createdBy,
      settlementKey: paymentReference,
      settlementPayload: input,
    });

    const updated = await db.checkoutPage.update({
      where: { id: page.id },
      data: {
        paymentLinkStatus,
        paymentReference: page.paymentReference,
        providerLastSyncedAt: new Date(),
        providerAmountPaid: Math.max(
          Number(page.providerAmountPaid ?? 0),
          Number(input.amount ?? page.amount),
        ),
      },
    });

    const syncedPage = await syncCheckoutControlState(updated, {
      providerLastSyncedAt: new Date(),
    });
    const metrics = await buildPageMetrics(syncedPage);
    return {
      verified: true,
      provider: page.paymentProvider,
      paymentReference,
      receipt,
      page: metrics,
    };
  },

  async listSettlements(
    session: RequestSession,
    query: CheckoutSettlementQueryInput,
  ) {
    const where = { tenantId: session.tenant.id };
    const [receipts, total] = await Promise.all([
      db.checkoutReceipt.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip: (query.page - 1) * query.pageSize,
        take: query.pageSize,
        include: { checkoutPage: true },
      }),
      db.checkoutReceipt.count({ where }),
    ]);
    return {
      items: receipts.map((r: any) => ({
        id: r.id,
        pageId: r.checkoutPageId,
        pageName: r.checkoutPage?.name ?? "",
        payerName: r.payerName,
        payerEmail: r.payerEmail,
        amount: r.amount,
        currency: r.currency,
        reference: r.reference,
        status: r.checkoutPage?.status ?? "UNKNOWN",
        createdAt: r.createdAt,
      })),
      meta: {
        total,
        page: query.page,
        pageSize: query.pageSize,
        pageCount: Math.max(1, Math.ceil(total / query.pageSize)),
      },
    };
  },

  async settlePage(
    session: RequestSession,
    pageId: string,
    input: CheckoutSettlePageInput,
  ) {
    const page = await db.checkoutPage.findFirst({
      where: { id: pageId, tenantId: session.tenant.id },
    });
    if (!page) throw new Error("Checkout page not found.");
    return settleCheckoutReceiptForPage(page, {
      payerName: input.notes
        ? (String(input.notes).split(" ")[0] ?? "Settlement")
        : "Settlement",
      payerEmail: null,
      amount: input.amount,
      currency: page.currency,
      reference: input.reference ?? `SETTLE-${page.id}-${Date.now()}`,
      notes: input.notes ?? `Manual settlement for ${page.name}`,
      createdBy: session.user.id,
    });
  },

  async handleRazorpayWebhook(
    payload: unknown,
    input: { rawBody?: string; signature?: string } = {},
  ) {
    const details = extractRazorpaySettlementContext(payload as any);

    if (!details.paymentLinkId) {
      return {
        processed: false,
        reason: "Webhook payload does not include a Razorpay payment link id.",
      };
    }

    const page = await db.checkoutPage.findFirst({
      where: {
        paymentProvider: "RAZORPAY",
        OR: [
          { paymentReference: details.paymentLinkId },
          ...(details.paymentLinkReferenceId
            ? [{ id: details.paymentLinkReferenceId }]
            : []),
        ],
      },
    });

    if (!page) {
      return {
        processed: false,
        reason: "No checkout page matched the Razorpay payment link.",
      };
    }

    const providerConfig = await getTenantRazorpayConfig(page.tenantId);
    if (input.signature && input.rawBody && providerConfig.keySecret) {
      const isValid = verifyRazorpayWebhookSignature(
        input.rawBody,
        input.signature,
        providerConfig.keySecret,
      );
      if (!isValid) {
        throw new Error("Invalid Razorpay webhook signature.");
      }
    }

    const snapshot = await fetchRazorpayPaymentLinkSnapshot(
      page.tenantId,
      details.paymentLinkId,
    );
    const effectiveStatus =
      snapshot?.status || details.paymentLinkStatus || "UNKNOWN";

    if (!["PAID", "PARTIALLY_PAID"].includes(effectiveStatus)) {
      await db.checkoutPage.update({
        where: { id: page.id },
        data: {
          paymentLinkStatus: effectiveStatus,
        },
      });

      return {
        processed: false,
        reason: `Ignored checkout webhook with status ${effectiveStatus}.`,
        pageId: page.id,
      };
    }

    const amount = snapshot?.amountPaid || details.amount || undefined;
    const settlementKey = buildRazorpayIdempotencyKey(payload);
    const receipt = await settleCheckoutReceiptForPage(page, {
      payerName: details.payerName || "Checkout customer",
      payerEmail: details.payerEmail || null,
      amount,
      currency: page.currency,
      reference: details.paymentId || details.paymentLinkId,
      notes: `Razorpay webhook ${details.event || "payment_link"} settlement.`,
      createdBy: page.createdBy,
      settlementKey,
      settlementEventKey: details.event || null,
      settlementPayload: payload,
    });

    const updatedPage = await db.checkoutPage.update({
      where: { id: page.id },
      data: {
        paymentLinkStatus: effectiveStatus,
        providerLastSyncedAt: new Date(),
        providerAmountPaid: Number(
          amount ?? snapshot?.amountPaid ?? page.providerAmountPaid ?? 0,
        ),
      },
    });

    const syncedPage = await syncCheckoutControlState(updatedPage, {
      providerLastSyncedAt: new Date(),
    });

    return {
      processed: true,
      pageId: syncedPage.id,
      paymentLinkId: details.paymentLinkId,
      paymentId: details.paymentId || receipt.reference,
      paymentLinkStatus: effectiveStatus,
      receiptId: receipt.id,
    };
  },
};
