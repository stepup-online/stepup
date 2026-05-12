import { prisma } from "../../lib/prisma";
import { atmaIngestService } from "../atma/atma-ingest.service";
import type { RequestSession } from "../../types/fastify";
import type {
  BooksOpsQueryInput,
  BookStatementQueryInput,
  CreateBookAccountInput,
  CreateBookClosePeriodInput,
  CreateLedgerEntryInput,
  ExportBooksQueryInput,
} from "./books.schema";

function stringifyValue(value: unknown) {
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
    `"${stringifyValue(value).replace(/"/g, '""')}"`;
  const body = rows.map((row) =>
    headers.map((header) => escape(row[header])).join(","),
  );

  return [headers.join(","), ...body].join("\n");
}

type BookAccountReadiness = {
  accountId: string;
  blockers: string[];
  warnings: string[];
  recommendedActions: string[];
  canPostEntry: boolean;
};

type BookOpsItem = {
  id: string;
  code: string;
  name: string;
  category: string;
  priority: "CRITICAL" | "HIGH" | "MEDIUM";
  reasons: string[];
  balance: number;
};

type BooksCloseBlockers = {
  blockers: string[];
  warnings: string[];
};

export function isBooksDateLocked(
  entryDate: Date,
  closedThroughDate?: Date | string | null,
) {
  if (!closedThroughDate) {
    return false;
  }

  const cutoff =
    closedThroughDate instanceof Date
      ? closedThroughDate
      : new Date(String(closedThroughDate));
  if (Number.isNaN(cutoff.getTime())) {
    return false;
  }

  return entryDate.getTime() <= cutoff.getTime();
}

export function buildBooksCloseBlockers(input: {
  unmatchedBankLines: number;
  overdueReceivables: number;
  failedReports: number;
  criticalOpsItems: number;
}) {
  const blockers: string[] = [];
  const warnings: string[] = [];

  if (input.unmatchedBankLines > 0) {
    blockers.push(
      `${input.unmatchedBankLines} unmatched bank statement lines remain.`,
    );
  }
  if (input.criticalOpsItems > 0) {
    blockers.push(`${input.criticalOpsItems} critical books ops items remain.`);
  }
  if (input.overdueReceivables > 0) {
    warnings.push(
      `${input.overdueReceivables} overdue receivables still need review.`,
    );
  }
  if (input.failedReports > 0) {
    warnings.push(
      `${input.failedReports} failed reports may leave finance control packs incomplete.`,
    );
  }

  return { blockers, warnings } satisfies BooksCloseBlockers;
}

function differenceInDays(from: Date, to: Date) {
  return Math.floor((to.getTime() - from.getTime()) / (1000 * 60 * 60 * 24));
}

function buildAccountReadiness(account: any): BookAccountReadiness {
  const blockers: string[] = [];
  const warnings: string[] = [];
  const recommendedActions: string[] = [];
  const entries = account.entries ?? [];
  const now = new Date();
  const latestEntryAt = entries[0]?.entryDate
    ? new Date(entries[0].entryDate)
    : null;
  const category = String(account.category ?? "").toUpperCase();

  if (!entries.length) {
    warnings.push("Account has no ledger entries yet.");
    recommendedActions.push(
      "Post an opening balance or first journal before using this account operationally.",
    );
  }

  if (category.includes("ASSET") && Number(account.balance ?? 0) < 0) {
    blockers.push("Asset account has a negative balance.");
  }

  if (
    latestEntryAt &&
    differenceInDays(latestEntryAt, now) >= 90 &&
    Math.abs(Number(account.balance ?? 0)) > 0
  ) {
    warnings.push(
      "Account has a non-zero balance but no journal activity in the last 90 days.",
    );
    recommendedActions.push(
      "Review whether the balance should be reconciled or closed out.",
    );
  }

  if (
    Math.abs(Number(account.balance ?? 0)) > 0 &&
    !String(account.code ?? "").trim()
  ) {
    blockers.push("Account code is missing.");
  }

  return {
    accountId: account.id,
    blockers,
    warnings,
    recommendedActions: Array.from(new Set(recommendedActions)),
    canPostEntry: blockers.length === 0,
  };
}

export const booksService = {
  async listClosePeriods(session: RequestSession) {
    const db = prisma as any;
    return db.bookClosePeriod.findMany({
      where: { tenantId: session.tenant.id },
      orderBy: [{ endDate: "desc" }, { createdAt: "desc" }],
    });
  },
  async listAccounts(session: RequestSession) {
    const db = prisma;
    return db.bookAccount.findMany({
      where: { tenantId: session.tenant.id },
      include: { entries: { orderBy: { entryDate: "desc" } } },
      orderBy: { code: "asc" },
    });
  },
  async getSummary(session: RequestSession) {
    const db = prisma;
    const accounts = await db.bookAccount.findMany({
      where: { tenantId: session.tenant.id },
    });
    return {
      totalAccounts: accounts.length,
      totalAssets: accounts
        .filter((a: any) => a.category === "ASSET")
        .reduce((s: number, a: any) => s + a.balance, 0),
      totalLiabilities: accounts
        .filter((a: any) => a.category === "LIABILITY")
        .reduce((s: number, a: any) => s + a.balance, 0),
      netPosition: accounts.reduce((s: number, a: any) => s + a.balance, 0),
    };
  },
  async getOpsQueue(session: RequestSession, query?: BooksOpsQueryInput) {
    const accounts = await prisma.bookAccount.findMany({
      where: {
        tenantId: session.tenant.id,
        ...(query?.category ? { category: query.category.toUpperCase() } : {}),
      },
      include: {
        entries: {
          orderBy: { entryDate: "desc" },
          take: 10,
        },
      },
      orderBy: { updatedAt: "desc" },
      take: 100,
    });

    const items = accounts
      .map((account: any) => {
        const readiness = buildAccountReadiness(account);
        const reasons = [...readiness.blockers, ...readiness.warnings];
        if (!reasons.length) {
          return null;
        }

        return {
          id: account.id,
          code: account.code,
          name: account.name,
          category: account.category,
          priority: readiness.blockers.length
            ? "CRITICAL"
            : Math.abs(Number(account.balance ?? 0)) > 0
              ? "HIGH"
              : "MEDIUM",
          reasons,
          balance: account.balance,
        } satisfies BookOpsItem;
      })
      .filter((item: BookOpsItem | null): item is BookOpsItem => Boolean(item))
      .sort((left: BookOpsItem, right: BookOpsItem) => {
        const rank = { CRITICAL: 0, HIGH: 1, MEDIUM: 2 };
        return rank[left.priority] - rank[right.priority];
      });

    return {
      items,
      total: items.length,
      critical: items.filter(
        (item: BookOpsItem) => item.priority === "CRITICAL",
      ).length,
      high: items.filter((item: BookOpsItem) => item.priority === "HIGH")
        .length,
      medium: items.filter((item: BookOpsItem) => item.priority === "MEDIUM")
        .length,
    };
  },
  async getAccountReadiness(session: RequestSession, accountId: string) {
    const account = await prisma.bookAccount.findFirst({
      where: {
        id: accountId,
        tenantId: session.tenant.id,
      },
      include: {
        entries: {
          orderBy: { entryDate: "desc" },
          take: 20,
        },
      },
    });

    if (!account) {
      throw new Error("Book account not found.");
    }

    return buildAccountReadiness(account);
  },
  async generateTrialBalance(session: RequestSession) {
    const db = prisma;
    const accounts = await db.bookAccount.findMany({
      where: { tenantId: session.tenant.id },
      orderBy: { code: "asc" },
    });

    const items = accounts.map((account: any) => ({
      id: account.id,
      code: account.code,
      name: account.name,
      category: account.category,
      debitBalance: account.balance > 0 ? account.balance : 0,
      creditBalance: account.balance < 0 ? Math.abs(account.balance) : 0,
    }));

    return {
      items,
      totals: {
        debit: items.reduce(
          (sum: number, item: any) => sum + item.debitBalance,
          0,
        ),
        credit: items.reduce(
          (sum: number, item: any) => sum + item.creditBalance,
          0,
        ),
      },
    };
  },
  async generatePnL(session: RequestSession) {
    const db = prisma;
    const accounts = await db.bookAccount.findMany({
      where: { tenantId: session.tenant.id },
    });
    const revenueCategories = new Set(["REVENUE", "INCOME", "SALES"]);
    const expenseCategories = new Set([
      "EXPENSE",
      "COGS",
      "COST",
      "DIRECT_EXPENSE",
    ]);

    const revenue = accounts
      .filter((account: any) =>
        revenueCategories.has(String(account.category).toUpperCase()),
      )
      .map((account: any) => ({
        code: account.code,
        name: account.name,
        amount: Math.abs(account.balance),
      }));

    const expenses = accounts
      .filter((account: any) =>
        expenseCategories.has(String(account.category).toUpperCase()),
      )
      .map((account: any) => ({
        code: account.code,
        name: account.name,
        amount: Math.abs(account.balance),
      }));

    const totalRevenue = revenue.reduce(
      (sum: number, item: any) => sum + item.amount,
      0,
    );
    const totalExpenses = expenses.reduce(
      (sum: number, item: any) => sum + item.amount,
      0,
    );

    return {
      revenue,
      expenses,
      totals: {
        revenue: totalRevenue,
        expenses: totalExpenses,
        profitBeforeTax: totalRevenue - totalExpenses,
      },
    };
  },
  async generateBalanceSheet(session: RequestSession) {
    const db = prisma;
    const accounts = await db.bookAccount.findMany({
      where: { tenantId: session.tenant.id },
    });
    const inCategories = (values: string[]) =>
      new Set(values.map((value) => value.toUpperCase()));
    const assetCategories = inCategories([
      "ASSET",
      "CURRENT_ASSET",
      "FIXED_ASSET",
    ]);
    const liabilityCategories = inCategories([
      "LIABILITY",
      "CURRENT_LIABILITY",
    ]);
    const equityCategories = inCategories(["EQUITY", "CAPITAL", "RESERVE"]);

    const assets = accounts
      .filter((account: any) =>
        assetCategories.has(String(account.category).toUpperCase()),
      )
      .map((account: any) => ({
        code: account.code,
        name: account.name,
        amount: Math.abs(account.balance),
      }));
    const liabilities = accounts
      .filter((account: any) =>
        liabilityCategories.has(String(account.category).toUpperCase()),
      )
      .map((account: any) => ({
        code: account.code,
        name: account.name,
        amount: Math.abs(account.balance),
      }));
    const equity = accounts
      .filter((account: any) =>
        equityCategories.has(String(account.category).toUpperCase()),
      )
      .map((account: any) => ({
        code: account.code,
        name: account.name,
        amount: Math.abs(account.balance),
      }));

    return {
      assets,
      liabilities,
      equity,
      totals: {
        assets: assets.reduce((sum: number, item: any) => sum + item.amount, 0),
        liabilities: liabilities.reduce(
          (sum: number, item: any) => sum + item.amount,
          0,
        ),
        equity: equity.reduce((sum: number, item: any) => sum + item.amount, 0),
      },
    };
  },
  async getAccountStatement(
    session: RequestSession,
    query: BookStatementQueryInput,
  ) {
    const db = prisma;
    const account = await db.bookAccount.findFirst({
      where: {
        id: query.accountId,
        tenantId: session.tenant.id,
      },
    });

    if (!account) {
      throw new Error("Book account not found.");
    }

    const where: Record<string, unknown> = {
      tenantId: session.tenant.id,
      accountId: account.id,
    };

    if (query.dateFrom || query.dateTo) {
      where.entryDate = {
        ...(query.dateFrom ? { gte: new Date(query.dateFrom) } : {}),
        ...(query.dateTo ? { lte: new Date(query.dateTo) } : {}),
      };
    }

    const entries = await db.ledgerEntry.findMany({
      where,
      orderBy: [{ entryDate: "asc" }, { createdAt: "asc" }],
    });

    let runningBalance = 0;
    const items = entries.map((entry: any) => {
      runningBalance += entry.debit - entry.credit;
      return {
        ...entry,
        runningBalance,
      };
    });

    return {
      account: {
        id: account.id,
        code: account.code,
        name: account.name,
        type: account.type,
        category: account.category,
        currentBalance: account.balance,
      },
      items,
      totals: {
        debit: entries.reduce(
          (sum: number, entry: any) => sum + entry.debit,
          0,
        ),
        credit: entries.reduce(
          (sum: number, entry: any) => sum + entry.credit,
          0,
        ),
        closingBalance: runningBalance,
      },
    };
  },
  async getReconciliationSnapshot(session: RequestSession) {
    const db = prisma;
    const [bankAccounts, invoices] = await Promise.all([
      db.bookAccount.aggregate({
        where: {
          tenantId: session.tenant.id,
          category: "ASSET",
        },
        _count: true,
        _sum: { balance: true },
      }),
      db.invoice.groupBy({
        by: ["status"],
        where: {
          tenantId: session.tenant.id,
          status: { in: ["SENT", "OVERDUE", "PARTIAL"] },
        },
        _count: true,
        _sum: { totalAmount: true },
      }),
    ]);

    return {
      openReceivables: invoices.reduce(
        (sum: number, stat: any) => sum + (stat._sum.totalAmount || 0),
        0,
      ),
      openInvoiceCount: invoices.reduce(
        (sum: number, stat: any) => sum + stat._count,
        0,
      ),
      assetAccounts: bankAccounts._count,
      cashPosition: bankAccounts._sum.balance || 0,
      overdueReceivables:
        invoices.find((stat: any) => stat.status === "OVERDUE")?._sum
          .totalAmount || 0,
    };
  },
  async getLedgerOverview(session: RequestSession) {
    const db = prisma;
    const [entries, accounts] = await Promise.all([
      db.ledgerEntry.findMany({
        where: { tenantId: session.tenant.id },
        include: {
          account: true,
        },
        orderBy: [{ entryDate: "desc" }, { createdAt: "desc" }],
        take: 40,
      }),
      db.bookAccount.findMany({
        where: { tenantId: session.tenant.id },
        orderBy: { updatedAt: "desc" },
      }),
    ]);

    type LedgerOverviewLine = {
      accountCode: string;
      accountName: string;
      debit: number;
      credit: number;
    };
    type LedgerOverviewGroup = {
      reference: string;
      description: string;
      entryDate: string;
      debit: number;
      credit: number;
      lines: LedgerOverviewLine[];
    };

    const referenceGroups = new Map<string, LedgerOverviewGroup>();

    for (const entry of entries as any[]) {
      const reference = entry.reference ?? `entry-${entry.id}`;
      const existingGroup = referenceGroups.get(reference);
      const group: LedgerOverviewGroup = existingGroup ?? {
        reference,
        description: entry.description,
        entryDate: new Date(entry.entryDate).toISOString(),
        debit: 0,
        credit: 0,
        lines: [],
      };
      group.debit += entry.debit;
      group.credit += entry.credit;
      group.lines.push({
        accountCode: entry.account.code,
        accountName: entry.account.name,
        debit: entry.debit,
        credit: entry.credit,
      });
      referenceGroups.set(reference, group);
    }

    const topAccounts = accounts
      .slice()
      .sort(
        (left: any, right: any) =>
          Math.abs(right.balance) - Math.abs(left.balance),
      )
      .slice(0, 8)
      .map((account: any) => ({
        id: account.id,
        code: account.code,
        name: account.name,
        category: account.category,
        balance: account.balance,
      }));

    return {
      recentJournals: Array.from(referenceGroups.values()).slice(0, 12),
      topAccounts,
      totals: {
        entries: entries.length,
        debits: entries.reduce(
          (sum: number, entry: any) => sum + entry.debit,
          0,
        ),
        credits: entries.reduce(
          (sum: number, entry: any) => sum + entry.credit,
          0,
        ),
      },
    };
  },
  async getControlDrilldown(session: RequestSession) {
    const [criticalOpsQueue, bankLines, invoices, reportRuns, closePeriods] =
      await Promise.all([
        this.getOpsQueue(session),
        prisma.bankStatementLine.findMany({
          where: { tenantId: session.tenant.id },
          orderBy: { txnDate: "desc" },
          take: 50,
        }),
        prisma.invoice.findMany({
          where: {
            tenantId: session.tenant.id,
            status: { in: ["SENT", "OVERDUE", "PARTIAL"] },
          },
          orderBy: { issuedAt: "desc" },
          take: 50,
        }),
        prisma.reportRun.findMany({
          where: { tenantId: session.tenant.id },
          orderBy: { createdAt: "desc" },
          take: 20,
        }),
        (prisma as any).bookClosePeriod.findMany({
          where: { tenantId: session.tenant.id },
          orderBy: { endDate: "desc" },
          take: 12,
        }),
      ]);

    const unmatchedBankLines = bankLines.filter(
      (line: any) => line.status === "UNMATCHED",
    );
    const overdueReceivables = invoices.filter(
      (invoice: any) => invoice.status === "OVERDUE",
    );
    const failedReports = reportRuns.filter(
      (run: any) => run.status === "FAILED",
    );
    const closeBlockers = buildBooksCloseBlockers({
      unmatchedBankLines: unmatchedBankLines.length,
      overdueReceivables: overdueReceivables.length,
      failedReports: failedReports.length,
      criticalOpsItems: criticalOpsQueue.critical,
    });

    return {
      closePeriods,
      closeReadiness: {
        ...closeBlockers,
        canClose: closeBlockers.blockers.length === 0,
      },
      reconciliation: {
        unmatchedBankLines: unmatchedBankLines.length,
        latestUnmatched: unmatchedBankLines.slice(0, 5).map((line: any) => ({
          id: line.id,
          txnDate: line.txnDate,
          narration: line.narration,
          amount: line.amount,
          reference: line.reference ?? null,
        })),
        overdueReceivables: overdueReceivables.length,
        latestOverdueInvoices: overdueReceivables
          .slice(0, 5)
          .map((invoice: any) => ({
            id: invoice.id,
            invoiceNumber: invoice.invoiceNumber,
            customerName: invoice.customerName,
            totalAmount: invoice.totalAmount,
            dueDate: invoice.dueDate,
          })),
      },
      controls: {
        criticalOpsItems: criticalOpsQueue.critical,
        highOpsItems: criticalOpsQueue.high,
        failedReports: failedReports.length,
        latestFailedReportAt: failedReports[0]?.createdAt ?? null,
      },
    };
  },
  async getFinanceControlSnapshot(session: RequestSession) {
    const db = prisma;
    const now = new Date();
    const renewalCutoff = new Date(now);
    renewalCutoff.setDate(renewalCutoff.getDate() + 30);

    const [
      draftReturns,
      payrollRuns,
      subscriptions,
      checkoutPages,
      reportRuns,
    ] = await Promise.all([
      db.gstReturn.findMany({
        where: { tenantId: session.tenant.id },
        orderBy: { updatedAt: "desc" },
        take: 12,
      }),
      db.payrollRun.findMany({
        where: { tenantId: session.tenant.id },
        orderBy: { updatedAt: "desc" },
        take: 12,
      }),
      db.billingSubscription.findMany({
        where: { tenantId: session.tenant.id },
        orderBy: { updatedAt: "desc" },
        take: 50,
      }),
      db.checkoutPage.findMany({
        where: {
          tenantId: session.tenant.id,
          billingSubscriptionId: { not: null },
        },
        orderBy: { updatedAt: "desc" },
        take: 50,
      }),
      db.reportRun.findMany({
        where: { tenantId: session.tenant.id },
        orderBy: { createdAt: "desc" },
        take: 30,
      }),
    ]);

    const draftOrPendingReturns = draftReturns.filter(
      (item: any) => item.status !== "FILED",
    );
    const payrollPending = payrollRuns.filter(
      (item: any) => item.status !== "PAID",
    );
    const activeSubscriptions = subscriptions.filter(
      (item: any) => item.status === "ACTIVE",
    );
    const pastDueSubscriptions = subscriptions.filter(
      (item: any) => item.status === "PAST_DUE",
    );
    const renewingSoon = subscriptions.filter(
      (item: any) => item.renewsAt && new Date(item.renewsAt) <= renewalCutoff,
    );
    const outstandingBillingPages = checkoutPages.filter(
      (item: any) => item.status === "LIVE",
    );
    const failedReportRuns = reportRuns.filter(
      (item: any) => item.status === "FAILED",
    );
    const queuedReportRuns = reportRuns.filter(
      (item: any) => item.status === "QUEUED" || item.status === "RUNNING",
    );
    const latestSuccessfulRun = reportRuns.find(
      (item: any) => item.status === "SUCCEEDED" && item.storageUrl,
    );

    return {
      payroll: {
        openRuns: payrollPending.length,
        pendingNetPay: payrollPending.reduce(
          (sum: number, item: any) => sum + item.netTotal,
          0,
        ),
        latestPeriod: payrollRuns[0]?.period ?? null,
        processedRuns: payrollRuns.filter(
          (item: any) => item.status === "PROCESSED",
        ).length,
      },
      gst: {
        openReturns: draftOrPendingReturns.length,
        draftReturns: draftReturns.filter(
          (item: any) => item.status === "DRAFT",
        ).length,
        netLiability: draftOrPendingReturns.reduce(
          (sum: number, item: any) => sum + item.netLiability,
          0,
        ),
        latestPeriod: draftReturns[0]?.period ?? null,
      },
      billing: {
        activeSubscriptions: activeSubscriptions.length,
        pastDueSubscriptions: pastDueSubscriptions.length,
        renewingSoon: renewingSoon.length,
        outstandingCollections: outstandingBillingPages.reduce(
          (sum: number, item: any) => sum + item.amount,
          0,
        ),
      },
      reports: {
        queuedRuns: queuedReportRuns.length,
        failedRuns: failedReportRuns.length,
        missingStorageRuns: reportRuns.filter(
          (item: any) => item.status === "SUCCEEDED" && !item.storageUrl,
        ).length,
        lastSuccessfulRunAt:
          latestSuccessfulRun?.completedAt ??
          latestSuccessfulRun?.createdAt ??
          null,
      },
    };
  },
  async exportReport(session: RequestSession, query: ExportBooksQueryInput) {
    const report =
      query.report === "statement"
        ? await this.getAccountStatement(session, {
            accountId: query.accountId ?? "",
            dateFrom: query.dateFrom,
            dateTo: query.dateTo,
          })
        : query.report === "pnl"
          ? await this.generatePnL(session)
          : query.report === "balance-sheet"
            ? await this.generateBalanceSheet(session)
            : query.report === "ledger-overview"
              ? await this.getLedgerOverview(session)
              : query.report === "finance-control"
                ? await this.getFinanceControlSnapshot(session)
                : await this.generateTrialBalance(session);

    if (query.format === "json") {
      return {
        format: "json",
        report: query.report,
        generatedAt: new Date().toISOString(),
        data: report,
      };
    }

    let rows: Array<Record<string, unknown>> = [];

    switch (query.report) {
      case "trial-balance":
        rows = (
          report as Awaited<
            ReturnType<typeof booksService.generateTrialBalance>
          >
        ).items.map((item) => ({
          code: item.code,
          name: item.name,
          category: item.category,
          debitBalance: item.debitBalance,
          creditBalance: item.creditBalance,
        }));
        break;
      case "pnl": {
        const pnl = report as Awaited<
          ReturnType<typeof booksService.generatePnL>
        >;
        rows = [
          ...pnl.revenue.map((item) => ({
            section: "REVENUE",
            code: item.code,
            name: item.name,
            amount: item.amount,
          })),
          ...pnl.expenses.map((item) => ({
            section: "EXPENSE",
            code: item.code,
            name: item.name,
            amount: item.amount,
          })),
        ];
        break;
      }
      case "balance-sheet": {
        const balanceSheet = report as Awaited<
          ReturnType<typeof booksService.generateBalanceSheet>
        >;
        rows = [
          ...balanceSheet.assets.map((item) => ({
            section: "ASSET",
            code: item.code,
            name: item.name,
            amount: item.amount,
          })),
          ...balanceSheet.liabilities.map((item) => ({
            section: "LIABILITY",
            code: item.code,
            name: item.name,
            amount: item.amount,
          })),
          ...balanceSheet.equity.map((item) => ({
            section: "EQUITY",
            code: item.code,
            name: item.name,
            amount: item.amount,
          })),
        ];
        break;
      }
      case "ledger-overview":
        rows = (
          report as Awaited<ReturnType<typeof booksService.getLedgerOverview>>
        ).recentJournals.flatMap((journal) =>
          journal.lines.map((line) => ({
            reference: journal.reference,
            description: journal.description,
            entryDate: journal.entryDate,
            accountCode: line.accountCode,
            accountName: line.accountName,
            debit: line.debit,
            credit: line.credit,
            totalDebit: journal.debit,
            totalCredit: journal.credit,
          })),
        );
        break;
      case "finance-control": {
        const financeControl = report as Awaited<
          ReturnType<typeof booksService.getFinanceControlSnapshot>
        >;
        rows = [
          { section: "PAYROLL", ...financeControl.payroll },
          { section: "GST", ...financeControl.gst },
          { section: "BILLING", ...financeControl.billing },
          { section: "REPORTS", ...financeControl.reports },
        ];
        break;
      }
      case "statement": {
        const statement = report as Awaited<
          ReturnType<typeof booksService.getAccountStatement>
        >;
        rows = statement.items.map((item) => ({
          accountCode: statement.account.code,
          accountName: statement.account.name,
          entryDate: item.entryDate,
          description: item.description,
          reference: item.reference ?? "",
          debit: item.debit,
          credit: item.credit,
          runningBalance: item.runningBalance,
        }));
        break;
      }
    }

    return {
      format: "csv",
      report: query.report,
      generatedAt: new Date().toISOString(),
      data: toCsv(rows),
    };
  },
  async createAccount(session: RequestSession, input: CreateBookAccountInput) {
    const db = prisma;
    const existing = await db.bookAccount.findFirst({
      where: {
        tenantId: session.tenant.id,
        code: input.code,
      },
    });

    if (existing) {
      throw new Error("Book account code already exists.");
    }

    const created = await db.bookAccount.create({
      data: { tenantId: session.tenant.id, ...input },
    });
    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "books.account.create",
        entityType: "book_account",
        entityId: created.id,
      },
    });
    await atmaIngestService.addCompanyKnowledge(session, {
      sourceModule: "books",
      sourceRef: created.id,
      title: `Chart of account added: ${created.code}`,
      content: `Account ${created.name} was added under ${created.category} with type ${created.type}.`,
      tags: [
        "books",
        created.category.toLowerCase(),
        created.type.toLowerCase(),
      ],
    });
    return created;
  },
  async createClosePeriod(
    session: RequestSession,
    input: CreateBookClosePeriodInput,
  ) {
    const existing = await (prisma as any).bookClosePeriod.findFirst({
      where: {
        tenantId: session.tenant.id,
        label: input.label,
      },
    });

    if (existing) {
      throw new Error("Books close period already exists.");
    }

    const created = await (prisma as any).bookClosePeriod.create({
      data: {
        tenantId: session.tenant.id,
        label: input.label,
        startDate: new Date(input.startDate),
        endDate: new Date(input.endDate),
        notes: input.notes,
        createdBy: session.user.id,
      },
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "books.close_period.create",
        entityType: "book_close_period",
        entityId: created.id,
      },
    });

    return created;
  },
  async closePeriod(session: RequestSession, closePeriodId: string) {
    const period = await (prisma as any).bookClosePeriod.findFirst({
      where: { id: closePeriodId, tenantId: session.tenant.id },
    });

    if (!period) {
      throw new Error("Books close period not found.");
    }

    if (period.status === "CLOSED") {
      return period;
    }

    const drilldown = await this.getControlDrilldown(session);
    if (!drilldown.closeReadiness.canClose) {
      throw new Error(
        `Books period cannot close. ${drilldown.closeReadiness.blockers.join(" ")}`,
      );
    }

    const updated = await (prisma as any).bookClosePeriod.update({
      where: { id: period.id },
      data: {
        status: "CLOSED",
        closedAt: new Date(),
        closedBy: session.user.id,
      },
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "books.close_period.close",
        entityType: "book_close_period",
        entityId: updated.id,
        payload: JSON.stringify({
          blockers: drilldown.closeReadiness.blockers,
          warnings: drilldown.closeReadiness.warnings,
        }),
      },
    });

    return updated;
  },
  async createEntry(session: RequestSession, input: CreateLedgerEntryInput) {
    const db = prisma;
    const [primaryAccount, counterAccount] = await Promise.all([
      db.bookAccount.findFirst({
        where: { id: input.accountId, tenantId: session.tenant.id },
      }),
      db.bookAccount.findFirst({
        where: { id: input.counterAccountId, tenantId: session.tenant.id },
      }),
    ]);

    if (!primaryAccount || !counterAccount) {
      throw new Error("Book account not found.");
    }

    const [primaryReadiness, counterReadiness] = [
      buildAccountReadiness({ ...primaryAccount, entries: [] }),
      buildAccountReadiness({ ...counterAccount, entries: [] }),
    ];

    if (!primaryReadiness.canPostEntry) {
      throw new Error(
        primaryReadiness.blockers[0] ??
          "Primary account is not ready for posting.",
      );
    }

    if (!counterReadiness.canPostEntry) {
      throw new Error(
        counterReadiness.blockers[0] ??
          "Counter account is not ready for posting.",
      );
    }

    const entryDate = input.entryDate ? new Date(input.entryDate) : new Date();
    const latestClosedPeriod = await (prisma as any).bookClosePeriod.findFirst({
      where: {
        tenantId: session.tenant.id,
        status: "CLOSED",
      },
      orderBy: { endDate: "desc" },
    });

    if (isBooksDateLocked(entryDate, latestClosedPeriod?.endDate)) {
      throw new Error(
        `Books period is closed through ${new Date(latestClosedPeriod!.endDate).toISOString().slice(0, 10)}.`,
      );
    }

    const created = await prisma.$transaction(async (tx) => {
      const primaryEntry = await tx.ledgerEntry.create({
        data: {
          tenantId: session.tenant.id,
          accountId: input.accountId,
          description: input.description,
          entryDate,
          debit: input.debit,
          credit: input.credit,
          reference: input.reference,
        },
      });

      await tx.ledgerEntry.create({
        data: {
          tenantId: session.tenant.id,
          accountId: input.counterAccountId,
          description: input.description,
          entryDate,
          debit: input.credit,
          credit: input.debit,
          reference: input.reference,
        },
      });

      await tx.bookAccount.update({
        where: { id: input.accountId },
        data: { balance: { increment: input.debit - input.credit } },
      });
      await tx.bookAccount.update({
        where: { id: input.counterAccountId },
        data: { balance: { increment: input.credit - input.debit } },
      });

      return primaryEntry;
    });
    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "books.entry.create",
        entityType: "ledger_entry",
        entityId: created.id,
      },
    });
    await atmaIngestService.addPersonalMemory(session, {
      source: "DOC",
      title: "Balanced journal posted",
      content: `Journal entry posted on ${new Date(created.entryDate).toISOString()} between ${primaryAccount.name} and ${counterAccount.name} with debit ${created.debit} and credit ${created.credit}. Description: ${created.description}`,
      tags: ["books", "ledger"],
    });
    return created;
  },
  async reopenPeriod(session: RequestSession, closePeriodId: string) {
    const period = await (prisma as any).bookClosePeriod.findFirst({
      where: { id: closePeriodId, tenantId: session.tenant.id },
    });

    if (!period) {
      throw new Error("Books close period not found.");
    }

    if (period.status !== "CLOSED") {
      return period;
    }

    const updated = await (prisma as any).bookClosePeriod.update({
      where: { id: period.id },
      data: {
        status: "OPEN",
        closedAt: null,
        closedBy: null,
      },
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "books.close_period.reopen",
        entityType: "book_close_period",
        entityId: updated.id,
      },
    });

    return updated;
  },
  async getReconciliationDetail(
    session: RequestSession,
    query?: import("./books.schema").BookReconcileInput,
  ) {
    const db = prisma;
    const where: Record<string, unknown> = { tenantId: session.tenant.id };
    if (query?.accountId) {
      where.id = query.accountId;
    }

    const accounts = await db.bookAccount.findMany({ where });
    const accountIds = accounts.map((a: any) => a.id);

    const dateFilter: Record<string, unknown> = {};
    if (query?.dateFrom || query?.dateTo) {
      dateFilter.entryDate = {
        ...(query.dateFrom ? { gte: new Date(query.dateFrom) } : {}),
        ...(query.dateTo ? { lte: new Date(query.dateTo) } : {}),
      };
    }

    const [entries, invoices, bankLines] = await Promise.all([
      db.ledgerEntry.findMany({
        where: {
          tenantId: session.tenant.id,
          accountId: { in: accountIds },
          ...dateFilter,
        },
        include: { account: true },
        orderBy: [{ entryDate: "desc" }, { createdAt: "desc" }],
        take: 200,
      }),
      db.invoice.findMany({
        where: { tenantId: session.tenant.id, status: { not: "VOID" } },
        orderBy: { issuedAt: "desc" },
        take: 50,
      }),
      db.bankStatementLine.findMany({
        where: { tenantId: session.tenant.id, status: "UNMATCHED" },
        orderBy: { txnDate: "desc" },
        take: 50,
      }),
    ]);

    const entriesByReference = new Map<string, any>();
    for (const entry of entries as any[]) {
      const ref = entry.reference ?? `entry-${entry.id}`;
      entriesByReference.set(ref, entry);
    }

    const reconciled = [];
    const unreconciled = [];

    for (const invoice of invoices as any[]) {
      if (entriesByReference.has(invoice.invoiceNumber)) {
        reconciled.push({
          type: "INVOICE",
          id: invoice.id,
          reference: invoice.invoiceNumber,
          amount: invoice.totalAmount,
          status: "RECONCILED",
          matchedAt: entriesByReference.get(invoice.invoiceNumber)!.entryDate,
        });
      } else {
        unreconciled.push({
          type: "INVOICE",
          id: invoice.id,
          reference: invoice.invoiceNumber,
          amount: invoice.totalAmount,
          status: "UNRECONCILED",
        });
      }
    }

    for (const line of bankLines as any[]) {
      unreconciled.push({
        type: "BANK_STATEMENT_LINE",
        id: line.id,
        reference: line.reference ?? `line-${line.id}`,
        amount: line.amount,
        status: "UNRECONCILED",
      });
    }

    return {
      period:
        query?.dateFrom && query?.dateTo
          ? `${query.dateFrom} to ${query.dateTo}`
          : "All time",
      reconciledCount: reconciled.length,
      unreconciledCount: unreconciled.length,
      reconciled,
      unreconciled: unreconciled.slice(0, 50),
    };
  },
};
