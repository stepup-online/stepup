"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { SiteFrame } from "../../../../components/site-frame";
import { apiRequest } from "../../../../lib/auth/api";

type PublicWorkOrder = {
  id: string;
  workOrderNo: string;
  customerName: string;
  siteAddress: string;
  issueSummary: string;
  priority: string;
  status: string;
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
  updatedAt: string;
  timeline: Array<{
    id: string;
    createdAt: string;
    title: string;
    description: string;
  }>;
};

function formatPublicWorkOrderTimelineEntry(entry: PublicWorkOrder["timeline"][number]) {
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
        COMPLETED: "Work completed"
      };

      return {
        ...entry,
        title: labelMap[payload.checkpoint ?? ""] ?? "Checkpoint recorded",
        description:
          [payload.assignedTo ? `Tech: ${payload.assignedTo}` : null, typeof payload.etaMinutes === "number" ? `ETA ${payload.etaMinutes} min` : null, payload.note ?? null]
            .filter(Boolean)
            .join(" | ") || "The technician shared a new execution update."
      };
    } catch {
      return entry;
    }
  }

  if (entry.title === "field_service.work_order.send_update") {
    try {
      const payload = JSON.parse(entry.description) as {
        mode?: "EMAIL" | "PREVIEW";
      };

      return {
        ...entry,
        title: payload.mode === "PREVIEW" ? "Customer update prepared" : "Customer update sent",
        description: "A new service update was prepared for the customer contact on file."
      };
    } catch {
      return entry;
    }
  }

  if (entry.title === "field_service.work_order.update") {
    return {
      ...entry,
      title: "Work order updated"
    };
  }

  if (entry.title === "field_service.work_order.create") {
    return {
      ...entry,
      title: "Work order created",
      description: "Your service request is now tracked in StepUp Field Service."
    };
  }

  if (entry.title === "field_service.work_order.public_note") {
    try {
      const payload = JSON.parse(entry.description) as {
        customerName?: string;
        customerEmail?: string;
        body?: string;
      };

      return {
        ...entry,
        title: "Customer note received",
        description:
          payload.customerName || payload.customerEmail
            ? `${payload.customerName ?? payload.customerEmail}: ${payload.body ?? ""}`.trim()
            : payload.body ?? entry.description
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
          payload.summary ?? null
        ]
          .filter(Boolean)
          .join(" | ")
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
        title: payload.satisfied ? "Customer confirmed completion" : "Customer requested follow-up",
        description: [payload.customerName ?? null, payload.note ?? null].filter(Boolean).join(" | ")
      };
    } catch {
      return entry;
    }
  }

  return entry;
}

export default function PublicFieldServicePage() {
  const params = useParams<{ workOrderToken: string }>();
  const workOrderToken = String(params?.workOrderToken ?? "");
  const [workOrder, setWorkOrder] = useState<PublicWorkOrder | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [contactMessage, setContactMessage] = useState<string | null>(null);
  const [confirmationMessage, setConfirmationMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!workOrderToken) {
      return;
    }

    setMessage("Loading field service status...");
    setError(null);

    void apiRequest<PublicWorkOrder>(`/api/v1/field-service/public/work-orders/${workOrderToken}`)
      .then((result) => {
        setWorkOrder(result);
        setMessage("Field service status loaded.");
      })
      .catch((requestError) => {
        setError(requestError instanceof Error ? requestError.message : "Unable to load work order.");
        setMessage(null);
      });
  }, [workOrderToken]);

  async function handleSubmitNote(formData: FormData) {
    if (!workOrderToken) {
      return;
    }

    setContactMessage("Sending your note to the service team...");
    setError(null);

    try {
      await apiRequest(`/api/v1/field-service/public/work-orders/${workOrderToken}/contact`, {
        method: "POST",
        body: JSON.stringify({
          customerName: String(formData.get("customerName") ?? "").trim() || undefined,
          customerEmail: String(formData.get("customerEmail") ?? "").trim() || undefined,
          body: String(formData.get("body") ?? "").trim()
        })
      });
      setContactMessage("Your note has been shared with the service team.");
      const refreshed = await apiRequest<PublicWorkOrder>(`/api/v1/field-service/public/work-orders/${workOrderToken}`);
      setWorkOrder(refreshed);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Unable to send your note.");
      setContactMessage(null);
    }
  }

  async function handleConfirmCompletion(formData: FormData) {
    if (!workOrderToken) {
      return;
    }

    setConfirmationMessage("Saving your service confirmation...");
    setError(null);

    try {
      await apiRequest(`/api/v1/field-service/public/work-orders/${workOrderToken}/confirm`, {
        method: "POST",
        body: JSON.stringify({
          customerName: String(formData.get("customerName") ?? "").trim() || undefined,
          customerEmail: String(formData.get("customerEmail") ?? "").trim() || undefined,
          satisfied: formData.get("satisfied") === "yes",
          note: String(formData.get("note") ?? "").trim() || undefined
        })
      });
      setConfirmationMessage("Your confirmation has been shared with the service team.");
      const refreshed = await apiRequest<PublicWorkOrder>(`/api/v1/field-service/public/work-orders/${workOrderToken}`);
      setWorkOrder(refreshed);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Unable to save your confirmation.");
      setConfirmationMessage(null);
    }
  }

  return (
    <SiteFrame>
      <section className="page-hero compact-hero">
        <div className="page-copy">
          <div className="eyebrow">StepUp Field Service</div>
          <h1>Track your onsite work order in one place.</h1>
          <p>
            This public tracking page shows the latest dispatch status, planned visit timing, and
            service context for your StepUp field service request.
          </p>
          <div className="hero-actions">
            <Link className="button button-primary" href="/help">
              Help Center
            </Link>
            <Link className="button button-secondary" href="/">
              Home
            </Link>
          </div>
        </div>
      </section>

      <section className="section workspace-grid">
        <article className="panel auth-card workspace-wide">
          <div className="eyebrow">Work order</div>
          <h2>{workOrder?.workOrderNo ?? "Tracking request"}</h2>
          {message ? <p className="muted">{message}</p> : null}
          {error ? <p className="form-error">{error}</p> : null}
          {workOrder ? (
            <>
              <div className="workspace-list">
                <div className="workspace-list-item">
                  <div>
                    <strong>Status</strong>
                    <p>{workOrder.status}</p>
                    <p>Priority: {workOrder.priority}</p>
                  </div>
                  <span>{new Date(workOrder.updatedAt).toLocaleString()}</span>
                </div>
                {workOrder.latestCheckpoint?.checkpoint ? (
                  <div className="workspace-list-item">
                    <div>
                      <strong>Latest technician update</strong>
                      <p>
                        {
                          formatPublicWorkOrderTimelineEntry({
                            id: "latest-checkpoint",
                            createdAt: workOrder.latestCheckpoint.createdAt,
                            title: "field_service.work_order.checkpoint",
                            description: JSON.stringify(workOrder.latestCheckpoint)
                          }).title
                        }
                      </p>
                      <p>
                        {
                          formatPublicWorkOrderTimelineEntry({
                            id: "latest-checkpoint",
                            createdAt: workOrder.latestCheckpoint.createdAt,
                            title: "field_service.work_order.checkpoint",
                            description: JSON.stringify(workOrder.latestCheckpoint)
                          }).description
                        }
                      </p>
                    </div>
                    <span>{new Date(workOrder.latestCheckpoint.createdAt).toLocaleString()}</span>
                  </div>
                ) : null}
                <div className="workspace-list-item">
                  <div>
                    <strong>Customer</strong>
                    <p>{workOrder.customerName}</p>
                    <p>{workOrder.siteAddress}</p>
                  </div>
                  <span>{workOrder.assignedTo ?? "Technician assignment pending"}</span>
                </div>
                <div className="workspace-list-item">
                  <div>
                    <strong>Issue summary</strong>
                    <p>{workOrder.issueSummary}</p>
                    <p>{workOrder.notes ?? "No extra technician notes shared yet."}</p>
                  </div>
                  <span>
                    {workOrder.scheduledFor
                      ? `Visit: ${new Date(workOrder.scheduledFor).toLocaleString()}`
                      : "Visit not scheduled yet"}
                  </span>
                </div>
                {workOrder.partsUsed?.length ? (
                  <div className="workspace-list-item">
                    <div>
                      <strong>Parts used</strong>
                      <p>{workOrder.partsUsed.map((part) => `${part.name} x${part.quantity} ${part.unit}`).join(", ")}</p>
                    </div>
                    <span>{workOrder.partsUsed.length} items</span>
                  </div>
                ) : null}
                {workOrder.latestCompletionProof ? (
                  <div className="workspace-list-item">
                    <div>
                      <strong>Completion proof</strong>
                      <p>{workOrder.latestCompletionProof.summary}</p>
                      <p>
                        {workOrder.latestCompletionProof.resolutionCode}
                        {workOrder.latestCompletionProof.followUpRequired ? " | Follow-up required" : ""}
                      </p>
                    </div>
                    <span>
                      {workOrder.latestCompletionProof.customerConfirmed ? "Signed off onsite" : "Awaiting confirmation"}
                    </span>
                  </div>
                ) : null}
                {workOrder.latestCustomerConfirmation ? (
                  <div className="workspace-list-item">
                    <div>
                      <strong>Latest customer confirmation</strong>
                      <p>
                        {workOrder.latestCustomerConfirmation.customerName ??
                          workOrder.latestCustomerConfirmation.customerEmail ??
                          "Customer"}
                      </p>
                      <p>{workOrder.latestCustomerConfirmation.note ?? "No additional note shared."}</p>
                    </div>
                    <span>{workOrder.latestCustomerConfirmation.satisfied ? "Satisfied" : "Needs follow-up"}</span>
                  </div>
                ) : null}
              </div>

              <div className="workspace-list">
                {workOrder.timeline.length ? (
                  workOrder.timeline.map((entry) => {
                    const formatted = formatPublicWorkOrderTimelineEntry(entry);
                    return (
                      <div className="workspace-list-item" key={entry.id}>
                        <div>
                          <strong>{formatted.title}</strong>
                          <p>{formatted.description}</p>
                        </div>
                        <span>{new Date(entry.createdAt).toLocaleString()}</span>
                      </div>
                    );
                  })
                ) : (
                  <p className="muted">No status history yet.</p>
                )}
              </div>

              <form className="auth-form workspace-form" action={(formData) => void handleSubmitNote(formData)}>
                <label className="field">
                  <span>Your name</span>
                  <input name="customerName" placeholder={workOrder.customerName} />
                </label>
                <label className="field">
                  <span>Your email</span>
                  <input name="customerEmail" type="email" placeholder="you@company.com" />
                </label>
                <label className="field">
                  <span>Send a note to the service team</span>
                  <textarea
                    name="body"
                    rows={4}
                    placeholder="Share access instructions, reschedule needs, or any extra service detail."
                    required
                  />
                </label>
                {contactMessage ? <p className="muted">{contactMessage}</p> : null}
                <button className="button button-primary" type="submit">
                  Send note
                </button>
              </form>

              <form className="auth-form workspace-form" action={(formData) => void handleConfirmCompletion(formData)}>
                <label className="field">
                  <span>Your name</span>
                  <input name="customerName" placeholder={workOrder.customerName} />
                </label>
                <label className="field">
                  <span>Your email</span>
                  <input name="customerEmail" type="email" placeholder="you@company.com" />
                </label>
                <label className="field">
                  <span>Outcome</span>
                  <select name="satisfied" defaultValue="yes">
                    <option value="yes">Service completed well</option>
                    <option value="no">I still need help</option>
                  </select>
                </label>
                <label className="field">
                  <span>Confirmation note</span>
                  <textarea
                    name="note"
                    rows={3}
                    placeholder="Confirm the visit outcome or describe what still needs attention."
                  />
                </label>
                {confirmationMessage ? <p className="muted">{confirmationMessage}</p> : null}
                <button className="button button-secondary" type="submit">
                  Confirm service outcome
                </button>
              </form>
            </>
          ) : null}
        </article>
      </section>
    </SiteFrame>
  );
}
