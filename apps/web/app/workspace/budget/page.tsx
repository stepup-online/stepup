"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { SiteFrame } from "../../../components/site-frame";
import { authorizedRequest } from "../../../lib/auth/api";
import { getAuthToken } from "../../../lib/auth/storage";

type BudgetAllocation = {
  id: string;
  team: string;
  owner: string;
  period: "MONTH" | "QUARTER" | "YEAR";
  allocated: number;
  committed: number;
  actual: number;
  forecastCommitted?: number;
  forecastActual?: number;
  status: "ACTIVE" | "LOCKED" | "ARCHIVED";
  riskLevel: "LOW" | "MEDIUM" | "HIGH";
  reviewNote?: string | null;
  variance: number;
  utilizationPercent: number;
  spendPercent: number;
  overAllocated: boolean;
  overCommitted: boolean;
  forecastVariance?: number;
  forecastUtilizationPercent?: number;
  versionNumber?: number;
  lastReviewedAt?: string | null;
  approvedAt?: string | null;
  lockedAt?: string | null;
  archivedAt?: string | null;
  versionPreview?: Array<{
    id: string;
    versionNumber: number;
    changeNote?: string | null;
    createdAt: string;
    snapshotJson?: Record<string, unknown>;
  }>;
  linkedSpend?: Array<{
    id: string;
    spendRequestId: string;
    appliedMode: "COMMITTED" | "ACTUAL";
    amount: number;
    releasedAt?: string | null;
    createdAt?: string | null;
    employee?: string | null;
    merchant?: string | null;
    category?: string | null;
    spendStatus?: string | null;
  }>;
  linkedSpendPreview?: Array<{
    id: string;
    spendRequestId: string;
    appliedMode: "COMMITTED" | "ACTUAL";
    amount: number;
    releasedAt?: string | null;
    employee?: string | null;
    merchant?: string | null;
    category?: string | null;
    spendStatus?: string | null;
  }>;
  committedSpendCount?: number;
  actualSpendCount?: number;
};

type BudgetSummary = {
  totalAllocations: number;
  allocated: number;
  committed: number;
  actual: number;
  forecastCommitted?: number;
  forecastActual?: number;
  locked: number;
  active: number;
  archived: number;
  approved: number;
  highRisk: number;
  mediumRisk: number;
  overAllocated: number;
  totalVariance: number;
  utilizationPercent: number;
  reviewCoverage: number;
};

type ReviewQueue = {
  items: BudgetAllocation[];
  total: number;
};

type BudgetReadiness = {
  allocationId: string;
  blockers: string[];
  warnings: string[];
  recommendedActions: string[];
  canLock: boolean;
  canArchive: boolean;
};

type BudgetOpsItem = {
  id: string;
  team: string;
  owner: string;
  period: string;
  status: string;
  riskLevel: string;
  priority: "CRITICAL" | "HIGH" | "MEDIUM";
  reasons: string[];
  utilizationPercent: number;
  variance: number;
};

type BudgetOpsQueue = {
  items: BudgetOpsItem[];
  total: number;
  critical: number;
  high: number;
  medium: number;
};

type BudgetAccountingSummary = {
  allocationId: string;
  team: string;
  owner: string;
  period: string;
  status: string;
  linkedSpendCount: number;
  committedLinkCount: number;
  actualLinkCount: number;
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

type BudgetAlertSweepResult = {
  alertsCreated: number;
  recipientCount: number;
  linesReviewed: number;
};

type BudgetExportResponse = {
  format: "csv" | "json";
  generatedAt: string;
  data: string | Record<string, unknown>;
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

export default function WorkspaceBudgetPage() {
  const [allocations, setAllocations] = useState<BudgetAllocation[]>([]);
  const [summary, setSummary] = useState<BudgetSummary | null>(null);
  const [reviewQueue, setReviewQueue] = useState<ReviewQueue | null>(null);
  const [opsQueue, setOpsQueue] = useState<BudgetOpsQueue | null>(null);
  const [selectedAllocationId, setSelectedAllocationId] = useState("");
  const [selectedReadiness, setSelectedReadiness] = useState<BudgetReadiness | null>(null);
  const [selectedAccountingSummary, setSelectedAccountingSummary] = useState<BudgetAccountingSummary | null>(null);
  const [reviewNoteByAllocation, setReviewNoteByAllocation] = useState<Record<string, string>>({});
  const [revisionDraftByAllocation, setRevisionDraftByAllocation] = useState<
    Record<
      string,
      {
        allocated: string;
        forecastCommitted: string;
        forecastActual: string;
      }
    >
  >({});
  const [message, setMessage] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [periodFilter, setPeriodFilter] = useState("ALL");
  const [riskFilter, setRiskFilter] = useState("ALL");
  const [page, setPage] = useState(1);
  const [hasNextPage, setHasNextPage] = useState(false);
  const selectedAllocation = allocations.find((item) => item.id === selectedAllocationId) ?? null;

  async function exportBudget(format: "csv" | "json") {
    const token = getAuthToken();
    if (!token) return;

    setMessage(`Exporting budget ${format.toUpperCase()}...`);

    try {
      const params = new URLSearchParams({
        format,
        page: String(page),
        pageSize: "50",
        period: periodFilter,
        risk: riskFilter
      });
      if (query.trim()) params.set("q", query.trim());
      if (statusFilter !== "ALL") params.set("status", statusFilter);
      const response = await authorizedRequest<BudgetExportResponse>(`/api/v1/budget/export?${params.toString()}`, token);
      const content =
        format === "json" ? JSON.stringify(response.data, null, 2) : String(response.data ?? "");
      downloadFile(
        `budget-export-${new Date(response.generatedAt).toISOString().slice(0, 10)}.${format}`,
        content,
        format === "json" ? "application/json;charset=utf-8" : "text/csv;charset=utf-8"
      );
      setMessage(`Exported budget ${format.toUpperCase()}.`);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Unable to export budget data.");
    }
  }

  async function loadBudget() {
    const token = getAuthToken();
    if (!token) return;
    setLoading(true);
    const params = new URLSearchParams({
      page: String(page),
      pageSize: "12",
      period: periodFilter,
      risk: riskFilter
    });
    if (query.trim()) params.set("q", query.trim());
    if (statusFilter !== "ALL") params.set("status", statusFilter);
    const [allocationResult, summaryResult, reviewResult, opsResult] = await Promise.all([
      authorizedRequest<PaginatedResult<BudgetAllocation>>(`/api/v1/budget/allocations?${params.toString()}`, token),
      authorizedRequest<BudgetSummary>(`/api/v1/budget/summary?period=${periodFilter}`, token),
      authorizedRequest<ReviewQueue>(`/api/v1/budget/review-queue?period=${periodFilter}&risk=${riskFilter}`, token),
      authorizedRequest<BudgetOpsQueue>(`/api/v1/budget/ops-queue?period=${periodFilter}&risk=${riskFilter}`, token)
    ]);
    setAllocations(allocationResult.items);
    setHasNextPage(allocationResult.meta.hasNextPage);
    setSummary(summaryResult);
    setReviewQueue(reviewResult);
    setOpsQueue(opsResult);
    const nextSelectedId =
      allocationResult.items.find((item) => item.id === selectedAllocationId)?.id ??
      allocationResult.items[0]?.id ??
      "";
    setSelectedAllocationId(nextSelectedId);
    setReviewNoteByAllocation((current) => {
      const next = { ...current };
      for (const allocation of allocationResult.items) {
        if (next[allocation.id] === undefined) {
          next[allocation.id] = allocation.reviewNote ?? "";
        }
      }
      return next;
    });
    setRevisionDraftByAllocation((current) => {
      const next = { ...current };
      for (const allocation of allocationResult.items) {
        next[allocation.id] = {
          allocated: String(allocation.allocated ?? 0),
          forecastCommitted: String(allocation.forecastCommitted ?? 0),
          forecastActual: String(allocation.forecastActual ?? 0)
        };
      }
      return next;
    });
    setLoading(false);
  }

  useEffect(() => {
    void loadBudget();
  }, [page, query, statusFilter, periodFilter, riskFilter]);

  useEffect(() => {
    const token = getAuthToken();
    if (!token || !selectedAllocationId) {
      setSelectedReadiness(null);
      setSelectedAccountingSummary(null);
      return;
    }

    void Promise.all([
      authorizedRequest<BudgetReadiness>(`/api/v1/budget/allocations/${selectedAllocationId}/readiness`, token).catch(() => null),
      authorizedRequest<BudgetAccountingSummary>(`/api/v1/budget/allocations/${selectedAllocationId}/accounting-summary`, token).catch(() => null)
    ]).then(([readinessResponse, accountingResponse]) => {
      setSelectedReadiness(readinessResponse);
      setSelectedAccountingSummary(accountingResponse);
    });
  }, [selectedAllocationId, allocations]);

  async function createBudgetLine(formData: FormData) {
    const token = getAuthToken();
    if (!token) return;

    setMessage("Creating budget allocation...");

    try {
      await authorizedRequest("/api/v1/budget/allocations", token, {
        method: "POST",
        body: JSON.stringify({
          team: String(formData.get("team") ?? "").trim(),
          owner: String(formData.get("owner") ?? "").trim(),
          period: String(formData.get("period") ?? "MONTH"),
          allocated: Number(formData.get("allocated") ?? 0),
          committed: Number(formData.get("committed") ?? 0),
          actual: Number(formData.get("actual") ?? 0),
          forecastCommitted: Number(formData.get("forecastCommitted") ?? 0),
          forecastActual: Number(formData.get("forecastActual") ?? 0),
          reviewNote: String(formData.get("reviewNote") ?? "").trim() || undefined
        })
      });
      setMessage("Budget allocation created.");
      await loadBudget();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Unable to create budget allocation.");
    }
  }

  async function updateAllocation(line: BudgetAllocation, status: BudgetAllocation["status"]) {
    const token = getAuthToken();
    if (!token) return;

    setMessage("Updating budget allocation...");

    try {
      await authorizedRequest(`/api/v1/budget/allocations/${line.id}`, token, {
        method: "PUT",
        body: JSON.stringify({
          status,
          allocated: Number(revisionDraftByAllocation[line.id]?.allocated ?? line.allocated ?? 0),
          forecastCommitted: Number(
            revisionDraftByAllocation[line.id]?.forecastCommitted ?? line.forecastCommitted ?? 0
          ),
          forecastActual: Number(revisionDraftByAllocation[line.id]?.forecastActual ?? line.forecastActual ?? 0),
          reviewNote:
            reviewNoteByAllocation[line.id]?.trim() ||
            (status === "LOCKED"
              ? line.reviewNote || "Locked after finance review."
              : line.reviewNote || undefined)
        })
      });
      setMessage(`Budget allocation marked ${status}.`);
      await loadBudget();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Unable to update budget allocation.");
    }
  }

  function updateRevisionDraft(
    allocationId: string,
    field: "allocated" | "forecastCommitted" | "forecastActual",
    value: string
  ) {
    setRevisionDraftByAllocation((current) => ({
      ...current,
      [allocationId]: {
        allocated: current[allocationId]?.allocated ?? "0",
        forecastCommitted: current[allocationId]?.forecastCommitted ?? "0",
        forecastActual: current[allocationId]?.forecastActual ?? "0",
        [field]: value
      }
    }));
  }

  async function runAlertSweep() {
    const token = getAuthToken();
    if (!token) return;

    setMessage("Running finance alert sweep...");

    try {
      const result = await authorizedRequest<BudgetAlertSweepResult>("/api/v1/budget/alert-sweep", token, {
        method: "POST",
        body: JSON.stringify({
          period: periodFilter,
          risk: riskFilter,
          notifyAllAdmins: true
        })
      });
      setMessage(
        result.alertsCreated
          ? `Budget alerts sent for ${result.alertsCreated} at-risk lines to ${result.recipientCount} recipients.`
          : `No at-risk budget lines found across ${result.linesReviewed} reviewed lines.`
      );
      await loadBudget();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Unable to run budget alert sweep.");
    }
  }

  return (
    <SiteFrame>
      <section className="page-hero compact-hero">
        <div className="page-copy">
          <div className="eyebrow">StepUp Budget</div>
          <h1>Plan allocations, review burn risk, and lock spend posture before it slips.</h1>
          <p>
            Budget now runs as an operating control surface with period tagging, risk grading,
            review notes, and lock/archive actions instead of only a variance spreadsheet.
          </p>
          <div className="hero-actions">
            <Link className="button button-primary" href="/workspace/spend">Open Spend</Link>
            <Link className="button button-secondary" href="/workspace/books">Open Books</Link>
          </div>
        </div>
        <div className="page-visual page-image-card">
          <Image
            src="/assets/generated/Luxury_enterprise_analytics_dashboard_with_charts__981903ec4f.jpeg"
            alt="StepUp Budget"
            width={960}
            height={720}
          />
        </div>
      </section>

      <section className="section workspace-grid">
        <article className="panel auth-card">
          <div className="eyebrow">Summary</div>
          <h2>Budget posture</h2>
          <div className="workspace-metrics">
            <div><strong>Lines</strong><p>{summary?.totalAllocations ?? 0}</p></div>
            <div><strong>Allocated</strong><p>{summary?.allocated ?? 0}</p></div>
            <div><strong>Committed</strong><p>{summary?.committed ?? 0}</p></div>
            <div><strong>Actual</strong><p>{summary?.actual ?? 0}</p></div>
            <div><strong>Forecast committed</strong><p>{summary?.forecastCommitted ?? 0}</p></div>
            <div><strong>Forecast actual</strong><p>{summary?.forecastActual ?? 0}</p></div>
            <div><strong>Variance</strong><p>{summary?.totalVariance ?? 0}</p></div>
            <div><strong>Utilization</strong><p>{summary?.utilizationPercent ?? 0}%</p></div>
            <div><strong>Approved</strong><p>{summary?.approved ?? 0}</p></div>
            <div><strong>Locked</strong><p>{summary?.locked ?? 0}</p></div>
            <div><strong>High risk</strong><p>{summary?.highRisk ?? 0}</p></div>
            <div><strong>Medium risk</strong><p>{summary?.mediumRisk ?? 0}</p></div>
            <div><strong>Over budget</strong><p>{summary?.overAllocated ?? 0}</p></div>
            <div><strong>Review coverage</strong><p>{summary?.reviewCoverage ?? 0}%</p></div>
          </div>
          <div className="workspace-list">
            <div className="workspace-list-item">
              <div>
                <strong>Active / archived</strong>
                <p>Budget lines still in play</p>
              </div>
              <span>{summary?.active ?? 0} / {summary?.archived ?? 0}</span>
            </div>
            <div className="workspace-list-item">
              <div>
                <strong>Finance watchlist</strong>
                <p>Lines needing review or a lock decision</p>
              </div>
              <span>{reviewQueue?.total ?? 0}</span>
            </div>
            <div className="workspace-list-item">
              <div>
                <strong>Ops queue</strong>
                <p>Critical and high-control issues across the budget book.</p>
              </div>
              <span>{opsQueue?.critical ?? 0} / {opsQueue?.high ?? 0}</span>
            </div>
            <div className="workspace-list-item">
              <div>
                <strong>Spend-linked lines</strong>
                <p>Budget lines already tied to live spend activity.</p>
              </div>
              <span>{allocations.filter((item) => (item.linkedSpend?.length ?? 0) > 0).length}</span>
            </div>
          </div>
        </article>

        <article className="panel auth-card">
          <div className="eyebrow">Allocation</div>
          <h2>Create budget line</h2>
          <form className="auth-form workspace-form" action={(fd) => void createBudgetLine(fd)}>
            <label className="field"><span>Team</span><input name="team" placeholder="Customer Success" required /></label>
            <label className="field"><span>Owner</span><input name="owner" placeholder="Kunal" required /></label>
            <label className="field"><span>Period</span>
              <select name="period" defaultValue="MONTH">
                <option value="MONTH">MONTH</option>
                <option value="QUARTER">QUARTER</option>
                <option value="YEAR">YEAR</option>
              </select>
            </label>
            <label className="field"><span>Allocated</span><input name="allocated" type="number" defaultValue={0} /></label>
            <label className="field"><span>Committed</span><input name="committed" type="number" defaultValue={0} /></label>
            <label className="field"><span>Actual</span><input name="actual" type="number" defaultValue={0} /></label>
            <label className="field"><span>Forecast committed</span><input name="forecastCommitted" type="number" defaultValue={0} /></label>
            <label className="field"><span>Forecast actual</span><input name="forecastActual" type="number" defaultValue={0} /></label>
            <label className="field"><span>Review note</span><textarea name="reviewNote" rows={3} placeholder="Finance context, exception reason, or lock rationale." /></label>
            {message ? <p className="muted">{message}</p> : null}
            <button className="button button-secondary" type="submit">Add budget line</button>
          </form>
        </article>

        <article className="panel auth-card workspace-wide">
          <div className="eyebrow">Variance view</div>
          <h2>Department budgets</h2>
          <form
            className="auth-form workspace-form"
            action={(formData) => {
              setQuery(String(formData.get("q") ?? "").trim());
              setStatusFilter(String(formData.get("status") ?? "ALL"));
              setPeriodFilter(String(formData.get("period") ?? "ALL"));
              setRiskFilter(String(formData.get("risk") ?? "ALL"));
              setPage(1);
            }}
          >
            <label className="field"><span>Search</span><input name="q" defaultValue={query} placeholder="Search team, owner, or review note" /></label>
            <label className="field"><span>Status</span>
              <select name="status" value={statusFilter} onChange={(event) => { setStatusFilter(event.target.value); setPage(1); }}>
                <option value="ALL">ALL</option>
                <option value="ACTIVE">ACTIVE</option>
                <option value="LOCKED">LOCKED</option>
                <option value="ARCHIVED">ARCHIVED</option>
              </select>
            </label>
            <label className="field"><span>Period</span>
              <select name="period" value={periodFilter} onChange={(event) => { setPeriodFilter(event.target.value); setPage(1); }}>
                <option value="ALL">ALL</option>
                <option value="MONTH">MONTH</option>
                <option value="QUARTER">QUARTER</option>
                <option value="YEAR">YEAR</option>
              </select>
            </label>
            <label className="field"><span>Risk</span>
              <select name="risk" value={riskFilter} onChange={(event) => { setRiskFilter(event.target.value); setPage(1); }}>
                <option value="ALL">ALL</option>
                <option value="LOW">LOW</option>
                <option value="MEDIUM">MEDIUM</option>
                <option value="HIGH">HIGH</option>
              </select>
            </label>
            <button className="button button-secondary" type="submit">Filter budget lines</button>
          </form>
          <div className="workspace-list">
            {allocations.length ? allocations.map((line) => (
              <div className="workspace-list-item" key={line.id}>
                <div>
                  <strong>{line.team}</strong>
                  <p>Owner: {line.owner} | Period: {line.period}</p>
                  <p>Allocated {line.allocated} | Committed {line.committed} | Actual {line.actual}</p>
                  <p>
                    Forecast committed {line.forecastCommitted ?? 0} | Forecast actual {line.forecastActual ?? 0}
                  </p>
                  <p>Risk {line.riskLevel} | Utilization {line.utilizationPercent}% | Spend {line.spendPercent}%</p>
                  <p>
                    Forecast utilization {line.forecastUtilizationPercent ?? 0}% | Version v{line.versionNumber ?? 1}
                    {line.lastReviewedAt ? ` | Last reviewed ${formatDate(line.lastReviewedAt)}` : ""}
                  </p>
                  <p>
                    Linked spend: {line.committedSpendCount ?? 0} committed / {line.actualSpendCount ?? 0} actual
                  </p>
                  {line.reviewNote ? <p>{line.reviewNote}</p> : null}
                  {line.linkedSpendPreview?.length ? (
                    <p>
                      Recent linked spend:{" "}
                      {line.linkedSpendPreview
                        .map((item) =>
                          `${item.employee ?? "Employee"} at ${item.merchant ?? "Merchant"} (${item.appliedMode}${item.releasedAt ? ", released" : ""})`
                        )
                        .join(" | ")}
                    </p>
                  ) : (
                    <p>No spend linked yet.</p>
                  )}
                  <p>
                    {line.approvedAt ? `Reviewed ${formatDate(line.approvedAt)}` : "Pending review"}
                    {line.lockedAt ? ` | Locked ${formatDate(line.lockedAt)}` : ""}
                    {line.archivedAt ? ` | Archived ${formatDate(line.archivedAt)}` : ""}
                  </p>
                </div>
                <div className="hero-actions">
                  <span>{line.status}</span>
                  <span>{line.variance >= 0 ? `Under by ${line.variance}` : `Over by ${Math.abs(line.variance)}`}</span>
                  <input
                    type="number"
                    value={revisionDraftByAllocation[line.id]?.allocated ?? String(line.allocated ?? 0)}
                    onChange={(event) => updateRevisionDraft(line.id, "allocated", event.target.value)}
                    placeholder="Allocated"
                  />
                  <input
                    type="number"
                    value={revisionDraftByAllocation[line.id]?.forecastCommitted ?? String(line.forecastCommitted ?? 0)}
                    onChange={(event) => updateRevisionDraft(line.id, "forecastCommitted", event.target.value)}
                    placeholder="Forecast committed"
                  />
                  <input
                    type="number"
                    value={revisionDraftByAllocation[line.id]?.forecastActual ?? String(line.forecastActual ?? 0)}
                    onChange={(event) => updateRevisionDraft(line.id, "forecastActual", event.target.value)}
                    placeholder="Forecast actual"
                  />
                  <input
                    value={reviewNoteByAllocation[line.id] ?? ""}
                    onChange={(event) =>
                      setReviewNoteByAllocation((current) => ({
                        ...current,
                        [line.id]: event.target.value
                      }))
                    }
                    placeholder="Finance review note"
                  />
                  <button className="button button-secondary" type="button" onClick={() => setSelectedAllocationId(line.id)}>Inspect readiness</button>
                  <button className="button button-secondary" type="button" disabled={line.status === "ACTIVE"} onClick={() => void updateAllocation(line, "ACTIVE")}>Approve</button>
                  <button className="button button-secondary" type="button" disabled={line.status === "LOCKED"} onClick={() => void updateAllocation(line, "LOCKED")}>Lock</button>
                  <button className="button button-secondary" type="button" disabled={line.status === "ARCHIVED"} onClick={() => void updateAllocation(line, "ARCHIVED")}>Archive</button>
                </div>
              </div>
            )) : <p className="muted">{loading ? "Loading budget lines..." : "No budget allocations yet."}</p>}
          </div>
          <div className="hero-actions">
            <button className="button button-primary" type="button" onClick={() => void runAlertSweep()}>
              Run alert sweep
            </button>
            <button className="button button-secondary" type="button" onClick={() => void exportBudget("csv")}>
              Export CSV
            </button>
            <button className="button button-secondary" type="button" onClick={() => void exportBudget("json")}>
              Export JSON
            </button>
            <button className="button button-secondary" type="button" disabled={page <= 1} onClick={() => setPage((current) => Math.max(1, current - 1))}>Previous lines</button>
            <button className="button button-secondary" type="button" disabled={!hasNextPage} onClick={() => setPage((current) => current + 1)}>Next lines</button>
          </div>
        </article>

        <article className="panel auth-card workspace-wide">
          <div className="eyebrow">Readiness</div>
          <h2>{selectedAllocation?.team ?? "Select a budget line"}</h2>
          {selectedReadiness ? (
            <div className="workspace-list">
              {selectedAllocation ? (
                <div className="workspace-list-item">
                  <div>
                    <strong>Forecast posture</strong>
                    <p>
                      Allocated {selectedAllocation.allocated} | Forecast committed {selectedAllocation.forecastCommitted ?? 0}
                      {" | "}Forecast actual {selectedAllocation.forecastActual ?? 0}
                    </p>
                    <p>
                      Forecast variance {selectedAllocation.forecastVariance ?? 0} | Forecast utilization{" "}
                      {selectedAllocation.forecastUtilizationPercent ?? 0}% | Version v{selectedAllocation.versionNumber ?? 1}
                    </p>
                  </div>
                  <span>{selectedAllocation.riskLevel}</span>
                </div>
              ) : null}
              <div className="workspace-list-item">
                <div>
                  <strong>Lock / archive posture</strong>
                  <p>Whether the line can move into tighter finance control.</p>
                </div>
                <span>{selectedReadiness.canLock ? "Lock OK" : "Hold"} / {selectedReadiness.canArchive ? "Archive OK" : "Hold"}</span>
              </div>
              <div className="workspace-list-item">
                <div>
                  <strong>Accounting summary</strong>
                  <p>
                    {selectedAccountingSummary?.journalCount
                      ? `${selectedAccountingSummary.journalCount} journals traced from ${selectedAccountingSummary.linkedSpendCount} linked spend requests.`
                      : "No linked spend journals traced for this budget line yet."}
                  </p>
                  <p>
                    {selectedAccountingSummary
                      ? `Committed links ${selectedAccountingSummary.committedLinkCount} | Actual links ${selectedAccountingSummary.actualLinkCount} | Dr ${selectedAccountingSummary.totalDebit} | Cr ${selectedAccountingSummary.totalCredit}`
                      : "Waiting for accounting summary."}
                  </p>
                </div>
                <Link className="button button-secondary" href="/workspace/books">
                  Open Books
                </Link>
              </div>
              <div className="workspace-list-item">
                <div>
                  <strong>Blockers</strong>
                  <p>{selectedReadiness.blockers.length ? selectedReadiness.blockers.join(" ") : "No hard blockers."}</p>
                </div>
                <span>{selectedReadiness.blockers.length}</span>
              </div>
              <div className="workspace-list-item">
                <div>
                  <strong>Warnings</strong>
                  <p>{selectedReadiness.warnings.length ? selectedReadiness.warnings.join(" ") : "No warnings."}</p>
                </div>
                <span>{selectedReadiness.warnings.length}</span>
              </div>
              <div className="workspace-list-item">
                <div>
                  <strong>Recommended actions</strong>
                  <p>{selectedReadiness.recommendedActions.length ? selectedReadiness.recommendedActions.join(" ") : "No additional action suggested."}</p>
                </div>
                <span>Finance</span>
              </div>
              {selectedAllocation?.versionPreview?.length ? (
                <div className="workspace-list-item">
                  <div>
                    <strong>Recent revisions</strong>
                    <p>
                      {selectedAllocation.versionPreview
                        .map((version) => `v${version.versionNumber} ${version.changeNote ?? "Budget revision recorded."}`)
                        .join(" | ")}
                    </p>
                  </div>
                  <span>{selectedAllocation.versionPreview.length}</span>
                </div>
              ) : null}
              {selectedAccountingSummary?.journals.length ? selectedAccountingSummary.journals.map((journal, index) => (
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
              )) : null}
            </div>
          ) : (
            <p className="muted">Choose a budget line to inspect readiness.</p>
          )}
        </article>

        <article className="panel auth-card workspace-wide">
          <div className="eyebrow">Ops queue</div>
          <h2>Budget control queue</h2>
          <div className="workspace-list">
            {opsQueue?.items.length ? opsQueue.items.map((item) => (
              <div className="workspace-list-item" key={`ops-${item.id}`}>
                <div>
                  <strong>{item.team}</strong>
                  <p>{item.owner} | {item.period} | {item.status} | {item.riskLevel}</p>
                  <p>{item.reasons.join(" ")}</p>
                </div>
                <div className="workspace-stack">
                  <span>{item.priority}</span>
                  <span>{item.utilizationPercent}% used</span>
                  <button className="button button-secondary" type="button" onClick={() => setSelectedAllocationId(item.id)}>Focus line</button>
                </div>
              </div>
            )) : <p className="muted">No budget ops issues for the current filters.</p>}
          </div>
        </article>

        <article className="panel auth-card workspace-wide">
          <div className="eyebrow">Review queue</div>
          <h2>Finance watchlist</h2>
          <div className="workspace-list">
            {reviewQueue?.items.length ? reviewQueue.items.map((item) => (
              <div className="workspace-list-item" key={`review-${item.id}`}>
                <div>
                  <strong>{item.team}</strong>
                  <p>{item.owner} | {item.period} | {item.riskLevel}</p>
                  <p>{item.overCommitted ? "Committed plus actuals exceed allocation." : "Needs finance review before lock."}</p>
                  {item.linkedSpendPreview?.length ? (
                    <p>
                      Watch spend:{" "}
                      {item.linkedSpendPreview
                        .map((link) => `${link.merchant ?? "Merchant"} (${link.appliedMode})`)
                        .join(" | ")}
                    </p>
                  ) : null}
                </div>
                <div className="workspace-stack">
                  <span>{item.utilizationPercent}% used</span>
                  <span>{item.committedSpendCount ?? 0} committed / {item.actualSpendCount ?? 0} actual</span>
                </div>
              </div>
            )) : <p className="muted">No watchlist items for the current filters.</p>}
          </div>
        </article>
      </section>
    </SiteFrame>
  );
}
