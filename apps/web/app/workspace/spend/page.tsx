"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState, useMemo } from "react";
import { SiteFrame } from "../../../components/site-frame";
import { authorizedRequest } from "../../../lib/auth/api";
import { getAuthToken } from "../../../lib/auth/storage";

type SpendRequest = {
  id: string;
  employee: string;
  merchant: string;
  category: string;
  amount: number;
  spendMode?: "REIMBURSEMENT" | "CARD";
  cardLabel?: string | null;
  cardLast4?: string | null;
  status: "PENDING" | "APPROVED" | "FLAGGED" | "REIMBURSED";
  policyStatus: "CLEAR" | "REVIEW" | "RECEIPT_REQUIRED";
  policyNote: string | null;
  policyReasons?: string[] | null;
  receiptAssetId?: string | null;
  receiptExtraction?: {
    sourceName: string;
    contentType: string;
    extractedMerchant: string;
    extractedAmount: number;
    extractedCategory: string;
    confidence: number;
    extractedAt: string;
  } | null;
  automationState?: string;
  financeReference?: string | null;
  submittedAt?: string | null;
  approvedAt?: string | null;
  reimbursedAt?: string | null;
  flaggedAt?: string | null;
  budgetLinks?: Array<{
    id: string;
    budgetAllocationId: string;
    appliedMode: "COMMITTED" | "ACTUAL";
    amount: number;
    releasedAt?: string | null;
    budgetTeam?: string | null;
    budgetOwner?: string | null;
    budgetPeriod?: string | null;
  }>;
};

type BudgetAllocationOption = {
  id: string;
  team: string;
  owner: string;
  period: "MONTH" | "QUARTER" | "YEAR";
  allocated: number;
  committed: number;
  actual: number;
  status: "ACTIVE" | "LOCKED" | "ARCHIVED";
  riskLevel: "LOW" | "MEDIUM" | "HIGH";
};

type SpendSummary = {
  totalAmount: number;
  totalRequests: number;
  pending: number;
  approved: number;
  flagged: number;
  reimbursed: number;
  receiptRequired: number;
  underReview: number;
  pendingAmount: number;
  approvedAmount: number;
  flaggedAmount: number;
  reimbursedAmount: number;
  averageAmount: number;
  approvalRate: number;
  flaggedRate: number;
  policyClearRate: number;
  largestRequestMerchant: string | null;
  largestRequestAmount: number;
};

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

type SpendOpsQueue = {
  items: SpendOpsItem[];
  total: number;
  critical: number;
  high: number;
  medium: number;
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

type PaginatedResult<T> = {
  items: T[];
  meta: {
    page: number;
    pageSize: number;
    total: number;
    hasNextPage: boolean;
  };
};

type SpendExportResponse = {
  format: "csv" | "json";
  generatedAt: string;
  data: string | Record<string, unknown>;
};

type SpendAutomationSweepResult = {
  refreshed: number;
  autoFlagged: number;
  scanned: number;
};

function formatDate(value?: string | null) {
  if (!value) return null;
  return new Date(value).toLocaleDateString();
}

function downloadFile(filename: string, content: string, type: string) {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

function arrayBufferToBase64(buffer: ArrayBuffer) {
  const bytes = new Uint8Array(buffer);
  const chunkSize = 0x8000;
  let binary = "";
  for (let offset = 0; offset < bytes.length; offset += chunkSize) {
    const chunk = bytes.subarray(offset, offset + chunkSize);
    binary += String.fromCharCode(...chunk);
  }
  return btoa(binary);
}

export default function WorkspaceSpendPage() {
  const [requests, setRequests] = useState<SpendRequest[]>([]);
  const [summary, setSummary] = useState<SpendSummary | null>(null);
  const [opsQueue, setOpsQueue] = useState<SpendOpsQueue | null>(null);
  const [selectedRequestId, setSelectedRequestId] = useState("");
  const [selectedReadiness, setSelectedReadiness] =
    useState<SpendReadiness | null>(null);
  const [selectedAccountingSummary, setSelectedAccountingSummary] =
    useState<SpendAccountingSummary | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [page, setPage] = useState(1);
  const [hasNextPage, setHasNextPage] = useState(false);
  const [uploadingReceiptId, setUploadingReceiptId] = useState<string | null>(
    null,
  );
  const [budgetAllocations, setBudgetAllocations] = useState<
    BudgetAllocationOption[]
  >([]);
  const [selectedBudgetByRequest, setSelectedBudgetByRequest] = useState<
    Record<string, string>
  >({});
  const [decisionNoteByRequest, setDecisionNoteByRequest] = useState<
    Record<string, string>
  >({});
  const [applyingBudgetId, setApplyingBudgetId] = useState<string | null>(null);
  const [spendMode, setSpendMode] = useState<"REIMBURSEMENT" | "CARD">(
    "REIMBURSEMENT",
  );

  // Performance Optimization: Prevent redundant O(N) array scans during React re-renders.
  // Pre-calculate the active request and reuse it across the JSX tree, reducing
  // find operations from 8x per evaluation to O(1) lookups after initial memoization.
  const activeRequest = useMemo(
    () => requests.find((item) => item.id === selectedRequestId) ?? null,
    [requests, selectedRequestId],
  );

  async function exportSpend(format: "csv" | "json") {
    const token = getAuthToken();
    if (!token) return;

    setMessage(`Exporting spend ${format.toUpperCase()}...`);

    try {
      const params = new URLSearchParams({
        format,
        page: String(page),
        pageSize: "50",
      });
      if (query.trim()) params.set("q", query.trim());
      if (statusFilter !== "ALL") params.set("status", statusFilter);
      const response = await authorizedRequest<SpendExportResponse>(
        `/api/v1/spend/export?${params.toString()}`,
        token,
      );
      const content =
        format === "json"
          ? JSON.stringify(response.data, null, 2)
          : String(response.data ?? "");
      downloadFile(
        `spend-export-${new Date(response.generatedAt).toISOString().slice(0, 10)}.${format}`,
        content,
        format === "json"
          ? "application/json;charset=utf-8"
          : "text/csv;charset=utf-8",
      );
      setMessage(`Exported spend ${format.toUpperCase()}.`);
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : "Unable to export spend data.",
      );
    }
  }

  async function loadSpend() {
    const token = getAuthToken();
    if (!token) return;
    setLoading(true);
    const params = new URLSearchParams({
      page: String(page),
      pageSize: "12",
    });
    if (query.trim()) params.set("q", query.trim());
    if (statusFilter !== "ALL") params.set("status", statusFilter);
    const [requestResult, summaryResult, opsResult] = await Promise.all([
      authorizedRequest<PaginatedResult<SpendRequest>>(
        `/api/v1/spend/requests?${params.toString()}`,
        token,
      ),
      authorizedRequest<SpendSummary>("/api/v1/spend/summary", token),
      authorizedRequest<SpendOpsQueue>(
        `/api/v1/spend/ops-queue?${params.toString()}`,
        token,
      ),
    ]);
    const budgetResult = await authorizedRequest<
      PaginatedResult<BudgetAllocationOption>
    >(
      "/api/v1/budget/allocations?page=1&pageSize=50&status=ACTIVE&period=ALL&risk=ALL",
      token,
    );
    setRequests(requestResult.items);
    setHasNextPage(requestResult.meta.hasNextPage);
    setSummary(summaryResult);
    setOpsQueue(opsResult);
    setBudgetAllocations(budgetResult.items);
    setSelectedRequestId(
      (current) =>
        requestResult.items.find((item) => item.id === current)?.id ??
        requestResult.items[0]?.id ??
        "",
    );
    setSelectedBudgetByRequest((current) => {
      const next = { ...current };
      for (const request of requestResult.items) {
        if (!next[request.id] && budgetResult.items[0]) {
          next[request.id] = budgetResult.items[0].id;
        }
      }
      return next;
    });
    setLoading(false);
  }

  useEffect(() => {
    void loadSpend();
  }, [page, query, statusFilter]);

  useEffect(() => {
    const token = getAuthToken();
    if (!token || !selectedRequestId) {
      setSelectedReadiness(null);
      setSelectedAccountingSummary(null);
      return;
    }

    void Promise.all([
      authorizedRequest<SpendReadiness>(
        `/api/v1/spend/requests/${selectedRequestId}/readiness`,
        token,
      ).catch(() => null),
      authorizedRequest<SpendAccountingSummary>(
        `/api/v1/spend/requests/${selectedRequestId}/accounting-summary`,
        token,
      ).catch(() => null),
    ]).then(([readinessResult, accountingResult]) => {
      setSelectedReadiness(readinessResult);
      setSelectedAccountingSummary(accountingResult);
    });
  }, [selectedRequestId, requests]);

  async function handleCreateRequest(formData: FormData) {
    const token = getAuthToken();
    if (!token) return;

    setMessage("Creating spend request...");

    try {
      await authorizedRequest("/api/v1/spend/requests", token, {
        method: "POST",
        body: JSON.stringify({
          employee: String(formData.get("employee") ?? "").trim(),
          merchant: String(formData.get("merchant") ?? "").trim(),
          category: String(formData.get("category") ?? "").trim(),
          amount: Number(formData.get("amount") ?? 0),
          spendMode,
          cardLabel:
            spendMode === "CARD"
              ? String(formData.get("cardLabel") ?? "").trim() || undefined
              : undefined,
          cardLast4:
            spendMode === "CARD"
              ? String(formData.get("cardLast4") ?? "").trim() || undefined
              : undefined,
          policyNote:
            String(formData.get("policyNote") ?? "").trim() || undefined,
        }),
      });
      setMessage("Spend request created.");
      await loadSpend();
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : "Unable to create spend request.",
      );
    }
  }

  async function updateStatus(id: string, status: SpendRequest["status"]) {
    const token = getAuthToken();
    if (!token) return;

    setMessage("Updating spend status...");

    try {
      await authorizedRequest(`/api/v1/spend/requests/${id}/status`, token, {
        method: "PUT",
        body: JSON.stringify({
          status,
          note: decisionNoteByRequest[id]?.trim() || undefined,
          financeReference: decisionNoteByRequest[id]?.trim() || undefined,
        }),
      });
      setMessage(`Spend request marked ${status}.`);
      await loadSpend();
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : "Unable to update spend request.",
      );
    }
  }

  async function handleReceiptUpload(id: string, file: File | null) {
    const token = getAuthToken();
    if (!token || !file) return;

    setUploadingReceiptId(id);
    setMessage(`Uploading receipt for ${file.name}...`);

    try {
      const buffer = await file.arrayBuffer();
      const contentBase64 = arrayBufferToBase64(buffer);

      await authorizedRequest(`/api/v1/spend/requests/${id}/receipt`, token, {
        method: "POST",
        body: JSON.stringify({
          name: file.name,
          contentType: file.type || "application/octet-stream",
          contentBase64,
          sizeBytes: file.size,
        }),
      });
      setMessage(`Receipt uploaded for ${file.name}.`);
      await loadSpend();
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : "Unable to upload receipt.",
      );
    } finally {
      setUploadingReceiptId(null);
    }
  }

  async function applyBudget(requestId: string, mode: "COMMITTED" | "ACTUAL") {
    const token = getAuthToken();
    if (!token) return;

    const allocationId = selectedBudgetByRequest[requestId];
    if (!allocationId) {
      setMessage("Choose a budget line before applying spend.");
      return;
    }

    setApplyingBudgetId(`${requestId}-${mode}`);
    setMessage(
      mode === "COMMITTED"
        ? "Reserving budget..."
        : "Posting spend to budget...",
    );

    try {
      await authorizedRequest(
        `/api/v1/spend/requests/${requestId}/apply-budget`,
        token,
        {
          method: "POST",
          body: JSON.stringify({
            allocationId,
            mode,
          }),
        },
      );
      setMessage(
        mode === "COMMITTED"
          ? "Spend request reserved against budget."
          : "Spend request posted into budget actuals.",
      );
      await loadSpend();
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : "Unable to apply spend to budget.",
      );
    } finally {
      setApplyingBudgetId(null);
    }
  }

  async function runAutomationSweep() {
    const token = getAuthToken();
    if (!token) return;

    setMessage("Running spend automation...");
    try {
      const result = await authorizedRequest<SpendAutomationSweepResult>(
        "/api/v1/spend/automation-sweep",
        token,
        {
          method: "POST",
        },
      );
      setMessage(
        `Spend automation refreshed ${result.refreshed} requests and auto-flagged ${result.autoFlagged}.`,
      );
      await loadSpend();
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : "Unable to run spend automation.",
      );
    }
  }

  return (
    <SiteFrame>
      <section className="page-hero compact-hero">
        <div className="page-copy">
          <div className="eyebrow">StepUp Spend</div>
          <h1>
            Control cards, reimbursements, policy checks, and finance approvals
            in one place.
          </h1>
          <p>
            Spend now handles receipt-required approvals, policy-review states,
            and finance-safe reimbursement flow instead of acting like a plain
            status queue.
          </p>
          <div className="hero-actions">
            <Link className="button button-primary" href="/workspace/budget">
              Open Budget
            </Link>
            <Link className="button button-secondary" href="/workspace/books">
              Open Books
            </Link>
            <Link
              className="button button-secondary"
              href="/workspace/bank-recon"
            >
              Open Bank Recon
            </Link>
          </div>
        </div>
        <div className="page-visual page-image-card">
          <Image
            src="/assets/generated/Premium_accounting_and_finance_software_visual_for_85cc2f23ee.jpeg"
            alt="StepUp Spend"
            width={960}
            height={720}
          />
        </div>
      </section>

      <section className="section workspace-grid">
        <article className="panel auth-card">
          <div className="eyebrow">Summary</div>
          <h2>Spend control snapshot</h2>
          <div className="workspace-metrics">
            <div>
              <strong>Total queued</strong>
              <p>{summary?.totalAmount ?? 0}</p>
            </div>
            <div>
              <strong>Requests</strong>
              <p>{summary?.totalRequests ?? 0}</p>
            </div>
            <div>
              <strong>Pending</strong>
              <p>{summary?.pending ?? 0}</p>
            </div>
            <div>
              <strong>Pending value</strong>
              <p>{summary?.pendingAmount ?? 0}</p>
            </div>
            <div>
              <strong>Approved</strong>
              <p>{summary?.approved ?? 0}</p>
            </div>
            <div>
              <strong>Approved value</strong>
              <p>{summary?.approvedAmount ?? 0}</p>
            </div>
            <div>
              <strong>Flagged</strong>
              <p>{summary?.flagged ?? 0}</p>
            </div>
            <div>
              <strong>Flagged value</strong>
              <p>{summary?.flaggedAmount ?? 0}</p>
            </div>
            <div>
              <strong>Reimbursed</strong>
              <p>{summary?.reimbursed ?? 0}</p>
            </div>
            <div>
              <strong>Reimbursed value</strong>
              <p>{summary?.reimbursedAmount ?? 0}</p>
            </div>
            <div>
              <strong>Receipt required</strong>
              <p>{summary?.receiptRequired ?? 0}</p>
            </div>
            <div>
              <strong>Under review</strong>
              <p>{summary?.underReview ?? 0}</p>
            </div>
            <div>
              <strong>Approval rate</strong>
              <p>{summary?.approvalRate ?? 0}%</p>
            </div>
            <div>
              <strong>Average</strong>
              <p>{summary?.averageAmount ?? 0}</p>
            </div>
          </div>
          <div className="workspace-list">
            <div className="workspace-list-item">
              <div>
                <strong>Largest request</strong>
                <p>{summary?.largestRequestMerchant ?? "No spend yet"}</p>
              </div>
              <span>INR {summary?.largestRequestAmount ?? 0}</span>
            </div>
            <div className="workspace-list-item">
              <div>
                <strong>Flag rate</strong>
                <p>Spends needing review</p>
              </div>
              <span>{summary?.flaggedRate ?? 0}%</span>
            </div>
            <div className="workspace-list-item">
              <div>
                <strong>Policy clear rate</strong>
                <p>Requests currently clear of receipt or review exceptions.</p>
              </div>
              <span>{summary?.policyClearRate ?? 0}%</span>
            </div>
            <div className="workspace-list-item">
              <div>
                <strong>Books sync</strong>
                <p>
                  Approval accrues expense and reimbursement settles against
                  bank.
                </p>
              </div>
              <span>Live</span>
            </div>
            <div className="workspace-list-item">
              <div>
                <strong>Budget sync</strong>
                <p>
                  Reserve or post spend directly into a live budget allocation.
                </p>
              </div>
              <span>{budgetAllocations.length} lines</span>
            </div>
            <div className="workspace-list-item">
              <div>
                <strong>Ops queue</strong>
                <p>
                  Receipt, budget, and reimbursement exceptions needing finance
                  action.
                </p>
              </div>
              <span>
                {opsQueue?.critical ?? 0} / {opsQueue?.high ?? 0}
              </span>
            </div>
          </div>
        </article>

        <article className="panel auth-card">
          <div className="eyebrow">New request</div>
          <h2>Create spend request</h2>
          <form
            className="auth-form workspace-form"
            action={(fd) => void handleCreateRequest(fd)}
          >
            <label className="field">
              <span>Employee</span>
              <input name="employee" placeholder="Riya Singh" required />
            </label>
            <label className="field">
              <span>Merchant</span>
              <input name="merchant" placeholder="Uber for Business" required />
            </label>
            <label className="field">
              <span>Category</span>
              <input name="category" placeholder="Travel" required />
            </label>
            <label className="field">
              <span>Amount</span>
              <input name="amount" type="number" defaultValue={0} required />
            </label>
            <label className="field">
              <span>Spend mode</span>
              <select
                value={spendMode}
                onChange={(event) =>
                  setSpendMode(event.target.value as "REIMBURSEMENT" | "CARD")
                }
              >
                <option value="REIMBURSEMENT">Reimbursement</option>
                <option value="CARD">Corporate card</option>
              </select>
            </label>
            {spendMode === "CARD" ? (
              <>
                <label className="field">
                  <span>Card label</span>
                  <input
                    name="cardLabel"
                    placeholder="Travel card - Ops"
                    required
                  />
                </label>
                <label className="field">
                  <span>Card last 4</span>
                  <input name="cardLast4" placeholder="1234" required />
                </label>
              </>
            ) : null}
            <label className="field">
              <span>Policy note</span>
              <textarea
                name="policyNote"
                rows={3}
                placeholder="Approver context, exception note, or traveler detail."
              />
            </label>
            {message ? <p className="muted">{message}</p> : null}
            <button className="button button-secondary" type="submit">
              Create request
            </button>
          </form>
        </article>

        <article className="panel auth-card workspace-wide">
          <div className="eyebrow">Approval queue</div>
          <h2>Corporate spend requests</h2>
          <form
            className="auth-form workspace-form"
            action={(formData) => {
              setQuery(String(formData.get("q") ?? "").trim());
              setStatusFilter(String(formData.get("status") ?? "ALL"));
              setPage(1);
            }}
          >
            <label className="field">
              <span>Search</span>
              <input
                name="q"
                defaultValue={query}
                placeholder="Search employee, merchant, category, or note"
              />
            </label>
            <label className="field">
              <span>Status</span>
              <select
                name="status"
                value={statusFilter}
                onChange={(event) => {
                  setStatusFilter(event.target.value);
                  setPage(1);
                }}
              >
                <option value="ALL">ALL</option>
                <option value="PENDING">PENDING</option>
                <option value="APPROVED">APPROVED</option>
                <option value="FLAGGED">FLAGGED</option>
                <option value="REIMBURSED">REIMBURSED</option>
              </select>
            </label>
            <button className="button button-secondary" type="submit">
              Filter queue
            </button>
          </form>
          <div className="workspace-list">
            {requests.length ? (
              requests.map((request) => (
                <div className="workspace-list-item" key={request.id}>
                  <div>
                    <strong>
                      {request.employee} - {request.merchant}
                    </strong>
                    <p>
                      {request.category} | INR {request.amount}
                    </p>
                    <p>
                      {request.spendMode ?? "REIMBURSEMENT"}
                      {request.cardLabel ? ` | ${request.cardLabel}` : ""}
                      {request.cardLast4 ? ` ••••${request.cardLast4}` : ""}
                    </p>
                    <p>{request.policyNote ?? "Queued for policy review"}</p>
                    <p>
                      Policy: {request.policyStatus}
                      {request.receiptAssetId
                        ? " | Receipt attached"
                        : " | No receipt yet"}
                      {request.automationState
                        ? ` | Automation ${request.automationState}`
                        : ""}
                    </p>
                    <p>
                      Submitted {formatDate(request.submittedAt) ?? "today"}
                      {request.approvedAt
                        ? ` | Approved ${formatDate(request.approvedAt)}`
                        : ""}
                      {request.flaggedAt
                        ? ` | Flagged ${formatDate(request.flaggedAt)}`
                        : ""}
                      {request.reimbursedAt
                        ? ` | Reimbursed ${formatDate(request.reimbursedAt)}`
                        : ""}
                    </p>
                    {request.policyReasons?.length ? (
                      <p>{request.policyReasons.join(" ")}</p>
                    ) : null}
                    {request.receiptExtraction ? (
                      <p>
                        Extraction:{" "}
                        {request.receiptExtraction.extractedMerchant} / INR{" "}
                        {request.receiptExtraction.extractedAmount} /{" "}
                        {Math.round(request.receiptExtraction.confidence * 100)}
                        % confidence
                      </p>
                    ) : null}
                    {request.budgetLinks?.length ? (
                      <p>
                        Budget links:{" "}
                        {request.budgetLinks
                          .map(
                            (link) =>
                              `${link.appliedMode} -> ${link.budgetTeam ?? "Budget"} / ${link.budgetOwner ?? "Owner"}${link.releasedAt ? " (released)" : ""}`,
                          )
                          .join(" | ")}
                      </p>
                    ) : (
                      <p>No budget allocation linked yet.</p>
                    )}
                  </div>
                  <div className="hero-actions">
                    <span>{request.status}</span>
                    <input
                      value={decisionNoteByRequest[request.id] ?? ""}
                      onChange={(event) =>
                        setDecisionNoteByRequest((current) => ({
                          ...current,
                          [request.id]: event.target.value,
                        }))
                      }
                      placeholder="Finance decision note"
                    />
                    <button
                      className="button button-secondary"
                      type="button"
                      onClick={() => setSelectedRequestId(request.id)}
                    >
                      Inspect readiness
                    </button>
                    <button
                      className="button button-secondary"
                      type="button"
                      disabled={
                        !["PENDING", "FLAGGED"].includes(request.status)
                      }
                      onClick={() => void updateStatus(request.id, "APPROVED")}
                    >
                      Approve
                    </button>
                    <button
                      className="button button-secondary"
                      type="button"
                      disabled={
                        !["PENDING", "APPROVED"].includes(request.status)
                      }
                      onClick={() => void updateStatus(request.id, "FLAGGED")}
                    >
                      Flag
                    </button>
                    <button
                      className="button button-secondary"
                      type="button"
                      disabled={request.status !== "APPROVED"}
                      onClick={() =>
                        void updateStatus(request.id, "REIMBURSED")
                      }
                    >
                      Mark reimbursed
                    </button>
                    <select
                      value={selectedBudgetByRequest[request.id] ?? ""}
                      onChange={(event) =>
                        setSelectedBudgetByRequest((current) => ({
                          ...current,
                          [request.id]: event.target.value,
                        }))
                      }
                    >
                      <option value="">Select budget line</option>
                      {budgetAllocations.map((line) => (
                        <option key={line.id} value={line.id}>
                          {line.team} / {line.owner} / {line.period}
                        </option>
                      ))}
                    </select>
                    <button
                      className="button button-secondary"
                      type="button"
                      disabled={
                        !selectedBudgetByRequest[request.id] ||
                        applyingBudgetId === `${request.id}-COMMITTED`
                      }
                      onClick={() => void applyBudget(request.id, "COMMITTED")}
                    >
                      {applyingBudgetId === `${request.id}-COMMITTED`
                        ? "Reserving..."
                        : "Reserve budget"}
                    </button>
                    <button
                      className="button button-secondary"
                      type="button"
                      disabled={
                        !selectedBudgetByRequest[request.id] ||
                        applyingBudgetId === `${request.id}-ACTUAL`
                      }
                      onClick={() => void applyBudget(request.id, "ACTUAL")}
                    >
                      {applyingBudgetId === `${request.id}-ACTUAL`
                        ? "Posting..."
                        : "Post actual"}
                    </button>
                    <label className="button button-secondary">
                      {uploadingReceiptId === request.id
                        ? "Uploading..."
                        : request.receiptAssetId
                          ? "Replace receipt"
                          : "Attach receipt"}
                      <input
                        type="file"
                        accept=".pdf,.png,.jpg,.jpeg,.webp"
                        hidden
                        disabled={uploadingReceiptId === request.id}
                        onChange={(event) => {
                          const file = event.target.files?.[0] ?? null;
                          void handleReceiptUpload(request.id, file);
                          event.currentTarget.value = "";
                        }}
                      />
                    </label>
                  </div>
                </div>
              ))
            ) : (
              <p className="muted">
                {loading ? "Loading spend queue..." : "No spend requests yet."}
              </p>
            )}
          </div>
          <div className="hero-actions">
            <button
              className="button button-secondary"
              type="button"
              onClick={() => void exportSpend("csv")}
            >
              Export CSV
            </button>
            <button
              className="button button-secondary"
              type="button"
              onClick={() => void exportSpend("json")}
            >
              Export JSON
            </button>
            <button
              className="button button-secondary"
              type="button"
              onClick={() => void runAutomationSweep()}
            >
              Run automation
            </button>
            <button
              className="button button-secondary"
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((current) => Math.max(1, current - 1))}
            >
              Previous requests
            </button>
            <button
              className="button button-secondary"
              type="button"
              disabled={!hasNextPage}
              onClick={() => setPage((current) => current + 1)}
            >
              Next requests
            </button>
          </div>
        </article>

        <article className="panel auth-card workspace-wide">
          <div className="eyebrow">Readiness</div>
          <h2>{activeRequest?.employee ?? "Select a spend request"}</h2>
          {selectedReadiness ? (
            <div className="workspace-list">
              <div className="workspace-list-item">
                <div>
                  <strong>Approval / reimbursement posture</strong>
                  <p>
                    Whether this request is ready for the next finance action.
                  </p>
                </div>
                <span>
                  {selectedReadiness.canApprove ? "Approve OK" : "Hold"} /{" "}
                  {selectedReadiness.canReimburse ? "Reimburse OK" : "Hold"}
                </span>
              </div>
              <div className="workspace-list-item">
                <div>
                  <strong>Accounting summary</strong>
                  <p>
                    {selectedAccountingSummary?.journalCount
                      ? `${selectedAccountingSummary.journalCount} journals posted for ${selectedAccountingSummary.employee}.`
                      : "No approval or reimbursement journals posted yet."}
                  </p>
                  <p>
                    {selectedAccountingSummary
                      ? `Debits ${selectedAccountingSummary.totalDebit} | Credits ${selectedAccountingSummary.totalCredit}`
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
              <div className="workspace-list-item">
                <div>
                  <strong>Blockers</strong>
                  <p>
                    {selectedReadiness.blockers.length
                      ? selectedReadiness.blockers.join(" ")
                      : "No hard blockers."}
                  </p>
                </div>
                <span>{selectedReadiness.blockers.length}</span>
              </div>
              <div className="workspace-list-item">
                <div>
                  <strong>Warnings</strong>
                  <p>
                    {selectedReadiness.warnings.length
                      ? selectedReadiness.warnings.join(" ")
                      : "No warnings."}
                  </p>
                </div>
                <span>{selectedReadiness.warnings.length}</span>
              </div>
              <div className="workspace-list-item">
                <div>
                  <strong>Recommended actions</strong>
                  <p>
                    {selectedReadiness.recommendedActions.length
                      ? selectedReadiness.recommendedActions.join(" ")
                      : "No extra action suggested."}
                  </p>
                </div>
                <span>Finance</span>
              </div>
              {activeRequest?.receiptExtraction ? (
                <div className="workspace-list-item">
                  <div>
                    <strong>Receipt extraction</strong>
                    <p>
                      {activeRequest?.receiptExtraction?.sourceName} |{" "}
                      {activeRequest?.receiptExtraction?.extractedCategory}
                    </p>
                    <p>
                      {activeRequest?.receiptExtraction?.extractedMerchant} |
                      INR {activeRequest?.receiptExtraction?.extractedAmount}
                    </p>
                  </div>
                  <span>
                    {Math.round(
                      (activeRequest?.receiptExtraction?.confidence ?? 0) * 100,
                    )}
                    %
                  </span>
                </div>
              ) : null}
              {selectedAccountingSummary?.journals.length
                ? selectedAccountingSummary.journals.map((journal, index) => (
                    <div
                      className="workspace-list-item"
                      key={`${journal.reference}-${journal.entryDate}-${index}`}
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
          ) : (
            <p className="muted">
              Choose a spend request to inspect readiness.
            </p>
          )}
        </article>

        <article className="panel auth-card workspace-wide">
          <div className="eyebrow">Ops queue</div>
          <h2>Spend control queue</h2>
          <div className="workspace-list">
            {opsQueue?.items.length ? (
              opsQueue.items.map((item) => (
                <div className="workspace-list-item" key={`ops-${item.id}`}>
                  <div>
                    <strong>
                      {item.employee} - {item.merchant}
                    </strong>
                    <p>
                      {item.category} | INR {item.amount} | {item.status}
                    </p>
                    <p>{item.reasons.join(" ")}</p>
                  </div>
                  <div className="workspace-stack">
                    <span>{item.priority}</span>
                    <button
                      className="button button-secondary"
                      type="button"
                      onClick={() => setSelectedRequestId(item.id)}
                    >
                      Focus request
                    </button>
                  </div>
                </div>
              ))
            ) : (
              <p className="muted">
                No spend ops issues for the current filters.
              </p>
            )}
          </div>
        </article>
      </section>
    </SiteFrame>
  );
}
