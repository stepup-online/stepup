"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useLocale } from "../../../components/locale-provider";
import { SiteFrame } from "../../../components/site-frame";
import { apiBase, authorizedRequest } from "../../../lib/auth/api";
import { getAuthToken } from "../../../lib/auth/storage";

type BankAccount = {
  id: string;
  name: string;
  bankName: string;
  accountNumberMasked: string;
  currency: string;
  openingBalance: number;
  currentBalance: number;
};

type BankStatementLine = {
  id: string;
  txnDate: string;
  narration: string;
  amount: number;
  direction: string;
  reference: string | null;
  status: string;
  exceptionCategory?: string | null;
  varianceAmount?: number;
  autoMatchConfidence?: number;
  reviewDueAt?: string | null;
  matchedEntityType: string | null;
  matchedEntityId: string | null;
  matchedNotes: string | null;
};

type BankImport = {
  id: string;
  periodLabel: string;
  status: string;
  openingBalance: number;
  closingBalance: number;
  matchedLines: number;
  unmatchedLines: number;
  bankAccount: BankAccount;
  lines: BankStatementLine[];
};

type BankReconSummary = {
  totalAccounts: number;
  totalImports: number;
  totalTransactions: number;
  matchedTransactions: number;
  unmatchedTransactions: number;
  reviewTransactions: number;
  ignoredTransactions: number;
  booksLinkedTransactions: number;
  invoiceLinkedTransactions: number;
  purchaseBillLinkedTransactions: number;
  purchaseLinkedTransactions: number;
  unmatchedAmount: number;
  latestImportAt: string | null;
};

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

type BankReconOpsQueue = {
  items: BankReconOpsItem[];
  total: number;
  critical: number;
  high: number;
  medium: number;
};

type BankReconAccountingSummary = {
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

type BankReconExceptionDrilldown = {
  total: number;
  reviewDue: number;
  missingReference: number;
  amountVariance: number;
  lowConfidence: number;
  items: Array<{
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
  }>;
};

export default function WorkspaceBankReconPage() {
  const { t } = useLocale();
  const [accounts, setAccounts] = useState<BankAccount[]>([]);
  const [imports, setImports] = useState<BankImport[]>([]);
  const [summary, setSummary] = useState<BankReconSummary | null>(null);
  const [opsQueue, setOpsQueue] = useState<BankReconOpsQueue | null>(null);
  const [exceptions, setExceptions] = useState<BankReconExceptionDrilldown | null>(null);
  const [readiness, setReadiness] = useState<BankReconReadiness | null>(null);
  const [accountingSummary, setAccountingSummary] = useState<BankReconAccountingSummary | null>(null);
  const [activeImportId, setActiveImportId] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const activeImport = imports.find((item) => item.id === activeImportId) ?? imports[0] ?? null;
  const unresolvedLines = imports.flatMap((item) => item.lines.filter((line) => line.status !== "MATCHED"));

  async function loadBankRecon() {
    const token = getAuthToken();
    if (!token) return;

    setLoading(true);

    const [accountsResult, importsResult, summaryResult, opsResult, exceptionsResult] = await Promise.all([
      authorizedRequest<BankAccount[]>("/api/v1/bank-recon/accounts", token),
      authorizedRequest<BankImport[]>("/api/v1/bank-recon/imports", token),
      authorizedRequest<BankReconSummary>("/api/v1/bank-recon/summary", token),
      authorizedRequest<BankReconOpsQueue>("/api/v1/bank-recon/ops-queue", token),
      authorizedRequest<BankReconExceptionDrilldown>("/api/v1/bank-recon/exception-drilldown", token)
    ]);

    setAccounts(accountsResult);
    setImports(importsResult);
    setSummary(summaryResult);
    setOpsQueue(opsResult);
    setExceptions(exceptionsResult);

    if (!activeImportId && importsResult[0]?.id) {
      setActiveImportId(importsResult[0].id);
    }

    setLoading(false);
  }

  useEffect(() => {
    void loadBankRecon();
  }, []);

  useEffect(() => {
    const token = getAuthToken();
    if (!token || !activeImportId) {
      setReadiness(null);
      setAccountingSummary(null);
      return;
    }

    void Promise.all([
      authorizedRequest<BankReconReadiness>(`/api/v1/bank-recon/imports/${activeImportId}/readiness`, token).catch(() => null),
      authorizedRequest<BankReconAccountingSummary>(`/api/v1/bank-recon/imports/${activeImportId}/accounting-summary`, token).catch(() => null)
    ]).then(([readinessResponse, accountingResponse]) => {
      setReadiness(readinessResponse);
      setAccountingSummary(accountingResponse);
    });
  }, [activeImportId, imports]);

  useEffect(() => {
    const token = getAuthToken();
    if (!token) {
      return;
    }

    const stream = new EventSource(
      `${apiBase}/api/v1/realtime/events?token=${encodeURIComponent(token)}&topics=bank-recon`
    );

    const refresh = () => {
      void loadBankRecon();
    };

    stream.addEventListener("bank-recon", refresh as EventListener);
    stream.addEventListener("ready", () => undefined);
    stream.onerror = () => {
      stream.close();
    };

    return () => {
      stream.removeEventListener("bank-recon", refresh as EventListener);
      stream.close();
    };
  }, []);

  async function handleCreateAccount(formData: FormData) {
    const token = getAuthToken();
    if (!token) return;

    setMessage("Creating bank account...");

    try {
      await authorizedRequest("/api/v1/bank-recon/accounts", token, {
        method: "POST",
        body: JSON.stringify({
          name: String(formData.get("name") ?? "").trim(),
          bankName: String(formData.get("bankName") ?? "").trim(),
          accountNumberMasked: String(formData.get("accountNumberMasked") ?? "").trim(),
          currency: String(formData.get("currency") ?? "").trim() || "INR",
          openingBalance: Number(formData.get("openingBalance") ?? 0)
        })
      });
      setMessage("Bank account created.");
      await loadBankRecon();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Unable to create bank account.");
    }
  }

  async function handleCreateImport(formData: FormData) {
    const token = getAuthToken();
    if (!token) return;

    setMessage("Importing bank statement...");

    try {
      await authorizedRequest("/api/v1/bank-recon/imports", token, {
        method: "POST",
        body: JSON.stringify({
          bankAccountId: String(formData.get("bankAccountId") ?? "").trim(),
          periodLabel: String(formData.get("periodLabel") ?? "").trim(),
          openingBalance: Number(formData.get("openingBalance") ?? 0),
          closingBalance: Number(formData.get("closingBalance") ?? 0),
          lines: [
            {
              txnDate: String(formData.get("txnDate") ?? "").trim(),
              narration: String(formData.get("narration") ?? "").trim(),
              amount: Number(formData.get("amount") ?? 0),
              direction: String(formData.get("direction") ?? "CREDIT"),
              reference: String(formData.get("reference") ?? "").trim() || undefined
            }
          ]
        })
      });
      setMessage("Statement import created.");
      await loadBankRecon();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Unable to import bank statement.");
    }
  }

  async function handleMatchLine(lineId: string, formData: FormData) {
    const token = getAuthToken();
    if (!token) return;

    setMessage("Matching bank transaction...");

    try {
      await authorizedRequest(`/api/v1/bank-recon/lines/${lineId}/match`, token, {
        method: "POST",
        body: JSON.stringify({
          entityType: String(formData.get("entityType") ?? "").trim(),
          entityId: String(formData.get("entityId") ?? "").trim(),
          notes: String(formData.get("notes") ?? "").trim() || undefined
        })
      });
      setMessage("Bank transaction matched.");
      await loadBankRecon();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Unable to match transaction.");
    }
  }

  async function handleAutoMatchImport(importId: string) {
    const token = getAuthToken();
    if (!token) return;

    setMessage("Running auto-match rules...");

    try {
      const result = await authorizedRequest<{ matchedCount: number; remainingUnmatched: number }>(
        `/api/v1/bank-recon/imports/${importId}/auto-match`,
        token,
        { method: "POST" }
      );
      setMessage(`Auto-matched ${result.matchedCount} lines. ${result.remainingUnmatched} still need review.`);
      await loadBankRecon();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Unable to auto-match import.");
    }
  }

  async function handleLineStatus(lineId: string, status: "OPEN" | "REVIEW" | "IGNORED", notes?: string) {
    const token = getAuthToken();
    if (!token) return;

    setMessage("Updating exception state...");

    try {
      await authorizedRequest(`/api/v1/bank-recon/lines/${lineId}/status`, token, {
        method: "PUT",
        body: JSON.stringify({
          status,
          notes
        })
      });
      setMessage(`Line marked ${status}.`);
      await loadBankRecon();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Unable to update line status.");
    }
  }

  async function handleExport(format: "csv" | "json") {
    const token = getAuthToken();
    if (!token) return;

    const params = new URLSearchParams({ format });
    if (activeImport?.id) {
      params.set("importId", activeImport.id);
    }

    const response = await fetch(`${apiBase}/api/v1/bank-recon/export?${params.toString()}`, {
      headers: {
        Authorization: `Bearer ${token}`
      }
    });

    if (!response.ok) {
      const body = await response.json().catch(() => ({}));
      setMessage(body.message ?? "Unable to export bank reconciliation data.");
      return;
    }

    const blob = await response.blob();
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `stepup-bank-recon.${format}`;
    anchor.click();
    URL.revokeObjectURL(url);
    setMessage(`Bank reconciliation exported as ${format.toUpperCase()}.`);
  }

  async function handleReviewSweep() {
    const token = getAuthToken();
    if (!token) return;
    setMessage("Running reconciliation review sweep...");
    try {
      const result = await authorizedRequest<{ processed: number; reviewCount: number }>(
        "/api/v1/bank-recon/review-sweep",
        token,
        {
          method: "POST",
          body: JSON.stringify({ reviewCadenceDays: 3 })
        }
      );
      setMessage(`Review sweep processed ${result.processed} lines and queued ${result.reviewCount} for review.`);
      await loadBankRecon();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Unable to run review sweep.");
    }
  }

  return (
    <SiteFrame>
      <section className="page-hero compact-hero">
        <div className="page-copy">
          <div className="eyebrow">{t("bank_recon.eyebrow")}</div>
          <h1>{t("bank_recon.hero_title")}</h1>
          <p>{t("bank_recon.hero_body")}</p>
          <div className="hero-actions">
            <Link className="button button-primary" href="/workspace/books">{t("bank_recon.open_books")}</Link>
            <Link className="button button-secondary" href="/workspace/invoicing">{t("bank_recon.open_invoicing")}</Link>
            <Link className="button button-secondary" href="/workspace/purchase">{t("bank_recon.open_purchase")}</Link>
          </div>
        </div>
        <div className="page-visual page-image-card">
          <Image
            src="/assets/generated/Premium_accounting_and_finance_software_visual_for_85cc2f23ee.jpeg"
            alt="StepUp Bank Reconciliation"
            width={960}
            height={720}
          />
        </div>
      </section>

      <section className="section workspace-grid">
        <article className="panel auth-card">
          <div className="eyebrow">{t("bank_recon.summary")}</div>
          <h2>{t("bank_recon.snapshot")}</h2>
          <div className="workspace-metrics">
            <div><strong>{t("bank_recon.accounts")}</strong><p>{summary?.totalAccounts ?? 0}</p></div>
            <div><strong>{t("bank_recon.imports")}</strong><p>{summary?.totalImports ?? 0}</p></div>
            <div><strong>{t("bank_recon.transactions")}</strong><p>{summary?.totalTransactions ?? 0}</p></div>
            <div><strong>{t("bank_recon.matched")}</strong><p>{summary?.matchedTransactions ?? 0}</p></div>
            <div><strong>{t("bank_recon.unmatched")}</strong><p>{summary?.unmatchedTransactions ?? 0}</p></div>
            <div><strong>Review</strong><p>{summary?.reviewTransactions ?? 0}</p></div>
            <div><strong>Ignored</strong><p>{summary?.ignoredTransactions ?? 0}</p></div>
            <div><strong>Invoice links</strong><p>{summary?.invoiceLinkedTransactions ?? 0}</p></div>
            <div><strong>Bill links</strong><p>{summary?.purchaseBillLinkedTransactions ?? 0}</p></div>
            <div><strong>PO links</strong><p>{summary?.purchaseLinkedTransactions ?? 0}</p></div>
            <div><strong>Books links</strong><p>{summary?.booksLinkedTransactions ?? 0}</p></div>
            <div><strong>{t("bank_recon.open_amount")}</strong><p>{summary?.unmatchedAmount ?? 0}</p></div>
            <div><strong>Review due</strong><p>{exceptions?.reviewDue ?? 0}</p></div>
          </div>
          <div className="stack-list">
            <div className="stack-item">
              <strong>Exception queue</strong>
              <p>{unresolvedLines.length} transactions still need review or matching.</p>
            </div>
            <div className="stack-item">
              <strong>Ops queue</strong>
              <p>{opsQueue?.critical ?? 0} critical and {opsQueue?.high ?? 0} high-priority reconciliation issues.</p>
            </div>
            <div className="stack-item">
              <strong>Next depth</strong>
              <p>Exception categories, low-confidence review, and review scheduling are now visible from the control loop.</p>
            </div>
          </div>
          <div className="hero-actions">
            <button className="button button-secondary" type="button" onClick={() => void handleReviewSweep()}>
              Run review sweep
            </button>
          </div>
        </article>

        <article className="panel auth-card">
          <div className="eyebrow">{t("bank_recon.bank_accounts")}</div>
          <h2>{t("bank_recon.create_account")}</h2>
          <form className="auth-form workspace-form" action={(fd) => void handleCreateAccount(fd)}>
            <label className="field"><span>{t("bank_recon.account_name")}</span><input name="name" placeholder="HDFC Current Account" required /></label>
            <label className="field"><span>{t("bank_recon.bank_name")}</span><input name="bankName" placeholder="HDFC Bank" required /></label>
            <label className="field"><span>{t("bank_recon.masked_account")}</span><input name="accountNumberMasked" placeholder="XXXX1234" required /></label>
            <label className="field"><span>{t("bank_recon.currency")}</span><input name="currency" defaultValue="INR" /></label>
            <label className="field"><span>{t("bank_recon.opening_balance")}</span><input name="openingBalance" type="number" defaultValue={0} /></label>
            {message ? <p className="muted">{message}</p> : null}
            <button className="button button-secondary" type="submit">{t("bank_recon.create_account_action")}</button>
          </form>
        </article>

        <article className="panel auth-card">
          <div className="eyebrow">{t("bank_recon.statement_import")}</div>
          <h2>{t("bank_recon.import_sample")}</h2>
          <form className="auth-form workspace-form" action={(fd) => void handleCreateImport(fd)}>
            <label className="field">
              <span>{t("bank_recon.bank_account")}</span>
              <select name="bankAccountId" defaultValue="">
                {accounts.length
                  ? accounts.map((account) => (
                      <option key={account.id} value={account.id}>
                        {account.name} - {account.accountNumberMasked}
                      </option>
                    ))
                  : <option value="">{t("bank_recon.create_account_first")}</option>}
              </select>
            </label>
            <label className="field"><span>{t("bank_recon.period_label")}</span><input name="periodLabel" placeholder="March 2026 statement" required /></label>
            <label className="field"><span>{t("bank_recon.opening_balance")}</span><input name="openingBalance" type="number" defaultValue={0} /></label>
            <label className="field"><span>{t("bank_recon.closing_balance")}</span><input name="closingBalance" type="number" defaultValue={0} /></label>
            <label className="field"><span>{t("bank_recon.txn_date")}</span><input name="txnDate" placeholder="2026-03-19T00:00:00.000Z" required /></label>
            <label className="field"><span>{t("bank_recon.narration")}</span><input name="narration" placeholder="NEFT from customer" required /></label>
            <label className="field"><span>{t("bank_recon.amount")}</span><input name="amount" type="number" defaultValue={0} /></label>
            <label className="field">
              <span>{t("bank_recon.direction")}</span>
              <select name="direction" defaultValue="CREDIT">
                <option value="CREDIT">CREDIT</option>
                <option value="DEBIT">DEBIT</option>
              </select>
            </label>
            <label className="field"><span>{t("bank_recon.reference")}</span><input name="reference" placeholder="UTR-92818 or INV-2026-001" /></label>
            <button className="button button-primary" type="submit">{t("bank_recon.import_line")}</button>
          </form>
        </article>

        <article className="panel auth-card workspace-wide">
          <div className="eyebrow">{t("bank_recon.imports")}</div>
          <h2>{activeImport?.periodLabel ?? t("bank_recon.choose_import")}</h2>
          <div className="workspace-list">
            {imports.length ? imports.map((item) => (
              <button
                key={item.id}
                type="button"
                className={`workspace-list-item workspace-list-button${activeImport?.id === item.id ? " is-active" : ""}`}
                onClick={() => setActiveImportId(item.id)}
              >
                <div>
                  <strong>{item.periodLabel} - {item.bankAccount.name}</strong>
                  <p>{item.bankAccount.bankName} | Matched {item.matchedLines} | Unmatched {item.unmatchedLines}</p>
                </div>
                <span>{item.status}</span>
              </button>
            )) : <p className="muted">{loading ? t("bank_recon.loading_imports") : t("bank_recon.no_imports")}</p>}
          </div>
          {activeImport ? (
            <div className="workspace-list">
              {readiness ? (
                <div className="workspace-list-item">
                  <div>
                    <strong>Import readiness</strong>
                    <p>{readiness.blockers.length ? readiness.blockers.join(" ") : "No hard blockers."}</p>
                    <p>{readiness.warnings.length ? readiness.warnings.join(" ") : "No warnings."}</p>
                    <p>{readiness.recommendedActions.length ? readiness.recommendedActions.join(" ") : "No extra action suggested."}</p>
                  </div>
                  <span>{readiness.canAutoMatch ? "Auto-match ready" : "Manual review first"}</span>
                </div>
              ) : null}
              <div className="workspace-list-item">
                <div>
                  <strong>Accounting summary</strong>
                  <p>
                    {accountingSummary?.journalCount
                      ? `${accountingSummary.journalCount} settlement journals posted from ${accountingSummary.matchedLineCount} matched lines.`
                      : "No settlement journals posted for this import yet."}
                  </p>
                  <p>
                    {accountingSummary
                      ? `Invoices ${accountingSummary.sourceCounts.invoices} | Bills ${accountingSummary.sourceCounts.purchaseBills} | POs ${accountingSummary.sourceCounts.purchaseOrders} | Books ${accountingSummary.sourceCounts.booksEntries}`
                      : "Waiting for accounting summary."}
                  </p>
                </div>
                <div className="workspace-stack">
                  <span>Dr {accountingSummary?.totalDebit ?? 0}</span>
                  <span>Cr {accountingSummary?.totalCredit ?? 0}</span>
                </div>
              </div>
              <div className="hero-actions">
                <button className="button button-secondary" type="button" onClick={() => void handleAutoMatchImport(activeImport.id)}>
                  Auto-match this import
                </button>
                <button className="button button-secondary" type="button" onClick={() => void handleExport("csv")}>
                  Export CSV
                </button>
                <button className="button button-secondary" type="button" onClick={() => void handleExport("json")}>
                  Export JSON
                </button>
                <Link className="button button-secondary" href="/workspace/books">
                  Open Books
                </Link>
              </div>
              {accountingSummary?.journals.length ? (
                <div className="workspace-list">
                  {accountingSummary.journals.map((journal, index) => (
                    <div className="workspace-list-item" key={`${journal.reference}-${journal.entryDate}-${index}`}>
                      <div>
                        <strong>{journal.reference}</strong>
                        <p>{journal.description}</p>
                        <p>{new Date(journal.entryDate).toLocaleString()}</p>
                        <p>
                          {journal.lines
                            .map((line) => `${line.code} ${line.debit > 0 ? `Dr ${line.debit}` : `Cr ${line.credit}`}`)
                            .join(" | ")}
                        </p>
                      </div>
                      <span>Dr {journal.debit} / Cr {journal.credit}</span>
                    </div>
                  ))}
                </div>
              ) : null}
              {activeImport.lines.map((line) => (
                <div className="workspace-list-item" key={line.id}>
                  <div className="workspace-stack">
                    <div>
                      <strong>{line.direction} {line.amount}</strong>
                      <p>{line.narration}</p>
                      <p>{new Date(line.txnDate).toLocaleDateString()} | {line.reference ?? t("bank_recon.no_reference")}</p>
                      <p>{line.status}{line.matchedEntityType ? ` | ${line.matchedEntityType} ${line.matchedEntityId}` : ""}</p>
                      <p>{line.exceptionCategory ?? "UNCLASSIFIED"} | Variance {line.varianceAmount ?? 0} | Confidence {line.autoMatchConfidence ?? 0}</p>
                    </div>
                    {line.status !== "MATCHED" ? (
                      <form className="auth-form workspace-form" action={(fd) => void handleMatchLine(line.id, fd)}>
                        <label className="field">
                          <span>{t("bank_recon.match_target")}</span>
                          <select name="entityType" defaultValue="INVOICE">
                            <option value="INVOICE">Invoice</option>
                            <option value="PURCHASE_BILL">Purchase bill</option>
                            <option value="PURCHASE_ORDER">Purchase order</option>
                            <option value="BOOK_ENTRY">Books entry</option>
                          </select>
                        </label>
                        <label className="field"><span>{t("bank_recon.record_id")}</span><input name="entityId" placeholder="Paste invoice, PO, or books entry ID" required /></label>
                        <label className="field"><span>{t("bank_recon.notes")}</span><textarea name="notes" rows={2} placeholder="Matched from bank recon queue." /></label>
                        <button className="button button-secondary" type="submit">{t("bank_recon.match_transaction")}</button>
                      </form>
                    ) : (
                      <p className="muted">{line.matchedNotes ?? t("bank_recon.matched_cleared")}</p>
                    )}
                    <div className="hero-actions">
                      <button className="button button-secondary" type="button" onClick={() => void handleLineStatus(line.id, "REVIEW", "Needs manual exception review.")}>
                        Mark review
                      </button>
                      <button className="button button-secondary" type="button" onClick={() => void handleLineStatus(line.id, "IGNORED", "Ignored during reconciliation review.")}>
                        Ignore
                      </button>
                      <button className="button button-secondary" type="button" onClick={() => void handleLineStatus(line.id, "OPEN", "Reopened for matching.")}>
                        Re-open
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ) : null}
        </article>

        <article className="panel auth-card workspace-wide">
          <div className="eyebrow">Ops queue</div>
          <h2>Bank reconciliation control queue</h2>
          <div className="workspace-list">
            {opsQueue?.items.length ? opsQueue.items.map((item) => (
              <div className="workspace-list-item" key={`ops-${item.id}`}>
                <div>
                  <strong>{item.periodLabel}</strong>
                  <p>{item.accountName}</p>
                  <p>{item.reasons.join(" ")}</p>
                </div>
                <div className="workspace-stack">
                  <span>{item.priority}</span>
                  <span>{item.unresolvedCount} unresolved</span>
                  <button className="button button-secondary" type="button" onClick={() => setActiveImportId(item.id)}>Focus import</button>
                </div>
              </div>
            )) : <p className="muted">No reconciliation ops issues right now.</p>}
          </div>
        </article>

        <article className="panel auth-card workspace-wide">
          <div className="eyebrow">Exceptions</div>
          <h2>Exception review drilldown</h2>
          <div className="workspace-list">
            <div className="workspace-list-item">
              <div>
                <strong>Exception control</strong>
                <p>Missing references, low-confidence matches, and amount variances needing review.</p>
              </div>
              <span>{exceptions?.total ?? 0}</span>
            </div>
            {exceptions?.items.length ? exceptions.items.map((item) => (
              <div className="workspace-list-item" key={`exception-${item.id}`}>
                <div>
                  <strong>{item.periodLabel} - {item.accountName}</strong>
                  <p>{item.direction} {item.amount} | {item.exceptionCategory} | Confidence {item.autoMatchConfidence}</p>
                  <p>{item.narration}</p>
                  <p>{item.reasons.join(" ")}</p>
                </div>
                <div className="workspace-stack">
                  <span>{item.reviewDueAt ? new Date(item.reviewDueAt).toLocaleDateString() : "No due date"}</span>
                  <button className="button button-secondary" type="button" onClick={() => setActiveImportId(item.importId)}>Focus import</button>
                </div>
              </div>
            )) : <p className="muted">No reconciliation exceptions right now.</p>}
          </div>
        </article>
      </section>
    </SiteFrame>
  );
}
