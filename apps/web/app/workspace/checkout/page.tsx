"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState, useMemo } from "react";
import { SiteFrame } from "../../../components/site-frame";
import { authorizedRequest } from "../../../lib/auth/api";
import { getAuthToken } from "../../../lib/auth/storage";

type CheckoutPage = {
  id: string;
  name: string;
  purpose: string;
  amount: number;
  currency: string;
  status: "DRAFT" | "LIVE" | "PAID" | "EXPIRED";
  receiptMode: string;
  paymentProvider: string | null;
  paymentReference: string | null;
  paymentLinkUrl: string | null;
  paymentLinkStatus: string | null;
  paymentLinkExpiresAt: string | null;
  createdAt: string;
  collectedAmount: number;
  outstandingAmount: number;
  collectionStatus: "OPEN" | "PARTIAL" | "COLLECTED";
};

type CheckoutSummary = {
  totalPages: number;
  draftPages: number;
  livePages: number;
  paidPages: number;
  expiredPages: number;
  grossAmount: number;
  collectedAmount: number;
  receiptsIssued: number;
  openCollections: number;
  outstandingAmount: number;
};

type CheckoutListMeta = {
  total: number;
  page: number;
  pageSize: number;
  pageCount: number;
};

type CheckoutReceipt = {
  id: string;
  payerName: string;
  payerEmail: string | null;
  amount: number;
  currency: string;
  status: string;
  reference: string | null;
  notes: string | null;
  createdAt: string;
};

type CheckoutExportResponse = {
  format: "csv" | "json";
  generatedAt: string;
  data: string | Record<string, unknown>;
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

type CheckoutCollectionQueueItem = {
  id: string;
  name: string;
  purpose: string;
  amount: number;
  currency: string;
  status: "DRAFT" | "LIVE" | "PAID" | "EXPIRED";
  paymentProvider?: string | null;
  paymentReference?: string | null;
  paymentLinkUrl: string | null;
  paymentLinkStatus?: string | null;
  paymentLinkExpiresAt?: string | null;
  collectedAmount: number;
  outstandingAmount: number;
  collectionStatus: "OPEN" | "PARTIAL" | "COLLECTED";
  createdAt: string;
};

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

type CheckoutOpsQueue = {
  items: CheckoutOpsItem[];
  total: number;
  critical: number;
  high: number;
  medium: number;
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

type CheckoutAccountingSummary = {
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

export default function WorkspaceCheckoutPage() {
  const [pages, setPages] = useState<CheckoutPage[]>([]);
  const [summary, setSummary] = useState<CheckoutSummary | null>(null);
  const [meta, setMeta] = useState<CheckoutListMeta | null>(null);
  const [receipts, setReceipts] = useState<CheckoutReceipt[]>([]);
  const [collectionQueue, setCollectionQueue] = useState<
    CheckoutCollectionQueueItem[]
  >([]);
  const [opsQueue, setOpsQueue] = useState<CheckoutOpsQueue | null>(null);
  const [reconciliation, setReconciliation] =
    useState<CheckoutReconciliationDrilldown | null>(null);
  const [pageReadiness, setPageReadiness] = useState<CheckoutReadiness | null>(
    null,
  );
  const [pageAccountingSummary, setPageAccountingSummary] =
    useState<CheckoutAccountingSummary | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [activePageId, setActivePageId] = useState("");
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<
    "ALL" | CheckoutPage["status"]
  >("ALL");
  const [pageNumber, setPageNumber] = useState(1);

  const activePage =
    pages.find((page) => page.id === activePageId) ?? pages[0] ?? null;
  // ⚡ Bolt Optimization: Memoize the reconciliation item lookup (O(N) -> O(1))
  // Reduces 4 redundant inline .find() iterations per render loop, significantly improving UI responsiveness when 'reconciliation' array is large.
  const activeReconciliationItem = useMemo(
    () =>
      reconciliation?.items.find((item) => item.id === activePage?.id) ?? null,
    [reconciliation?.items, activePage?.id],
  );

  async function loadCheckout() {
    const token = getAuthToken();
    if (!token) return;

    setLoading(true);
    const [pageResult, summaryResult, opsResult, reconciliationResult] =
      await Promise.all([
        authorizedRequest<{ items: CheckoutPage[]; meta: CheckoutListMeta }>(
          `/api/v1/checkout/pages?q=${encodeURIComponent(query)}&status=${
            statusFilter === "ALL" ? "" : statusFilter
          }&page=${pageNumber}&pageSize=8`,
          token,
        ),
        authorizedRequest<CheckoutSummary>("/api/v1/checkout/summary", token),
        authorizedRequest<CheckoutOpsQueue>(
          "/api/v1/checkout/ops-queue",
          token,
        ),
        authorizedRequest<CheckoutReconciliationDrilldown>(
          "/api/v1/checkout/reconciliation-drilldown",
          token,
        ),
      ]);
    const collectionQueueResult = await authorizedRequest<
      CheckoutCollectionQueueItem[]
    >("/api/v1/checkout/collection-queue", token);

    setPages(pageResult.items);
    setMeta(pageResult.meta);
    setSummary(summaryResult);
    setOpsQueue(opsResult);
    setReconciliation(reconciliationResult);
    setCollectionQueue(collectionQueueResult);
    if (
      !pageResult.items.find((page) => page.id === activePageId) &&
      pageResult.items[0]?.id
    ) {
      setActivePageId(pageResult.items[0].id);
    }
    setLoading(false);
  }

  useEffect(() => {
    void loadCheckout();
  }, [query, statusFilter, pageNumber]);

  useEffect(() => {
    const token = getAuthToken();
    if (!token || !activePage) {
      setReceipts([]);
      return;
    }

    void authorizedRequest<CheckoutReceipt[]>(
      `/api/v1/checkout/pages/${activePage.id}/receipts`,
      token,
    )
      .then(setReceipts)
      .catch(() => setReceipts([]));
  }, [activePage?.id]);

  useEffect(() => {
    const token = getAuthToken();
    if (!token || !activePage) {
      setPageReadiness(null);
      setPageAccountingSummary(null);
      return;
    }

    void Promise.all([
      authorizedRequest<CheckoutReadiness>(
        `/api/v1/checkout/pages/${activePage.id}/readiness`,
        token,
      ).catch(() => null),
      authorizedRequest<CheckoutAccountingSummary>(
        `/api/v1/checkout/pages/${activePage.id}/accounting-summary`,
        token,
      ).catch(() => null),
    ]).then(([readinessResult, accountingResult]) => {
      setPageReadiness(readinessResult);
      setPageAccountingSummary(accountingResult);
    });
  }, [activePage?.id, pages]);

  async function handleCreateCheckout(formData: FormData) {
    const token = getAuthToken();
    if (!token) return;

    setMessage("Creating checkout page...");

    try {
      await authorizedRequest("/api/v1/checkout/pages", token, {
        method: "POST",
        body: JSON.stringify({
          name: String(formData.get("name") ?? "").trim(),
          purpose: String(formData.get("purpose") ?? "").trim(),
          amount: Number(formData.get("amount") ?? 0),
          currency: String(formData.get("currency") ?? "INR").trim(),
          receiptMode: String(
            formData.get("receiptMode") ?? "GST invoice",
          ).trim(),
          paymentLinkUrl:
            String(formData.get("paymentLinkUrl") ?? "").trim() || undefined,
        }),
      });

      setMessage("Checkout page created.");
      await loadCheckout();
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : "Unable to create checkout page.",
      );
    }
  }

  async function handleStatusUpdate(status: CheckoutPage["status"]) {
    const token = getAuthToken();
    if (!token || !activePage) return;

    setMessage("Updating checkout page...");

    try {
      await authorizedRequest(
        `/api/v1/checkout/pages/${activePage.id}/status`,
        token,
        {
          method: "PUT",
          body: JSON.stringify({ status }),
        },
      );

      setMessage(`Checkout page marked ${status}.`);
      await loadCheckout();
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : "Unable to update checkout page.",
      );
    }
  }

  async function handleUpdateCheckout(formData: FormData) {
    const token = getAuthToken();
    if (!token || !activePage) return;

    setMessage("Saving checkout page...");

    try {
      await authorizedRequest(
        `/api/v1/checkout/pages/${activePage.id}`,
        token,
        {
          method: "PUT",
          body: JSON.stringify({
            name: String(formData.get("name") ?? "").trim(),
            purpose: String(formData.get("purpose") ?? "").trim(),
            amount: Number(formData.get("amount") ?? 0),
            currency: String(formData.get("currency") ?? "INR").trim(),
            receiptMode: String(
              formData.get("receiptMode") ?? "GST invoice",
            ).trim(),
            paymentLinkUrl:
              String(formData.get("paymentLinkUrl") ?? "").trim() || null,
          }),
        },
      );

      setMessage("Checkout page updated.");
      await loadCheckout();
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : "Unable to update checkout page.",
      );
    }
  }

  async function handleCreateReceipt(formData: FormData) {
    const token = getAuthToken();
    if (!token || !activePage) return;

    setMessage("Issuing receipt...");

    try {
      await authorizedRequest(
        `/api/v1/checkout/pages/${activePage.id}/receipts`,
        token,
        {
          method: "POST",
          body: JSON.stringify({
            payerName: String(formData.get("payerName") ?? "").trim(),
            payerEmail:
              String(formData.get("payerEmail") ?? "").trim() || undefined,
            amount: Number(formData.get("amount") ?? activePage.amount),
            currency: String(
              formData.get("currency") ?? activePage.currency,
            ).trim(),
            reference:
              String(formData.get("reference") ?? "").trim() || undefined,
            notes: String(formData.get("notes") ?? "").trim() || undefined,
          }),
        },
      );

      setMessage("Receipt issued and checkout marked paid.");
      await loadCheckout();
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : "Unable to issue receipt.",
      );
    }
  }

  async function handleCreatePaymentLink(formData: FormData) {
    const token = getAuthToken();
    if (!token || !activePage) return;

    setMessage("Generating payment link...");

    try {
      const updated = await authorizedRequest<CheckoutPage>(
        `/api/v1/checkout/pages/${activePage.id}/payment-link`,
        token,
        {
          method: "POST",
          body: JSON.stringify({
            expiresInDays: Number(formData.get("expiresInDays") ?? 7),
            customerName:
              String(formData.get("customerName") ?? "").trim() || undefined,
            customerEmail:
              String(formData.get("customerEmail") ?? "").trim() || undefined,
            customerContact:
              String(formData.get("customerContact") ?? "").trim() || undefined,
            allowPartial:
              String(formData.get("allowPartial") ?? "true") === "true",
          }),
        },
      );

      setMessage(
        `Payment link ${updated.paymentProvider === "RAZORPAY" ? "generated with Razorpay" : "prepared in mock mode"}.`,
      );
      await loadCheckout();
      setActivePageId(updated.id);
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : "Unable to generate payment link.",
      );
    }
  }

  async function exportCheckout(format: "csv" | "json") {
    const token = getAuthToken();
    if (!token) return;

    setMessage(`Exporting checkout ${format.toUpperCase()}...`);

    try {
      const params = new URLSearchParams({
        format,
        page: String(pageNumber),
        pageSize: "50",
      });
      if (query.trim()) params.set("q", query.trim());
      if (statusFilter !== "ALL") params.set("status", statusFilter);
      const response = await authorizedRequest<CheckoutExportResponse>(
        `/api/v1/checkout/export?${params.toString()}`,
        token,
      );
      const content =
        format === "json"
          ? JSON.stringify(response.data, null, 2)
          : String(response.data ?? "");
      downloadFile(
        `checkout-export-${new Date(response.generatedAt).toISOString().slice(0, 10)}.${format}`,
        content,
        format === "json"
          ? "application/json;charset=utf-8"
          : "text/csv;charset=utf-8",
      );
      setMessage(`Exported checkout ${format.toUpperCase()}.`);
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : "Unable to export checkout data.",
      );
    }
  }

  async function handleCollectionSweep() {
    const token = getAuthToken();
    if (!token) return;

    setMessage("Running checkout collection sweep...");

    try {
      const result = await authorizedRequest<{
        processed: number;
        refreshedLinks: number;
        queuedFollowUps: number;
        settled: number;
      }>("/api/v1/checkout/collection-sweep", token, {
        method: "POST",
        body: JSON.stringify({
          autoRefreshExpiredLinks: true,
          staleCollectionDays: 7,
          followUpLeadDays: 2,
        }),
      });

      setMessage(
        `Collection sweep processed ${result.processed} pages, refreshed ${result.refreshedLinks} links, and queued ${result.queuedFollowUps} follow-ups.`,
      );
      await loadCheckout();
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : "Unable to run checkout collection sweep.",
      );
    }
  }

  return (
    <SiteFrame>
      <section className="page-hero compact-hero">
        <div className="page-copy">
          <div className="eyebrow">StepUp Checkout</div>
          <h1>
            Create branded payment pages, payment links, and GST-ready receipt
            flows.
          </h1>
          <p>
            This foundation slice now persists checkout pages per tenant and
            gives finance teams a clean control surface for live, paid, and
            expired payment collections.
          </p>
          <div className="hero-actions">
            <Link className="button button-primary" href="/workspace/invoicing">
              Open Invoicing
            </Link>
            <Link className="button button-secondary" href="/workspace/billing">
              Open Billing
            </Link>
          </div>
        </div>
        <div className="page-visual page-image-card">
          <Image
            src="/assets/generated/Enterprise_analytics_dashboard_builder_with_charts_584487ce98.jpeg"
            alt="StepUp Checkout"
            width={960}
            height={720}
          />
        </div>
      </section>

      <section className="section workspace-grid">
        <article className="panel auth-card">
          <div className="eyebrow">Summary</div>
          <h2>Checkout snapshot</h2>
          <div className="workspace-metrics">
            <div>
              <strong>Total pages</strong>
              <p>{summary?.totalPages ?? 0}</p>
            </div>
            <div>
              <strong>Draft</strong>
              <p>{summary?.draftPages ?? 0}</p>
            </div>
            <div>
              <strong>Live</strong>
              <p>{summary?.livePages ?? 0}</p>
            </div>
            <div>
              <strong>Paid</strong>
              <p>{summary?.paidPages ?? 0}</p>
            </div>
            <div>
              <strong>Expired</strong>
              <p>{summary?.expiredPages ?? 0}</p>
            </div>
            <div>
              <strong>Gross amount</strong>
              <p>{summary?.grossAmount ?? 0}</p>
            </div>
            <div>
              <strong>Collected</strong>
              <p>{summary?.collectedAmount ?? 0}</p>
            </div>
            <div>
              <strong>Receipts</strong>
              <p>{summary?.receiptsIssued ?? 0}</p>
            </div>
            <div>
              <strong>Open collections</strong>
              <p>{summary?.openCollections ?? 0}</p>
            </div>
            <div>
              <strong>Outstanding</strong>
              <p>{summary?.outstandingAmount ?? 0}</p>
            </div>
            <div>
              <strong>Needs attention</strong>
              <p>{reconciliation?.needsAttention ?? 0}</p>
            </div>
            <div>
              <strong>Due follow-up</strong>
              <p>{reconciliation?.dueFollowUp ?? 0}</p>
            </div>
          </div>
          <div className="workspace-list">
            <div className="workspace-list-item">
              <div>
                <strong>Ops queue</strong>
                <p>
                  Checkout pages with blocked, stale, or expired collection
                  flows.
                </p>
              </div>
              <span>
                {opsQueue?.critical ?? 0} / {opsQueue?.high ?? 0}
              </span>
            </div>
            <div className="workspace-list-item">
              <div>
                <strong>Reconciliation control</strong>
                <p>
                  Provider sync mismatches, expired open links, and due
                  follow-ups.
                </p>
              </div>
              <span>
                {reconciliation?.needsAttention ?? 0} /{" "}
                {reconciliation?.expiredOpen ?? 0}
              </span>
            </div>
          </div>
          <div className="hero-actions">
            <button
              className="button button-secondary"
              type="button"
              onClick={() => void handleCollectionSweep()}
            >
              Run collection sweep
            </button>
          </div>
        </article>

        <article className="panel auth-card">
          <div className="eyebrow">New page</div>
          <h2>Create payment page</h2>
          <form
            className="auth-form workspace-form"
            action={(fd) => void handleCreateCheckout(fd)}
          >
            <label className="field">
              <span>Name</span>
              <input
                name="name"
                placeholder="Quarterly advisory fee"
                required
              />
            </label>
            <label className="field">
              <span>Purpose</span>
              <input
                name="purpose"
                placeholder="Consulting retainer"
                required
              />
            </label>
            <label className="field">
              <span>Amount</span>
              <input name="amount" type="number" defaultValue={0} />
            </label>
            <label className="field">
              <span>Currency</span>
              <input name="currency" defaultValue="INR" />
            </label>
            <label className="field">
              <span>Receipt mode</span>
              <select name="receiptMode" defaultValue="GST invoice">
                <option value="GST invoice">GST invoice</option>
                <option value="Tax receipt">Tax receipt</option>
                <option value="Simple receipt">Simple receipt</option>
              </select>
            </label>
            <label className="field">
              <span>Payment link URL</span>
              <input
                name="paymentLinkUrl"
                placeholder="https://pay.stepup-online.net/..."
              />
            </label>
            {message ? <p className="muted">{message}</p> : null}
            <button className="button button-secondary" type="submit">
              Create page
            </button>
          </form>
        </article>

        <article className="panel auth-card workspace-wide">
          <div className="eyebrow">Payment pages</div>
          <h2>{activePage?.name ?? "Choose a payment page"}</h2>
          <div className="workspace-inline-form">
            <label className="field">
              <span>Search</span>
              <input
                value={query}
                onChange={(event) => {
                  setPageNumber(1);
                  setQuery(event.target.value);
                }}
                placeholder="Search name or purpose"
              />
            </label>
            <label className="field">
              <span>Status</span>
              <select
                value={statusFilter}
                onChange={(event) => {
                  setPageNumber(1);
                  setStatusFilter(
                    event.target.value as "ALL" | CheckoutPage["status"],
                  );
                }}
              >
                <option value="ALL">All</option>
                <option value="DRAFT">Draft</option>
                <option value="LIVE">Live</option>
                <option value="PAID">Paid</option>
                <option value="EXPIRED">Expired</option>
              </select>
            </label>
          </div>
          <div className="workspace-list">
            {pages.length ? (
              pages.map((page) => (
                <button
                  key={page.id}
                  type="button"
                  className={`workspace-list-item workspace-list-button${activePage?.id === page.id ? " is-active" : ""}`}
                  onClick={() => setActivePageId(page.id)}
                >
                  <div>
                    <strong>{page.name}</strong>
                    <p>
                      {page.purpose} | {page.receiptMode}
                    </p>
                    <p>
                      {page.currency} {page.amount} | Collected{" "}
                      {page.collectedAmount} | Outstanding{" "}
                      {page.outstandingAmount}
                    </p>
                    <p>
                      {new Date(page.createdAt).toLocaleDateString()} |{" "}
                      {page.collectionStatus}
                    </p>
                  </div>
                  <span>{page.status}</span>
                </button>
              ))
            ) : (
              <p className="muted">
                {loading
                  ? "Loading checkout pages..."
                  : "No checkout pages yet."}
              </p>
            )}
          </div>
          {meta ? (
            <div className="hero-actions">
              <button
                className="button button-secondary"
                type="button"
                disabled={meta.page <= 1}
                onClick={() => setPageNumber((value) => Math.max(1, value - 1))}
              >
                Previous
              </button>
              <p className="muted">
                Page {meta.page} of {meta.pageCount} | {meta.total} total
              </p>
              <button
                className="button button-secondary"
                type="button"
                disabled={meta.page >= meta.pageCount}
                onClick={() => setPageNumber((value) => value + 1)}
              >
                Next
              </button>
            </div>
          ) : null}
          {activePage ? (
            <>
              <div className="hero-actions">
                <button
                  className="button button-primary"
                  type="button"
                  disabled={
                    activePage.status === "LIVE"
                      ? !pageReadiness?.canGoLive
                      : activePage.status === "PAID"
                  }
                  onClick={() => void handleStatusUpdate("LIVE")}
                >
                  {activePage.status === "EXPIRED" ? "Reopen" : "Go live"}
                </button>
                <button
                  className="button button-secondary"
                  type="button"
                  disabled={activePage.status !== "LIVE"}
                  onClick={() => void handleStatusUpdate("EXPIRED")}
                >
                  Mark expired
                </button>
                <button
                  className="button button-secondary"
                  type="button"
                  onClick={() => void exportCheckout("csv")}
                >
                  Export CSV
                </button>
                <button
                  className="button button-secondary"
                  type="button"
                  onClick={() => void exportCheckout("json")}
                >
                  Export JSON
                </button>
                {activePage.paymentLinkUrl ? (
                  <a
                    className="button button-secondary"
                    href={activePage.paymentLinkUrl}
                    target="_blank"
                    rel="noreferrer"
                  >
                    Open payment link
                  </a>
                ) : null}
              </div>
              <div className="workspace-note-grid">
                <p>
                  <strong>Provider:</strong>{" "}
                  {activePage.paymentProvider ?? "Not generated yet"}
                </p>
                <p>
                  <strong>Link status:</strong>{" "}
                  {activePage.paymentLinkStatus ?? "Not generated yet"}
                </p>
                <p>
                  <strong>Reference:</strong>{" "}
                  {activePage.paymentReference ?? "Not assigned yet"}
                </p>
                <p>
                  <strong>Expires:</strong>{" "}
                  {activePage.paymentLinkExpiresAt
                    ? new Date(activePage.paymentLinkExpiresAt).toLocaleString()
                    : "Not set"}
                </p>
              </div>
              <div className="workspace-list">
                <div className="workspace-list-item">
                  <div>
                    <strong>Collection control</strong>
                    {activeReconciliationItem ? (
                      <>
                        <p>
                          {activeReconciliationItem.reasons.join(" ") ||
                            "No reconciliation issues."}
                        </p>
                        <p>
                          Follow-up stage{" "}
                          {activeReconciliationItem.followUpStage ?? "UNKNOWN"}{" "}
                          | Suggested action{" "}
                          {activeReconciliationItem.suggestedAction ?? "NONE"}
                        </p>
                      </>
                    ) : (
                      <p>
                        No reconciliation issues or follow-up debt on this page.
                      </p>
                    )}
                  </div>
                  <span>
                    {activeReconciliationItem?.reconciliationStatus ??
                      "MATCHED"}
                  </span>
                </div>
                <div className="workspace-list-item">
                  <div>
                    <strong>Page readiness</strong>
                    <p>
                      {pageReadiness?.blockers.length
                        ? pageReadiness.blockers.join(" ")
                        : "No hard blockers."}
                    </p>
                    <p>
                      {pageReadiness?.warnings.length
                        ? pageReadiness.warnings.join(" ")
                        : "No warnings."}
                    </p>
                    <p>
                      {pageReadiness?.recommendedActions.length
                        ? pageReadiness.recommendedActions.join(" ")
                        : "No extra action suggested."}
                    </p>
                  </div>
                  <span>
                    {pageReadiness?.canGoLive ? "Go-live OK" : "Hold"} /{" "}
                    {pageReadiness?.canCreatePaymentLink ? "Link OK" : "Hold"}
                  </span>
                </div>
                <div className="workspace-list-item">
                  <div>
                    <strong>Accounting summary</strong>
                    <p>
                      {pageAccountingSummary?.journalCount
                        ? `${pageAccountingSummary.journalCount} journals posted from ${pageAccountingSummary.receiptCount} receipts.`
                        : "No collection journals posted yet for this checkout page."}
                    </p>
                    <p>
                      {pageAccountingSummary
                        ? `Debits ${pageAccountingSummary.totalDebit} | Credits ${pageAccountingSummary.totalCredit} | ${pageAccountingSummary.billingLinked ? "Billing-linked" : "Standalone"}`
                        : "Waiting for accounting summary."}
                    </p>
                  </div>
                  <Link
                    className="button button-secondary"
                    href="/workspace/books"
                  >
                    Open Books
                  </Link>
                </div>
              </div>
              <form
                className="auth-form workspace-form"
                action={(fd) => void handleCreatePaymentLink(fd)}
              >
                <label className="field">
                  <span>Customer name</span>
                  <input name="customerName" placeholder="Acme Manufacturing" />
                </label>
                <label className="field">
                  <span>Customer email</span>
                  <input
                    name="customerEmail"
                    type="email"
                    placeholder="finance@acme.com"
                  />
                </label>
                <label className="field">
                  <span>Customer contact</span>
                  <input name="customerContact" placeholder="9876543210" />
                </label>
                <label className="field">
                  <span>Expires in days</span>
                  <input
                    name="expiresInDays"
                    type="number"
                    min={1}
                    max={30}
                    defaultValue={7}
                  />
                </label>
                <label className="field">
                  <span>Allow partial payment</span>
                  <select
                    name="allowPartial"
                    defaultValue={
                      activePage.outstandingAmount < activePage.amount
                        ? "true"
                        : "false"
                    }
                  >
                    <option value="false">No</option>
                    <option value="true">Yes</option>
                  </select>
                </label>
                <button className="button button-secondary" type="submit">
                  Create or refresh payment link
                </button>
              </form>
              <form
                className="auth-form workspace-form"
                action={(fd) => void handleUpdateCheckout(fd)}
              >
                <label className="field">
                  <span>Name</span>
                  <input name="name" defaultValue={activePage.name} required />
                </label>
                <label className="field">
                  <span>Purpose</span>
                  <input
                    name="purpose"
                    defaultValue={activePage.purpose}
                    required
                  />
                </label>
                <label className="field">
                  <span>Amount</span>
                  <input
                    name="amount"
                    type="number"
                    defaultValue={activePage.amount}
                  />
                </label>
                <label className="field">
                  <span>Currency</span>
                  <input name="currency" defaultValue={activePage.currency} />
                </label>
                <label className="field">
                  <span>Receipt mode</span>
                  <input
                    name="receiptMode"
                    defaultValue={activePage.receiptMode}
                  />
                </label>
                <label className="field">
                  <span>Payment link URL</span>
                  <input
                    name="paymentLinkUrl"
                    defaultValue={activePage.paymentLinkUrl ?? ""}
                  />
                </label>
                <button className="button button-secondary" type="submit">
                  Save page details
                </button>
              </form>
              <form
                className="auth-form workspace-form"
                action={(fd) => void handleCreateReceipt(fd)}
              >
                <label className="field">
                  <span>Payer name</span>
                  <input
                    name="payerName"
                    placeholder="Customer or company"
                    required
                  />
                </label>
                <label className="field">
                  <span>Payer email</span>
                  <input
                    name="payerEmail"
                    type="email"
                    placeholder="finance@customer.com"
                  />
                </label>
                <label className="field">
                  <span>Amount</span>
                  <input
                    name="amount"
                    type="number"
                    defaultValue={
                      activePage.outstandingAmount || activePage.amount
                    }
                  />
                </label>
                <label className="field">
                  <span>Currency</span>
                  <input name="currency" defaultValue={activePage.currency} />
                </label>
                <label className="field">
                  <span>Reference</span>
                  <input name="reference" placeholder="PAY-2026-001" />
                </label>
                <label className="field">
                  <span>Notes</span>
                  <textarea
                    name="notes"
                    rows={2}
                    placeholder="Settled from hosted checkout page."
                  />
                </label>
                <button
                  className="button button-secondary"
                  type="submit"
                  disabled={
                    !["LIVE", "PAID"].includes(activePage.status) ||
                    activePage.outstandingAmount <= 0
                  }
                >
                  Issue receipt
                </button>
              </form>
              <div className="workspace-metrics">
                <div>
                  <strong>Amount</strong>
                  <p>
                    {activePage.currency} {activePage.amount}
                  </p>
                </div>
                <div>
                  <strong>Collected</strong>
                  <p>
                    {activePage.currency} {activePage.collectedAmount}
                  </p>
                </div>
                <div>
                  <strong>Outstanding</strong>
                  <p>
                    {activePage.currency} {activePage.outstandingAmount}
                  </p>
                </div>
                <div>
                  <strong>Receipt</strong>
                  <p>{activePage.receiptMode}</p>
                </div>
                <div>
                  <strong>Payment link</strong>
                  <p>{activePage.paymentLinkStatus ?? "--"}</p>
                </div>
                <div>
                  <strong>Status</strong>
                  <p>{activePage.status}</p>
                </div>
              </div>
              <div className="workspace-list">
                <div className="workspace-list-item">
                  <div>
                    <strong>Reconciliation drilldown</strong>
                    <p>
                      Provider-paid mismatches, expired links, and stale
                      collections needing action.
                    </p>
                  </div>
                  <span>{reconciliation?.total ?? 0}</span>
                </div>
                {reconciliation?.items.length ? (
                  reconciliation.items.map((item) => (
                    <div
                      key={`recon-${item.id}`}
                      className="workspace-list-item"
                    >
                      <div>
                        <strong>{item.name}</strong>
                        <p>
                          {item.reconciliationStatus} | {item.followUpStage} |
                          Outstanding {item.outstandingAmount}
                        </p>
                        <p>
                          {item.reasons.length
                            ? item.reasons.join(" ")
                            : "No outstanding mismatch reasons."}
                        </p>
                        <p>
                          Provider paid {item.providerAmountPaid} | Last synced{" "}
                          {item.lastSyncedAt
                            ? new Date(item.lastSyncedAt).toLocaleString()
                            : "Never"}{" "}
                          | Next follow-up{" "}
                          {item.nextFollowUpAt
                            ? new Date(item.nextFollowUpAt).toLocaleString()
                            : "Not scheduled"}
                        </p>
                      </div>
                      <div className="hero-actions">
                        <span>{item.suggestedAction}</span>
                        <button
                          className="button button-secondary"
                          type="button"
                          onClick={() => setActivePageId(item.id)}
                        >
                          Focus
                        </button>
                      </div>
                    </div>
                  ))
                ) : (
                  <p className="muted">No reconciliation issues right now.</p>
                )}
              </div>
              <div className="workspace-list">
                <div className="workspace-list-item">
                  <div>
                    <strong>Collection queue</strong>
                    <p>Live pages still awaiting full collection.</p>
                  </div>
                  <span>{collectionQueue.length} open</span>
                </div>
                {collectionQueue.length ? (
                  collectionQueue.map((item) => (
                    <div key={item.id} className="workspace-list-item">
                      <div>
                        <strong>{item.name}</strong>
                        <p>{item.purpose}</p>
                        <p>
                          {item.currency} {item.collectedAmount} collected of{" "}
                          {item.amount}
                        </p>
                      </div>
                      <div className="hero-actions">
                        <span>{item.collectionStatus}</span>
                        <span>Due {item.outstandingAmount}</span>
                        <button
                          className="button button-secondary"
                          type="button"
                          onClick={() => setActivePageId(item.id)}
                        >
                          Focus
                        </button>
                      </div>
                    </div>
                  ))
                ) : (
                  <p className="muted">No open collection pages right now.</p>
                )}
              </div>
              <div className="workspace-list">
                <div className="workspace-list-item">
                  <div>
                    <strong>Checkout ops queue</strong>
                    <p>
                      Pages with stale links, mismatches, or aging outstanding
                      balances.
                    </p>
                  </div>
                  <span>{opsQueue?.total ?? 0}</span>
                </div>
                {opsQueue?.items.length ? (
                  opsQueue.items.map((item) => (
                    <div key={`ops-${item.id}`} className="workspace-list-item">
                      <div>
                        <strong>{item.name}</strong>
                        <p>
                          {item.status} | Outstanding {item.outstandingAmount}
                        </p>
                        <p>{item.reasons.join(" ")}</p>
                      </div>
                      <div className="hero-actions">
                        <span>{item.priority}</span>
                        <button
                          className="button button-secondary"
                          type="button"
                          onClick={() => setActivePageId(item.id)}
                        >
                          Focus
                        </button>
                      </div>
                    </div>
                  ))
                ) : (
                  <p className="muted">No checkout ops issues right now.</p>
                )}
              </div>
              <div className="workspace-list">
                {pageAccountingSummary?.journals.length
                  ? pageAccountingSummary.journals.map((journal, index) => (
                      <div
                        key={`${journal.reference}-${journal.entryDate}-${index}`}
                        className="workspace-list-item"
                      >
                        <div>
                          <strong>{journal.reference}</strong>
                          <p>{journal.description}</p>
                          <p>{new Date(journal.entryDate).toLocaleString()}</p>
                          <p>
                            {journal.lines
                              .map(
                                (line) =>
                                  `${line.code} ${line.debit > 0 ? `Dr ${line.debit}` : `Cr ${line.credit}`}`,
                              )
                              .join(" | ")}
                          </p>
                        </div>
                        <span>
                          Dr {journal.debit} / Cr {journal.credit}
                        </span>
                      </div>
                    ))
                  : null}
              </div>
              <div className="workspace-list">
                {receipts.length ? (
                  receipts.map((receipt) => (
                    <div key={receipt.id} className="workspace-list-item">
                      <div>
                        <strong>{receipt.payerName}</strong>
                        <p>
                          {receipt.payerEmail ?? "No email"} |{" "}
                          {receipt.reference ?? "No reference"}
                        </p>
                        <p>
                          {new Date(receipt.createdAt).toLocaleDateString()} |{" "}
                          {receipt.notes ??
                            "Receipt issued from checkout workspace."}
                        </p>
                      </div>
                      <span>
                        {receipt.currency} {receipt.amount}
                      </span>
                    </div>
                  ))
                ) : (
                  <p className="muted">No receipts issued yet for this page.</p>
                )}
              </div>
            </>
          ) : null}
        </article>
      </section>
    </SiteFrame>
  );
}
