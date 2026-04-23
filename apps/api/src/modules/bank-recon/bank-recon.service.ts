import { prisma } from "../../lib/prisma";
import { publishTenantEvent } from "../../lib/realtime";
import type { RequestSession } from "../../types/fastify";
import { atmaIngestService } from "../atma/atma-ingest.service";
import type {
  BankReconOpsQueryInput,
  BankReconReviewSweepInput,
  CreateBankAccountInput,
  ExportBankReconQueryInput,
  CreateStatementImportInput,
  MatchStatementLineInput,
  UpdateStatementLineStatusInput
} from "./bank-recon.schema";

const db = prisma as any;
const DEFAULT_AR_ACCOUNT = {
  code: "1100",
  name: "Accounts Receivable",
  type: "CURRENT_ASSET",
  category: "ASSET"
};
const DEFAULT_AP_ACCOUNT = {
  code: "2000",
  name: "Accounts Payable",
  type: "CURRENT_LIABILITY",
  category: "LIABILITY"
};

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

async function postLedgerEntry(
  tx: any,
  tenantId: string,
  accountId: string,
  description: string,
  reference: string,
  debit: number,
  credit: number
) {
  await tx.ledgerEntry.create({
    data: {
      tenantId,
      accountId,
      description,
      reference,
      debit,
      credit
    }
  });

  await tx.bookAccount.update({
    where: { id: accountId },
    data: {
      balance: {
        increment: debit - credit
      }
    }
  });
}

async function reconciliationPostingExists(tenantId: string, reference: string) {
  const existing = await db.ledgerEntry.findFirst({
    where: {
      tenantId,
      reference
    }
  });

  return Boolean(existing);
}

function buildBankBookCode(accountNumberMasked: string) {
  return `BANK-${accountNumberMasked.replace(/[^A-Z0-9]+/gi, "").toUpperCase().slice(-8) || "OPS"}`;
}

async function postBankReconSettlement(
  session: RequestSession,
  line: any,
  entityType: string,
  entity: any
) {
  const reference = `BANK-RECON-${line.id}`;
  if (await reconciliationPostingExists(session.tenant.id, reference)) {
    return;
  }

  const bankAccount = await ensureBookAccount(session, {
    code: buildBankBookCode(line.bankAccount.accountNumberMasked),
    name: `${line.bankAccount.name} Bank`,
    type: "CURRENT_ASSET",
    category: "ASSET"
  });

  if (entityType === "INVOICE") {
    if (line.direction !== "CREDIT") {
      throw new Error("Invoice settlements require a credit bank statement line.");
    }

    const receivableAccount = await ensureBookAccount(session, DEFAULT_AR_ACCOUNT);
    await prisma.$transaction(async (tx) => {
      const description = `Bank reconciliation settlement for invoice ${entity.invoiceNumber}`;
      await postLedgerEntry(
        tx,
        session.tenant.id,
        bankAccount.id,
        description,
        reference,
        line.amount,
        0
      );
      await postLedgerEntry(
        tx,
        session.tenant.id,
        receivableAccount.id,
        description,
        reference,
        0,
        line.amount
      );
      await tx.invoice.update({
        where: { id: entity.id },
        data: {
          status: "PAID",
          paymentProvider: "BANK_RECON",
          paymentReference: line.reference ?? reference,
          paymentTransactionId: line.reference ?? line.id,
          paymentCapturedAt: new Date(line.txnDate)
        }
      });
    });
    return;
  }

  if (entityType === "PURCHASE_ORDER") {
    if (line.direction !== "DEBIT") {
      throw new Error("Purchase settlements require a debit bank statement line.");
    }

    const payableAccount = await ensureBookAccount(session, DEFAULT_AP_ACCOUNT);
    await prisma.$transaction(async (tx) => {
      const description = `Bank reconciliation settlement for purchase order ${entity.poNumber}`;
      await postLedgerEntry(
        tx,
        session.tenant.id,
        payableAccount.id,
        description,
        reference,
        line.amount,
        0
      );
      await postLedgerEntry(
        tx,
        session.tenant.id,
        bankAccount.id,
        description,
        reference,
        0,
        line.amount
      );
    });
    return;
  }

  if (entityType === "PURCHASE_BILL") {
    if (line.direction !== "DEBIT") {
      throw new Error("Purchase bill settlements require a debit bank statement line.");
    }

    const payableAccount = await ensureBookAccount(session, DEFAULT_AP_ACCOUNT);
    await prisma.$transaction(async (tx) => {
      const description = `Bank reconciliation settlement for purchase bill ${entity.invoiceNumber}`;
      await postLedgerEntry(
        tx,
        session.tenant.id,
        payableAccount.id,
        description,
        reference,
        line.amount,
        0
      );
      await postLedgerEntry(
        tx,
        session.tenant.id,
        bankAccount.id,
        description,
        reference,
        0,
        line.amount
      );
      await (tx as any).purchaseBill.update({
        where: { id: entity.id },
        data: {
          settledAt: new Date(line.txnDate)
        }
      });
    });
  }
}

function mapImport(item: any) {
  const matchedLines = (item.lines ?? []).filter((line: any) => line.status === "MATCHED").length;
  const unmatchedLines = (item.lines ?? []).filter((line: any) => line.status !== "MATCHED").length;

  return {
    ...item,
    matchedLines,
    unmatchedLines
  };
}

function normalizeLineStatus(line: any) {
  if (line.status === "MATCHED") {
    return "MATCHED";
  }

  if (line.status === "OPEN") {
    return "OPEN";
  }

  return line.status ?? "UNMATCHED";
}

type BankReconReadiness = {
  importId: string;
  blockers: string[];
  warnings: string[];
  recommendedActions: string[];
  canAutoMatch: boolean;
};

type BankReconOpsItem = {
  id: string;
  periodLabel: string;
  accountName: string;
  priority: "CRITICAL" | "HIGH" | "MEDIUM";
  reasons: string[];
  unresolvedCount: number;
};

type BankReconAccountingLine = {
  accountId: string;
  code: string;
  name: string;
  category: string;
  debit: number;
  credit: number;
  balance: number;
};

type BankReconAccountingJournal = {
  reference: string;
  description: string;
  entryDate: string;
  debit: number;
  credit: number;
  lines: BankReconAccountingLine[];
};

type BankReconImportAccountingSummary = {
  importId: string;
  periodLabel: string;
  accountName: string;
  matchedLineCount: number;
  references: string[];
  sourceCounts: {
    invoices: number;
    purchaseBills: number;
    purchaseOrders: number;
    booksEntries: number;
  };
  journalCount: number;
  totalDebit: number;
  totalCredit: number;
  accountLines: BankReconAccountingLine[];
  journals: BankReconAccountingJournal[];
};

type BankReconExceptionItem = {
  id: string;
  importId: string;
  periodLabel: string;
  accountName: string;
  narration: string;
  amount: number;
  direction: string;
  status: string;
  exceptionCategory: string;
  varianceAmount: number;
  autoMatchConfidence: number;
  reviewDueAt: string | null;
  reasons: string[];
};

type BankReconExceptionDrilldown = {
  total: number;
  reviewDue: number;
  missingReference: number;
  amountVariance: number;
  lowConfidence: number;
  items: BankReconExceptionItem[];
};

function roundMoney(value: number) {
  return Math.round(value * 100) / 100;
}

function addDays(date: Date, days: number) {
  const next = new Date(date);
  next.setUTCDate(next.getUTCDate() + days);
  return next;
}

export function classifyBankReconException(input: {
  status?: string | null;
  reference?: string | null;
  amount: number;
  matchedAmount?: number | null;
  autoMatchConfidence?: number | null;
  txnDate?: string | Date | null;
  reviewCadenceDays?: number;
  now?: Date;
}) {
  const now = input.now ?? new Date();
  const reviewCadenceDays = input.reviewCadenceDays ?? 3;
  const matchedAmount = Number(input.matchedAmount ?? input.amount);
  const varianceAmount = roundMoney(Math.abs(input.amount - matchedAmount));
  const confidence = Number(input.autoMatchConfidence ?? 0);
  const reasons: string[] = [];
  let category = "UNCLASSIFIED";

  if (!String(input.reference ?? "").trim()) {
    category = "MISSING_REFERENCE";
    reasons.push("Statement line is missing a usable reference.");
  }

  if (varianceAmount > 0) {
    category = "AMOUNT_VARIANCE";
    reasons.push(`Matched amount differs by ${varianceAmount}.`);
  }

  if (!reasons.length && confidence > 0 && confidence < 0.7) {
    category = "LOW_CONFIDENCE";
    reasons.push("Auto-match confidence is below the review threshold.");
  }

  if (!reasons.length && input.status === "REVIEW") {
    category = "MANUAL_REVIEW";
    reasons.push("Line is waiting in manual review.");
  }

  return {
    exceptionCategory: category,
    varianceAmount,
    autoMatchConfidence: confidence,
    reviewDueAt: addDays(input.txnDate ? new Date(input.txnDate) : now, reviewCadenceDays),
    reasons
  };
}

function calculateImportExpectedClosing(statementImport: any) {
  const lines = statementImport.lines ?? [];
  const netMovement = lines.reduce((sum: number, line: any) => {
    return sum + (line.direction === "CREDIT" ? line.amount : -line.amount);
  }, 0);

  return roundMoney(statementImport.openingBalance + netMovement);
}

function buildImportReadiness(statementImport: any): BankReconReadiness {
  const blockers: string[] = [];
  const warnings: string[] = [];
  const recommendedActions: string[] = [];
  const lines = statementImport.lines ?? [];
  const openLines = lines.filter((line: any) => normalizeLineStatus(line) !== "MATCHED");
  const reviewLines = lines.filter((line: any) => line.status === "REVIEW");
  const missingReferenceLines = lines.filter((line: any) => !String(line.reference ?? "").trim());
  const lowConfidenceLines = lines.filter((line: any) => Number(line.autoMatchConfidence ?? 0) > 0 && Number(line.autoMatchConfidence ?? 0) < 0.7);
  const expectedClosing = calculateImportExpectedClosing(statementImport);
  const closingDifference = roundMoney(statementImport.closingBalance - expectedClosing);

  if (closingDifference !== 0) {
    blockers.push(`Closing balance differs from line movement by ${closingDifference}.`);
    recommendedActions.push("Check import balances before treating this statement as reconciled.");
  }

  if (!lines.length) {
    blockers.push("Statement import has no transaction lines.");
  }

  if (openLines.length) {
    warnings.push(`${openLines.length} statement lines still need matching or review.`);
    recommendedActions.push("Resolve or classify the remaining unmatched lines.");
  }

  if (reviewLines.length) {
    warnings.push(`${reviewLines.length} lines are waiting in manual review.`);
  }

  if (missingReferenceLines.length) {
    warnings.push(`${missingReferenceLines.length} lines are missing a usable reference.`);
  }

  if (lowConfidenceLines.length) {
    warnings.push(`${lowConfidenceLines.length} lines were auto-matched at low confidence and should be reviewed.`);
  }

  return {
    importId: statementImport.id,
    blockers,
    warnings,
    recommendedActions: Array.from(new Set(recommendedActions)),
    canAutoMatch: blockers.length === 0 && openLines.length > 0
  };
}

type AutoMatchPool = {
  invoicesByRef: Map<string, any[]>;
  purchaseBillsByRef: Map<string, any[]>;
  purchaseOrdersByRef: Map<string, any[]>;
  ledgerEntriesByRef: Map<string, any[]>;
  purchaseBillsByAmount: Map<number, any[]>;
  invoicesByAmount: Map<number, any[]>;
  matchedEntityIds: Set<string>;
};

async function findAutoMatchTarget(
  tenantId: string,
  line: { reference?: string | null; narration?: string | null; amount: number; direction: string },
  pool?: AutoMatchPool
) {
  const isCredit = line.direction === "CREDIT";
  const isDebit = line.direction === "DEBIT";
  const reference = String(line.reference ?? "").trim();
  const narration = String(line.narration ?? "").trim();
  const searchableTokens = [reference, narration]
    .flatMap((value) => value.split(/[\s,|/-]+/g))
    .map((value) => value.trim())
    .filter((value) => value.length >= 4);

  const getFirstUnmatched = (candidates: any[]) => {
    return candidates.find(c => !pool?.matchedEntityIds.has(c.id));
  };

  if (reference) {
    if (isCredit) {
      const invoice = pool
        ? getFirstUnmatched(pool.invoicesByRef.get(reference) || [])
        : await db.invoice.findFirst({ where: { tenantId, invoiceNumber: reference } });
      if (invoice) {
        if (pool) pool.matchedEntityIds.add(invoice.id);
        return { entityType: "INVOICE", entityId: invoice.id, notes: `Auto-matched from invoice reference ${reference}.`, confidence: 1 };
      }
    }

    if (isDebit) {
      const purchaseBill = pool
        ? getFirstUnmatched(pool.purchaseBillsByRef.get(reference) || [])
        : await db.purchaseBill.findFirst({
            where: { tenantId, invoiceNumber: reference, status: "VERIFIED", settledAt: null },
            orderBy: { createdAt: "desc" }
          });
      if (purchaseBill) {
        if (pool) pool.matchedEntityIds.add(purchaseBill.id);
        return { entityType: "PURCHASE_BILL", entityId: purchaseBill.id, notes: `Auto-matched from purchase bill ${reference}.`, confidence: 1 };
      }
    }

    if (isDebit) {
      const order = pool
        ? getFirstUnmatched(pool.purchaseOrdersByRef.get(reference) || [])
        : await db.purchaseOrder.findFirst({ where: { tenantId, poNumber: reference } });
      if (order) {
        if (pool) pool.matchedEntityIds.add(order.id);
        return { entityType: "PURCHASE_ORDER", entityId: order.id, notes: `Auto-matched from PO reference ${reference}.`, confidence: 1 };
      }
    }

    const entry = pool
      ? getFirstUnmatched(pool.ledgerEntriesByRef.get(reference) || [])
      : await db.ledgerEntry.findFirst({ where: { tenantId, reference } });
    if (entry) {
      if (pool) pool.matchedEntityIds.add(entry.id);
      return { entityType: "BOOK_ENTRY", entityId: entry.id, notes: `Auto-matched from books reference ${reference}.`, confidence: 0.95 };
    }
  }

  for (const token of searchableTokens) {
    if (isCredit) {
      const invoice = pool
        ? getFirstUnmatched(pool.invoicesByRef.get(token) || [])
        : await db.invoice.findFirst({ where: { tenantId, invoiceNumber: token } });
      if (invoice) {
        if (pool) pool.matchedEntityIds.add(invoice.id);
        return { entityType: "INVOICE", entityId: invoice.id, notes: `Auto-matched from narration token ${token}.`, confidence: 0.8 };
      }
    }

    if (isDebit) {
      const purchaseBill = pool
        ? getFirstUnmatched(pool.purchaseBillsByRef.get(token) || [])
        : await db.purchaseBill.findFirst({
            where: { tenantId, invoiceNumber: token, status: "VERIFIED", settledAt: null },
            orderBy: { createdAt: "desc" }
          });
      if (purchaseBill) {
        if (pool) pool.matchedEntityIds.add(purchaseBill.id);
        return { entityType: "PURCHASE_BILL", entityId: purchaseBill.id, notes: `Auto-matched from bill token ${token}.`, confidence: 0.8 };
      }
    }

    if (isDebit) {
      const order = pool
        ? getFirstUnmatched(pool.purchaseOrdersByRef.get(token) || [])
        : await db.purchaseOrder.findFirst({ where: { tenantId, poNumber: token } });
      if (order) {
        if (pool) pool.matchedEntityIds.add(order.id);
        return { entityType: "PURCHASE_ORDER", entityId: order.id, notes: `Auto-matched from narration token ${token}.`, confidence: 0.75 };
      }
    }
  }

  if (isDebit) {
    const amountMatchedPurchaseBill = pool
      ? getFirstUnmatched(pool.purchaseBillsByAmount.get(line.amount) || [])
      : await db.purchaseBill.findFirst({
          where: { tenantId, totalAmount: line.amount, status: "VERIFIED", settledAt: null },
          orderBy: { createdAt: "desc" }
        });
    if (amountMatchedPurchaseBill) {
      if (pool) pool.matchedEntityIds.add(amountMatchedPurchaseBill.id);
      return {
        entityType: "PURCHASE_BILL",
        entityId: amountMatchedPurchaseBill.id,
        notes: `Auto-matched by exact purchase bill amount ${line.amount}.`,
        confidence: 0.6
      };
    }
  }

  if (isCredit) {
    const amountMatchedInvoice = pool
      ? getFirstUnmatched(pool.invoicesByAmount.get(line.amount) || [])
      : await db.invoice.findFirst({
          where: { tenantId, totalAmount: line.amount, status: { in: ["SENT", "OVERDUE", "PAID"] } },
          orderBy: { issuedAt: "desc" }
        });
    if (amountMatchedInvoice) {
      if (pool) pool.matchedEntityIds.add(amountMatchedInvoice.id);
      return {
        entityType: "INVOICE",
        entityId: amountMatchedInvoice.id,
        notes: `Auto-matched by exact invoice amount ${line.amount}.`,
        confidence: 0.6
      };
    }
  }

  return null;
}

async function assertMatchTarget(session: RequestSession, entityType: string, entityId: string) {
  if (entityType === "BOOK_ENTRY") {
    const entry = await db.ledgerEntry.findFirst({
      where: { id: entityId, tenantId: session.tenant.id }
    });
    if (!entry) {
      throw new Error("Books entry not found.");
    }
    return entry;
  }

  if (entityType === "INVOICE") {
    const invoice = await db.invoice.findFirst({
      where: { id: entityId, tenantId: session.tenant.id }
    });
    if (!invoice) {
      throw new Error("Invoice not found.");
    }
    return invoice;
  }

  if (entityType === "PURCHASE_BILL") {
    const purchaseBill = await db.purchaseBill.findFirst({
      where: {
        id: entityId,
        tenantId: session.tenant.id,
        status: "VERIFIED",
        settledAt: null
      }
    });

    if (!purchaseBill) {
      throw new Error("Purchase bill not found or already settled.");
    }

    return purchaseBill;
  }

  const order = await db.purchaseOrder.findFirst({
    where: { id: entityId, tenantId: session.tenant.id }
  });

  if (!order) {
    throw new Error("Purchase order not found.");
  }

  return order;
}

export const bankReconService = {
  async listAccounts(session: RequestSession) {
    return db.bankAccount.findMany({
      where: { tenantId: session.tenant.id },
      include: {
        statementImports: {
          include: {
            lines: true
          },
          orderBy: { importedAt: "desc" },
          take: 3
        }
      },
      orderBy: { updatedAt: "desc" }
    });
  },

  async listImports(session: RequestSession) {
    const imports = await db.bankStatementImport.findMany({
      where: { tenantId: session.tenant.id },
      include: {
        bankAccount: true,
        lines: {
          orderBy: [{ status: "asc" }, { txnDate: "desc" }]
        }
      },
      orderBy: { importedAt: "desc" }
    });

    return imports.map(mapImport);
  },

  async getSummary(session: RequestSession) {
    const [accounts, imports, lines] = await Promise.all([
      db.bankAccount.findMany({ where: { tenantId: session.tenant.id } }),
      db.bankStatementImport.findMany({ where: { tenantId: session.tenant.id } }),
      db.bankStatementLine.findMany({ where: { tenantId: session.tenant.id } })
    ]);

    const matched = lines.filter((line: any) => line.status === "MATCHED");
    const unmatched = lines.filter((line: any) => line.status !== "MATCHED");

    return {
      totalAccounts: accounts.length,
      totalImports: imports.length,
      totalTransactions: lines.length,
      matchedTransactions: matched.length,
      unmatchedTransactions: unmatched.length,
      reviewTransactions: lines.filter((line: any) => line.status === "REVIEW").length,
      ignoredTransactions: lines.filter((line: any) => line.status === "IGNORED").length,
      booksLinkedTransactions: matched.filter((line: any) => line.matchedEntityType === "BOOK_ENTRY").length,
      invoiceLinkedTransactions: matched.filter((line: any) => line.matchedEntityType === "INVOICE").length,
      purchaseBillLinkedTransactions: matched.filter((line: any) => line.matchedEntityType === "PURCHASE_BILL").length,
      purchaseLinkedTransactions: matched.filter((line: any) => line.matchedEntityType === "PURCHASE_ORDER").length,
      unmatchedAmount: unmatched.reduce(
        (sum: number, line: any) =>
          sum + (line.direction === "DEBIT" ? -line.amount : line.amount),
        0
      ),
      latestImportAt: imports[0]?.importedAt ?? null
    };
  },

  async getOpsQueue(session: RequestSession, query: BankReconOpsQueryInput) {
    const imports = await db.bankStatementImport.findMany({
      where: { tenantId: session.tenant.id },
      include: {
        bankAccount: true,
        lines: {
          where: query.status ? { status: query.status } : undefined,
          orderBy: [{ status: "asc" }, { txnDate: "desc" }]
        }
      },
      orderBy: { importedAt: "desc" },
      take: 100
    });

    const items = imports
      .map((statementImport: any) => {
        const readiness = buildImportReadiness(statementImport);
        const reasons = [...readiness.blockers, ...readiness.warnings];
        if (!reasons.length) {
          return null;
        }

        const priority: BankReconOpsItem["priority"] = readiness.blockers.length
          ? "CRITICAL"
          : statementImport.lines.some((line: any) => line.status === "REVIEW")
            ? "HIGH"
            : "MEDIUM";

        return {
          id: statementImport.id,
          periodLabel: statementImport.periodLabel,
          accountName: statementImport.bankAccount.name,
          priority,
          reasons,
          unresolvedCount: statementImport.lines.filter((line: any) => normalizeLineStatus(line) !== "MATCHED").length
        };
      })
      .filter((item: BankReconOpsItem | null): item is BankReconOpsItem => Boolean(item))
      .sort((left: BankReconOpsItem, right: BankReconOpsItem) => {
        const rank = { CRITICAL: 0, HIGH: 1, MEDIUM: 2 };
        return rank[left.priority] - rank[right.priority];
      });

    return {
      items,
      total: items.length,
      critical: items.filter((item: BankReconOpsItem) => item.priority === "CRITICAL").length,
      high: items.filter((item: BankReconOpsItem) => item.priority === "HIGH").length,
      medium: items.filter((item: BankReconOpsItem) => item.priority === "MEDIUM").length
    };
  },

  async getImportReadiness(session: RequestSession, importId: string) {
    const statementImport = await db.bankStatementImport.findFirst({
      where: { id: importId, tenantId: session.tenant.id },
      include: {
        bankAccount: true,
        lines: {
          orderBy: [{ status: "asc" }, { txnDate: "desc" }]
        }
      }
    });

    if (!statementImport) {
      throw new Error("Bank statement import not found.");
    }

    return buildImportReadiness(statementImport);
  },

  async getImportAccountingSummary(session: RequestSession, importId: string) {
    const statementImport = await db.bankStatementImport.findFirst({
      where: { id: importId, tenantId: session.tenant.id },
      include: {
        bankAccount: true,
        lines: {
          where: { status: "MATCHED" },
          orderBy: [{ txnDate: "desc" }, { createdAt: "desc" }]
        }
      }
    });

    if (!statementImport) {
      throw new Error("Bank statement import not found.");
    }

    const references: string[] = Array.from(
      new Set(
        (statementImport.lines ?? [])
          .map((line: any) => `BANK-RECON-${line.id}`)
          .filter((value: string) => value.length > 0)
      )
    );

    const entries = references.length
      ? await db.ledgerEntry.findMany({
          where: {
            tenantId: session.tenant.id,
            reference: { in: references }
          },
          include: {
            account: true
          },
          orderBy: [{ entryDate: "desc" }, { createdAt: "desc" }]
        })
      : [];

    const journalGroups = new Map<string, BankReconAccountingJournal>();
    const accountGroups = new Map<string, BankReconAccountingLine>();

    for (const entry of entries as any[]) {
      const journalKey = [entry.reference ?? statementImport.id, entry.description, new Date(entry.entryDate).toISOString()].join("|");
      const journal = journalGroups.get(journalKey) ?? {
        reference: entry.reference ?? statementImport.id,
        description: entry.description,
        entryDate: new Date(entry.entryDate).toISOString(),
        debit: 0,
        credit: 0,
        lines: [] as BankReconAccountingLine[]
      };

      const line: BankReconAccountingLine = {
        accountId: entry.account.id,
        code: entry.account.code,
        name: entry.account.name,
        category: entry.account.category,
        debit: entry.debit,
        credit: entry.credit,
        balance: entry.account.balance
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
        balance: entry.account.balance
      };
      account.debit += entry.debit;
      account.credit += entry.credit;
      account.balance = entry.account.balance;
      accountGroups.set(entry.account.id, account);
    }

    const matchedLines = statementImport.lines ?? [];

    return {
      importId: statementImport.id,
      periodLabel: statementImport.periodLabel,
      accountName: statementImport.bankAccount.name,
      matchedLineCount: matchedLines.length,
      references,
      sourceCounts: {
        invoices: matchedLines.filter((line: any) => line.matchedEntityType === "INVOICE").length,
        purchaseBills: matchedLines.filter((line: any) => line.matchedEntityType === "PURCHASE_BILL").length,
        purchaseOrders: matchedLines.filter((line: any) => line.matchedEntityType === "PURCHASE_ORDER").length,
        booksEntries: matchedLines.filter((line: any) => line.matchedEntityType === "BOOK_ENTRY").length
      },
      journalCount: journalGroups.size,
      totalDebit: entries.reduce((sum: number, entry: any) => sum + entry.debit, 0),
      totalCredit: entries.reduce((sum: number, entry: any) => sum + entry.credit, 0),
      accountLines: Array.from(accountGroups.values()).sort((left, right) => left.code.localeCompare(right.code)),
      journals: Array.from(journalGroups.values())
    } satisfies BankReconImportAccountingSummary;
  },

  async exportData(session: RequestSession, query: ExportBankReconQueryInput) {
    const imports = await db.bankStatementImport.findMany({
      where: {
        tenantId: session.tenant.id,
        ...(query.importId ? { id: query.importId } : {})
      },
      include: {
        bankAccount: true,
        lines: {
          orderBy: [{ txnDate: "desc" }, { createdAt: "desc" }]
        }
      },
      orderBy: { importedAt: "desc" }
    });

    const filteredImports = imports.map((item: any) => ({
      ...item,
      lines: item.lines.filter((line: any) =>
        query.status ? normalizeLineStatus(line) === query.status : true
      )
    }));

    const summary = await this.getSummary(session);

    if (query.format === "json") {
      return JSON.stringify(
        {
          exportedAt: new Date().toISOString(),
          summary,
          imports: filteredImports.map((item: any) => ({
            ...mapImport(item),
            lines: item.lines
          }))
        },
        null,
        2
      );
    }

    const rows = [
      [
        "importId",
        "periodLabel",
        "bankAccount",
        "bankName",
        "lineId",
        "txnDate",
        "direction",
        "amount",
        "reference",
        "status",
        "matchedEntityType",
        "matchedEntityId",
        "matchedNotes",
        "narration"
      ].join(",")
    ];

    for (const item of filteredImports) {
      for (const line of item.lines) {
        rows.push(
          [
            item.id,
            `"${String(item.periodLabel).replaceAll('"', '""')}"`,
            `"${String(item.bankAccount.name).replaceAll('"', '""')}"`,
            `"${String(item.bankAccount.bankName).replaceAll('"', '""')}"`,
            line.id,
            new Date(line.txnDate).toISOString(),
            line.direction,
            String(line.amount),
            `"${String(line.reference ?? "").replaceAll('"', '""')}"`,
            normalizeLineStatus(line),
            line.matchedEntityType ?? "",
            line.matchedEntityId ?? "",
            `"${String(line.matchedNotes ?? "").replaceAll('"', '""')}"`,
            `"${String(line.narration ?? "").replaceAll('"', '""')}"`
          ].join(",")
        );
      }
    }

    return rows.join("\n");
  },

  async createAccount(session: RequestSession, input: CreateBankAccountInput) {
    const created = await db.bankAccount.create({
      data: {
        tenantId: session.tenant.id,
        createdBy: session.user.id,
        name: input.name,
        bankName: input.bankName,
        accountNumberMasked: input.accountNumberMasked,
        currency: input.currency,
        openingBalance: input.openingBalance,
        currentBalance: input.openingBalance
      }
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "bank_recon.account.create",
        entityType: "bank_account",
        entityId: created.id,
        payload: JSON.stringify({
          name: created.name,
          bankName: created.bankName
        })
      }
    });

    publishTenantEvent({
      tenantId: session.tenant.id,
      topic: "bank-recon",
      type: "bank-account.created",
      payload: {
        accountId: created.id,
        name: created.name
      }
    });

    return created;
  },

  async createImport(session: RequestSession, input: CreateStatementImportInput) {
    const account = await db.bankAccount.findFirst({
      where: {
        id: input.bankAccountId,
        tenantId: session.tenant.id
      }
    });

    if (!account) {
      throw new Error("Bank account not found.");
    }

    const created = await prisma.$transaction(async (tx) => {
      const statementImport = await (tx as any).bankStatementImport.create({
        data: {
          tenantId: session.tenant.id,
          bankAccountId: account.id,
          periodLabel: input.periodLabel,
          openingBalance: input.openingBalance,
          closingBalance: input.closingBalance,
          createdBy: session.user.id
        }
      });

      await (tx as any).bankStatementLine.createMany({
        data: input.lines.map((line) => ({
          ...classifyBankReconException({
            reference: line.reference,
            amount: line.amount,
            txnDate: line.txnDate
          }),
          tenantId: session.tenant.id,
          bankAccountId: account.id,
          statementImportId: statementImport.id,
          txnDate: new Date(line.txnDate),
          narration: line.narration,
          amount: line.amount,
          direction: line.direction,
          reference: line.reference
        }))
      });

      await (tx as any).bankAccount.update({
        where: { id: account.id },
        data: {
          currentBalance: input.closingBalance
        }
      });

      await tx.auditLog.create({
        data: {
          tenantId: session.tenant.id,
          actorId: session.user.id,
          action: "bank_recon.import.create",
          entityType: "bank_statement_import",
          entityId: statementImport.id,
          payload: JSON.stringify({
            bankAccountId: account.id,
            lineCount: input.lines.length,
            periodLabel: input.periodLabel
          })
        }
      });

      return (tx as any).bankStatementImport.findFirst({
        where: { id: statementImport.id },
        include: {
          bankAccount: true,
          lines: true
        }
      });
    });

    await atmaIngestService.addCompanyKnowledge(session, {
      sourceModule: "bank-recon",
      sourceRef: created.id,
      title: `Bank statement imported for ${account.name}`,
      content: `Imported ${input.lines.length} transactions for ${account.name} in period ${input.periodLabel}.`,
      tags: ["banking", "reconciliation", "finance"]
    });

    publishTenantEvent({
      tenantId: session.tenant.id,
      topic: "bank-recon",
      type: "statement-import.created",
      payload: {
        importId: created.id,
        bankAccountId: account.id,
        lineCount: input.lines.length
      }
    });

    return mapImport(created);
  },

  async matchLine(session: RequestSession, lineId: string, input: MatchStatementLineInput) {
    const existing = await db.bankStatementLine.findFirst({
      where: { id: lineId, tenantId: session.tenant.id },
      include: {
        bankAccount: true,
        statementImport: true
      }
    });

    if (!existing) {
      throw new Error("Bank statement line not found.");
    }

    const matchTarget = await assertMatchTarget(session, input.entityType, input.entityId);
    await postBankReconSettlement(session, existing, input.entityType, matchTarget);

    const updated = await db.bankStatementLine.update({
      where: { id: existing.id },
      data: {
        status: "MATCHED",
        exceptionCategory: "RESOLVED",
        varianceAmount: 0,
        autoMatchConfidence: 1,
        reviewDueAt: null,
        matchedEntityType: input.entityType,
        matchedEntityId: input.entityId,
        matchedNotes: input.notes ?? `Matched via ${input.entityType.toLowerCase()} reconciliation.`
      }
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "bank_recon.line.match",
        entityType: "bank_statement_line",
        entityId: updated.id,
        payload: JSON.stringify({
          entityType: input.entityType,
          entityId: input.entityId
        })
      }
    });

    publishTenantEvent({
      tenantId: session.tenant.id,
      topic: "bank-recon",
      type: "statement-line.matched",
      payload: {
        lineId: updated.id,
        entityType: input.entityType,
        entityId: input.entityId
      }
    });

    return updated;
  },

  async updateLineStatus(session: RequestSession, lineId: string, input: UpdateStatementLineStatusInput) {
    const existing = await db.bankStatementLine.findFirst({
      where: { id: lineId, tenantId: session.tenant.id }
    });

    if (!existing) {
      throw new Error("Bank statement line not found.");
    }

    if (input.status === "OPEN" && existing.status === "MATCHED" && existing.matchedEntityType) {
      throw new Error("Matched settlement lines cannot be reopened without an explicit reversal flow.");
    }

    const updated = await db.bankStatementLine.update({
      where: { id: existing.id },
      data: {
        status: input.status,
        ...classifyBankReconException({
          status: input.status,
          reference: existing.reference,
          amount: existing.amount,
          autoMatchConfidence: existing.autoMatchConfidence,
          txnDate: existing.txnDate
        }),
        ...(input.status === "OPEN"
          ? {
              matchedEntityType: null,
              matchedEntityId: null
            }
          : {}),
        matchedNotes: input.notes ?? existing.matchedNotes
      }
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "bank_recon.line.update_status",
        entityType: "bank_statement_line",
        entityId: updated.id,
        payload: JSON.stringify({
          status: input.status,
          notes: input.notes ?? null
        })
      }
    });

    publishTenantEvent({
      tenantId: session.tenant.id,
      topic: "bank-recon",
      type: "statement-line.status-updated",
      payload: {
        lineId: updated.id,
        status: updated.status
      }
    });

    return updated;
  },

  async autoMatchImport(session: RequestSession, importId: string) {
    const statementImport = await db.bankStatementImport.findFirst({
      where: { id: importId, tenantId: session.tenant.id },
      include: { lines: true }
    });

    if (!statementImport) {
      throw new Error("Bank statement import not found.");
    }

    let matchedCount = 0;

    // --- Pre-fetch candidate pool ---
    const unmatchedLines = statementImport.lines.filter((item: any) => item.status !== "MATCHED");
    const allTokens = new Set<string>();
    const debitAmounts = new Set<number>();
    const creditAmounts = new Set<number>();

    for (const line of unmatchedLines) {
      const reference = String(line.reference ?? "").trim();
      const narration = String(line.narration ?? "").trim();

      [reference, narration]
        .flatMap((value) => value.split(/[\s,|/-]+/g))
        .map((value) => value.trim())
        .filter((value) => value.length >= 4)
        .forEach(t => allTokens.add(t));

      if (reference) allTokens.add(reference);

      if (line.direction === "DEBIT") debitAmounts.add(line.amount);
      if (line.direction === "CREDIT") creditAmounts.add(line.amount);
    }

    const tokenArray = Array.from(allTokens);

    // Fetch candidates
    const [invoices, purchaseBills, purchaseOrders, ledgerEntries, amountInvoices, amountPurchaseBills] = await Promise.all([
      tokenArray.length ? db.invoice.findMany({ where: { tenantId: session.tenant.id, invoiceNumber: { in: tokenArray } } }) : [],
      tokenArray.length ? db.purchaseBill.findMany({ where: { tenantId: session.tenant.id, invoiceNumber: { in: tokenArray }, status: "VERIFIED", settledAt: null }, orderBy: { createdAt: "desc" } }) : [],
      tokenArray.length ? db.purchaseOrder.findMany({ where: { tenantId: session.tenant.id, poNumber: { in: tokenArray } } }) : [],
      tokenArray.length ? db.ledgerEntry.findMany({ where: { tenantId: session.tenant.id, reference: { in: tokenArray } } }) : [],
      creditAmounts.size ? db.invoice.findMany({ where: { tenantId: session.tenant.id, totalAmount: { in: Array.from(creditAmounts) }, status: { in: ["SENT", "OVERDUE", "PAID"] } }, orderBy: { issuedAt: "desc" } }) : [],
      debitAmounts.size ? db.purchaseBill.findMany({ where: { tenantId: session.tenant.id, totalAmount: { in: Array.from(debitAmounts) }, status: "VERIFIED", settledAt: null }, orderBy: { createdAt: "desc" } }) : []
    ]);

    const pool: AutoMatchPool = {
      invoicesByRef: new Map(),
      purchaseBillsByRef: new Map(),
      purchaseOrdersByRef: new Map(),
      ledgerEntriesByRef: new Map(),
      purchaseBillsByAmount: new Map(),
      invoicesByAmount: new Map(),
      matchedEntityIds: new Set()
    };

    const pushToMap = (map: Map<any, any[]>, key: any, item: any) => {
      if (!map.has(key)) map.set(key, []);
      map.get(key)!.push(item);
    };

    for (const inv of invoices as any[]) pushToMap(pool.invoicesByRef, inv.invoiceNumber, inv);
    for (const pb of purchaseBills as any[]) pushToMap(pool.purchaseBillsByRef, pb.invoiceNumber, pb);
    for (const po of purchaseOrders as any[]) pushToMap(pool.purchaseOrdersByRef, po.poNumber, po);
    for (const le of ledgerEntries as any[]) pushToMap(pool.ledgerEntriesByRef, le.reference, le);
    for (const pb of amountPurchaseBills as any[]) pushToMap(pool.purchaseBillsByAmount, pb.totalAmount, pb);
    for (const inv of amountInvoices as any[]) pushToMap(pool.invoicesByAmount, inv.totalAmount, inv);
    // --------------------------------

    for (const line of unmatchedLines) {
      const target = await findAutoMatchTarget(session.tenant.id, line, pool);
      if (!target) {
        await db.bankStatementLine.update({
          where: { id: line.id },
          data: classifyBankReconException({
            status: line.status,
            reference: line.reference,
            amount: line.amount,
            autoMatchConfidence: 0,
            txnDate: line.txnDate
          })
        });
        continue;
      }

      if (Number(target.confidence ?? 0) < 0.7) {
        await db.bankStatementLine.update({
          where: { id: line.id },
          data: {
            status: "REVIEW",
            ...classifyBankReconException({
              status: "REVIEW",
              reference: line.reference,
              amount: line.amount,
              autoMatchConfidence: Number(target.confidence ?? 0),
              txnDate: line.txnDate
            }),
            matchedNotes: target.notes
          }
        });
        continue;
      }

      await this.matchLine(session, line.id, {
        entityType: target.entityType as "BOOK_ENTRY" | "INVOICE" | "PURCHASE_ORDER" | "PURCHASE_BILL",
        entityId: target.entityId,
        notes: target.notes
      });
      matchedCount += 1;
    }

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "bank_recon.import.auto_match",
        entityType: "bank_statement_import",
        entityId: statementImport.id,
        payload: JSON.stringify({ matchedCount })
      }
    });

    publishTenantEvent({
      tenantId: session.tenant.id,
      topic: "bank-recon",
      type: "statement-import.auto-matched",
      payload: {
        importId: statementImport.id,
        matchedCount
      }
    });

    return {
      importId: statementImport.id,
      matchedCount,
      remainingUnmatched: statementImport.lines.length - matchedCount - statementImport.lines.filter((item: any) => item.status === "MATCHED").length
    };
  },

  async getExceptionDrilldown(session: RequestSession) {
    const lines = await db.bankStatementLine.findMany({
      where: {
        tenantId: session.tenant.id,
        status: { not: "MATCHED" }
      },
      include: {
        statementImport: true,
        bankAccount: true
      },
      orderBy: [{ status: "asc" }, { txnDate: "desc" }],
      take: 200
    });

    const items = lines.map((line: any) => {
      const control = classifyBankReconException({
        status: line.status,
        reference: line.reference,
        amount: line.amount,
        autoMatchConfidence: line.autoMatchConfidence,
        txnDate: line.txnDate
      });

      return {
        id: line.id,
        importId: line.statementImportId,
        periodLabel: line.statementImport.periodLabel,
        accountName: line.bankAccount.name,
        narration: line.narration,
        amount: line.amount,
        direction: line.direction,
        status: normalizeLineStatus(line),
        exceptionCategory: line.exceptionCategory ?? control.exceptionCategory,
        varianceAmount: roundMoney(Number(line.varianceAmount ?? control.varianceAmount ?? 0)),
        autoMatchConfidence: Number(line.autoMatchConfidence ?? control.autoMatchConfidence ?? 0),
        reviewDueAt: new Date(line.reviewDueAt ?? control.reviewDueAt).toISOString(),
        reasons: control.reasons
      } satisfies BankReconExceptionItem;
    });

    return {
      total: items.length,
      reviewDue: items.filter((item: BankReconExceptionItem) => new Date(item.reviewDueAt ?? new Date().toISOString()) <= new Date()).length,
      missingReference: items.filter((item: BankReconExceptionItem) => item.exceptionCategory === "MISSING_REFERENCE").length,
      amountVariance: items.filter((item: BankReconExceptionItem) => item.exceptionCategory === "AMOUNT_VARIANCE").length,
      lowConfidence: items.filter((item: BankReconExceptionItem) => item.exceptionCategory === "LOW_CONFIDENCE").length,
      items
    } satisfies BankReconExceptionDrilldown;
  },

  async runReviewSweep(session: RequestSession, input: BankReconReviewSweepInput) {
    const lines = await db.bankStatementLine.findMany({
      where: {
        tenantId: session.tenant.id,
        status: { not: "MATCHED" }
      },
      orderBy: [{ status: "asc" }, { txnDate: "desc" }]
    });

    let reviewCount = 0;

    for (const line of lines as any[]) {
      const control = classifyBankReconException({
        status: line.status,
        reference: line.reference,
        amount: line.amount,
        autoMatchConfidence: line.autoMatchConfidence,
        txnDate: line.txnDate,
        reviewCadenceDays: input.reviewCadenceDays
      });

      const nextStatus =
        control.exceptionCategory === "LOW_CONFIDENCE" || control.exceptionCategory === "AMOUNT_VARIANCE"
          ? "REVIEW"
          : line.status;

      await db.bankStatementLine.update({
        where: { id: line.id },
        data: {
          status: nextStatus,
          ...control
        }
      });

      if (nextStatus === "REVIEW") {
        reviewCount += 1;
      }
    }

    return {
      processed: lines.length,
      reviewCount
    };
  }
};
