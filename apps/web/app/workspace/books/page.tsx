"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useLocale } from "../../../components/locale-provider";
import { SiteFrame } from "../../../components/site-frame";
import { authorizedRequest } from "../../../lib/auth/api";
import { getAuthToken } from "../../../lib/auth/storage";

type BookAccount = { id: string; code: string; name: string; type: string; category: string; balance: number; entries: Array<{ id: string; description: string; debit: number; credit: number }> };
type Summary = { totalAccounts: number; totalAssets: number; totalLiabilities: number; netPosition: number };
type TrialBalance = {
  items: Array<{ id: string; code: string; name: string; category: string; debitBalance: number; creditBalance: number }>;
  totals: { debit: number; credit: number };
};
type ProfitAndLoss = {
  revenue: Array<{ code: string; name: string; amount: number }>;
  expenses: Array<{ code: string; name: string; amount: number }>;
  totals: { revenue: number; expenses: number; profitBeforeTax: number };
};
type BalanceSheet = {
  assets: Array<{ code: string; name: string; amount: number }>;
  liabilities: Array<{ code: string; name: string; amount: number }>;
  equity: Array<{ code: string; name: string; amount: number }>;
  totals: { assets: number; liabilities: number; equity: number };
};
type AccountStatement = {
  account: { id: string; code: string; name: string; type: string; category: string; currentBalance: number };
  items: Array<{ id: string; entryDate: string; description: string; reference?: string | null; debit: number; credit: number; runningBalance: number }>;
  totals: { debit: number; credit: number; closingBalance: number };
};
type ReconciliationSnapshot = {
  openReceivables: number;
  openInvoiceCount: number;
  assetAccounts: number;
  cashPosition: number;
  overdueReceivables: number;
};
type LedgerOverview = {
  recentJournals: Array<{
    reference: string;
    description: string;
    entryDate: string;
    debit: number;
    credit: number;
    lines: Array<{ accountCode: string; accountName: string; debit: number; credit: number }>;
  }>;
  topAccounts: Array<{ id: string; code: string; name: string; category: string; balance: number }>;
  totals: { entries: number; debits: number; credits: number };
};
type FinanceControlSnapshot = {
  payroll: {
    openRuns: number;
    pendingNetPay: number;
    latestPeriod: string | null;
    processedRuns: number;
  };
  gst: {
    openReturns: number;
    draftReturns: number;
    netLiability: number;
    latestPeriod: string | null;
  };
  billing: {
    activeSubscriptions: number;
    pastDueSubscriptions: number;
    renewingSoon: number;
    outstandingCollections: number;
  };
  reports: {
    queuedRuns: number;
    failedRuns: number;
    missingStorageRuns: number;
    lastSuccessfulRunAt: string | null;
  };
};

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

type BookOpsQueue = {
  items: BookOpsItem[];
  total: number;
  critical: number;
  high: number;
  medium: number;
};

type BooksExportResponse = {
  format: "csv" | "json";
  report: "trial-balance" | "pnl" | "balance-sheet" | "ledger-overview" | "finance-control" | "statement";
  generatedAt: string;
  data: string | Record<string, unknown>;
};

type BookClosePeriod = {
  id: string;
  label: string;
  startDate: string;
  endDate: string;
  status: string;
  notes?: string | null;
  closedAt?: string | null;
  closedBy?: string | null;
};

type BooksControlDrilldown = {
  closePeriods: BookClosePeriod[];
  closeReadiness: {
    blockers: string[];
    warnings: string[];
    canClose: boolean;
  };
  reconciliation: {
    unmatchedBankLines: number;
    latestUnmatched: Array<{
      id: string;
      txnDate: string;
      narration: string;
      amount: number;
      reference: string | null;
    }>;
    overdueReceivables: number;
    latestOverdueInvoices: Array<{
      id: string;
      invoiceNumber: string;
      customerName: string;
      totalAmount: number;
      dueDate: string | null;
    }>;
  };
  controls: {
    criticalOpsItems: number;
    highOpsItems: number;
    failedReports: number;
    latestFailedReportAt: string | null;
  };
};

function downloadFile(filename: string, content: string, type: string) {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

export default function WorkspaceBooksPage() {
  const { t } = useLocale();
  const [accounts, setAccounts] = useState<BookAccount[]>([]);
  const [summary, setSummary] = useState<Summary | null>(null);
  const [trialBalance, setTrialBalance] = useState<TrialBalance | null>(null);
  const [profitAndLoss, setProfitAndLoss] = useState<ProfitAndLoss | null>(null);
  const [balanceSheet, setBalanceSheet] = useState<BalanceSheet | null>(null);
  const [statement, setStatement] = useState<AccountStatement | null>(null);
  const [reconciliation, setReconciliation] = useState<ReconciliationSnapshot | null>(null);
  const [ledgerOverview, setLedgerOverview] = useState<LedgerOverview | null>(null);
  const [financeControl, setFinanceControl] = useState<FinanceControlSnapshot | null>(null);
  const [opsQueue, setOpsQueue] = useState<BookOpsQueue | null>(null);
  const [accountReadiness, setAccountReadiness] = useState<BookAccountReadiness | null>(null);
  const [closePeriods, setClosePeriods] = useState<BookClosePeriod[]>([]);
  const [controlDrilldown, setControlDrilldown] = useState<BooksControlDrilldown | null>(null);
  const [activeAccountId, setActiveAccountId] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [accountMessage, setAccountMessage] = useState<string | null>(null);
  const [exportMessage, setExportMessage] = useState<string | null>(null);

  async function loadBooks() {
    const token = getAuthToken();
    if (!token) return;
    const [accountsResult, summaryResult, trialBalanceResult, profitAndLossResult, balanceSheetResult, ledgerOverviewResult, financeControlResult, opsResult, closePeriodsResult, controlResult] = await Promise.all([
      authorizedRequest<BookAccount[]>("/api/v1/books/accounts", token),
      authorizedRequest<Summary>("/api/v1/books/summary", token),
      authorizedRequest<TrialBalance>("/api/v1/books/trial-balance", token),
      authorizedRequest<ProfitAndLoss>("/api/v1/books/pnl", token),
      authorizedRequest<BalanceSheet>("/api/v1/books/balance-sheet", token),
      authorizedRequest<LedgerOverview>("/api/v1/books/ledger-overview", token),
      authorizedRequest<FinanceControlSnapshot>("/api/v1/books/finance-control", token),
      authorizedRequest<BookOpsQueue>("/api/v1/books/ops-queue", token),
      authorizedRequest<BookClosePeriod[]>("/api/v1/books/close-periods", token),
      authorizedRequest<BooksControlDrilldown>("/api/v1/books/control-drilldown", token)
    ]);
    setAccounts(accountsResult);
    setSummary(summaryResult);
    setTrialBalance(trialBalanceResult);
    setProfitAndLoss(profitAndLossResult);
    setBalanceSheet(balanceSheetResult);
    setLedgerOverview(ledgerOverviewResult);
    setFinanceControl(financeControlResult);
    setOpsQueue(opsResult);
    setClosePeriods(closePeriodsResult);
    setControlDrilldown(controlResult);
    const nextAccountId = activeAccountId || accountsResult[0]?.id || "";
    setActiveAccountId(nextAccountId);
    if (nextAccountId) {
      const [statementResult, reconciliationResult] = await Promise.all([
        authorizedRequest<AccountStatement>(
          `/api/v1/books/statement?accountId=${nextAccountId}${dateFrom ? `&dateFrom=${encodeURIComponent(dateFrom)}` : ""}${dateTo ? `&dateTo=${encodeURIComponent(dateTo)}` : ""}`,
          token
        ),
        authorizedRequest<ReconciliationSnapshot>("/api/v1/books/reconciliation-snapshot", token)
      ]);
      setStatement(statementResult);
      setReconciliation(reconciliationResult);
    } else {
      setStatement(null);
      setReconciliation(null);
    }
  }
  useEffect(() => { void loadBooks(); }, []);

  useEffect(() => {
    const token = getAuthToken();
    if (!token || !activeAccountId) {
      setAccountReadiness(null);
      return;
    }
    void authorizedRequest<BookAccountReadiness>(`/api/v1/books/accounts/${activeAccountId}/readiness`, token)
      .then(setAccountReadiness)
      .catch(() => setAccountReadiness(null));
  }, [activeAccountId, accounts]);

  async function createAccount(fd: FormData) {
    const token = getAuthToken();
    if (!token) return;
    setAccountMessage("Creating account...");
    try {
      await authorizedRequest("/api/v1/books/accounts", token, { method: "POST", body: JSON.stringify({ code: String(fd.get("code") ?? ""), name: String(fd.get("name") ?? ""), type: String(fd.get("type") ?? ""), category: String(fd.get("category") ?? "") }) });
      setAccountMessage("Book account created.");
      await loadBooks();
    } catch (error) {
      setAccountMessage(error instanceof Error ? error.message : "Unable to create book account.");
    }
  }
  async function createEntry(fd: FormData) {
    const token = getAuthToken();
    const accountId = String(fd.get("accountId") ?? "");
    const counterAccountId = String(fd.get("counterAccountId") ?? "");
    if (!token || !accountId || !counterAccountId) return;
    await authorizedRequest("/api/v1/books/entries", token, { method: "POST", body: JSON.stringify({ accountId, counterAccountId, description: String(fd.get("description") ?? ""), debit: Number(fd.get("debit") ?? 0), credit: Number(fd.get("credit") ?? 0), reference: String(fd.get("reference") ?? "") || undefined }) });
    await loadBooks();
  }
  async function createClosePeriod(fd: FormData) {
    const token = getAuthToken();
    if (!token) return;
    setAccountMessage("Creating close period...");
    try {
      await authorizedRequest("/api/v1/books/close-periods", token, {
        method: "POST",
        body: JSON.stringify({
          label: String(fd.get("label") ?? ""),
          startDate: new Date(String(fd.get("startDate") ?? "")).toISOString(),
          endDate: new Date(String(fd.get("endDate") ?? "")).toISOString(),
          notes: String(fd.get("notes") ?? "").trim() || undefined
        })
      });
      setAccountMessage("Books close period created.");
      await loadBooks();
    } catch (error) {
      setAccountMessage(error instanceof Error ? error.message : "Unable to create books close period.");
    }
  }
  async function closePeriod(periodId: string) {
    const token = getAuthToken();
    if (!token) return;
    setAccountMessage("Closing books period...");
    try {
      await authorizedRequest(`/api/v1/books/close-periods/${periodId}/close`, token, { method: "POST" });
      setAccountMessage("Books period closed.");
      await loadBooks();
    } catch (error) {
      setAccountMessage(error instanceof Error ? error.message : "Unable to close books period.");
    }
  }
  async function loadStatement(accountId: string) {
    const token = getAuthToken();
    if (!token || !accountId) return;
    const result = await authorizedRequest<AccountStatement>(
      `/api/v1/books/statement?accountId=${accountId}${dateFrom ? `&dateFrom=${encodeURIComponent(dateFrom)}` : ""}${dateTo ? `&dateTo=${encodeURIComponent(dateTo)}` : ""}`,
      token
    );
    setStatement(result);
    setActiveAccountId(accountId);
  }

  async function exportBooksReport(
    report: BooksExportResponse["report"],
    format: BooksExportResponse["format"]
  ) {
    const token = getAuthToken();
    if (!token) return;
    if (report === "statement" && !activeAccountId) {
      setExportMessage("Select an account before exporting a statement.");
      return;
    }

    setExportMessage(`Exporting ${report} as ${format.toUpperCase()}...`);

    try {
      const params = new URLSearchParams({ report, format });
      if (report === "statement" && activeAccountId) {
        params.set("accountId", activeAccountId);
        if (dateFrom) params.set("dateFrom", new Date(dateFrom).toISOString());
        if (dateTo) params.set("dateTo", new Date(dateTo).toISOString());
      }
      const response = await authorizedRequest<BooksExportResponse>(`/api/v1/books/export?${params.toString()}`, token);
      const content =
        format === "json" ? JSON.stringify(response.data, null, 2) : String(response.data ?? "");
      downloadFile(
        `books-${report}-${new Date(response.generatedAt).toISOString().slice(0, 10)}.${format}`,
        content,
        format === "json" ? "application/json;charset=utf-8" : "text/csv;charset=utf-8"
      );
      setExportMessage(`Exported ${report} as ${format.toUpperCase()}.`);
    } catch (error) {
      setExportMessage(error instanceof Error ? error.message : "Unable to export books report.");
    }
  }

  return (
    <SiteFrame>
      <section className="page-hero compact-hero"><div className="page-copy"><div className="eyebrow">{t("books.eyebrow")}</div><h1>{t("books.hero_title")}</h1><p>{t("books.hero_body")}</p><div className="hero-actions"><Link className="button button-primary" href="/workspace">{t("books.workspace")}</Link><Link className="button button-secondary" href="/workspace/gst">{t("books.open_gst")}</Link></div></div><div className="page-visual page-image-card"><Image src="/assets/generated/Luxury_enterprise_analytics_dashboard_with_charts__981903ec4f.jpeg" alt="StepUp Books" width={960} height={720} /></div></section>
      <section className="section workspace-grid">
        <article className="panel auth-card"><div className="eyebrow">{t("books.summary")}</div><h2>{t("books.snapshot")}</h2><div className="workspace-metrics"><div><strong>{t("books.accounts")}</strong><p>{summary?.totalAccounts ?? 0}</p></div><div><strong>{t("books.assets")}</strong><p>{summary?.totalAssets.toFixed(0) ?? "0"}</p></div><div><strong>{t("books.liabilities")}</strong><p>{summary?.totalLiabilities.toFixed(0) ?? "0"}</p></div><div><strong>{t("books.net")}</strong><p>{summary?.netPosition.toFixed(0) ?? "0"}</p></div></div><div className="workspace-list"><div className="workspace-list-item"><div><strong>Books ops queue</strong><p>Accounts needing reconciliation, first posting, or balance review.</p></div><span>{opsQueue?.critical ?? 0} / {opsQueue?.high ?? 0}</span></div></div></article>
        <article className="panel auth-card"><div className="eyebrow">{t("books.chart_of_accounts")}</div><h2>{t("books.create_account")}</h2><form className="auth-form workspace-form" action={(fd) => void createAccount(fd)}><label className="field"><span>{t("books.code")}</span><input name="code" placeholder="1001" required /></label><label className="field"><span>{t("books.name")}</span><input name="name" placeholder="Cash in Bank" required /></label><label className="field"><span>{t("books.type")}</span><input name="type" placeholder="ASSET" required /></label><label className="field"><span>{t("books.category")}</span><input name="category" placeholder="ASSET" required /></label>{accountMessage ? <p className="muted">{accountMessage}</p> : null}<button className="button button-secondary" type="submit">{t("books.create_account")}</button></form></article>
        <article className="panel auth-card"><div className="eyebrow">Close process</div><h2>Books close periods</h2><form className="auth-form workspace-form" action={(fd) => void createClosePeriod(fd)}><label className="field"><span>Label</span><input name="label" placeholder="March 2026 close" required /></label><label className="field"><span>Start</span><input name="startDate" type="date" required /></label><label className="field"><span>End</span><input name="endDate" type="date" required /></label><label className="field"><span>Notes</span><input name="notes" placeholder="Month-end financial close" /></label><button className="button button-secondary" type="submit">Create close period</button></form><div className="workspace-list">{closePeriods.length ? closePeriods.map((period) => <div key={period.id} className="workspace-list-item"><div><strong>{period.label}</strong><p>{new Date(period.startDate).toLocaleDateString()} to {new Date(period.endDate).toLocaleDateString()}</p><p>{period.status}{period.closedAt ? ` | closed ${new Date(period.closedAt).toLocaleString()}` : ""}</p></div><div className="hero-actions">{period.status !== "CLOSED" ? <button className="button button-secondary" type="button" onClick={() => void closePeriod(period.id)}>Close period</button> : <span>Closed</span>}</div></div>) : <p className="muted">No close periods yet.</p>}</div></article>
        <article className="panel auth-card workspace-wide"><div className="eyebrow">{t("books.ledger")}</div><h2>{t("books.accounts_entries")}</h2><form className="auth-form workspace-form" action={(fd) => void createEntry(fd)}><label className="field"><span>{t("books.account")}</span><select name="accountId" defaultValue="">{accounts.length ? accounts.map((account) => <option key={account.id} value={account.id}>{account.code} - {account.name}</option>) : <option value="">{t("books.no_accounts")}</option>}</select></label><label className="field"><span>Counter account</span><select name="counterAccountId" defaultValue="">{accounts.length ? accounts.map((account) => <option key={account.id} value={account.id}>{account.code} - {account.name}</option>) : <option value="">{t("books.no_accounts")}</option>}</select></label><label className="field"><span>{t("books.description")}</span><input name="description" placeholder="Client payment received" required /></label><label className="field"><span>Reference</span><input name="reference" placeholder="JV-2026-001" /></label><label className="field"><span>{t("books.debit")}</span><input name="debit" type="number" defaultValue={0} /></label><label className="field"><span>{t("books.credit")}</span><input name="credit" type="number" defaultValue={0} /></label><button className="button button-primary" type="submit">{t("books.post_entry")}</button></form><div className="workspace-list">{accounts.length ? accounts.map((account) => <div key={account.id} className="workspace-list-item"><div><strong>{account.code} - {account.name}</strong><p>{account.type} | {account.category}</p><p>{t("books.balance")}: {account.balance}</p></div><span>{account.entries.length} {t("books.entries")}</span></div>) : <p className="muted">{t("books.no_accounts_yet")}</p>}</div></article>
        <article className="panel auth-card"><div className="eyebrow">Statements</div><h2>Trial balance</h2><form className="auth-form workspace-form" action={(fd) => { setDateFrom(String(fd.get("dateFrom") ?? "").trim()); setDateTo(String(fd.get("dateTo") ?? "").trim()); if (activeAccountId) { void loadStatement(activeAccountId); } }}><label className="field"><span>Date from</span><input name="dateFrom" value={dateFrom} onChange={(event) => setDateFrom(event.target.value)} placeholder="2026-03-01T00:00:00.000Z" /></label><label className="field"><span>Date to</span><input name="dateTo" value={dateTo} onChange={(event) => setDateTo(event.target.value)} placeholder="2026-03-31T23:59:59.000Z" /></label><button className="button button-secondary" type="submit">Apply statement dates</button></form><div className="hero-actions"><button className="button button-secondary" type="button" onClick={() => void exportBooksReport("trial-balance", "csv")}>Export trial balance CSV</button><button className="button button-secondary" type="button" onClick={() => void exportBooksReport("statement", "json")}>Export statement JSON</button></div>{exportMessage ? <p className="muted">{exportMessage}</p> : null}<div className="workspace-list">{trialBalance?.items.length ? trialBalance.items.slice(0, 8).map((item) => <button key={item.id} type="button" className={`workspace-list-item workspace-list-button${activeAccountId === item.id ? " is-active" : ""}`} onClick={() => void loadStatement(item.id)}><div><strong>{item.code} - {item.name}</strong><p>{item.category}</p></div><span>Dr {item.debitBalance} | Cr {item.creditBalance}</span></button>) : <p className="muted">No statement data yet.</p>}</div><div className="workspace-list"><div className="workspace-list-item"><div><strong>Account readiness</strong><p>{accountReadiness?.blockers.length ? accountReadiness.blockers.join(" ") : "No hard blockers."}</p><p>{accountReadiness?.warnings.length ? accountReadiness.warnings.join(" ") : "No warnings."}</p><p>{accountReadiness?.recommendedActions.length ? accountReadiness.recommendedActions.join(" ") : "No additional action suggested."}</p></div><span>{accountReadiness?.canPostEntry ? "Post OK" : "Hold"}</span></div></div><div className="workspace-metrics"><div><strong>Total debit</strong><p>{trialBalance?.totals.debit ?? 0}</p></div><div><strong>Total credit</strong><p>{trialBalance?.totals.credit ?? 0}</p></div></div>{reconciliation ? <div className="workspace-metrics"><div><strong>Open receivables</strong><p>{reconciliation.openReceivables}</p></div><div><strong>Overdue receivables</strong><p>{reconciliation.overdueReceivables}</p></div><div><strong>Cash position</strong><p>{reconciliation.cashPosition}</p></div><div><strong>Asset accounts</strong><p>{reconciliation.assetAccounts}</p></div></div> : null}</article>
        <article className="panel auth-card"><div className="eyebrow">Performance</div><h2>P&amp;L, balance sheet, and journals</h2><div className="hero-actions"><button className="button button-secondary" type="button" onClick={() => void exportBooksReport("pnl", "csv")}>Export P&amp;L CSV</button><button className="button button-secondary" type="button" onClick={() => void exportBooksReport("balance-sheet", "csv")}>Export balance sheet CSV</button><button className="button button-secondary" type="button" onClick={() => void exportBooksReport("ledger-overview", "json")}>Export journals JSON</button><button className="button button-secondary" type="button" onClick={() => void exportBooksReport("finance-control", "json")}>Export control JSON</button></div><div className="workspace-metrics"><div><strong>Revenue</strong><p>{profitAndLoss?.totals.revenue ?? 0}</p></div><div><strong>Expenses</strong><p>{profitAndLoss?.totals.expenses ?? 0}</p></div><div><strong>Profit before tax</strong><p>{profitAndLoss?.totals.profitBeforeTax ?? 0}</p></div><div><strong>Assets</strong><p>{balanceSheet?.totals.assets ?? 0}</p></div><div><strong>Liabilities</strong><p>{balanceSheet?.totals.liabilities ?? 0}</p></div><div><strong>Equity</strong><p>{balanceSheet?.totals.equity ?? 0}</p></div><div><strong>Ledger entries</strong><p>{ledgerOverview?.totals.entries ?? 0}</p></div><div><strong>Journal debits</strong><p>{ledgerOverview?.totals.debits ?? 0}</p></div><div><strong>Journal credits</strong><p>{ledgerOverview?.totals.credits ?? 0}</p></div></div><div className="workspace-list">{balanceSheet?.assets.slice(0, 3).map((item) => <div key={`${item.code}-asset`} className="workspace-list-item"><div><strong>{item.name}</strong><p>{item.code}</p></div><span>Asset {item.amount}</span></div>)}</div>{statement ? <div className="workspace-list"><div className="workspace-list-item"><div><strong>{statement.account.code} - {statement.account.name}</strong><p>{statement.account.type} | {statement.account.category}</p></div><span>Closing {statement.totals.closingBalance}</span></div>{statement.items.slice(-6).reverse().map((item) => <div key={item.id} className="workspace-list-item"><div><strong>{item.description}</strong><p>{new Date(item.entryDate).toLocaleDateString()} | {item.reference ?? "No ref"}</p></div><span>Dr {item.debit} / Cr {item.credit} / Bal {item.runningBalance}</span></div>)}</div> : null}<div className="workspace-list">{ledgerOverview?.recentJournals.length ? ledgerOverview.recentJournals.map((journal) => <div key={journal.reference} className="workspace-list-item"><div><strong>{journal.reference}</strong><p>{journal.description}</p><p>{new Date(journal.entryDate).toLocaleDateString()} | {journal.lines.map((line) => `${line.accountCode} ${line.debit > 0 ? `Dr ${line.debit}` : `Cr ${line.credit}`}`).join(" | ")}</p></div><span>Dr {journal.debit} / Cr {journal.credit}</span></div>) : <p className="muted">No recent journals yet.</p>}</div></article>
        <article className="panel auth-card workspace-wide"><div className="eyebrow">Finance control tower</div><h2>Cross-module finance watchlist</h2><div className="workspace-metrics"><div><strong>Payroll open runs</strong><p>{financeControl?.payroll.openRuns ?? 0}</p></div><div><strong>Pending payroll</strong><p>{financeControl?.payroll.pendingNetPay ?? 0}</p></div><div><strong>GST open returns</strong><p>{financeControl?.gst.openReturns ?? 0}</p></div><div><strong>GST net liability</strong><p>{financeControl?.gst.netLiability ?? 0}</p></div><div><strong>Active subscriptions</strong><p>{financeControl?.billing.activeSubscriptions ?? 0}</p></div><div><strong>Past due subscriptions</strong><p>{financeControl?.billing.pastDueSubscriptions ?? 0}</p></div><div><strong>Outstanding billing collections</strong><p>{financeControl?.billing.outstandingCollections ?? 0}</p></div><div><strong>Queued reports</strong><p>{financeControl?.reports.queuedRuns ?? 0}</p></div><div><strong>Failed reports</strong><p>{financeControl?.reports.failedRuns ?? 0}</p></div></div><div className="workspace-list"><div className="workspace-list-item"><div><strong>Books ops queue</strong><p>{opsQueue?.total ?? 0} accounts currently need finance review.</p></div><span>{opsQueue?.critical ?? 0} critical</span></div>{opsQueue?.items.length ? opsQueue.items.map((item) => <div key={`ops-${item.id}`} className="workspace-list-item"><div><strong>{item.code} - {item.name}</strong><p>{item.category} | Balance {item.balance}</p><p>{item.reasons.join(" ")}</p></div><div className="hero-actions"><span>{item.priority}</span><button className="button button-secondary" type="button" onClick={() => void loadStatement(item.id)}>Focus account</button></div></div>) : <p className="muted">No books ops issues right now.</p>}<div className="workspace-list-item"><div><strong>Payroll control</strong><p>Latest period {financeControl?.payroll.latestPeriod ?? "No payroll runs yet"} | processed runs {financeControl?.payroll.processedRuns ?? 0}</p></div><Link className="button button-secondary" href="/workspace/payroll">Open Payroll</Link></div><div className="workspace-list-item"><div><strong>GST control</strong><p>Draft returns {financeControl?.gst.draftReturns ?? 0} | latest period {financeControl?.gst.latestPeriod ?? "No GST activity yet"}</p></div><Link className="button button-secondary" href="/workspace/gst">Open GST</Link></div><div className="workspace-list-item"><div><strong>Billing control</strong><p>Renewing soon {financeControl?.billing.renewingSoon ?? 0} | outstanding collections {financeControl?.billing.outstandingCollections ?? 0}</p></div><Link className="button button-secondary" href="/workspace/billing">Open Billing</Link></div><div className="workspace-list-item"><div><strong>Reports control</strong><p>Missing storage runs {financeControl?.reports.missingStorageRuns ?? 0} | last successful run {financeControl?.reports.lastSuccessfulRunAt ? new Date(financeControl.reports.lastSuccessfulRunAt).toLocaleString() : "No successful runs yet"}</p></div><Link className="button button-secondary" href="/workspace/reports">Open Reports</Link></div></div></article>
        <article className="panel auth-card workspace-wide"><div className="eyebrow">Close readiness</div><h2>Reconciliation and period-close drilldown</h2><div className="workspace-metrics"><div><strong>Can close now</strong><p>{controlDrilldown?.closeReadiness.canClose ? "Yes" : "No"}</p></div><div><strong>Unmatched bank lines</strong><p>{controlDrilldown?.reconciliation.unmatchedBankLines ?? 0}</p></div><div><strong>Overdue receivables</strong><p>{controlDrilldown?.reconciliation.overdueReceivables ?? 0}</p></div><div><strong>Critical ops items</strong><p>{controlDrilldown?.controls.criticalOpsItems ?? 0}</p></div><div><strong>Failed reports</strong><p>{controlDrilldown?.controls.failedReports ?? 0}</p></div></div><div className="workspace-list">{controlDrilldown?.closeReadiness.blockers.length ? controlDrilldown.closeReadiness.blockers.map((item) => <div key={item} className="workspace-list-item"><div><strong>Close blocker</strong><p>{item}</p></div><span>Blocker</span></div>) : <p className="muted">No close blockers right now.</p>}{controlDrilldown?.closeReadiness.warnings.length ? controlDrilldown.closeReadiness.warnings.map((item) => <div key={item} className="workspace-list-item"><div><strong>Close warning</strong><p>{item}</p></div><span>Warning</span></div>) : null}</div><div className="workspace-list">{controlDrilldown?.reconciliation.latestUnmatched.length ? controlDrilldown.reconciliation.latestUnmatched.map((line) => <div key={line.id} className="workspace-list-item"><div><strong>{line.narration}</strong><p>{new Date(line.txnDate).toLocaleDateString()} | {line.reference ?? "No ref"}</p></div><span>{line.amount}</span></div>) : <p className="muted">No unmatched bank statement lines.</p>}</div><div className="workspace-list">{controlDrilldown?.reconciliation.latestOverdueInvoices.length ? controlDrilldown.reconciliation.latestOverdueInvoices.map((invoice) => <div key={invoice.id} className="workspace-list-item"><div><strong>{invoice.invoiceNumber}</strong><p>{invoice.customerName}</p></div><span>{invoice.totalAmount}</span></div>) : <p className="muted">No overdue receivables in the current drilldown.</p>}</div></article>
      </section>
    </SiteFrame>
  );
}
