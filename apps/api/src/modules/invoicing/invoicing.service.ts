import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import Razorpay from "razorpay";
import { env } from "../../config/env";
import { prisma } from "../../lib/prisma";
import { getSignedDownloadUrl, storeStorageObject } from "../../lib/storage";
import {
  enqueueRequiredJob,
  isQueueEnabled,
  queueNames,
} from "../../lib/queue";
import { atmaIngestService } from "../atma/atma-ingest.service";
import { sendTransactionalEmailNow } from "../mail/mail.transport";
import {
  buildRazorpayIdempotencyKey,
  extractRazorpaySettlementContext,
  verifyRazorpayWebhookSignature,
} from "../payments/razorpay-webhook";
import type { RequestSession } from "../../types/fastify";
import type {
  CreateInvoiceCreditNoteInput,
  CreateInvoiceInput,
  InvoiceCollectionSweepInput,
  InvoiceOpsQueryInput,
  InvoicePaymentLinkInput,
  InvoicePaymentVerifyInput,
  InvoiceReminderInput,
  UpdateInvoiceStatusInput,
} from "./invoicing.schema";
import { generateInvoicePdf } from "./invoice.pdf";

const db = prisma as any;

type AccountMappingInput = {
  code: string;
  name: string;
  type: string;
  category: string;
};

type TenantLedgerAccounts = {
  receivable: AccountMappingInput;
  bank: AccountMappingInput;
  revenue: AccountMappingInput;
  gstPayable: AccountMappingInput;
};

type InvoiceReadiness = {
  invoiceId: string;
  blockers: string[];
  warnings: string[];
  recommendedActions: string[];
  canSend: boolean;
  canCollect: boolean;
};

type InvoiceOpsItem = {
  id: string;
  invoiceNumber: string;
  customerName: string;
  status: string;
  priority: "CRITICAL" | "HIGH" | "MEDIUM";
  reasons: string[];
  totalAmount: number;
};

type InvoiceAccountingSummary = {
  invoiceId: string;
  invoiceNumber: string;
  status: string;
  totalAmount: number;
  journalCount: number;
  totalDebit: number;
  totalCredit: number;
  accountLines: Array<{
    accountId: string;
    code: string;
    name: string;
    category: string;
    debit: number;
    credit: number;
    balance: number;
  }>;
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

type InvoiceAccountingLine = InvoiceAccountingSummary["accountLines"][number];
type InvoiceAccountingJournal = InvoiceAccountingSummary["journals"][number];

type InvoiceCollectionItem = {
  id: string;
  invoiceNumber: string;
  customerName: string;
  status: string;
  totalAmount: number;
  creditedAmount: number;
  outstandingAmount: number;
  collectionStage: string;
  nextReminderAt: string | null;
  reasons: string[];
};

type InvoiceCollectionsDrilldown = {
  total: number;
  overdue: number;
  reminderDue: number;
  expiredLinks: number;
  creditAdjusted: number;
  items: InvoiceCollectionItem[];
};

type InvoiceCollectionSweepResult = {
  processed: number;
  markedOverdue: number;
  remindersScheduled: number;
  items: Array<{ invoiceId: string; action: string; stage: string }>;
};

function getCreditedAmount(invoice: any) {
  return (invoice.creditNotes ?? []).reduce(
    (sum: number, note: any) => sum + Number(note.totalAmount ?? 0),
    0,
  );
}

export function buildInvoiceCollectionControl(input: {
  status: string;
  dueDate?: string | Date | null;
  paymentLinkExpiresAt?: string | Date | null;
  lastReminderAt?: string | Date | null;
  outstandingAmount: number;
  reminderCadenceDays?: number;
  overdueDays?: number;
  now?: Date;
}) {
  const now = input.now ?? new Date();
  const dueDate = input.dueDate ? new Date(input.dueDate) : null;
  const paymentLinkExpiresAt = input.paymentLinkExpiresAt
    ? new Date(input.paymentLinkExpiresAt)
    : null;
  const lastReminderAt = input.lastReminderAt
    ? new Date(input.lastReminderAt)
    : null;
  const reminderCadenceDays = input.reminderCadenceDays ?? 3;
  const overdueDays = input.overdueDays ?? 7;
  const reasons: string[] = [];

  if (input.outstandingAmount <= 0) {
    return {
      stage: "SETTLED",
      shouldMarkOverdue: false,
      shouldScheduleReminder: false,
      nextReminderAt: null,
      reasons,
    };
  }

  let stage = "COLLECTING";
  let shouldMarkOverdue = false;
  let shouldScheduleReminder = false;
  let nextReminderAt: Date | null = null;

  if (paymentLinkExpiresAt && paymentLinkExpiresAt <= now) {
    stage = "LINK_EXPIRED";
    reasons.push(
      "Payment link has expired while the invoice is still outstanding.",
    );
  }

  if (dueDate && differenceInDays(dueDate, now) >= overdueDays) {
    stage = "OVERDUE";
    shouldMarkOverdue = input.status === "SENT";
    reasons.push("Invoice has crossed the overdue threshold.");
  }

  nextReminderAt = lastReminderAt
    ? new Date(
        lastReminderAt.getTime() + reminderCadenceDays * 24 * 60 * 60 * 1000,
      )
    : (dueDate ?? now);

  if (nextReminderAt <= now && ["SENT", "OVERDUE"].includes(input.status)) {
    shouldScheduleReminder = true;
    reasons.push("Customer reminder is due.");
  }

  return {
    stage,
    shouldMarkOverdue,
    shouldScheduleReminder,
    nextReminderAt,
    reasons,
  };
}

function computeLineTotal(
  quantity: number,
  unitPrice: number,
  taxRate: number,
) {
  const subtotal = quantity * unitPrice;
  const tax = subtotal * (taxRate / 100);
  return {
    subtotal,
    tax,
    total: subtotal + tax,
  };
}

function differenceInDays(from: Date, to: Date) {
  return Math.floor((to.getTime() - from.getTime()) / (1000 * 60 * 60 * 24));
}

function buildInvoiceReadiness(invoice: any): InvoiceReadiness {
  const blockers: string[] = [];
  const warnings: string[] = [];
  const recommendedActions: string[] = [];
  const now = new Date();
  const dueDate = invoice.dueDate ? new Date(invoice.dueDate) : null;

  if (!invoice.items?.length) {
    blockers.push("Invoice has no line items.");
  }

  if (Number(invoice.totalAmount ?? 0) <= 0) {
    blockers.push("Invoice total must be greater than zero.");
  }

  if (invoice.status === "DRAFT" && !dueDate) {
    warnings.push("Draft invoice has no due date.");
    recommendedActions.push("Set a due date before sending.");
  }

  if (["SENT", "OVERDUE"].includes(invoice.status) && !invoice.customerEmail) {
    warnings.push(
      "Invoice is missing a customer email for reminder automation.",
    );
  }

  if (invoice.status === "SENT" && !invoice.paymentLinkUrl) {
    warnings.push("Invoice has no payment link yet.");
    recommendedActions.push(
      "Create a payment link to shorten collection time.",
    );
  }

  if (
    invoice.paymentLinkExpiresAt &&
    new Date(invoice.paymentLinkExpiresAt) <= now &&
    invoice.status !== "PAID"
  ) {
    warnings.push("Invoice payment link has expired.");
    recommendedActions.push("Generate a fresh payment link.");
  }

  if (
    invoice.status === "OVERDUE" &&
    dueDate &&
    differenceInDays(dueDate, now) >= 7
  ) {
    warnings.push("Invoice has been overdue for more than 7 days.");
  }

  return {
    invoiceId: invoice.id,
    blockers,
    warnings,
    recommendedActions: Array.from(new Set(recommendedActions)),
    canSend: blockers.length === 0 && invoice.status === "DRAFT",
    canCollect:
      blockers.length === 0 && ["SENT", "OVERDUE"].includes(invoice.status),
  };
}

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
      keyId: "",
      keySecret: "",
      client: null,
    };
  }

  return {
    provider: "RAZORPAY" as const,
    integrationId: integration?.id ?? null,
    keyId,
    keySecret,
    client: new Razorpay({
      key_id: keyId,
      key_secret: keySecret,
    }),
  };
}

function buildMockPaymentLink(appOrigin: string, invoiceId: string) {
  const baseUrl = appOrigin.endsWith("/") ? appOrigin.slice(0, -1) : appOrigin;
  return `${baseUrl}/checkout/invoice/${encodeURIComponent(invoiceId)}?payment=mock`;
}

function buildInvoiceCallbackUrl(
  appOrigin: string,
  publicPaymentToken: string,
) {
  const baseUrl = appOrigin.endsWith("/") ? appOrigin.slice(0, -1) : appOrigin;
  return `${baseUrl}/checkout/invoice/${encodeURIComponent(publicPaymentToken)}?verify=1`;
}

function buildPublicInvoiceMockLink(
  appOrigin: string,
  publicPaymentToken: string,
) {
  const baseUrl = appOrigin.endsWith("/") ? appOrigin.slice(0, -1) : appOrigin;
  return `${baseUrl}/checkout/invoice/${encodeURIComponent(publicPaymentToken)}?payment=mock`;
}

async function ensurePublicPaymentToken(invoiceId: string) {
  const existing = await db.invoice.findFirst({
    where: { id: invoiceId },
    select: { publicPaymentToken: true },
  });

  if (existing?.publicPaymentToken) {
    return existing.publicPaymentToken;
  }

  const token = randomBytes(18).toString("hex");
  const updated = await db.invoice.update({
    where: { id: invoiceId },
    data: {
      publicPaymentToken: token,
    },
    select: {
      publicPaymentToken: true,
    },
  });

  return updated.publicPaymentToken as string;
}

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

async function getTenantLedgerAccounts(
  tenantId: string,
): Promise<TenantLedgerAccounts> {
  const integration = await db.tenantIntegration.findFirst({
    where: {
      tenantId,
      provider: "STEPUP_BOOKS",
      integrationType: "ACCOUNTING",
      status: "ACTIVE",
    },
    orderBy: { updatedAt: "desc" },
  });

  const settings = (integration?.settingsJson ?? {}) as {
    accountMappings?: Partial<
      Record<keyof TenantLedgerAccounts, Partial<AccountMappingInput>>
    >;
  };

  const defaults: TenantLedgerAccounts = {
    receivable: {
      code: "1100",
      name: "Accounts Receivable",
      type: "CURRENT_ASSET",
      category: "ASSET",
    },
    bank: {
      code: "1000",
      name: "Bank Account",
      type: "CURRENT_ASSET",
      category: "ASSET",
    },
    revenue: {
      code: "4000",
      name: "Sales Revenue",
      type: "OPERATING_REVENUE",
      category: "REVENUE",
    },
    gstPayable: {
      code: "2100",
      name: "Output GST Payable",
      type: "CURRENT_LIABILITY",
      category: "LIABILITY",
    },
  };

  return {
    receivable: {
      ...defaults.receivable,
      ...(settings.accountMappings?.receivable ?? {}),
    },
    bank: { ...defaults.bank, ...(settings.accountMappings?.bank ?? {}) },
    revenue: {
      ...defaults.revenue,
      ...(settings.accountMappings?.revenue ?? {}),
    },
    gstPayable: {
      ...defaults.gstPayable,
      ...(settings.accountMappings?.gstPayable ?? {}),
    },
  };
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

async function settleInvoicePayment(
  tx: any,
  session: RequestSession,
  invoice: any,
  paymentDetails: {
    provider: string;
    paymentTransactionId: string;
    paymentLinkStatus: string;
    paymentCapturedAt: Date;
  },
) {
  if (invoice.status === "PAID") {
    return invoice;
  }

  const accounts = await getTenantLedgerAccounts(session.tenant.id);
  const [receivableAccount, bankAccount] = await Promise.all([
    ensureBookAccount(
      tx,
      session.tenant.id,
      session.user.id,
      accounts.receivable,
    ),
    ensureBookAccount(tx, session.tenant.id, session.user.id, accounts.bank),
  ]);

  const description = `Invoice ${invoice.invoiceNumber} payment received from ${invoice.customerName}`;
  await postLedgerEntry(
    tx,
    session.tenant.id,
    bankAccount.id,
    description,
    invoice.invoiceNumber,
    invoice.totalAmount,
    0,
  );
  await postLedgerEntry(
    tx,
    session.tenant.id,
    receivableAccount.id,
    description,
    invoice.invoiceNumber,
    0,
    invoice.totalAmount,
  );

  return tx.invoice.update({
    where: { id: invoice.id },
    data: {
      status: "PAID",
      paymentProvider: paymentDetails.provider,
      paymentTransactionId: paymentDetails.paymentTransactionId,
      paymentLinkStatus: paymentDetails.paymentLinkStatus,
      paymentCapturedAt: paymentDetails.paymentCapturedAt,
    },
  });
}

async function verifyInvoicePaymentCore(
  invoice: any,
  input: InvoicePaymentVerifyInput,
  session: RequestSession,
  options: {
    settlementKey?: string | null;
    settlementEventKey?: string | null;
    settlementPayload?: unknown;
    skipSignatureCheck?: boolean;
  } = {},
) {
  if (!invoice.paymentReference || !invoice.paymentProvider) {
    throw new Error("Invoice does not have a payment link yet.");
  }

  if (invoice.status === "PAID") {
    return {
      invoice,
      verified: true,
      provider: invoice.paymentProvider,
      paymentTransactionId: invoice.paymentTransactionId,
    };
  }

  let paymentTransactionId =
    input.razorpayPaymentId?.trim() || `mock_pay_${invoice.id}`;
  let paymentLinkStatus = (
    input.razorpayPaymentLinkStatus?.trim() || "paid"
  ).toUpperCase();
  let settledProvider = invoice.paymentProvider;

  if (invoice.paymentProvider === "RAZORPAY") {
    const providerConfig = await getTenantRazorpayConfig(session.tenant.id);

    if (!providerConfig.client || !providerConfig.keySecret) {
      throw new Error("Razorpay is not configured for this tenant.");
    }

    const paymentLinkId =
      input.razorpayPaymentLinkId?.trim() || invoice.paymentReference;
    const paymentLinkReferenceId =
      input.razorpayPaymentLinkReferenceId?.trim() ||
      invoice.publicPaymentToken ||
      invoice.invoiceNumber;
    const normalizedStatus = (
      input.razorpayPaymentLinkStatus?.trim() || "paid"
    ).toLowerCase();
    const signature = input.razorpaySignature?.trim();

    if (
      !options.skipSignatureCheck &&
      (!signature || !input.razorpayPaymentId?.trim())
    ) {
      throw new Error(
        "Razorpay payment verification requires payment id and signature.",
      );
    }

    if (!options.skipSignatureCheck) {
      const payload = [
        paymentLinkId,
        paymentLinkReferenceId,
        normalizedStatus,
        String(input.razorpayPaymentId ?? "").trim(),
      ].join("|");

      const expectedSignature = createHmac("sha256", providerConfig.keySecret)
        .update(payload)
        .digest("hex");

      const providedSignatureBuffer = Buffer.from(signature || "");
      const expectedSignatureBuffer = Buffer.from(expectedSignature);

      if (
        providedSignatureBuffer.length !== expectedSignatureBuffer.length ||
        !timingSafeEqual(providedSignatureBuffer, expectedSignatureBuffer)
      ) {
        throw new Error("Invalid Razorpay payment signature.");
      }
    }

    paymentTransactionId = String(input.razorpayPaymentId ?? "").trim();
    paymentLinkStatus = normalizedStatus.toUpperCase();
    settledProvider = providerConfig.provider;
  }

  const updated = await prisma.$transaction(async (tx) => {
    const transaction = tx as any;

    if (options.settlementKey) {
      try {
        await transaction.paymentWebhookEvent.create({
          data: {
            tenantId: session.tenant.id,
            provider: String(
              settledProvider ?? invoice.paymentProvider ?? "INVOICING",
            ).toUpperCase(),
            eventKey: options.settlementEventKey ?? null,
            idempotencyKey: options.settlementKey,
            payload: (options.settlementPayload as any) ?? {},
            status: "PROCESSED",
            processedAt: new Date(),
          },
        });
      } catch (error) {
        const maybeDuplicate = error as { code?: string };
        if (maybeDuplicate?.code === "P2002") {
          const existingInvoice = await transaction.invoice.findFirst({
            where: { id: invoice.id },
          });

          if (existingInvoice) {
            return existingInvoice;
          }
        }
        throw error;
      }
    }

    return settleInvoicePayment(tx as any, session, invoice, {
      provider: settledProvider,
      paymentTransactionId,
      paymentLinkStatus,
      paymentCapturedAt: new Date(),
    });
  });

  return {
    invoice: updated,
    verified: true,
    provider: updated.paymentProvider,
    paymentTransactionId: updated.paymentTransactionId,
    paymentLinkStatus,
  };
}

export const invoicingService = {
  async listInvoices(session: RequestSession) {
    return db.invoice.findMany({
      where: { tenantId: session.tenant.id },
      include: {
        items: {
          orderBy: { createdAt: "asc" },
        },
        creditNotes: {
          orderBy: { createdAt: "desc" },
        },
      },
      orderBy: { issuedAt: "desc" },
    });
  },

  async getSummary(session: RequestSession) {
    const invoices = await db.invoice.findMany({
      where: { tenantId: session.tenant.id },
      include: { creditNotes: true },
    });

    return {
      totalInvoices: invoices.length,
      draft: invoices.filter((invoice: any) => invoice.status === "DRAFT")
        .length,
      sent: invoices.filter((invoice: any) => invoice.status === "SENT").length,
      paid: invoices.filter((invoice: any) => invoice.status === "PAID").length,
      overdue: invoices.filter((invoice: any) => invoice.status === "OVERDUE")
        .length,
      outstandingAmount: invoices
        .filter(
          (invoice: any) =>
            invoice.status !== "PAID" && invoice.status !== "VOID",
        )
        .reduce(
          (sum: number, invoice: any) =>
            sum + Math.max(0, invoice.totalAmount - getCreditedAmount(invoice)),
          0,
        ),
    };
  },

  async getOpsQueue(session: RequestSession, query: InvoiceOpsQueryInput) {
    const invoices = await db.invoice.findMany({
      where: {
        tenantId: session.tenant.id,
        ...(query.status ? { status: query.status } : {}),
      },
      include: { items: true, creditNotes: true },
      orderBy: { issuedAt: "desc" },
      take: 100,
    });

    const items = invoices
      .map((invoice: any) => {
        const readiness = buildInvoiceReadiness(invoice);
        const reasons = [...readiness.blockers, ...readiness.warnings];
        if (!reasons.length) {
          return null;
        }

        return {
          id: invoice.id,
          invoiceNumber: invoice.invoiceNumber,
          customerName: invoice.customerName,
          status: invoice.status,
          priority: readiness.blockers.length
            ? "CRITICAL"
            : invoice.status === "OVERDUE"
              ? "HIGH"
              : "MEDIUM",
          reasons,
          totalAmount: invoice.totalAmount,
        } satisfies InvoiceOpsItem;
      })
      .filter((item: InvoiceOpsItem | null): item is InvoiceOpsItem =>
        Boolean(item),
      )
      .sort((left: InvoiceOpsItem, right: InvoiceOpsItem) => {
        const rank = { CRITICAL: 0, HIGH: 1, MEDIUM: 2 };
        return rank[left.priority] - rank[right.priority];
      });

    return {
      items,
      total: items.length,
      critical: items.filter(
        (item: InvoiceOpsItem) => item.priority === "CRITICAL",
      ).length,
      high: items.filter((item: InvoiceOpsItem) => item.priority === "HIGH")
        .length,
      medium: items.filter((item: InvoiceOpsItem) => item.priority === "MEDIUM")
        .length,
    };
  },

  async getInvoiceReadiness(session: RequestSession, invoiceId: string) {
    const invoice = await db.invoice.findFirst({
      where: { id: invoiceId, tenantId: session.tenant.id },
      include: { items: true },
    });

    if (!invoice) {
      throw new Error("Invoice not found.");
    }

    return buildInvoiceReadiness(invoice);
  },

  async getInvoiceAccountingSummary(
    session: RequestSession,
    invoiceId: string,
  ) {
    const invoice = await db.invoice.findFirst({
      where: { id: invoiceId, tenantId: session.tenant.id },
      select: {
        id: true,
        invoiceNumber: true,
        status: true,
        totalAmount: true,
      },
    });

    if (!invoice) {
      throw new Error("Invoice not found.");
    }

    const entries = await db.ledgerEntry.findMany({
      where: {
        tenantId: session.tenant.id,
        reference: invoice.invoiceNumber,
      },
      include: {
        account: true,
      },
      orderBy: [{ entryDate: "desc" }, { createdAt: "desc" }],
    });

    const journalGroups = new Map<string, InvoiceAccountingJournal>();
    const accountGroups = new Map<string, InvoiceAccountingLine>();

    for (const entry of entries as any[]) {
      const journalKey = [
        entry.reference ?? invoice.invoiceNumber,
        entry.description,
        new Date(entry.entryDate).toISOString(),
      ].join("|");
      const existingJournal: InvoiceAccountingJournal = journalGroups.get(
        journalKey,
      ) ?? {
        reference: entry.reference ?? invoice.invoiceNumber,
        description: entry.description,
        entryDate: new Date(entry.entryDate).toISOString(),
        debit: 0,
        credit: 0,
        lines: [],
      };

      const line: InvoiceAccountingLine = {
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

      const existingAccount: InvoiceAccountingLine = accountGroups.get(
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
      invoiceId: invoice.id,
      invoiceNumber: invoice.invoiceNumber,
      status: invoice.status,
      totalAmount: invoice.totalAmount,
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
    } satisfies InvoiceAccountingSummary;
  },

  async getCollectionsDrilldown(session: RequestSession) {
    const invoices = await db.invoice.findMany({
      where: { tenantId: session.tenant.id },
      include: { creditNotes: true },
      orderBy: { issuedAt: "desc" },
      take: 100,
    });

    const items = invoices
      .map((invoice: any) => {
        const creditedAmount = getCreditedAmount(invoice);
        const outstandingAmount = Math.max(
          0,
          invoice.totalAmount -
            creditedAmount -
            (invoice.status === "PAID" ? invoice.totalAmount : 0),
        );
        const control = buildInvoiceCollectionControl({
          status: invoice.status,
          dueDate: invoice.dueDate,
          paymentLinkExpiresAt: invoice.paymentLinkExpiresAt,
          lastReminderAt: invoice.lastReminderAt,
          outstandingAmount,
        });

        return {
          id: invoice.id,
          invoiceNumber: invoice.invoiceNumber,
          customerName: invoice.customerName,
          status: invoice.status,
          totalAmount: invoice.totalAmount,
          creditedAmount,
          outstandingAmount,
          collectionStage: invoice.collectionStage ?? control.stage,
          nextReminderAt: control.nextReminderAt
            ? control.nextReminderAt.toISOString()
            : null,
          reasons: control.reasons,
        } satisfies InvoiceCollectionItem;
      })
      .filter(
        (item: InvoiceCollectionItem) =>
          item.outstandingAmount > 0 || item.creditedAmount > 0,
      );

    return {
      total: items.length,
      overdue: items.filter(
        (item: InvoiceCollectionItem) => item.collectionStage === "OVERDUE",
      ).length,
      reminderDue: items.filter(
        (item: InvoiceCollectionItem) =>
          item.nextReminderAt && new Date(item.nextReminderAt) <= new Date(),
      ).length,
      expiredLinks: items.filter(
        (item: InvoiceCollectionItem) =>
          item.collectionStage === "LINK_EXPIRED",
      ).length,
      creditAdjusted: items.filter(
        (item: InvoiceCollectionItem) => item.creditedAmount > 0,
      ).length,
      items,
    } satisfies InvoiceCollectionsDrilldown;
  },

  async createInvoice(session: RequestSession, input: CreateInvoiceInput) {
    const existingInvoice = await db.invoice.findFirst({
      where: {
        tenantId: session.tenant.id,
        invoiceNumber: input.invoiceNumber,
      },
      select: { id: true },
    });

    if (existingInvoice) {
      throw new Error("Invoice number already exists.");
    }

    const computedItems = input.items.map((item) => {
      const totals = computeLineTotal(
        item.quantity,
        item.unitPrice,
        item.taxRate,
      );
      return {
        ...item,
        lineTotal: totals.total,
        subtotal: totals.subtotal,
        tax: totals.tax,
      };
    });

    const subtotal = computedItems.reduce(
      (sum, item) => sum + item.subtotal,
      0,
    );
    const taxAmount = computedItems.reduce((sum, item) => sum + item.tax, 0);
    const totalAmount = computedItems.reduce(
      (sum, item) => sum + item.lineTotal,
      0,
    );
    const accounts = await getTenantLedgerAccounts(session.tenant.id);

    const created = await prisma.$transaction(async (tx) => {
      const work = tx as any;
      const invoice = await work.invoice.create({
        data: {
          tenantId: session.tenant.id,
          invoiceNumber: input.invoiceNumber,
          customerName: input.customerName,
          customerEmail: input.customerEmail,
          currency: input.currency,
          subtotal,
          taxAmount,
          totalAmount,
          dueDate: input.dueDate ? new Date(input.dueDate) : undefined,
          notes: input.notes,
          createdBy: session.user.id,
        },
      });

      await Promise.all(
        computedItems.map((item) =>
          work.invoiceLine.create({
            data: {
              tenantId: session.tenant.id,
              invoiceId: invoice.id,
              description: item.description,
              hsnSacCode: item.hsnSacCode,
              quantity: item.quantity,
              unitPrice: item.unitPrice,
              taxRate: item.taxRate,
              lineTotal: item.lineTotal,
            },
          }),
        ),
      );

      await work.auditLog.create({
        data: {
          tenantId: session.tenant.id,
          actorId: session.user.id,
          action: "invoicing.invoice.create",
          entityType: "invoice",
          entityId: invoice.id,
          payload: JSON.stringify({
            invoiceNumber: invoice.invoiceNumber,
            totalAmount: invoice.totalAmount,
          }),
        },
      });

      const [receivableAccount, revenueAccount, gstPayableAccount] =
        await Promise.all([
          ensureBookAccount(
            work,
            session.tenant.id,
            session.user.id,
            accounts.receivable,
          ),
          ensureBookAccount(
            work,
            session.tenant.id,
            session.user.id,
            accounts.revenue,
          ),
          ensureBookAccount(
            work,
            session.tenant.id,
            session.user.id,
            accounts.gstPayable,
          ),
        ]);

      const description = `Invoice ${invoice.invoiceNumber} posted for ${invoice.customerName}`;
      await postLedgerEntry(
        work,
        session.tenant.id,
        receivableAccount.id,
        description,
        invoice.invoiceNumber,
        totalAmount,
        0,
      );
      await postLedgerEntry(
        work,
        session.tenant.id,
        revenueAccount.id,
        description,
        invoice.invoiceNumber,
        0,
        subtotal,
      );

      if (taxAmount > 0) {
        await postLedgerEntry(
          work,
          session.tenant.id,
          gstPayableAccount.id,
          description,
          invoice.invoiceNumber,
          0,
          taxAmount,
        );
      }

      return invoice;
    });

    await atmaIngestService.addCompanyKnowledge(session, {
      sourceModule: "invoicing",
      sourceRef: created.id,
      title: `Invoice created: ${created.invoiceNumber}`,
      content: `Invoice ${created.invoiceNumber} was issued to ${created.customerName} for ${created.totalAmount} ${created.currency}.`,
      tags: ["invoicing", created.status.toLowerCase()],
    });

    return created;
  },

  async generateInvoicePdf(session: RequestSession, invoiceId: string) {
    const invoice = await db.invoice.findFirst({
      where: {
        id: invoiceId,
        tenantId: session.tenant.id,
      },
      include: {
        items: {
          orderBy: { createdAt: "asc" },
        },
      },
    });

    if (!invoice) {
      throw new Error("Invoice not found.");
    }

    const pdfBuffer = await generateInvoicePdf({
      invoiceNumber: invoice.invoiceNumber,
      issuedAt: new Date(invoice.issuedAt).toISOString().slice(0, 10),
      dueDate: invoice.dueDate
        ? new Date(invoice.dueDate).toISOString().slice(0, 10)
        : null,
      seller: {
        name: session.tenant.name,
        email: `${session.tenant.slug}@stepup-online.net`,
      },
      buyer: {
        name: invoice.customerName,
        email: invoice.customerEmail,
      },
      currency: invoice.currency,
      subtotal: invoice.subtotal,
      taxAmount: invoice.taxAmount,
      totalAmount: invoice.totalAmount,
      notes: invoice.notes,
      items: invoice.items,
    });

    const storageKey = `invoicing/${session.tenant.slug}/${invoice.invoiceNumber}-${invoice.id}.pdf`;
    const stored = await storeStorageObject({
      tenantId: session.tenant.id,
      storageKey,
      body: pdfBuffer,
      contentType: "application/pdf",
    });

    const asset = await db.fileAsset.create({
      data: {
        tenantId: session.tenant.id,
        name: `${invoice.invoiceNumber}.pdf`,
        storageKey,
        bucket: stored.bucket,
        provider: stored.provider,
        contentType: "application/pdf",
        sizeBytes: pdfBuffer.byteLength,
        status: "READY",
        entityType: "invoice",
        entityId: invoice.id,
        publicUrl: stored.publicUrl,
        metadataJson: {
          invoiceNumber: invoice.invoiceNumber,
        },
        createdBy: session.user.id,
      },
    });

    await db.invoice.update({
      where: { id: invoice.id },
      data: {
        pdfUrl: stored.publicUrl,
      },
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "invoicing.invoice.generate_pdf",
        entityType: "invoice",
        entityId: invoice.id,
        payload: JSON.stringify({
          storageKey,
          publicUrl: stored.publicUrl,
        }),
      },
    });

    return {
      invoiceId: invoice.id,
      fileAssetId: asset.id,
      pdfUrl: stored.publicUrl,
      ...(await getSignedDownloadUrl(session.tenant.id, storageKey)),
    };
  },

  async sendReminder(
    session: RequestSession,
    invoiceId: string,
    input: InvoiceReminderInput,
  ) {
    const invoice = await db.invoice.findFirst({
      where: {
        id: invoiceId,
        tenantId: session.tenant.id,
      },
    });

    if (!invoice) {
      throw new Error("Invoice not found.");
    }

    if (!invoice.customerEmail) {
      throw new Error("Invoice does not have a customer email.");
    }

    const emailJob = {
      tenantId: session.tenant.id,
      userId: session.user.id,
      invoiceId: invoice.id,
      to: invoice.customerEmail,
      subject: input.subject,
      text: `${input.message}\n\nInvoice: ${invoice.invoiceNumber}\nAmount: ${invoice.currency} ${invoice.totalAmount.toFixed(2)}\nStatus: ${invoice.status}`,
      html: [
        `<p>${input.message}</p>`,
        `<p>Invoice: <strong>${invoice.invoiceNumber}</strong></p>`,
        `<p>Amount: <strong>${invoice.currency} ${invoice.totalAmount.toFixed(2)}</strong></p>`,
        `<p>Status: <strong>${invoice.status}</strong></p>`,
      ].join(""),
    };

    const queued = isQueueEnabled()
      ? await enqueueRequiredJob(
          queueNames.email,
          "invoicing.reminder",
          emailJob,
        )
      : {
          queued: false,
          queueName: queueNames.email,
          jobId: null,
          reason: "Delivered immediately because Redis is not configured.",
        };

    let deliveryMode: "QUEUED" | "DIRECT" = queued.queued ? "QUEUED" : "DIRECT";
    let deliveryReason: string | null = queued.reason ?? null;

    if (!isQueueEnabled()) {
      const sent = await sendTransactionalEmailNow({
        to: emailJob.to,
        subject: emailJob.subject,
        text: emailJob.text,
        html: emailJob.html,
      });

      if (!sent.sent) {
        throw new Error(
          sent.reason ?? "Reminder email delivery is unavailable.",
        );
      }

      deliveryReason = "Delivered immediately because Redis is not configured.";
    }

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "invoicing.invoice.queue_reminder",
        entityType: "invoice",
        entityId: invoice.id,
        payload: JSON.stringify({
          deliveryMode,
          deliveryReason,
          queueName: queued.queueName,
          jobId: queued.jobId,
          to: invoice.customerEmail,
        }),
      },
    });

    const now = new Date();
    await db.invoice.update({
      where: { id: invoice.id },
      data: {
        lastReminderAt: now,
        nextReminderAt: new Date(now.getTime() + 3 * 24 * 60 * 60 * 1000),
        collectionStage:
          invoice.status === "OVERDUE" ? "OVERDUE" : "COLLECTING",
      },
    });

    return {
      queued: queued.queued,
      deliveryMode,
      deliveryReason,
      queueName: queued.queueName,
      jobId: queued.jobId,
      invoiceId: invoice.id,
      to: invoice.customerEmail,
    };
  },

  async createPaymentLink(
    session: RequestSession,
    invoiceId: string,
    input: InvoicePaymentLinkInput,
  ) {
    const invoice = await db.invoice.findFirst({
      where: {
        id: invoiceId,
        tenantId: session.tenant.id,
      },
    });

    if (!invoice) {
      throw new Error("Invoice not found.");
    }

    if (invoice.status === "VOID") {
      throw new Error("Void invoices cannot receive payment links.");
    }

    if (invoice.status === "PAID") {
      throw new Error("Paid invoices do not need a payment link.");
    }

    if (!["SENT", "OVERDUE"].includes(invoice.status)) {
      throw new Error(
        "Only sent or overdue invoices can receive payment links.",
      );
    }

    const publicPaymentToken = await ensurePublicPaymentToken(invoice.id);
    const providerConfig = await getTenantRazorpayConfig(session.tenant.id);
    const expiresAt = new Date(
      Date.now() + input.expiresInDays * 24 * 60 * 60 * 1000,
    );

    let paymentReference = `mock_invoice_${invoice.id}_${Date.now()}`;
    let paymentLinkUrl = buildPublicInvoiceMockLink(
      env.APP_ORIGIN,
      publicPaymentToken,
    );
    let paymentLinkStatus = "CREATED";

    if (providerConfig.client) {
      const paymentLinkApi = ((providerConfig.client as any).paymentLink ??
        (providerConfig.client as any).paymentLinks) as
        | {
            create: (
              input: Record<string, unknown>,
            ) => Promise<Record<string, unknown>>;
          }
        | undefined;

      if (!paymentLinkApi?.create) {
        throw new Error(
          "Configured Razorpay client does not support payment links.",
        );
      }

      const response = await paymentLinkApi.create({
        amount: Math.round(invoice.totalAmount * 100),
        currency: invoice.currency,
        accept_partial: false,
        description: `Invoice ${invoice.invoiceNumber} for ${invoice.customerName}`,
        reference_id: publicPaymentToken,
        expire_by: Math.floor(expiresAt.getTime() / 1000),
        callback_url: buildInvoiceCallbackUrl(
          env.APP_ORIGIN,
          publicPaymentToken,
        ),
        callback_method: "get",
        customer: {
          name: invoice.customerName,
          email: invoice.customerEmail ?? undefined,
        },
        notify: {
          email: input.notifyCustomer && Boolean(invoice.customerEmail),
          sms: false,
        },
        reminder_enable: true,
        notes: {
          tenantId: session.tenant.id,
          invoiceId: invoice.id,
          invoiceNumber: invoice.invoiceNumber,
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

    const updated = await db.invoice.update({
      where: { id: invoice.id },
      data: {
        publicPaymentToken,
        paymentProvider: providerConfig.provider,
        paymentReference,
        paymentLinkUrl,
        paymentLinkStatus,
        paymentLinkExpiresAt: expiresAt,
        collectionStage: "COLLECTING",
      },
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "invoicing.invoice.create_payment_link",
        entityType: "invoice",
        entityId: invoice.id,
        payload: JSON.stringify({
          provider: providerConfig.provider,
          integrationId: providerConfig.integrationId,
          paymentReference,
          paymentLinkUrl,
          paymentLinkStatus,
          expiresAt: expiresAt.toISOString(),
        }),
      },
    });

    return {
      invoiceId: updated.id,
      provider: providerConfig.provider,
      keyId: providerConfig.keyId,
      publicPaymentToken: updated.publicPaymentToken,
      paymentReference: updated.paymentReference,
      paymentLinkUrl: updated.paymentLinkUrl,
      paymentLinkStatus: updated.paymentLinkStatus,
      paymentLinkExpiresAt: updated.paymentLinkExpiresAt,
    };
  },

  async verifyPayment(
    session: RequestSession,
    invoiceId: string,
    input: InvoicePaymentVerifyInput,
  ) {
    const invoice = await db.invoice.findFirst({
      where: {
        id: invoiceId,
        tenantId: session.tenant.id,
      },
    });

    if (!invoice) {
      throw new Error("Invoice not found.");
    }

    const result = await verifyInvoicePaymentCore(invoice, input, session);

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "invoicing.invoice.verify_payment",
        entityType: "invoice",
        entityId: invoice.id,
        payload: JSON.stringify({
          provider: invoice.paymentProvider,
          paymentReference: invoice.paymentReference,
          paymentTransactionId: result.paymentTransactionId,
          paymentLinkStatus: result.paymentLinkStatus,
        }),
      },
    });

    return result;
  },

  async getPublicPaymentPage(publicPaymentToken: string) {
    const invoice = await db.invoice.findFirst({
      where: { publicPaymentToken },
    });

    if (!invoice) {
      throw new Error("Invoice payment page not found.");
    }

    return {
      id: invoice.id,
      publicPaymentToken: invoice.publicPaymentToken,
      invoiceNumber: invoice.invoiceNumber,
      customerName: invoice.customerName,
      customerEmail: invoice.customerEmail,
      status: invoice.status,
      currency: invoice.currency,
      subtotal: invoice.subtotal,
      taxAmount: invoice.taxAmount,
      totalAmount: invoice.totalAmount,
      dueDate: invoice.dueDate,
      paymentProvider: invoice.paymentProvider ?? "MOCK",
      paymentReference: invoice.paymentReference,
      paymentLinkUrl: invoice.paymentLinkUrl,
      paymentLinkStatus: invoice.paymentLinkStatus,
      paymentLinkExpiresAt: invoice.paymentLinkExpiresAt,
    };
  },

  async verifyPublicPayment(
    publicPaymentToken: string,
    input: InvoicePaymentVerifyInput,
  ) {
    const invoice = await db.invoice.findFirst({
      where: { publicPaymentToken },
    });

    if (!invoice) {
      throw new Error("Invoice payment page not found.");
    }

    const session = {
      tenant: { id: invoice.tenantId },
      user: { id: invoice.createdBy },
    } as RequestSession;

    const result = await verifyInvoicePaymentCore(invoice, input, session);
    return {
      ...result,
      publicPaymentToken,
    };
  },

  async listCreditNotes(session: RequestSession, invoiceId: string) {
    const invoice = await db.invoice.findFirst({
      where: { id: invoiceId, tenantId: session.tenant.id },
    });

    if (!invoice) {
      throw new Error("Invoice not found.");
    }

    return db.invoiceCreditNote.findMany({
      where: {
        tenantId: session.tenant.id,
        invoiceId,
      },
      orderBy: { createdAt: "desc" },
    });
  },

  async createCreditNote(
    session: RequestSession,
    invoiceId: string,
    input: CreateInvoiceCreditNoteInput,
  ) {
    const invoice = await db.invoice.findFirst({
      where: { id: invoiceId, tenantId: session.tenant.id },
      include: { creditNotes: true },
    });

    if (!invoice) {
      throw new Error("Invoice not found.");
    }

    const existing = await db.invoiceCreditNote.findFirst({
      where: {
        tenantId: session.tenant.id,
        creditNoteNumber: input.creditNoteNumber,
      },
      select: { id: true },
    });

    if (existing) {
      throw new Error("Credit note number already exists.");
    }

    const totalAmount = input.amount + input.taxAmount;
    const alreadyCredited = getCreditedAmount(invoice);
    if (totalAmount > Math.max(0, invoice.totalAmount - alreadyCredited)) {
      throw new Error("Credit note exceeds remaining invoice value.");
    }

    const accounts = await getTenantLedgerAccounts(session.tenant.id);

    return prisma.$transaction(async (tx) => {
      const work = tx as any;
      const creditNote = await work.invoiceCreditNote.create({
        data: {
          tenantId: session.tenant.id,
          invoiceId: invoice.id,
          creditNoteNumber: input.creditNoteNumber,
          reason: input.reason,
          amount: input.amount,
          taxAmount: input.taxAmount,
          totalAmount,
          notes: input.notes,
          createdBy: session.user.id,
        },
      });

      const [receivableAccount, revenueAccount, gstPayableAccount] =
        await Promise.all([
          ensureBookAccount(
            work,
            session.tenant.id,
            session.user.id,
            accounts.receivable,
          ),
          ensureBookAccount(
            work,
            session.tenant.id,
            session.user.id,
            accounts.revenue,
          ),
          ensureBookAccount(
            work,
            session.tenant.id,
            session.user.id,
            accounts.gstPayable,
          ),
        ]);

      const description = `Credit note ${creditNote.creditNoteNumber} issued for invoice ${invoice.invoiceNumber}`;
      await postLedgerEntry(
        work,
        session.tenant.id,
        revenueAccount.id,
        description,
        creditNote.creditNoteNumber,
        input.amount,
        0,
      );
      if (input.taxAmount > 0) {
        await postLedgerEntry(
          work,
          session.tenant.id,
          gstPayableAccount.id,
          description,
          creditNote.creditNoteNumber,
          input.taxAmount,
          0,
        );
      }
      await postLedgerEntry(
        work,
        session.tenant.id,
        receivableAccount.id,
        description,
        creditNote.creditNoteNumber,
        0,
        totalAmount,
      );

      const remaining = Math.max(
        0,
        invoice.totalAmount - alreadyCredited - totalAmount,
      );
      await work.invoice.update({
        where: { id: invoice.id },
        data: {
          collectionStage: remaining > 0 ? "COLLECTING" : "SETTLED",
          nextReminderAt: remaining > 0 ? invoice.nextReminderAt : null,
        },
      });

      return creditNote;
    });
  },

  async runCollectionSweep(
    session: RequestSession,
    input: InvoiceCollectionSweepInput,
  ) {
    const invoices = await db.invoice.findMany({
      where: {
        tenantId: session.tenant.id,
        status: { in: ["SENT", "OVERDUE"] },
      },
      include: { creditNotes: true },
      orderBy: { issuedAt: "desc" },
    });

    const result: InvoiceCollectionSweepResult = {
      processed: 0,
      markedOverdue: 0,
      remindersScheduled: 0,
      items: [],
    };

    for (const invoice of invoices as any[]) {
      const creditedAmount = getCreditedAmount(invoice);
      const outstandingAmount = Math.max(
        0,
        invoice.totalAmount - creditedAmount,
      );
      const control = buildInvoiceCollectionControl({
        status: invoice.status,
        dueDate: invoice.dueDate,
        paymentLinkExpiresAt: invoice.paymentLinkExpiresAt,
        lastReminderAt: invoice.lastReminderAt,
        outstandingAmount,
        reminderCadenceDays: input.reminderCadenceDays,
        overdueDays: input.overdueDays,
      });

      result.processed += 1;

      await db.invoice.update({
        where: { id: invoice.id },
        data: {
          status: control.shouldMarkOverdue ? "OVERDUE" : invoice.status,
          collectionStage: control.stage,
          nextReminderAt: control.nextReminderAt,
        },
      });

      if (control.shouldMarkOverdue) {
        result.markedOverdue += 1;
      }
      if (control.shouldScheduleReminder) {
        result.remindersScheduled += 1;
      }

      result.items.push({
        invoiceId: invoice.id,
        action: control.shouldMarkOverdue
          ? "MARK_OVERDUE"
          : control.shouldScheduleReminder
            ? "QUEUE_REMINDER"
            : "NONE",
        stage: control.stage,
      });
    }

    return result;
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

    const invoice = await db.invoice.findFirst({
      where: {
        paymentProvider: "RAZORPAY",
        OR: [
          { paymentReference: details.paymentLinkId },
          ...(details.paymentLinkReferenceId
            ? [{ publicPaymentToken: details.paymentLinkReferenceId }]
            : []),
        ],
      },
    });

    if (!invoice) {
      return {
        processed: false,
        reason: "No invoice matched the Razorpay payment link.",
      };
    }

    const providerConfig = await getTenantRazorpayConfig(invoice.tenantId);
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

    const session = {
      tenant: { id: invoice.tenantId },
      user: { id: invoice.createdBy },
    } as RequestSession;

    const result = await verifyInvoicePaymentCore(
      invoice,
      {
        razorpayPaymentId: details.paymentId,
        razorpayPaymentLinkId: details.paymentLinkId,
        razorpayPaymentLinkReferenceId:
          details.paymentLinkReferenceId ||
          invoice.publicPaymentToken ||
          undefined,
        razorpayPaymentLinkStatus: details.paymentLinkStatus || "PAID",
      },
      session,
      {
        settlementKey: buildRazorpayIdempotencyKey(payload),
        settlementEventKey: details.event || null,
        settlementPayload: payload,
        skipSignatureCheck: true,
      },
    );

    return {
      processed: true,
      invoiceId: invoice.id,
      paymentLinkId: details.paymentLinkId,
      paymentId: result.paymentTransactionId,
      paymentLinkStatus: result.paymentLinkStatus ?? details.paymentLinkStatus,
    };
  },

  async updateInvoiceStatus(
    session: RequestSession,
    invoiceId: string,
    input: UpdateInvoiceStatusInput,
  ) {
    const existing = await db.invoice.findFirst({
      where: { id: invoiceId, tenantId: session.tenant.id },
      include: { items: true },
    });

    if (!existing) {
      throw new Error("Invoice not found.");
    }

    const readiness = buildInvoiceReadiness(existing);
    if (input.status === "SENT" && readiness.blockers.length) {
      throw new Error(readiness.blockers[0] ?? "Invoice is not ready to send.");
    }

    const updated =
      input.status === "PAID"
        ? await prisma.$transaction(async (tx) =>
            settleInvoicePayment(tx as any, session, existing, {
              provider: existing.paymentProvider ?? "MANUAL",
              paymentTransactionId:
                existing.paymentTransactionId ?? `manual_${existing.id}`,
              paymentLinkStatus: "SETTLED",
              paymentCapturedAt: new Date(),
            }),
          )
        : await db.invoice.update({
            where: { id: existing.id },
            data: {
              status: input.status,
            },
          });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "invoicing.invoice.update",
        entityType: "invoice",
        entityId: updated.id,
        payload: JSON.stringify(input),
      },
    });

    await atmaIngestService.addPersonalMemory(session, {
      source: "DOC",
      title: `Invoice status changed: ${updated.invoiceNumber}`,
      content: `Invoice ${updated.invoiceNumber} is now ${updated.status}.`,
      tags: ["invoicing", updated.status.toLowerCase()],
    });

    return updated;
  },
};
