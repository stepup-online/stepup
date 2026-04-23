"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { SiteFrame } from "../../../components/site-frame";
import { authorizedRequest } from "../../../lib/auth/api";
import { getAuthToken } from "../../../lib/auth/storage";

type ManufacturingStage = {
  id: string;
  name: string;
  status: string;
  orderIndex: number;
  assignee: string | null;
  notes: string | null;
  startedAt: string | null;
  completedAt: string | null;
};

type ManufacturingInspection = {
  id: string;
  inspectionNo: string;
  checkpoint: string;
  inspectorName: string;
  status: string;
  notes: string | null;
  inspectedAt: string | null;
  nonConformances: Array<{
    id: string;
    severity: string;
    status: string;
    description: string;
    correctiveAction: string | null;
    assignedTo: string | null;
    closedAt: string | null;
  }>;
};

type ManufacturingWorkOrder = {
  id: string;
  workOrderNo: string;
  batchCode: string;
  productName: string;
  quantity: number;
  completedQuantity: number;
  priority: string;
  status: string;
  dueDate: string | null;
  startedAt: string | null;
  completedAt: string | null;
  notes: string | null;
  stageCount: number;
  completedStages: number;
  stageProgress: number;
  inspectionCount: number;
  openInspectionCount: number;
  passedInspectionCount: number;
  failedInspectionCount: number;
  openNonConformanceCount: number;
  criticalNonConformanceCount: number;
  latestInspectionAt: string | null;
  qualityStatus: string;
  readiness: {
    releasable: boolean;
    nextStageId: string | null;
    nextStageName: string | null;
    activeStageId: string | null;
    activeStageName: string | null;
    blockedStageCount: number;
    openInspectionCount: number;
    openCriticalNonConformanceCount: number;
    blockedReasons: string[];
  };
  stages: ManufacturingStage[];
  inspections: ManufacturingInspection[];
};

type ManufacturingReadiness = {
  workOrderId: string;
  workOrderNo: string;
  status: string;
  completedQuantity: number;
  targetQuantity: number;
  releasable: boolean;
  nextStageId: string | null;
  nextStageName: string | null;
  activeStageId: string | null;
  activeStageName: string | null;
  blockedStageCount: number;
  openInspectionCount: number;
  openCriticalNonConformanceCount: number;
  blockedReasons: string[];
};

type ManufacturingSummary = {
  totalWorkOrders: number;
  completedWorkOrders: number;
  inProgressWorkOrders: number;
  blockedWorkOrders: number;
  overdueWorkOrders: number;
  totalStages: number;
  completedStages: number;
  linkedInspections: number;
  openInspections: number;
  openNonConformances: number;
  criticalNonConformances: number;
  recentEvents: Array<{
    id: string;
    action: string;
    entityType: string;
    entityId: string;
    createdAt: string;
  }>;
};

type PageMeta = {
  page: number;
  pageSize: number;
  total: number;
  hasNextPage: boolean;
};

type WorkOrderListResponse = {
  items: ManufacturingWorkOrder[];
  meta: PageMeta;
};

type ManufacturingExportResponse = {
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

export default function WorkspaceManufacturingPage() {
  const [items, setItems] = useState<ManufacturingWorkOrder[]>([]);
  const [summary, setSummary] = useState<ManufacturingSummary | null>(null);
  const [meta, setMeta] = useState<PageMeta | null>(null);
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("ALL");
  const [page, setPage] = useState(1);
  const [activeWorkOrderId, setActiveWorkOrderId] = useState("");
  const [readiness, setReadiness] = useState<ManufacturingReadiness | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const activeWorkOrder = items.find((item) => item.id === activeWorkOrderId) ?? items[0] ?? null;

  async function loadManufacturing(nextPage = page) {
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

      const [listResult, summaryResult] = await Promise.all([
        authorizedRequest<WorkOrderListResponse>(`/api/v1/manufacturing/work-orders?${params.toString()}`, token),
        authorizedRequest<ManufacturingSummary>("/api/v1/manufacturing/summary", token)
      ]);

      setItems(listResult.items);
      setMeta(listResult.meta);
      setSummary(summaryResult);
      if (!activeWorkOrderId && listResult.items[0]?.id) {
        setActiveWorkOrderId(listResult.items[0].id);
      }
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadManufacturing(1);
  }, []);

  useEffect(() => {
    async function loadReadiness() {
      const token = getAuthToken();
      if (!token || !activeWorkOrderId) {
        setReadiness(null);
        return;
      }
      try {
        const result = await authorizedRequest<ManufacturingReadiness>(
          `/api/v1/manufacturing/work-orders/${activeWorkOrderId}/readiness`,
          token
        );
        setReadiness(result);
      } catch {
        setReadiness(null);
      }
    }

    void loadReadiness();
  }, [activeWorkOrderId, items]);

  async function handleSearch() {
    setPage(1);
    await loadManufacturing(1);
  }

  async function handleCreateWorkOrder(formData: FormData) {
    const token = getAuthToken();
    if (!token) return;

    setMessage("Creating work order...");
    try {
      const stagePlan = String(formData.get("stagePlan") ?? "")
        .split("\n")
        .map((line) => line.trim())
        .filter(Boolean);

      const stages =
        stagePlan.length > 0
          ? stagePlan.map((line, index) => {
              const [namePart, assigneePart] = line.split("|").map((value) => value.trim());
              return {
                name: namePart || `Stage ${index + 1}`,
                assignee: assigneePart || undefined,
                orderIndex: index,
                notes: undefined
              };
            })
          : [
              { name: "Planning", assignee: "Production Planning", orderIndex: 0 },
              { name: "Production", assignee: "Shop Floor", orderIndex: 1 },
              { name: "Quality Check", assignee: "QA Team", orderIndex: 2 }
            ];

      await authorizedRequest("/api/v1/manufacturing/work-orders", token, {
        method: "POST",
        body: JSON.stringify({
          workOrderNo: String(formData.get("workOrderNo") ?? "").trim(),
          batchCode: String(formData.get("batchCode") ?? "").trim(),
          productName: String(formData.get("productName") ?? "").trim(),
          quantity: Number(formData.get("quantity") ?? 0),
          priority: String(formData.get("priority") ?? "MEDIUM"),
          dueDate: String(formData.get("dueDate") ?? "").trim() || undefined,
          notes: String(formData.get("notes") ?? "").trim() || undefined,
          stages
        })
      });

      setMessage("Work order created.");
      await loadManufacturing(1);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Unable to create work order.");
    }
  }

  async function handleWorkOrderStatus(statusValue: string) {
    const token = getAuthToken();
    if (!token || !activeWorkOrder) return;

    setMessage("Updating work order...");
    try {
      await authorizedRequest(`/api/v1/manufacturing/work-orders/${activeWorkOrder.id}/status`, token, {
        method: "PUT",
        body: JSON.stringify({ status: statusValue })
      });
      setMessage(`Work order marked ${statusValue}.`);
      await loadManufacturing(page);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Unable to update work order.");
    }
  }

  async function handleStageStatus(stageId: string, statusValue: string) {
    const token = getAuthToken();
    if (!token) return;

    setMessage("Updating stage...");
    try {
      await authorizedRequest(`/api/v1/manufacturing/stages/${stageId}/status`, token, {
        method: "PUT",
        body: JSON.stringify({ status: statusValue })
      });
      setMessage("Stage updated.");
      await loadManufacturing(page);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Unable to update stage.");
    }
  }

  async function handleAppendStage(formData: FormData) {
    const token = getAuthToken();
    if (!token || !activeWorkOrder) return;

    setMessage("Appending stage...");
    try {
      await authorizedRequest(`/api/v1/manufacturing/work-orders/${activeWorkOrder.id}/stages`, token, {
        method: "POST",
        body: JSON.stringify({
          name: String(formData.get("stageName") ?? "").trim(),
          assignee: String(formData.get("stageAssignee") ?? "").trim() || undefined,
          notes: String(formData.get("stageNotes") ?? "").trim() || undefined
        })
      });
      setMessage("Stage added.");
      await loadManufacturing(page);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Unable to append stage.");
    }
  }

  async function handleRecordOutput(formData: FormData) {
    const token = getAuthToken();
    if (!token || !activeWorkOrder) return;

    setMessage("Recording production output...");
    try {
      await authorizedRequest(`/api/v1/manufacturing/work-orders/${activeWorkOrder.id}/output`, token, {
        method: "POST",
        body: JSON.stringify({
          completedQuantity: Number(formData.get("completedQuantity") ?? 0),
          notes: String(formData.get("outputNotes") ?? "").trim() || undefined
        })
      });
      setMessage("Production output recorded.");
      await loadManufacturing(page);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Unable to record production output.");
    }
  }

  async function handleExportManufacturing(format: "json" | "csv") {
    const token = getAuthToken();
    if (!token) return;

    setMessage(`Exporting manufacturing ${format.toUpperCase()}...`);
    try {
      const params = new URLSearchParams({ format });
      if (query.trim()) {
        params.set("q", query.trim());
      }
      if (status !== "ALL") {
        params.set("status", status);
      }

      const response = await authorizedRequest<ManufacturingExportResponse>(
        `/api/v1/manufacturing/export?${params.toString()}`,
        token
      );
      const content = format === "json" ? JSON.stringify(response.data, null, 2) : String(response.data ?? "");
      downloadFile(
        `manufacturing-export-${new Date(response.generatedAt).toISOString().slice(0, 10)}.${format}`,
        content,
        format === "json" ? "application/json;charset=utf-8" : "text/csv;charset=utf-8"
      );
      setMessage(`Manufacturing ${format.toUpperCase()} exported.`);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Unable to export manufacturing data.");
    }
  }

  const stageCompletion = activeWorkOrder ? Math.round((activeWorkOrder.stageProgress ?? 0) * 100) : 0;

  return (
    <SiteFrame>
      <section className="page-hero compact-hero">
        <div className="page-copy">
          <div className="eyebrow">StepUp Manufacturing</div>
          <h1>Work orders, batches, and stage execution</h1>
          <p>
            Plan production batches, move stages forward, and keep the shop floor aligned with quality
            checks and due dates.
          </p>
          <div className="hero-actions">
            <Link className="button button-primary" href="/workspace/quality">
              Open StepUp Quality
            </Link>
            <Link className="button button-secondary" href="/workspace">
              Back to workspace
            </Link>
          </div>
        </div>
        <div className="page-visual page-image-card">
          <div className="workspace-metrics">
            <div>
              <strong>Work orders</strong>
              <p>{summary?.totalWorkOrders ?? 0}</p>
            </div>
            <div>
              <strong>In progress</strong>
              <p>{summary?.inProgressWorkOrders ?? 0}</p>
            </div>
            <div>
              <strong>Blocked</strong>
              <p>{summary?.blockedWorkOrders ?? 0}</p>
            </div>
            <div>
              <strong>Overdue</strong>
              <p>{summary?.overdueWorkOrders ?? 0}</p>
            </div>
            <div>
              <strong>Linked inspections</strong>
              <p>{summary?.linkedInspections ?? 0}</p>
            </div>
            <div>
              <strong>Open NCs</strong>
              <p>{summary?.openNonConformances ?? 0}</p>
            </div>
            <div>
              <strong>Critical NCs</strong>
              <p>{summary?.criticalNonConformances ?? 0}</p>
            </div>
          </div>
          <p className="muted">Live stage completion: {stageCompletion}% | Quality-linked production queue.</p>
        </div>
      </section>

      <section className="section workspace-grid">
        <article className="panel auth-card">
          <div className="eyebrow">Snapshot</div>
          <h2>Production summary</h2>
          <div className="workspace-metrics">
            <div>
              <strong>Total work orders</strong>
              <p>{summary?.totalWorkOrders ?? 0}</p>
            </div>
            <div>
              <strong>Completed</strong>
              <p>{summary?.completedWorkOrders ?? 0}</p>
            </div>
            <div>
              <strong>Stages</strong>
              <p>{summary?.totalStages ?? 0}</p>
            </div>
            <div>
              <strong>Completed stages</strong>
              <p>{summary?.completedStages ?? 0}</p>
            </div>
          </div>
          <div className="hero-actions">
            <button className="button button-secondary" type="button" onClick={() => void handleExportManufacturing("json")}>
              Export JSON
            </button>
            <button className="button button-secondary" type="button" onClick={() => void handleExportManufacturing("csv")}>
              Export CSV
            </button>
          </div>
        </article>

        <article className="panel auth-card">
          <div className="eyebrow">Create</div>
          <h2>New work order</h2>
          <form
            className="auth-form workspace-form"
            action={(formData) => {
              void handleCreateWorkOrder(formData);
            }}
          >
            <label className="field">
              <span>Work order no</span>
              <input name="workOrderNo" placeholder="WO-2026-001" required />
            </label>
            <label className="field">
              <span>Batch code</span>
              <input name="batchCode" placeholder="BATCH-2026-001" required />
            </label>
            <label className="field">
              <span>Product name</span>
              <input name="productName" placeholder="Precision valve assembly" required />
            </label>
            <label className="field">
              <span>Quantity</span>
              <input name="quantity" type="number" min={1} defaultValue={100} />
            </label>
            <label className="field">
              <span>Priority</span>
              <select name="priority" defaultValue="MEDIUM">
                <option value="LOW">Low</option>
                <option value="MEDIUM">Medium</option>
                <option value="HIGH">High</option>
                <option value="URGENT">Urgent</option>
              </select>
            </label>
            <label className="field">
              <span>Due date</span>
              <input name="dueDate" type="datetime-local" />
            </label>
            <label className="field">
              <span>Stage plan</span>
              <textarea
                name="stagePlan"
                rows={4}
                placeholder={"Planning|Production Planning\nMachining|Shop Floor\nQuality Check|QA Team"}
              />
            </label>
            <label className="field">
              <span>Notes</span>
              <textarea name="notes" rows={3} placeholder="Production run for the March order." />
            </label>
            {message ? <p className="muted">{message}</p> : null}
            <button className="button button-primary" type="submit">
              Create work order
            </button>
          </form>
        </article>

        <article className="panel auth-card workspace-wide">
          <div className="eyebrow">List</div>
          <h2>Work orders and stages</h2>
          <div className="auth-form workspace-form">
            <label className="field">
              <span>Search</span>
              <input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="WO, batch, or product"
              />
            </label>
            <label className="field">
              <span>Status</span>
              <select value={status} onChange={(event) => setStatus(event.target.value)}>
                <option value="ALL">All</option>
                <option value="PLANNED">Planned</option>
                <option value="IN_PROGRESS">In progress</option>
                <option value="BLOCKED">Blocked</option>
                <option value="COMPLETED">Completed</option>
                <option value="CANCELLED">Cancelled</option>
              </select>
            </label>
            <button className="button button-secondary" type="button" onClick={() => void handleSearch()}>
              Refresh
            </button>
          </div>
          <div className="hero-actions">
            <button className="button button-secondary" type="button" onClick={() => void handleExportManufacturing("csv")}>
              Export current view
            </button>
            <button
              className="button button-secondary"
              type="button"
              disabled={page <= 1}
              onClick={() => {
                const nextPage = Math.max(1, page - 1);
                setPage(nextPage);
                void loadManufacturing(nextPage);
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
                void loadManufacturing(nextPage);
              }}
            >
              Next
            </button>
          </div>
          <div className="workspace-list">
            {items.length ? (
              items.map((workOrder) => (
                <button
                  key={workOrder.id}
                  type="button"
                  className={`workspace-list-item workspace-list-button${activeWorkOrder?.id === workOrder.id ? " is-active" : ""}`}
                  onClick={() => setActiveWorkOrderId(workOrder.id)}
                >
                  <div>
                    <strong>
                      {workOrder.workOrderNo} - {workOrder.productName}
                    </strong>
                    <p>
                      Batch {workOrder.batchCode} | Priority {workOrder.priority} | Due{" "}
                      {workOrder.dueDate ? new Date(workOrder.dueDate).toLocaleDateString() : "--"}
                    </p>
                    <p>
                      {workOrder.completedStages}/{workOrder.stageCount} stages complete |{" "}
                      {Math.round((workOrder.stageProgress ?? 0) * 100)}%
                    </p>
                  </div>
                  <span>{workOrder.status}</span>
                </button>
              ))
            ) : (
              <p className="muted">{loading ? "Loading work orders..." : "No work orders found."}</p>
            )}
          </div>

          {activeWorkOrder ? (
            <>
          <div className="workspace-metrics">
            <div>
              <strong>Status</strong>
              <p>{activeWorkOrder.status}</p>
            </div>
                <div>
                  <strong>Quantity</strong>
                  <p>{activeWorkOrder.quantity}</p>
                </div>
                <div>
                  <strong>Completed quantity</strong>
                  <p>{activeWorkOrder.completedQuantity}</p>
                </div>
            <div>
              <strong>Stage progress</strong>
              <p>{stageCompletion}%</p>
            </div>
            <div>
              <strong>Next stage</strong>
              <p>{readiness?.nextStageName ?? activeWorkOrder.readiness?.nextStageName ?? "Complete"}</p>
            </div>
            <div>
              <strong>Inspections</strong>
              <p>{activeWorkOrder.inspectionCount}</p>
            </div>
            <div>
              <strong>Open inspections</strong>
              <p>{activeWorkOrder.openInspectionCount}</p>
            </div>
            <div>
              <strong>Open NCs</strong>
              <p>{activeWorkOrder.openNonConformanceCount}</p>
            </div>
          </div>
          <p className="muted">Quality state: {activeWorkOrder.qualityStatus} | Latest inspection {activeWorkOrder.latestInspectionAt ? new Date(activeWorkOrder.latestInspectionAt).toLocaleString() : "not yet recorded"}.</p>
          <div className="workspace-list">
            <div className="workspace-list-item">
              <div>
                <strong>Release readiness</strong>
                <p>
                  {readiness?.releasable ? "Ready to release into production." : "Hold this work order until blockers are cleared."}
                </p>
                <p>
                  Active stage {readiness?.activeStageName ?? "None"} | Next stage {readiness?.nextStageName ?? "Complete"} | Open critical NCs {readiness?.openCriticalNonConformanceCount ?? 0}
                </p>
                {readiness?.blockedReasons.length ? (
                  <p>{readiness.blockedReasons.join(" ")}</p>
                ) : null}
              </div>
              <span>{readiness?.releasable ? "READY" : "HOLD"}</span>
            </div>
          </div>
          <div className="hero-actions">
            <button className="button button-primary" type="button" onClick={() => void handleWorkOrderStatus("IN_PROGRESS")}>
              Release to floor
            </button>
                <button className="button button-secondary" type="button" onClick={() => void handleWorkOrderStatus("BLOCKED")}>
                  Block
                </button>
                <button className="button button-secondary" type="button" onClick={() => void handleWorkOrderStatus("COMPLETED")}>
                  Complete
                </button>
                <button className="button button-secondary" type="button" onClick={() => void handleWorkOrderStatus("CANCELLED")}>
                  Cancel
                </button>
              </div>
              <form
                className="auth-form workspace-form"
                action={(formData) => {
                  void handleRecordOutput(formData);
                }}
              >
                <label className="field">
                  <span>Completed quantity</span>
                  <input
                    name="completedQuantity"
                    type="number"
                    min={0}
                    max={activeWorkOrder.quantity}
                    defaultValue={activeWorkOrder.completedQuantity}
                  />
                </label>
                <label className="field">
                  <span>Output notes</span>
                  <input name="outputNotes" placeholder="Shift A finished machining batch." />
                </label>
                <button className="button button-secondary" type="submit">
                  Record output
                </button>
              </form>
              <div className="workspace-list">
                {activeWorkOrder.stages.length ? (
                  activeWorkOrder.stages.map((stage) => (
                    <div className="workspace-list-item" key={stage.id}>
                      <div className="workspace-stack">
                        <div>
                          <strong>
                            {stage.orderIndex + 1}. {stage.name}
                          </strong>
                          <p>
                            {stage.status} | {stage.assignee ?? "No assignee"} |{" "}
                            {stage.startedAt ? `Started ${new Date(stage.startedAt).toLocaleString()}` : "Not started"}
                          </p>
                          {stage.notes ? <p>{stage.notes}</p> : null}
                        </div>
                        <div className="hero-actions">
                          <button className="button button-secondary" type="button" onClick={() => void handleStageStatus(stage.id, "ACTIVE")}>
                            Start stage
                          </button>
                          <button className="button button-secondary" type="button" onClick={() => void handleStageStatus(stage.id, "COMPLETED")}>
                            Complete
                          </button>
                          <button className="button button-secondary" type="button" onClick={() => void handleStageStatus(stage.id, "BLOCKED")}>
                            Block
                          </button>
                          <button className="button button-secondary" type="button" onClick={() => void handleStageStatus(stage.id, "PENDING")}>
                            Reset
                          </button>
                        </div>
                      </div>
                    </div>
                  ))
                ) : (
                  <p className="muted">No production stages have been defined yet.</p>
                )}
              </div>
              <form
                className="auth-form workspace-form"
                action={(formData) => {
                  void handleAppendStage(formData);
                }}
              >
                <label className="field">
                  <span>Append stage</span>
                  <input name="stageName" placeholder="Packaging" required />
                </label>
                <label className="field">
                  <span>Assignee</span>
                  <input name="stageAssignee" placeholder="Packaging Line" />
                </label>
                <label className="field">
                  <span>Notes</span>
                  <input name="stageNotes" placeholder="Optional routing note." />
                </label>
                <button className="button button-secondary" type="submit">
                  Add stage
                </button>
              </form>
              <div className="workspace-list">
                {activeWorkOrder.inspections.length ? (
                  activeWorkOrder.inspections.map((inspection) => (
                    <div className="workspace-list-item" key={inspection.id}>
                      <div>
                        <strong>
                          {inspection.inspectionNo} - {inspection.checkpoint}
                        </strong>
                        <p>
                          {inspection.inspectorName} | {inspection.status}
                        </p>
                        <p>
                          {inspection.notes ?? "No inspection notes."} | {inspection.nonConformances.length} NC(s)
                        </p>
                      </div>
                      <span>{inspection.nonConformances.length} NCs</span>
                    </div>
                  ))
                ) : (
                  <p className="muted">No inspections linked to this work order yet.</p>
                )}
              </div>
              <div className="workspace-list">
                <div className="workspace-list-item">
                  <div>
                    <strong>Manufacturing health</strong>
                    <p>
                      Passed inspections {activeWorkOrder.passedInspectionCount} | Failed inspections{" "}
                      {activeWorkOrder.failedInspectionCount} | Critical NCs {activeWorkOrder.criticalNonConformanceCount}
                    </p>
                  </div>
                  <span>{activeWorkOrder.qualityStatus}</span>
                </div>
              </div>
            </>
          ) : null}
        </article>

        <article className="panel auth-card workspace-wide">
          <div className="eyebrow">Activity</div>
          <h2>Recent manufacturing events</h2>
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
              <p className="muted">No manufacturing activity yet.</p>
            )}
          </div>
        </article>
      </section>
    </SiteFrame>
  );
}
