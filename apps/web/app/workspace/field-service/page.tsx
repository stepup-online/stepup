"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { SiteFrame } from "../../../components/site-frame";
import { authorizedRequest } from "../../../lib/auth/api";
import { getAuthToken } from "../../../lib/auth/storage";

type WorkOrder = {
  id: string;
  workOrderNo: string;
  publicToken: string | null;
  customerName: string;
  customerEmail: string | null;
  customerPhone: string | null;
  siteAddress: string;
  issueSummary: string;
  priority: "LOW" | "MEDIUM" | "HIGH" | "URGENT";
  status: "OPEN" | "DISPATCHED" | "IN_PROGRESS" | "DONE" | "CANCELLED";
  assignedTo: string | null;
  scheduledFor: string | null;
  notes: string | null;
  partsUsed?: Array<{
    name: string;
    quantity: number;
    unit: string;
  }>;
  latestCheckpoint?: {
    checkpoint: string;
    note: string | null;
    etaMinutes: number | null;
    assignedTo: string | null;
    status: string | null;
    createdAt: string;
  } | null;
  latestCompletionProof?: {
    summary: string;
    resolutionCode: string;
    proofLinks: string[];
    customerConfirmed: boolean;
    followUpRequired: boolean;
    followUpNotes: string | null;
    customerSignatureName: string | null;
    createdAt: string;
  } | null;
  latestCustomerConfirmation?: {
    customerName: string | null;
    customerEmail: string | null;
    satisfied: boolean;
    note: string | null;
    createdAt: string;
  } | null;
  linkedTicketId: string | null;
  updatedAt: string;
};

type WorkOrderPayload = {
  items: WorkOrder[];
  meta: {
    total: number;
    open: number;
    inProgress: number;
    done: number;
  };
};

type WorkOrderTimelinePayload = {
  linkedTicket: {
    id: string;
    title: string;
    status: string;
  } | null;
  linkedConversation: {
    id: string;
    visitorName: string | null;
    visitorEmail: string | null;
    status: string;
  } | null;
  timeline: Array<{
    id: string;
    type: string;
    source: string;
    createdAt: string;
    title: string;
    description: string;
  }>;
};

type RoutePlanPayload = {
  generatedAt: string;
  routes: Array<{
    technician: string;
    stopCount: number;
    urgentStops: number;
    unscheduledStops: number;
    riskScore: number;
    recommendation: string;
    stops: Array<{
      id: string;
      workOrderNo: string;
      customerName: string;
      siteAddress: string;
      priority: string;
      status: string;
      scheduledFor: string | null;
      routePosition: number;
    }>;
  }>;
};

type FieldServiceExportResponse = {
  format: "json" | "csv";
  generatedAt: string;
  data: string | Record<string, unknown>;
};

function formatFieldServiceTimelineEntry(
  entry: WorkOrderTimelinePayload["timeline"][number],
) {
  if (entry.title === "field_service.work_order.checkpoint") {
    try {
      const payload = JSON.parse(entry.description) as {
        checkpoint?: string;
        note?: string | null;
        etaMinutes?: number | null;
        assignedTo?: string | null;
      };
      const labelMap: Record<string, string> = {
        EN_ROUTE: "Technician en route",
        ARRIVED: "Technician arrived",
        WORK_STARTED: "Work started",
        WORK_PAUSED: "Work paused",
        COMPLETED: "Work completed",
      };

      const fragments = [
        payload.assignedTo ? `Tech: ${payload.assignedTo}` : null,
        typeof payload.etaMinutes === "number"
          ? `ETA ${payload.etaMinutes} min`
          : null,
        payload.note ?? null,
      ].filter(Boolean);

      return {
        ...entry,
        title: labelMap[payload.checkpoint ?? ""] ?? "Checkpoint recorded",
        description:
          fragments.join(" | ") ||
          "Execution progress was captured from the technician run sheet.",
      };
    } catch {
      return entry;
    }
  }

  if (entry.title === "field_service.work_order.send_update") {
    try {
      const payload = JSON.parse(entry.description) as {
        mode?: "EMAIL" | "PREVIEW";
        customerEmail?: string;
      };

      return {
        ...entry,
        title:
          payload.mode === "PREVIEW"
            ? "Customer update prepared"
            : "Customer update sent",
        description: payload.customerEmail ?? entry.description,
      };
    } catch {
      return entry;
    }
  }

  if (entry.title === "field_service.work_order.completion_proof") {
    try {
      const payload = JSON.parse(entry.description) as {
        summary?: string;
        resolutionCode?: string;
        customerConfirmed?: boolean;
      };

      return {
        ...entry,
        title: "Completion proof recorded",
        description: [
          payload.resolutionCode ?? null,
          payload.customerConfirmed ? "Customer confirmed onsite" : null,
          payload.summary ?? null,
        ]
          .filter(Boolean)
          .join(" | "),
      };
    } catch {
      return entry;
    }
  }

  if (entry.title === "field_service.work_order.customer_confirmation") {
    try {
      const payload = JSON.parse(entry.description) as {
        customerName?: string | null;
        satisfied?: boolean;
        note?: string | null;
      };

      return {
        ...entry,
        title: payload.satisfied
          ? "Customer confirmed completion"
          : "Customer requested follow-up",
        description: [payload.customerName ?? null, payload.note ?? null]
          .filter(Boolean)
          .join(" | "),
      };
    } catch {
      return entry;
    }
  }

  return entry;
}

function formatCheckpointLabel(checkpoint: string | null | undefined) {
  switch (checkpoint) {
    case "EN_ROUTE":
      return "En route";
    case "ARRIVED":
      return "Arrived";
    case "WORK_STARTED":
      return "Work started";
    case "WORK_PAUSED":
      return "Work paused";
    case "COMPLETED":
      return "Completed";
    default:
      return "No checkpoint";
  }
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

const priorityOptions = ["LOW", "MEDIUM", "HIGH", "URGENT"] as const;
const statusOptions = [
  "OPEN",
  "DISPATCHED",
  "IN_PROGRESS",
  "DONE",
  "CANCELLED",
] as const;

export default function WorkspaceFieldServicePage() {
  const [payload, setPayload] = useState<WorkOrderPayload | null>(null);
  const [activeId, setActiveId] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [priorityFilter, setPriorityFilter] = useState("");
  const [search, setSearch] = useState("");
  const [createMessage, setCreateMessage] = useState<string | null>(null);
  const [updateMessage, setUpdateMessage] = useState<string | null>(null);
  const [deliveryMessage, setDeliveryMessage] = useState<string | null>(null);
  const [checkpointMessage, setCheckpointMessage] = useState<string | null>(
    null,
  );
  const [completionMessage, setCompletionMessage] = useState<string | null>(
    null,
  );
  const [timeline, setTimeline] = useState<WorkOrderTimelinePayload | null>(
    null,
  );
  const [routePlan, setRoutePlan] = useState<RoutePlanPayload | null>(null);
  const [checkpointNote, setCheckpointNote] = useState("");
  const [checkpointEta, setCheckpointEta] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const filteredItems = useMemo(() => {
    const items = payload?.items ?? [];
    const query = search.trim().toLowerCase();

    return items.filter((item) => {
      const matchesStatus = statusFilter ? item.status === statusFilter : true;
      const matchesPriority = priorityFilter
        ? item.priority === priorityFilter
        : true;
      const matchesQuery = query
        ? [
            item.workOrderNo,
            item.customerName,
            item.siteAddress,
            item.issueSummary,
            item.assignedTo ?? "",
          ]
            .join(" ")
            .toLowerCase()
            .includes(query)
        : true;

      return matchesStatus && matchesPriority && matchesQuery;
    });
  }, [payload, priorityFilter, search, statusFilter]);

  const activeOrder = useMemo(
    () =>
      filteredItems.find((item) => item.id === activeId) ??
      filteredItems[0] ??
      null,
    [activeId, filteredItems],
  );
  const dispatchRoutes = useMemo(() => routePlan?.routes ?? [], [routePlan]);
  const technicianExecutionCards = useMemo(() => {
    // ⚡ Bolt: Optimize O(N*M) nested array lookups by pre-calculating a Map
    // This reduces complexity from O(Routes * Stops * Items) to O(Items) + O(Routes * Stops)
    const filteredItemsMap = new Map(
      filteredItems.map((item) => [item.id, item]),
    );

    return dispatchRoutes.map((route) => ({
      technician: route.technician,
      stopCount: route.stopCount,
      overdueCount: route.stops.filter(
        (order) =>
          order.scheduledFor &&
          new Date(order.scheduledFor).getTime() < Date.now() &&
          order.status !== "DONE" &&
          order.status !== "CANCELLED",
      ).length,
      nextStop:
        route.stops
          .map((stop) => filteredItemsMap.get(stop.id) ?? null)
          .find(Boolean) ?? null,
      recommendation: route.recommendation,
      riskScore: route.riskScore,
    }));
  }, [dispatchRoutes, filteredItems]);

  async function loadFieldService(nextActiveId?: string) {
    const token = getAuthToken();

    if (!token) {
      setError("Sign in first to open StepUp Field Service.");
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const result = await authorizedRequest<WorkOrderPayload>(
        "/api/v1/field-service/work-orders",
        token,
      );
      const plan = await authorizedRequest<RoutePlanPayload>(
        "/api/v1/field-service/routes/plan",
        token,
      );
      setPayload(result);
      setRoutePlan(plan);
      const selectedId = nextActiveId || activeId;
      setActiveId(
        result.items.some((item) => item.id === selectedId)
          ? selectedId
          : (result.items[0]?.id ?? ""),
      );
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : "Unable to load StepUp Field Service.",
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadFieldService();
  }, []);

  useEffect(() => {
    const token = getAuthToken();

    if (!token || !activeOrder?.id) {
      setTimeline(null);
      return;
    }

    void authorizedRequest<WorkOrderTimelinePayload>(
      `/api/v1/field-service/work-orders/${activeOrder.id}/timeline`,
      token,
    )
      .then((result) => setTimeline(result))
      .catch(() => setTimeline(null));
  }, [activeOrder?.id]);

  async function handleCreateWorkOrder(formData: FormData) {
    const token = getAuthToken();

    if (!token) {
      setCreateMessage("Sign in again to create work orders.");
      return;
    }

    setCreateMessage("Creating work order...");

    try {
      await authorizedRequest("/api/v1/field-service/work-orders", token, {
        method: "POST",
        body: JSON.stringify({
          customerName: String(formData.get("customerName") ?? "").trim(),
          customerEmail:
            String(formData.get("customerEmail") ?? "").trim() || undefined,
          customerPhone:
            String(formData.get("customerPhone") ?? "").trim() || undefined,
          siteAddress: String(formData.get("siteAddress") ?? "").trim(),
          issueSummary: String(formData.get("issueSummary") ?? "").trim(),
          priority: String(formData.get("priority") ?? "MEDIUM"),
          assignedTo:
            String(formData.get("assignedTo") ?? "").trim() || undefined,
          scheduledFor:
            String(formData.get("scheduledFor") ?? "").trim() || undefined,
          notes: String(formData.get("notes") ?? "").trim() || undefined,
        }),
      });

      setCreateMessage("Work order created.");
      await loadFieldService();
    } catch (requestError) {
      setCreateMessage(
        requestError instanceof Error
          ? requestError.message
          : "Unable to create work order.",
      );
    }
  }

  async function handleUpdateWorkOrder(formData: FormData) {
    const token = getAuthToken();

    if (!token || !activeOrder) {
      setUpdateMessage("Choose a work order first.");
      return;
    }

    const partsUsed = String(formData.get("partsUsed") ?? "")
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean)
      .map((line) => {
        const [name, quantityRaw, unit] = line
          .split("|")
          .map((value) => value.trim());
        return {
          name,
          quantity: Number(quantityRaw || 0),
          unit: unit || "unit",
        };
      })
      .filter(
        (part) =>
          part.name && Number.isFinite(part.quantity) && part.quantity > 0,
      );

    setUpdateMessage("Updating work order...");

    try {
      await authorizedRequest(
        `/api/v1/field-service/work-orders/${activeOrder.id}`,
        token,
        {
          method: "PUT",
          body: JSON.stringify({
            status: String(formData.get("status") ?? activeOrder.status),
            assignedTo:
              String(formData.get("assignedTo") ?? "").trim() || undefined,
            scheduledFor:
              String(formData.get("scheduledFor") ?? "").trim() || undefined,
            notes: String(formData.get("notes") ?? "").trim() || undefined,
            technicianSummary:
              String(formData.get("technicianSummary") ?? "").trim() ||
              undefined,
            partsUsed,
          }),
        },
      );

      setUpdateMessage("Work order updated.");
      await loadFieldService(activeOrder.id);
    } catch (requestError) {
      setUpdateMessage(
        requestError instanceof Error
          ? requestError.message
          : "Unable to update work order.",
      );
    }
  }

  async function handleSendCustomerUpdate() {
    const token = getAuthToken();

    if (!token || !activeOrder) {
      setDeliveryMessage("Choose a work order first.");
      return;
    }

    setDeliveryMessage("Sending customer update...");

    try {
      const result = await authorizedRequest<{
        mode: "EMAIL" | "PREVIEW";
        recipient: string;
      }>(
        `/api/v1/field-service/work-orders/${activeOrder.id}/send-update`,
        token,
        {
          method: "POST",
          body: JSON.stringify({}),
        },
      );

      setDeliveryMessage(
        result.mode === "EMAIL"
          ? `Customer update emailed to ${result.recipient}.`
          : `SMTP is not configured, so a customer update preview was recorded for ${result.recipient}.`,
      );
      await loadFieldService(activeOrder.id);
    } catch (requestError) {
      setDeliveryMessage(
        requestError instanceof Error
          ? requestError.message
          : "Unable to send customer update.",
      );
    }
  }

  async function handleQuickStatus(nextStatus: WorkOrder["status"]) {
    const token = getAuthToken();

    if (!token || !activeOrder) {
      setUpdateMessage("Choose a work order first.");
      return;
    }

    setUpdateMessage(`Moving work order to ${nextStatus}...`);

    try {
      await authorizedRequest(
        `/api/v1/field-service/work-orders/${activeOrder.id}`,
        token,
        {
          method: "PUT",
          body: JSON.stringify({
            status: nextStatus,
            assignedTo: activeOrder.assignedTo ?? undefined,
            scheduledFor: activeOrder.scheduledFor ?? undefined,
            notes: activeOrder.notes ?? undefined,
            partsUsed: activeOrder.partsUsed ?? [],
          }),
        },
      );

      setUpdateMessage(`Work order moved to ${nextStatus}.`);
      await loadFieldService(activeOrder.id);
    } catch (requestError) {
      setUpdateMessage(
        requestError instanceof Error
          ? requestError.message
          : "Unable to update work order status.",
      );
    }
  }

  async function handleCheckpoint(
    checkpoint:
      | "EN_ROUTE"
      | "ARRIVED"
      | "WORK_STARTED"
      | "WORK_PAUSED"
      | "COMPLETED",
  ) {
    const token = getAuthToken();

    if (!token || !activeOrder) {
      setCheckpointMessage("Choose a work order first.");
      return;
    }

    setCheckpointMessage("Recording technician checkpoint...");

    try {
      await authorizedRequest(
        `/api/v1/field-service/work-orders/${activeOrder.id}/checkpoints`,
        token,
        {
          method: "POST",
          body: JSON.stringify({
            checkpoint,
            note: checkpointNote.trim() || undefined,
            etaMinutes: checkpointEta.trim()
              ? Number(checkpointEta.trim())
              : undefined,
          }),
        },
      );

      setCheckpointMessage("Checkpoint recorded.");
      setCheckpointNote("");
      setCheckpointEta("");
      await loadFieldService(activeOrder.id);
    } catch (requestError) {
      setCheckpointMessage(
        requestError instanceof Error
          ? requestError.message
          : "Unable to record technician checkpoint.",
      );
    }
  }

  async function handleCompleteWorkOrder(formData: FormData) {
    const token = getAuthToken();

    if (!token || !activeOrder) {
      setCompletionMessage("Choose a work order first.");
      return;
    }

    setCompletionMessage("Recording completion proof...");

    try {
      await authorizedRequest(
        `/api/v1/field-service/work-orders/${activeOrder.id}/complete`,
        token,
        {
          method: "POST",
          body: JSON.stringify({
            summary: String(formData.get("summary") ?? "").trim(),
            resolutionCode: String(formData.get("resolutionCode") ?? "FIXED"),
            proofLinks: String(formData.get("proofLinks") ?? "")
              .split(/\r?\n/)
              .map((value) => value.trim())
              .filter(Boolean),
            customerConfirmed: formData.get("customerConfirmed") === "on",
            followUpRequired: formData.get("followUpRequired") === "on",
            followUpNotes:
              String(formData.get("followUpNotes") ?? "").trim() || undefined,
            customerSignatureName:
              String(formData.get("customerSignatureName") ?? "").trim() ||
              undefined,
          }),
        },
      );

      setCompletionMessage("Completion proof recorded.");
      await loadFieldService(activeOrder.id);
    } catch (requestError) {
      setCompletionMessage(
        requestError instanceof Error
          ? requestError.message
          : "Unable to record completion proof.",
      );
    }
  }

  async function handleExport(format: "json" | "csv") {
    const token = getAuthToken();
    if (!token) return;

    setDeliveryMessage(`Exporting field service ${format.toUpperCase()}...`);
    try {
      const response = await authorizedRequest<FieldServiceExportResponse>(
        `/api/v1/field-service/export?format=${format}`,
        token,
      );
      const content =
        format === "json"
          ? JSON.stringify(response.data, null, 2)
          : String(response.data ?? "");
      downloadFile(
        `field-service-export-${new Date(response.generatedAt).toISOString().slice(0, 10)}.${format}`,
        content,
        format === "json"
          ? "application/json;charset=utf-8"
          : "text/csv;charset=utf-8",
      );
      setDeliveryMessage(`Field service ${format.toUpperCase()} exported.`);
    } catch (requestError) {
      setDeliveryMessage(
        requestError instanceof Error
          ? requestError.message
          : "Unable to export field service.",
      );
    }
  }

  return (
    <SiteFrame>
      <section className="page-hero compact-hero">
        <div className="page-copy">
          <div className="eyebrow">StepUp Field Service</div>
          <h1>
            Dispatch, schedule, and close field work without leaving the support
            stack.
          </h1>
          <p>
            This foundation slice gives the team a real tenant-scoped work order
            console with dispatch status, scheduling, assignment, and service
            notes, ready to grow into a technician and routing workflow later.
          </p>
          <div className="hero-actions">
            <Link className="button button-primary" href="/workspace">
              Workspace
            </Link>
            <Link className="button button-secondary" href="/workspace/desk">
              Open StepUp Desk
            </Link>
            <button
              className="button button-secondary"
              type="button"
              onClick={() => void handleExport("json")}
            >
              Export JSON
            </button>
            <button
              className="button button-secondary"
              type="button"
              onClick={() => void handleExport("csv")}
            >
              Export CSV
            </button>
          </div>
        </div>
      </section>

      <section className="section workspace-grid">
        <article className="panel auth-card">
          <div className="eyebrow">Dispatch snapshot</div>
          <h2>Work order health</h2>
          <div className="workspace-metrics">
            <div>
              <strong>Total</strong>
              <p>{payload?.meta.total ?? 0}</p>
            </div>
            <div>
              <strong>Open</strong>
              <p>{payload?.meta.open ?? 0}</p>
            </div>
            <div>
              <strong>In progress</strong>
              <p>{payload?.meta.inProgress ?? 0}</p>
            </div>
            <div>
              <strong>Done</strong>
              <p>{payload?.meta.done ?? 0}</p>
            </div>
          </div>
        </article>

        <article className="panel auth-card workspace-wide">
          <div className="eyebrow">Dispatch board</div>
          <h2>Route planning</h2>
          <div className="workspace-list">
            {dispatchRoutes.length ? (
              dispatchRoutes.map((route) => (
                <div className="workspace-list-item" key={route.technician}>
                  <div>
                    <strong>{route.technician}</strong>
                    <p>
                      {route.stops
                        .map(
                          (order) =>
                            `#${order.routePosition} ${order.workOrderNo}${order.scheduledFor ? ` @ ${new Date(order.scheduledFor).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })}` : ""}`,
                        )
                        .join(" -> ")}
                    </p>
                    <p>{route.recommendation}</p>
                  </div>
                  <span>Risk {route.riskScore}</span>
                </div>
              ))
            ) : (
              <p className="muted">No technician routes planned yet.</p>
            )}
          </div>
        </article>

        <article className="panel auth-card workspace-wide">
          <div className="eyebrow">Technician execution</div>
          <h2>Mobile-first run sheet</h2>
          <div className="workspace-list">
            {technicianExecutionCards.length ? (
              technicianExecutionCards.map((card) => (
                <div className="workspace-list-item" key={card.technician}>
                  <div>
                    <strong>{card.technician}</strong>
                    <p>{card.stopCount} scheduled stops</p>
                    <p>
                      Next stop:{" "}
                      {card.nextStop?.workOrderNo ?? "No scheduled stop"}
                      {card.nextStop?.scheduledFor
                        ? ` @ ${new Date(card.nextStop.scheduledFor).toLocaleString("en-IN")}`
                        : ""}
                    </p>
                    {card.nextStop?.latestCheckpoint?.checkpoint ? (
                      <p>
                        Latest update:{" "}
                        {formatCheckpointLabel(
                          card.nextStop.latestCheckpoint.checkpoint,
                        )}
                        {card.nextStop.latestCheckpoint.etaMinutes !== null
                          ? ` | ETA ${card.nextStop.latestCheckpoint.etaMinutes} min`
                          : ""}
                      </p>
                    ) : null}
                    <p>{card.recommendation}</p>
                  </div>
                  <span>
                    {card.overdueCount
                      ? `${card.overdueCount} overdue`
                      : `Risk ${card.riskScore}`}
                  </span>
                </div>
              ))
            ) : (
              <p className="muted">
                Assign technicians and add schedules to generate run sheets.
              </p>
            )}
          </div>
        </article>

        <article className="panel auth-card">
          <div className="eyebrow">New dispatch</div>
          <h2>Create work order</h2>
          <form
            className="auth-form workspace-form"
            action={(formData) => void handleCreateWorkOrder(formData)}
          >
            <label className="field">
              <span>Customer name</span>
              <input name="customerName" placeholder="Ananya Rao" required />
            </label>
            <label className="field">
              <span>Customer email</span>
              <input
                name="customerEmail"
                type="email"
                placeholder="customer@company.com"
              />
            </label>
            <label className="field">
              <span>Customer phone</span>
              <input name="customerPhone" placeholder="+91 98765 43210" />
            </label>
            <label className="field">
              <span>Site address</span>
              <textarea
                name="siteAddress"
                rows={3}
                placeholder="Full service location"
                required
              />
            </label>
            <label className="field">
              <span>Issue summary</span>
              <textarea
                name="issueSummary"
                rows={4}
                placeholder="HVAC not cooling on the second floor."
                required
              />
            </label>
            <label className="field">
              <span>Priority</span>
              <select name="priority" defaultValue="MEDIUM">
                {priorityOptions.map((priority) => (
                  <option key={priority} value={priority}>
                    {priority}
                  </option>
                ))}
              </select>
            </label>
            <label className="field">
              <span>Assigned to</span>
              <input name="assignedTo" placeholder="Technician id or label" />
            </label>
            <label className="field">
              <span>Scheduled for</span>
              <input name="scheduledFor" type="datetime-local" />
            </label>
            <label className="field">
              <span>Notes</span>
              <textarea
                name="notes"
                rows={3}
                placeholder="Access instructions, spare parts, or customer expectations."
              />
            </label>
            {createMessage ? <p className="muted">{createMessage}</p> : null}
            <button className="button button-secondary" type="submit">
              Create work order
            </button>
          </form>
        </article>

        <article className="panel auth-card workspace-wide">
          <div className="eyebrow">Queue filters</div>
          <h2>Dispatch board</h2>
          <div className="build-runtime-grid">
            <label className="field">
              <span>Status</span>
              <select
                value={statusFilter}
                onChange={(event) => setStatusFilter(event.target.value)}
              >
                <option value="">All</option>
                {statusOptions.map((status) => (
                  <option key={status} value={status}>
                    {status}
                  </option>
                ))}
              </select>
            </label>
            <label className="field">
              <span>Priority</span>
              <select
                value={priorityFilter}
                onChange={(event) => setPriorityFilter(event.target.value)}
              >
                <option value="">All</option>
                {priorityOptions.map((priority) => (
                  <option key={priority} value={priority}>
                    {priority}
                  </option>
                ))}
              </select>
            </label>
            <label className="field">
              <span>Search</span>
              <input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search customer, site, issue, or technician"
              />
            </label>
          </div>
        </article>

        <article className="panel auth-card">
          <div className="eyebrow">Work orders</div>
          <h2>Active queue</h2>
          <div className="workspace-list">
            {filteredItems.length ? (
              filteredItems.map((item) => (
                <button
                  className={`workspace-list-item workspace-list-button${
                    activeOrder?.id === item.id ? " is-active" : ""
                  }`}
                  key={item.id}
                  type="button"
                  onClick={() => setActiveId(item.id)}
                >
                  <div>
                    <strong>{item.workOrderNo}</strong>
                    <p>{item.customerName}</p>
                    <p>{item.siteAddress}</p>
                    {item.latestCheckpoint?.checkpoint ? (
                      <p className="muted">
                        {formatCheckpointLabel(
                          item.latestCheckpoint.checkpoint,
                        )}
                        {item.latestCheckpoint.note
                          ? ` | ${item.latestCheckpoint.note}`
                          : ""}
                      </p>
                    ) : null}
                  </div>
                  <span>{item.status}</span>
                </button>
              ))
            ) : (
              <p className="muted">
                {loading ? "Loading work orders..." : "No work orders yet."}
              </p>
            )}
          </div>
        </article>

        <article className="panel auth-card workspace-wide">
          <div className="eyebrow">Work order detail</div>
          <h2>{activeOrder?.workOrderNo ?? "Choose a work order"}</h2>
          <p className="muted">
            {activeOrder?.issueSummary ??
              "Select a work order to review assignment and schedule details."}
          </p>
          {activeOrder ? (
            <>
              <div className="build-runtime-grid">
                <div className="workspace-list-item">
                  <div>
                    <strong>Customer</strong>
                    <p>{activeOrder.customerName}</p>
                    <p>
                      {activeOrder.customerEmail ??
                        activeOrder.customerPhone ??
                        "No contact provided"}
                    </p>
                  </div>
                  <span>{activeOrder.priority}</span>
                </div>
                <div className="workspace-list-item">
                  <div>
                    <strong>Assigned</strong>
                    <p>{activeOrder.assignedTo ?? "Unassigned"}</p>
                    {activeOrder.latestCheckpoint?.checkpoint ? (
                      <p>
                        {formatCheckpointLabel(
                          activeOrder.latestCheckpoint.checkpoint,
                        )}
                        {activeOrder.latestCheckpoint.note
                          ? ` | ${activeOrder.latestCheckpoint.note}`
                          : ""}
                      </p>
                    ) : null}
                  </div>
                  <span>{activeOrder.status}</span>
                </div>
                <div className="workspace-list-item">
                  <div>
                    <strong>Scheduled</strong>
                    <p>
                      {activeOrder.scheduledFor
                        ? new Date(activeOrder.scheduledFor).toLocaleString()
                        : "Not scheduled"}
                    </p>
                  </div>
                  <span>
                    {new Date(activeOrder.updatedAt).toLocaleDateString()}
                  </span>
                </div>
              </div>

              <div className="build-runtime-grid">
                <div className="workspace-list-item">
                  <div>
                    <strong>Linked desk ticket</strong>
                    <p>
                      {timeline?.linkedTicket?.title ?? "No desk ticket linked"}
                    </p>
                  </div>
                  <span>{timeline?.linkedTicket?.status ?? "Not linked"}</span>
                </div>
                <div className="workspace-list-item">
                  <div>
                    <strong>Linked chat</strong>
                    <p>
                      {timeline?.linkedConversation
                        ? (timeline.linkedConversation.visitorName ??
                          timeline.linkedConversation.visitorEmail ??
                          timeline.linkedConversation.id)
                        : "No live chat linked"}
                    </p>
                  </div>
                  <span>
                    {timeline?.linkedConversation?.status ?? "Not linked"}
                  </span>
                </div>
                <div className="workspace-list-item">
                  <div>
                    <strong>Support chain</strong>
                    <p>{timeline?.timeline.length ?? 0} events</p>
                  </div>
                  <span>Timeline</span>
                </div>
                <div className="workspace-list-item">
                  <div>
                    <strong>Customer tracking</strong>
                    <p>
                      {activeOrder.publicToken
                        ? "Public work order page is ready."
                        : "No public tracking link yet."}
                    </p>
                    <p>
                      {activeOrder.customerEmail ??
                        "Add a customer email to send updates."}
                    </p>
                  </div>
                  {activeOrder.publicToken ? (
                    <Link
                      className="button button-secondary"
                      href={`/support/field-service/${activeOrder.publicToken}`}
                      target="_blank"
                    >
                      Open tracking page
                    </Link>
                  ) : (
                    <span>Pending</span>
                  )}
                </div>
                {activeOrder.latestCompletionProof ? (
                  <div className="workspace-list-item">
                    <div>
                      <strong>Completion proof</strong>
                      <p>{activeOrder.latestCompletionProof.summary}</p>
                      <p>
                        {activeOrder.latestCompletionProof.resolutionCode}
                        {activeOrder.latestCompletionProof.followUpRequired
                          ? " | Follow-up required"
                          : ""}
                      </p>
                    </div>
                    <span>
                      {activeOrder.latestCompletionProof.customerConfirmed
                        ? "Signed off"
                        : "Awaiting sign-off"}
                    </span>
                  </div>
                ) : null}
              </div>

              <div className="workspace-inline-actions">
                <button
                  className="button button-secondary"
                  type="button"
                  onClick={() => void handleQuickStatus("DISPATCHED")}
                >
                  Mark dispatched
                </button>
                <button
                  className="button button-secondary"
                  type="button"
                  onClick={() => void handleQuickStatus("IN_PROGRESS")}
                >
                  Start job
                </button>
                <button
                  className="button button-secondary"
                  type="button"
                  onClick={() => void handleQuickStatus("DONE")}
                >
                  Complete job
                </button>
              </div>

              <div className="panel auth-card">
                <div className="eyebrow">Technician run sheet</div>
                <h3>Execution checkpoints</h3>
                <label className="field">
                  <span>Checkpoint note</span>
                  <input
                    value={checkpointNote}
                    onChange={(event) => setCheckpointNote(event.target.value)}
                    placeholder="Gate access cleared, customer unavailable, repair verified..."
                  />
                </label>
                <label className="field">
                  <span>ETA minutes</span>
                  <input
                    value={checkpointEta}
                    onChange={(event) => setCheckpointEta(event.target.value)}
                    inputMode="numeric"
                    placeholder="15"
                  />
                </label>
                <div className="workspace-inline-actions">
                  <button
                    className="button button-secondary"
                    type="button"
                    onClick={() => void handleCheckpoint("EN_ROUTE")}
                  >
                    En route
                  </button>
                  <button
                    className="button button-secondary"
                    type="button"
                    onClick={() => void handleCheckpoint("ARRIVED")}
                  >
                    Arrived
                  </button>
                  <button
                    className="button button-secondary"
                    type="button"
                    onClick={() => void handleCheckpoint("WORK_STARTED")}
                  >
                    Work started
                  </button>
                  <button
                    className="button button-secondary"
                    type="button"
                    onClick={() => void handleCheckpoint("WORK_PAUSED")}
                  >
                    Pause
                  </button>
                  <button
                    className="button button-primary"
                    type="button"
                    onClick={() => void handleCheckpoint("COMPLETED")}
                  >
                    Technician complete
                  </button>
                </div>
                {checkpointMessage ? (
                  <p className="muted">{checkpointMessage}</p>
                ) : null}
              </div>

              <form
                className="auth-form workspace-form"
                action={(formData) => void handleUpdateWorkOrder(formData)}
              >
                <label className="field">
                  <span>Status</span>
                  <select name="status" defaultValue={activeOrder.status}>
                    {statusOptions.map((status) => (
                      <option key={status} value={status}>
                        {status}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="field">
                  <span>Assigned to</span>
                  <input
                    name="assignedTo"
                    defaultValue={activeOrder.assignedTo ?? ""}
                  />
                </label>
                <label className="field">
                  <span>Scheduled for</span>
                  <input
                    name="scheduledFor"
                    type="datetime-local"
                    defaultValue={
                      activeOrder.scheduledFor
                        ? new Date(activeOrder.scheduledFor)
                            .toISOString()
                            .slice(0, 16)
                        : ""
                    }
                  />
                </label>
                <label className="field">
                  <span>Service notes</span>
                  <textarea
                    name="notes"
                    rows={4}
                    defaultValue={activeOrder.notes ?? ""}
                    placeholder="Capture visit notes, parts used, or follow-up instructions."
                  />
                </label>
                <label className="field">
                  <span>Technician summary</span>
                  <textarea
                    name="technicianSummary"
                    rows={3}
                    placeholder="What happened on site, what was fixed, and what still needs follow-up?"
                  />
                </label>
                <label className="field">
                  <span>Parts used</span>
                  <textarea
                    name="partsUsed"
                    rows={3}
                    defaultValue={(activeOrder.partsUsed ?? [])
                      .map(
                        (part) => `${part.name}|${part.quantity}|${part.unit}`,
                      )
                      .join("\n")}
                    placeholder="One per line: Compressor|1|unit"
                  />
                </label>
                {updateMessage ? (
                  <p className="muted">{updateMessage}</p>
                ) : null}
                <button className="button button-primary" type="submit">
                  Update work order
                </button>
              </form>

              <form
                className="auth-form workspace-form"
                action={(formData) => void handleCompleteWorkOrder(formData)}
              >
                <div className="eyebrow">Completion proof</div>
                <h3>Close with evidence</h3>
                <label className="field">
                  <span>Completion summary</span>
                  <textarea
                    name="summary"
                    rows={4}
                    defaultValue={
                      activeOrder.latestCompletionProof?.summary ?? ""
                    }
                    placeholder="Summarize what was fixed, what was tested, and what the customer saw on site."
                    required
                  />
                </label>
                <label className="field">
                  <span>Resolution</span>
                  <select
                    name="resolutionCode"
                    defaultValue={
                      activeOrder.latestCompletionProof?.resolutionCode ??
                      "FIXED"
                    }
                  >
                    <option value="FIXED">Fixed</option>
                    <option value="FOLLOW_UP_REQUIRED">
                      Follow-up required
                    </option>
                    <option value="PARTS_REQUIRED">Parts required</option>
                    <option value="NO_ACCESS">No access</option>
                    <option value="CANCELLED">Cancelled</option>
                  </select>
                </label>
                <label className="field">
                  <span>Proof links</span>
                  <textarea
                    name="proofLinks"
                    rows={3}
                    defaultValue={(
                      activeOrder.latestCompletionProof?.proofLinks ?? []
                    ).join("\n")}
                    placeholder="One URL per line for photos, reports, or signed documents."
                  />
                </label>
                <label className="field">
                  <span>Follow-up notes</span>
                  <textarea
                    name="followUpNotes"
                    rows={3}
                    defaultValue={
                      activeOrder.latestCompletionProof?.followUpNotes ?? ""
                    }
                    placeholder="If another visit is needed, capture parts, timing, or dependencies."
                  />
                </label>
                <label className="field">
                  <span>Customer signature / approver</span>
                  <input
                    name="customerSignatureName"
                    defaultValue={
                      activeOrder.latestCompletionProof
                        ?.customerSignatureName ?? ""
                    }
                    placeholder="Name captured at handoff"
                  />
                </label>
                <label className="field checkbox-field">
                  <input
                    name="customerConfirmed"
                    type="checkbox"
                    defaultChecked={
                      activeOrder.latestCompletionProof?.customerConfirmed ??
                      false
                    }
                  />
                  <span>Customer confirmed the job outcome on site</span>
                </label>
                <label className="field checkbox-field">
                  <input
                    name="followUpRequired"
                    type="checkbox"
                    defaultChecked={
                      activeOrder.latestCompletionProof?.followUpRequired ??
                      false
                    }
                  />
                  <span>Another visit or remote follow-up is required</span>
                </label>
                {completionMessage ? (
                  <p className="muted">{completionMessage}</p>
                ) : null}
                <button className="button button-primary" type="submit">
                  Record completion proof
                </button>
              </form>

              <div className="workspace-inline-actions">
                <button
                  className="button button-secondary"
                  type="button"
                  onClick={() => void handleSendCustomerUpdate()}
                >
                  Send customer update
                </button>
                {activeOrder.publicToken ? (
                  <button
                    className="button button-secondary"
                    type="button"
                    onClick={() => {
                      void navigator.clipboard.writeText(
                        `${window.location.origin}/support/field-service/${activeOrder.publicToken}`,
                      );
                      setDeliveryMessage("Copied public tracking link.");
                    }}
                  >
                    Copy tracking link
                  </button>
                ) : null}
              </div>
              {deliveryMessage ? (
                <p className="muted">{deliveryMessage}</p>
              ) : null}

              <div className="workspace-list">
                {activeOrder.partsUsed?.length ? (
                  <div className="workspace-list-item">
                    <div>
                      <strong>Parts usage</strong>
                      <p>
                        {activeOrder.partsUsed
                          .map(
                            (part) =>
                              `${part.name} x${part.quantity} ${part.unit}`,
                          )
                          .join(", ")}
                      </p>
                    </div>
                    <span>{activeOrder.partsUsed.length} items</span>
                  </div>
                ) : null}
                {(timeline?.timeline ?? []).length ? (
                  timeline!.timeline.map((entry) => (
                    <div className="workspace-list-item" key={entry.id}>
                      <div>
                        <strong>
                          {formatFieldServiceTimelineEntry(entry).title}
                        </strong>
                        <p>
                          {formatFieldServiceTimelineEntry(entry).description}
                        </p>
                      </div>
                      <span>{new Date(entry.createdAt).toLocaleString()}</span>
                    </div>
                  ))
                ) : (
                  <p className="muted">No cross-app timeline events yet.</p>
                )}
              </div>
            </>
          ) : (
            <p className="muted">No work order selected.</p>
          )}
          {error ? <p className="form-error">{error}</p> : null}
        </article>
      </section>
    </SiteFrame>
  );
}
