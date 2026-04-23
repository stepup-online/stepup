"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { SiteFrame } from "../../../components/site-frame";
import { authorizedRequest } from "../../../lib/auth/api";
import { getAuthToken } from "../../../lib/auth/storage";

type WorkOrderOption = {
  id: string;
  workOrderNo: string;
  batchCode: string;
  productName: string;
  status: string;
};

type NonConformance = {
  id: string;
  severity: string;
  status: string;
  description: string;
  correctiveAction: string | null;
  assignedTo: string | null;
  closedAt: string | null;
  workflowState?: {
    canAssign: boolean;
    canResolve: boolean;
    canClose: boolean;
    blockers: string[];
  };
};

type QualityInspection = {
  id: string;
  inspectionNo: string;
  checkpoint: string;
  inspectorName: string;
  status: string;
  notes: string | null;
  inspectedAt: string | null;
  manufacturingWorkOrderId: string | null;
  workOrder: WorkOrderOption | null;
  inspectionCount: number;
  openInspectionCount: number;
  passedInspectionCount: number;
  failedInspectionCount: number;
  openNonConformanceCount: number;
  criticalNonConformanceCount: number;
  latestInspectionAt: string | null;
  qualityStatus: string;
  closeReadiness: {
    canClose: boolean;
    blockingNonConformanceCount: number;
    blockingCriticalCount: number;
    blockingReasons: string[];
  };
  nonConformances: NonConformance[];
};

type InspectionReadiness = {
  inspectionId: string;
  inspectionNo: string;
  status: string;
  workOrderNo: string | null;
  openNonConformanceCount: number;
  blockingCriticalCount: number;
  canPassOrClose: boolean;
  blockers: string[];
};

type QualityNonConformance = NonConformance & {
  inspection: (QualityInspection & { workOrder: WorkOrderOption | null }) | null;
  workOrder: WorkOrderOption | null;
};

type QualitySummary = {
  totalInspections: number;
  openInspections: number;
  passedInspections: number;
  failedInspections: number;
  openNonConformances: number;
  criticalNonConformances: number;
  resolvedNonConformances: number;
  linkedWorkOrders: number;
  recentEvents: Array<{
    id: string;
    action: string;
    entityType: string;
    entityId: string;
    createdAt: string;
  }>;
};

type NonConformanceQueueResponse = {
  items: QualityNonConformance[];
  meta: PageMeta;
};

type PageMeta = {
  page: number;
  pageSize: number;
  total: number;
  hasNextPage: boolean;
};

type InspectionListResponse = {
  items: QualityInspection[];
  meta: PageMeta;
};

type WorkOrderListResponse = {
  items: WorkOrderOption[];
  meta: PageMeta;
};

type QualityExportResponse = {
  format: "json" | "csv";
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

export default function WorkspaceQualityPage() {
  const [items, setItems] = useState<QualityInspection[]>([]);
  const [summary, setSummary] = useState<QualitySummary | null>(null);
  const [queueItems, setQueueItems] = useState<QualityNonConformance[]>([]);
  const [queueMeta, setQueueMeta] = useState<PageMeta | null>(null);
  const [workOrders, setWorkOrders] = useState<WorkOrderOption[]>([]);
  const [meta, setMeta] = useState<PageMeta | null>(null);
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("ALL");
  const [queueQuery, setQueueQuery] = useState("");
  const [queueStatus, setQueueStatus] = useState("ALL");
  const [queueSeverity, setQueueSeverity] = useState("ALL");
  const [page, setPage] = useState(1);
  const [queuePage, setQueuePage] = useState(1);
  const [activeInspectionId, setActiveInspectionId] = useState("");
  const [readiness, setReadiness] = useState<InspectionReadiness | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const activeInspection = items.find((item) => item.id === activeInspectionId) ?? items[0] ?? null;

  async function loadQuality(nextPage = page, nextQueuePage = queuePage) {
    const token = getAuthToken();
    if (!token) return;

    setLoading(true);
    try {
      const params = new URLSearchParams({
        page: String(nextPage),
        pageSize: "8"
      });
      if (query.trim()) {
        params.set("q", query.trim());
      }
      if (status !== "ALL") {
        params.set("status", status);
      }

      const queueParams = new URLSearchParams({
        page: String(nextQueuePage),
        pageSize: "8"
      });
      if (queueQuery.trim()) {
        queueParams.set("q", queueQuery.trim());
      }
      if (queueStatus !== "ALL") {
        queueParams.set("status", queueStatus);
      }
      if (queueSeverity !== "ALL") {
        queueParams.set("severity", queueSeverity);
      }

      const [inspectionResult, summaryResult, workOrderResult, queueResult] = await Promise.all([
        authorizedRequest<InspectionListResponse>(`/api/v1/quality/inspections?${params.toString()}`, token),
        authorizedRequest<QualitySummary>("/api/v1/quality/summary", token),
        authorizedRequest<WorkOrderListResponse>("/api/v1/manufacturing/work-orders?pageSize=50", token),
        authorizedRequest<NonConformanceQueueResponse>(
          `/api/v1/quality/non-conformances?${queueParams.toString()}`,
          token
        )
      ]);

      setItems(inspectionResult.items);
      setMeta(inspectionResult.meta);
      setSummary(summaryResult);
      setWorkOrders(workOrderResult.items);
      setQueueItems(queueResult.items);
      setQueueMeta(queueResult.meta);
      if (!activeInspectionId && inspectionResult.items[0]?.id) {
        setActiveInspectionId(inspectionResult.items[0].id);
      }
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadQuality(1, 1);
  }, []);

  useEffect(() => {
    async function loadReadiness() {
      const token = getAuthToken();
      if (!token || !activeInspectionId) {
        setReadiness(null);
        return;
      }
      try {
        const result = await authorizedRequest<InspectionReadiness>(
          `/api/v1/quality/inspections/${activeInspectionId}/readiness`,
          token
        );
        setReadiness(result);
      } catch {
        setReadiness(null);
      }
    }

    void loadReadiness();
  }, [activeInspectionId, items]);

  async function handleSearch() {
    setPage(1);
    await loadQuality(1, queuePage);
  }

  async function handleQueueSearch() {
    setQueuePage(1);
    await loadQuality(page, 1);
  }

  async function handleCreateInspection(formData: FormData) {
    const token = getAuthToken();
    if (!token) return;

    setMessage("Creating inspection...");
    try {
      await authorizedRequest("/api/v1/quality/inspections", token, {
        method: "POST",
        body: JSON.stringify({
          inspectionNo: String(formData.get("inspectionNo") ?? "").trim(),
          manufacturingWorkOrderId: String(formData.get("manufacturingWorkOrderId") ?? "").trim() || undefined,
          checkpoint: String(formData.get("checkpoint") ?? "").trim(),
          inspectorName: String(formData.get("inspectorName") ?? "").trim(),
          status: String(formData.get("status") ?? "OPEN"),
          notes: String(formData.get("notes") ?? "").trim() || undefined
        })
      });
      setMessage("Inspection created.");
      await loadQuality(1, queuePage);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Unable to create inspection.");
    }
  }

  async function handleInspectionStatus(statusValue: string) {
    const token = getAuthToken();
    if (!token || !activeInspection) return;

    setMessage("Updating inspection...");
    try {
      await authorizedRequest(`/api/v1/quality/inspections/${activeInspection.id}/status`, token, {
        method: "PUT",
        body: JSON.stringify({ status: statusValue })
      });
      setMessage(`Inspection marked ${statusValue}.`);
      await loadQuality(page, queuePage);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Unable to update inspection.");
    }
  }

  async function handleCreateNonConformance(inspectionId: string, formData: FormData) {
    const token = getAuthToken();
    if (!token) return;

    setMessage("Creating non-conformance...");
    try {
      await authorizedRequest(`/api/v1/quality/inspections/${inspectionId}/non-conformances`, token, {
        method: "POST",
        body: JSON.stringify({
          severity: String(formData.get("severity") ?? "MEDIUM"),
          description: String(formData.get("description") ?? "").trim(),
          correctiveAction: String(formData.get("correctiveAction") ?? "").trim() || undefined,
          assignedTo: String(formData.get("assignedTo") ?? "").trim() || undefined
        })
      });
      setMessage("Non-conformance logged.");
      await loadQuality(page, queuePage);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Unable to add non-conformance.");
    }
  }

  async function handleNonConformanceStatus(
    nonConformanceId: string,
    statusValue: string,
    options?: { assignedTo?: string | null; correctiveAction?: string | null }
  ) {
    const token = getAuthToken();
    if (!token) return;

    setMessage("Updating non-conformance...");
    try {
      await authorizedRequest(`/api/v1/quality/non-conformances/${nonConformanceId}`, token, {
        method: "PUT",
        body: JSON.stringify({
          status: statusValue,
          assignedTo: options?.assignedTo || undefined,
          correctiveAction: options?.correctiveAction || undefined
        })
      });
      setMessage("Non-conformance updated.");
      await loadQuality(page, queuePage);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Unable to update non-conformance.");
    }
  }

  async function handleNonConformanceUpdate(nonConformanceId: string, formData: FormData) {
    const token = getAuthToken();
    if (!token) return;

    setMessage("Saving non-conformance plan...");
    try {
      await authorizedRequest(`/api/v1/quality/non-conformances/${nonConformanceId}`, token, {
        method: "PUT",
        body: JSON.stringify({
          status: String(formData.get("status") ?? "OPEN"),
          assignedTo: String(formData.get("assignedTo") ?? "").trim() || undefined,
          correctiveAction: String(formData.get("correctiveAction") ?? "").trim() || undefined
        })
      });
      setMessage("Non-conformance plan updated.");
      await loadQuality(page, queuePage);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Unable to save non-conformance plan.");
    }
  }

  async function handleExportQuality(format: "json" | "csv") {
    const token = getAuthToken();
    if (!token) return;

    setMessage(`Exporting quality ${format.toUpperCase()}...`);
    try {
      const response = await authorizedRequest<QualityExportResponse>(
        `/api/v1/quality/export?format=${format}`,
        token
      );
      const content = format === "json" ? JSON.stringify(response.data, null, 2) : String(response.data ?? "");
      downloadFile(
        `quality-export-${new Date(response.generatedAt).toISOString().slice(0, 10)}.${format}`,
        content,
        format === "json" ? "application/json;charset=utf-8" : "text/csv;charset=utf-8"
      );
      setMessage(`Quality ${format.toUpperCase()} exported.`);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Unable to export quality data.");
    }
  }

  return (
    <SiteFrame>
      <section className="page-hero compact-hero">
        <div className="page-copy">
          <div className="eyebrow">StepUp Quality</div>
          <h1>Inspections, non-conformances, and corrective action</h1>
          <p>
            Track inspection checkpoints, raise NCs, and close the loop with real corrective action
            against manufacturing work orders.
          </p>
          <div className="hero-actions">
            <Link className="button button-primary" href="/workspace/manufacturing">
              Open StepUp Manufacturing
            </Link>
            <Link className="button button-secondary" href="/workspace">
              Back to workspace
            </Link>
          </div>
        </div>
        <div className="page-visual page-image-card">
          <div className="workspace-metrics">
            <div>
              <strong>Inspections</strong>
              <p>{summary?.totalInspections ?? 0}</p>
            </div>
            <div>
              <strong>Open</strong>
              <p>{summary?.openInspections ?? 0}</p>
            </div>
            <div>
              <strong>Failed</strong>
              <p>{summary?.failedInspections ?? 0}</p>
            </div>
            <div>
              <strong>Critical NCs</strong>
              <p>{summary?.criticalNonConformances ?? 0}</p>
            </div>
            <div>
              <strong>Linked work orders</strong>
              <p>{summary?.linkedWorkOrders ?? 0}</p>
            </div>
          </div>
          <p className="muted">Quality board for batch and line-level checks.</p>
        </div>
      </section>

      <section className="section workspace-grid">
        <article className="panel auth-card">
          <div className="eyebrow">Snapshot</div>
          <h2>Quality summary</h2>
          <div className="workspace-metrics">
            <div>
              <strong>Open inspections</strong>
              <p>{summary?.openInspections ?? 0}</p>
            </div>
            <div>
              <strong>Passed</strong>
              <p>{summary?.passedInspections ?? 0}</p>
            </div>
            <div>
              <strong>Failed</strong>
              <p>{summary?.failedInspections ?? 0}</p>
            </div>
            <div>
              <strong>Open NCs</strong>
              <p>{summary?.openNonConformances ?? 0}</p>
            </div>
            <div>
              <strong>Resolved NCs</strong>
              <p>{summary?.resolvedNonConformances ?? 0}</p>
            </div>
          </div>
          <div className="hero-actions">
            <button className="button button-secondary" type="button" onClick={() => void handleExportQuality("json")}>
              Export JSON
            </button>
            <button className="button button-secondary" type="button" onClick={() => void handleExportQuality("csv")}>
              Export CSV
            </button>
          </div>
        </article>

        <article className="panel auth-card">
          <div className="eyebrow">Create</div>
          <h2>New inspection</h2>
          <form
            className="auth-form workspace-form"
            action={(formData) => {
              void handleCreateInspection(formData);
            }}
          >
            <label className="field">
              <span>Inspection no</span>
              <input name="inspectionNo" placeholder="QI-2026-001" required />
            </label>
            <label className="field">
              <span>Work order</span>
              <select name="manufacturingWorkOrderId" defaultValue="">
                <option value="">Standalone inspection</option>
                {workOrders.map((workOrder) => (
                  <option key={workOrder.id} value={workOrder.id}>
                    {workOrder.workOrderNo} - {workOrder.productName}
                  </option>
                ))}
              </select>
            </label>
            <label className="field">
              <span>Checkpoint</span>
              <input name="checkpoint" placeholder="Incoming dimensions / final fitment" required />
            </label>
            <label className="field">
              <span>Inspector</span>
              <input name="inspectorName" placeholder="QA Lead" required />
            </label>
            <label className="field">
              <span>Status</span>
              <select name="status" defaultValue="OPEN">
                <option value="OPEN">Open</option>
                <option value="HOLD">Hold</option>
                <option value="FAILED">Failed</option>
                <option value="PASSED">Passed</option>
                <option value="CLOSED">Closed</option>
              </select>
            </label>
            <label className="field">
              <span>Notes</span>
              <textarea name="notes" rows={3} placeholder="Capture measurement or process notes." />
            </label>
            {message ? <p className="muted">{message}</p> : null}
            <button className="button button-primary" type="submit">
              Create inspection
            </button>
          </form>
        </article>

        <article className="panel auth-card workspace-wide">
          <div className="eyebrow">List</div>
          <h2>Inspections and non-conformances</h2>
          <div className="auth-form workspace-form">
            <label className="field">
              <span>Search</span>
              <input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Inspection no, checkpoint, inspector"
              />
            </label>
            <label className="field">
              <span>Status</span>
              <select value={status} onChange={(event) => setStatus(event.target.value)}>
                <option value="ALL">All</option>
                <option value="OPEN">Open</option>
                <option value="HOLD">Hold</option>
                <option value="FAILED">Failed</option>
                <option value="PASSED">Passed</option>
                <option value="CLOSED">Closed</option>
              </select>
            </label>
            <button className="button button-secondary" type="button" onClick={() => void handleSearch()}>
              Refresh
            </button>
          </div>
          <div className="hero-actions">
            <button className="button button-secondary" type="button" onClick={() => void handleExportQuality("csv")}>
              Export queue
            </button>
            <button
              className="button button-secondary"
              type="button"
              disabled={page <= 1}
              onClick={() => {
                const nextPage = Math.max(1, page - 1);
                setPage(nextPage);
                void loadQuality(nextPage);
              }}
            >
              Previous
            </button>
            <button
              className="button button-secondary"
              type="button"
              disabled={!meta?.hasNextPage}
              onClick={() => {
                const nextPage = page + 1;
                setPage(nextPage);
                void loadQuality(nextPage);
              }}
            >
              Next
            </button>
          </div>
          <div className="workspace-list">
            {items.length ? (
              items.map((inspection) => (
                <button
                  key={inspection.id}
                  type="button"
                  className={`workspace-list-item workspace-list-button${activeInspection?.id === inspection.id ? " is-active" : ""}`}
                  onClick={() => setActiveInspectionId(inspection.id)}
                >
                  <div>
                    <strong>
                      {inspection.inspectionNo} - {inspection.checkpoint}
                    </strong>
                    <p>
                      {inspection.inspectorName} | {inspection.status} | {inspection.qualityStatus} |{" "}
                      {inspection.workOrder ? `${inspection.workOrder.workOrderNo} (${inspection.workOrder.productName})` : "Standalone"}
                    </p>
                    <p>
                      {inspection.nonConformances.length} non-conformance(s) | Open NCs {inspection.openNonConformanceCount} | Failed{" "}
                      {inspection.failedInspectionCount}
                    </p>
                  </div>
                  <span>{inspection.inspectedAt ? new Date(inspection.inspectedAt).toLocaleDateString() : "--"}</span>
                </button>
              ))
            ) : (
              <p className="muted">{loading ? "Loading inspections..." : "No inspections found."}</p>
            )}
          </div>

          {activeInspection ? (
            <>
              <div className="workspace-metrics">
                <div>
                  <strong>Status</strong>
                  <p>{activeInspection.status}</p>
                </div>
                <div>
                  <strong>Inspection date</strong>
                  <p>{activeInspection.inspectedAt ? new Date(activeInspection.inspectedAt).toLocaleString() : "--"}</p>
                </div>
                <div>
                  <strong>NCs</strong>
                  <p>{activeInspection.nonConformances.length}</p>
                </div>
                <div>
                  <strong>Open NCs</strong>
                  <p>{activeInspection.openNonConformanceCount}</p>
                </div>
                <div>
                  <strong>Quality state</strong>
                  <p>{activeInspection.qualityStatus}</p>
                </div>
              </div>
              <div className="workspace-list">
                <div className="workspace-list-item">
                  <div>
                    <strong>Inspection close readiness</strong>
                    <p>
                      {readiness?.canPassOrClose ? "This inspection is ready for pass/close decisions." : "This inspection still has open blockers."}
                    </p>
                    <p>
                      Open NCs {readiness?.openNonConformanceCount ?? activeInspection.closeReadiness.blockingNonConformanceCount} | Critical blockers {readiness?.blockingCriticalCount ?? activeInspection.closeReadiness.blockingCriticalCount}
                    </p>
                    {(readiness?.blockers.length ?? 0) > 0 ? <p>{readiness?.blockers.join(" ")}</p> : null}
                  </div>
                  <span>{readiness?.canPassOrClose ? "READY" : "HOLD"}</span>
                </div>
              </div>
              <div className="hero-actions">
                <button className="button button-primary" type="button" onClick={() => void handleInspectionStatus("PASSED")}>
                  Mark passed
                </button>
                <button className="button button-secondary" type="button" onClick={() => void handleInspectionStatus("HOLD")}>
                  Hold
                </button>
                <button className="button button-secondary" type="button" onClick={() => void handleInspectionStatus("FAILED")}>
                  Fail
                </button>
                <button className="button button-secondary" type="button" onClick={() => void handleInspectionStatus("CLOSED")}>
                  Close
                </button>
              </div>
              <div className="workspace-list">
                {activeInspection.nonConformances.length ? (
                  activeInspection.nonConformances.map((nc) => (
                    <div className="workspace-list-item" key={nc.id}>
                      <div className="workspace-stack">
                        <div>
                          <strong>
                            {nc.severity} | {nc.status}
                          </strong>
                          <p>{nc.description}</p>
                          <p>{nc.assignedTo ?? "Unassigned"} | {nc.correctiveAction ?? "No corrective action yet"}</p>
                          {nc.workflowState?.blockers.length ? <p>{nc.workflowState.blockers.join(" ")}</p> : null}
                        </div>
                        <form
                          className="auth-form workspace-form"
                          action={(formData) => {
                            void handleNonConformanceUpdate(nc.id, formData);
                          }}
                        >
                          <label className="field">
                            <span>Owner</span>
                            <input name="assignedTo" defaultValue={nc.assignedTo ?? ""} placeholder="Production supervisor" />
                          </label>
                          <label className="field">
                            <span>Corrective action</span>
                            <input name="correctiveAction" defaultValue={nc.correctiveAction ?? ""} placeholder="Contain, rework, then recheck batch." />
                          </label>
                          <label className="field">
                            <span>Status</span>
                            <select name="status" defaultValue={nc.status}>
                              <option value="OPEN">Open</option>
                              <option value="ASSIGNED">Assigned</option>
                              <option value="RESOLVED">Resolved</option>
                              <option value="CLOSED">Closed</option>
                            </select>
                          </label>
                          <button className="button button-secondary" type="submit">
                            Save plan
                          </button>
                        </form>
                        <div className="hero-actions">
                          <button className="button button-secondary" type="button" onClick={() => void handleNonConformanceStatus(nc.id, "ASSIGNED", { assignedTo: nc.assignedTo, correctiveAction: nc.correctiveAction })}>
                            Assign
                          </button>
                          <button className="button button-secondary" type="button" onClick={() => void handleNonConformanceStatus(nc.id, "RESOLVED", { assignedTo: nc.assignedTo, correctiveAction: nc.correctiveAction })}>
                            Resolve
                          </button>
                          <button className="button button-secondary" type="button" onClick={() => void handleNonConformanceStatus(nc.id, "CLOSED", { assignedTo: nc.assignedTo, correctiveAction: nc.correctiveAction })}>
                            Close
                          </button>
                        </div>
                      </div>
                    </div>
                  ))
                ) : (
                  <p className="muted">No non-conformances recorded on this inspection yet.</p>
                )}
              </div>
              <form
                className="auth-form workspace-form"
                action={(formData) => {
                  void handleCreateNonConformance(activeInspection.id, formData);
                }}
              >
                <label className="field">
                  <span>Severity</span>
                  <select name="severity" defaultValue="MEDIUM">
                    <option value="LOW">Low</option>
                    <option value="MEDIUM">Medium</option>
                    <option value="HIGH">High</option>
                    <option value="CRITICAL">Critical</option>
                  </select>
                </label>
                <label className="field">
                  <span>Description</span>
                  <input name="description" placeholder="Finish dimensions out of tolerance" required />
                </label>
                <label className="field">
                  <span>Corrective action</span>
                  <textarea name="correctiveAction" rows={2} placeholder="Rework batch and retest." />
                </label>
                <label className="field">
                  <span>Assigned to</span>
                  <input name="assignedTo" placeholder="Production supervisor" />
                </label>
                <button className="button button-primary" type="submit">
                  Log non-conformance
                </button>
              </form>
            </>
          ) : null}
        </article>

        <article className="panel auth-card workspace-wide">
          <div className="eyebrow">Queue</div>
          <h2>Open non-conformances</h2>
          <div className="auth-form workspace-form">
            <label className="field">
              <span>Search</span>
              <input
                value={queueQuery}
                onChange={(event) => setQueueQuery(event.target.value)}
                placeholder="Description, action, assignee"
              />
            </label>
            <label className="field">
              <span>Status</span>
              <select value={queueStatus} onChange={(event) => setQueueStatus(event.target.value)}>
                <option value="ALL">All</option>
                <option value="OPEN">Open</option>
                <option value="ASSIGNED">Assigned</option>
                <option value="RESOLVED">Resolved</option>
                <option value="CLOSED">Closed</option>
              </select>
            </label>
            <label className="field">
              <span>Severity</span>
              <select value={queueSeverity} onChange={(event) => setQueueSeverity(event.target.value)}>
                <option value="ALL">All</option>
                <option value="LOW">Low</option>
                <option value="MEDIUM">Medium</option>
                <option value="HIGH">High</option>
                <option value="CRITICAL">Critical</option>
              </select>
            </label>
            <button className="button button-secondary" type="button" onClick={() => void handleQueueSearch()}>
              Refresh queue
            </button>
          </div>
          <div className="hero-actions">
            <button
              className="button button-secondary"
              type="button"
              disabled={queuePage <= 1}
              onClick={() => {
                const nextQueuePage = Math.max(1, queuePage - 1);
                setQueuePage(nextQueuePage);
                void loadQuality(page, nextQueuePage);
              }}
            >
              Previous
            </button>
            <button
              className="button button-secondary"
              type="button"
              disabled={!queueMeta?.hasNextPage}
              onClick={() => {
                const nextQueuePage = queuePage + 1;
                setQueuePage(nextQueuePage);
                void loadQuality(page, nextQueuePage);
              }}
            >
              Next
            </button>
          </div>
          <div className="workspace-list">
            {queueItems.length ? (
              queueItems.map((item) => (
                <div className="workspace-list-item" key={item.id}>
                  <div className="workspace-stack">
                    <div>
                      <strong>
                        {item.severity} | {item.status}
                      </strong>
                      <p>{item.description}</p>
                      <p>
                        {item.inspection?.inspectionNo ?? "Inspection removed"} | {item.workOrder ? `${item.workOrder.workOrderNo} (${item.workOrder.productName})` : "Standalone"}
                      </p>
                      <p>
                        {item.assignedTo ?? "Unassigned"} | {item.correctiveAction ?? "No corrective action yet"}
                      </p>
                      {item.workflowState?.blockers.length ? <p>{item.workflowState.blockers.join(" ")}</p> : null}
                    </div>
                    <form
                      className="auth-form workspace-form"
                      action={(formData) => {
                        void handleNonConformanceUpdate(item.id, formData);
                      }}
                    >
                      <label className="field">
                        <span>Owner</span>
                        <input name="assignedTo" defaultValue={item.assignedTo ?? ""} placeholder="Production supervisor" />
                      </label>
                      <label className="field">
                        <span>Corrective action</span>
                        <input name="correctiveAction" defaultValue={item.correctiveAction ?? ""} placeholder="Contain, rework, then recheck batch." />
                      </label>
                      <label className="field">
                        <span>Status</span>
                        <select name="status" defaultValue={item.status}>
                          <option value="OPEN">Open</option>
                          <option value="ASSIGNED">Assigned</option>
                          <option value="RESOLVED">Resolved</option>
                          <option value="CLOSED">Closed</option>
                        </select>
                      </label>
                      <button className="button button-secondary" type="submit">
                        Save plan
                      </button>
                    </form>
                    <div className="hero-actions">
                      <button className="button button-secondary" type="button" onClick={() => void handleNonConformanceStatus(item.id, "ASSIGNED", { assignedTo: item.assignedTo, correctiveAction: item.correctiveAction })}>
                        Assign
                      </button>
                      <button className="button button-secondary" type="button" onClick={() => void handleNonConformanceStatus(item.id, "RESOLVED", { assignedTo: item.assignedTo, correctiveAction: item.correctiveAction })}>
                        Resolve
                      </button>
                      <button className="button button-secondary" type="button" onClick={() => void handleNonConformanceStatus(item.id, "CLOSED", { assignedTo: item.assignedTo, correctiveAction: item.correctiveAction })}>
                        Close
                      </button>
                    </div>
                  </div>
                </div>
              ))
            ) : (
              <p className="muted">{loading ? "Loading non-conformance queue..." : "No queue items found."}</p>
            )}
          </div>
        </article>

        <article className="panel auth-card workspace-wide">
          <div className="eyebrow">Activity</div>
          <h2>Recent quality events</h2>
          <div className="workspace-list">
            {summary?.recentEvents.length ? (
              summary.recentEvents.map((event) => (
                <div className="workspace-list-item" key={event.id}>
                  <div>
                    <strong>{event.action}</strong>
                    <p>
                      {event.entityType} | {event.entityId}
                    </p>
                  </div>
                  <span>{new Date(event.createdAt).toLocaleString()}</span>
                </div>
              ))
            ) : (
              <p className="muted">No quality activity yet.</p>
            )}
          </div>
        </article>
      </section>
    </SiteFrame>
  );
}
