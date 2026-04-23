"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { SignaturePad } from "../../../components/signature-pad";
import { SiteFrame } from "../../../components/site-frame";
import { apiBase, authorizedRequest } from "../../../lib/auth/api";
import { getAuthToken } from "../../../lib/auth/storage";

type SignRecipient = {
  id: string;
  name: string;
  email: string;
  status: string;
  signedAt: string | null;
  signatureData?: string | null;
};

type SignRequest = {
  id: string;
  title: string;
  documentName: string;
  documentUrl: string | null;
  message: string | null;
  status: string;
  expiresAt?: string | null;
  recipients: SignRecipient[];
};

type SignTimeline = {
  request: {
    id: string;
    title: string;
    status: string;
    expiresAt: string | null;
  };
  summary: {
    recipientCount: number;
    signedCount: number;
    pendingCount: number;
    reminderCount: number;
    nextReminderAt: string | null;
  };
  entries: Array<{
    id: string;
    action: string;
    label: string;
    entityType: string;
    entityId: string;
    payload: Record<string, unknown> | null;
    createdAt: string;
    actor: { id: string; fullName: string; email: string } | null;
  }>;
};

type SignReport = {
  request: {
    id: string;
    title: string;
    documentName: string;
    status: string;
    expiresAt: string | null;
  };
  totals: {
    recipients: number;
    signed: number;
    declined: number;
    pending: number;
    reminders: number;
  };
  nextPendingRecipient: SignRecipient | null;
  latestTimelineEntry: SignTimeline["entries"][number] | null;
};

type SignSuiteReport = {
  totals: {
    requests: number;
    draft: number;
    sent: number;
    signed: number;
    expired: number;
    cancelled: number;
    recipients: number;
    pendingRecipients: number;
  };
  recentRequests: Array<{
    id: string;
    title: string;
    documentName: string;
    status: string;
    expiresAt: string | null;
    recipientCount: number;
    signedCount: number;
  }>;
  nextExpiring: SignRequest[];
};

type SignSuiteExportResponse = {
  format: "json" | "csv";
  filename: string;
  content: string;
  summary: {
    generatedAt: string;
    tenantId: string;
    totals: SignSuiteReport["totals"];
  };
};

function downloadFile(filename: string, content: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const objectUrl = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = objectUrl;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(objectUrl);
}

export default function WorkspaceSignPage() {
  const [requests, setRequests] = useState<SignRequest[]>([]);
  const [activeRequestId, setActiveRequestId] = useState("");
  const [activeRequest, setActiveRequest] = useState<SignRequest | null>(null);
  const [activeRecipientId, setActiveRecipientId] = useState("");
  const [signatureData, setSignatureData] = useState("");
  const [timeline, setTimeline] = useState<SignTimeline | null>(null);
  const [report, setReport] = useState<SignReport | null>(null);
  const [suiteReport, setSuiteReport] = useState<SignSuiteReport | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const activeRecipient =
    activeRequest?.recipients.find((recipient) => recipient.id === activeRecipientId) ??
    activeRequest?.recipients[0] ??
    null;

  async function load(selectedRequestId?: string) {
    const token = getAuthToken();
    if (!token) return;

    const [list, suite] = await Promise.all([
      authorizedRequest<SignRequest[]>("/api/v1/sign/requests", token),
      authorizedRequest<SignSuiteReport>("/api/v1/sign/report", token)
    ]);
    setRequests(list);
    setSuiteReport(suite);

    const nextActive =
      selectedRequestId && list.some((item) => item.id === selectedRequestId)
        ? selectedRequestId
        : activeRequestId && list.some((item) => item.id === activeRequestId)
          ? activeRequestId
          : list[0]?.id ?? "";

    setActiveRequestId(nextActive);

    if (nextActive) {
      const [detail, timelineResult, reportResult] = await Promise.all([
        authorizedRequest<SignRequest>(`/api/v1/sign/requests/${nextActive}`, token),
        authorizedRequest<SignTimeline>(`/api/v1/sign/requests/${nextActive}/timeline`, token),
        authorizedRequest<SignReport>(`/api/v1/sign/requests/${nextActive}/report`, token)
      ]);
      setActiveRequest(detail);
      setTimeline(timelineResult);
      setReport(reportResult);
      const nextRecipient =
        detail.recipients.find((recipient) => recipient.id === activeRecipientId) ??
        detail.recipients.find((recipient) => recipient.status === "PENDING") ??
        detail.recipients[0] ??
        null;
      setActiveRecipientId(nextRecipient?.id ?? "");
      setSignatureData(nextRecipient?.signatureData ?? "");
    } else {
      setActiveRequest(null);
      setTimeline(null);
      setReport(null);
      setActiveRecipientId("");
      setSignatureData("");
    }
  }

  useEffect(() => {
    void load();
  }, []);

  async function handleCreate(formData: FormData) {
    const token = getAuthToken();
    if (!token) return;
    setMessage("Creating sign request...");
    await authorizedRequest("/api/v1/sign/requests", token, {
      method: "POST",
      body: JSON.stringify({
        title: String(formData.get("title") ?? "").trim(),
        documentName: String(formData.get("documentName") ?? "").trim(),
        documentUrl: String(formData.get("documentUrl") ?? "").trim() || undefined,
        message: String(formData.get("message") ?? "").trim() || undefined,
        expiresAt: String(formData.get("expiresAt") ?? "").trim() || undefined,
        recipients: [
          {
            name: String(formData.get("recipientName") ?? "").trim(),
            email: String(formData.get("recipientEmail") ?? "").trim()
          }
        ]
      })
    });
    setMessage("Sign request created.");
    await load();
  }

  async function handleRequestStatus(status: SignRequest["status"]) {
    const token = getAuthToken();
    if (!token || !activeRequest) return;
    setMessage("Updating request...");
    await authorizedRequest(`/api/v1/sign/requests/${activeRequest.id}/status`, token, {
      method: "PUT",
      body: JSON.stringify({ status })
    });
    setMessage(`Request marked ${status}.`);
    await load(activeRequest.id);
  }

  async function handleRecipientAction(status: "SIGNED" | "DECLINED") {
    const token = getAuthToken();
    if (!token || !activeRequest || !activeRecipient) return;
    setMessage(status === "SIGNED" ? "Applying signature..." : "Updating recipient...");
    await authorizedRequest(`/api/v1/sign/requests/${activeRequest.id}/recipients/${activeRecipient.id}`, token, {
      method: "PUT",
      body: JSON.stringify({
        status,
        signatureData: status === "SIGNED" ? signatureData : undefined
      })
    });
    setMessage(status === "SIGNED" ? "Recipient signed the document." : "Recipient marked declined.");
    await load(activeRequest.id);
  }

  async function sendReminder(recipientId?: string) {
    const token = getAuthToken();
    if (!token || !activeRequest) return;
    setMessage("Sending reminder...");
    await authorizedRequest(`/api/v1/sign/requests/${activeRequest.id}/reminders`, token, {
      method: "POST",
      body: JSON.stringify({
        recipientId,
        note: recipientId ? `Reminder for ${activeRecipient?.name ?? "recipient"}` : "Reminder for pending recipient"
      })
    });
    setMessage("Reminder recorded.");
    await load(activeRequest.id);
  }

  async function duplicateRequest() {
    const token = getAuthToken();
    if (!token || !activeRequest) return;
    setMessage("Duplicating sign request...");
    await authorizedRequest(`/api/v1/sign/requests/${activeRequest.id}/duplicate`, token, {
      method: "POST"
    });
    setMessage("Sign request duplicated.");
    await load();
  }

  async function exportRequest(format: "json" | "txt") {
    const token = getAuthToken();
    if (!token || !activeRequest) return;
    setMessage("Preparing sign request export...");
    const response = await fetch(`${apiBase}/api/v1/sign/requests/${activeRequest.id}/export?format=${format}`, {
      headers: {
        Authorization: `Bearer ${token}`
      }
    });
    if (!response.ok) {
      const payload = (await response.json().catch(() => null)) as { message?: string } | null;
      setMessage(payload?.message ?? "Unable to export sign request.");
      return;
    }
    const blob = await response.blob();
    const objectUrl = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = objectUrl;
    anchor.download = `${activeRequest.title.replace(/[^a-z0-9]+/gi, "-").toLowerCase() || "sign-request"}.${format}`;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    URL.revokeObjectURL(objectUrl);
    setMessage("Sign request export downloaded.");
  }

  async function exportSuite(format: "json" | "csv") {
    const token = getAuthToken();
    if (!token) return;
    setMessage("Preparing sign suite export...");
    try {
      const payload = await authorizedRequest<SignSuiteExportResponse>(`/api/v1/sign/export?format=${format}`, token);
      downloadFile(payload.filename, payload.content, format === "json" ? "application/json" : "text/csv;charset=utf-8");
      setMessage("Sign suite export downloaded.");
    } catch {
      setMessage("Unable to export sign suite.");
    }
  }

  const pendingRecipients = activeRequest?.recipients.filter((recipient) => recipient.status === "PENDING") ?? [];
  const signedRecipients = activeRequest?.recipients.filter((recipient) => recipient.status === "SIGNED") ?? [];

  return (
    <SiteFrame>
      <section className="page-hero compact-hero">
        <div className="page-copy">
          <div className="eyebrow">StepUp Sign</div>
          <h1>Send documents, preview them, capture signatures, and track the signing timeline.</h1>
          <p>
            StepUp Sign now handles request detail, recipient-level signing, reminder actions, and an audit-style
            timeline for every request, plus suite reporting and export.
          </p>
          <div className="hero-actions">
            <button className="button button-primary" type="button" onClick={() => void exportSuite("json")}>
              Export Suite JSON
            </button>
            <button className="button button-secondary" type="button" onClick={() => void exportSuite("csv")}>
              Export Suite CSV
            </button>
            <Link className="button button-primary" href="/workspace/writer">Open Writer</Link>
            <Link className="button button-secondary" href="/workspace">Workspace</Link>
          </div>
        </div>
      </section>

      <section className="section workspace-grid">
        <article className="panel auth-card">
          <div className="eyebrow">New request</div>
          <h2>Create sign flow</h2>
          <form className="auth-form workspace-form" action={(fd) => void handleCreate(fd)}>
            <label className="field"><span>Title</span><input name="title" placeholder="Sales Agreement" required /></label>
            <label className="field"><span>Document name</span><input name="documentName" placeholder="agreement.pdf" required /></label>
            <label className="field"><span>Document URL</span><input name="documentUrl" placeholder="https://example.com/agreement.pdf" /></label>
            <label className="field"><span>Recipient name</span><input name="recipientName" placeholder="Anita Verma" required /></label>
            <label className="field"><span>Recipient email</span><input name="recipientEmail" placeholder="anita@example.com" required /></label>
            <label className="field"><span>Expiry date</span><input name="expiresAt" type="datetime-local" /></label>
            <label className="field"><span>Message</span><textarea name="message" rows={3} placeholder="Please sign this agreement by Friday." /></label>
            {message ? <p className="muted">{message}</p> : null}
            <button className="button button-primary" type="submit">Create sign request</button>
          </form>
        </article>

        <article className="panel auth-card">
          <div className="eyebrow">Requests</div>
          <h2>Signing queue</h2>
          {suiteReport ? (
            <div className="workspace-metrics">
              <div><strong>Total</strong><p>{suiteReport.totals.requests}</p></div>
              <div><strong>Sent</strong><p>{suiteReport.totals.sent}</p></div>
              <div><strong>Signed</strong><p>{suiteReport.totals.signed}</p></div>
              <div><strong>Pending</strong><p>{suiteReport.totals.pendingRecipients}</p></div>
            </div>
          ) : null}
          <div className="workspace-list">
            {requests.length ? requests.map((request) => (
              <button
                key={request.id}
                type="button"
                className={`workspace-list-item workspace-list-button${activeRequest?.id === request.id ? " is-active" : ""}`}
                onClick={async () => {
                  setActiveRequestId(request.id);
                  await load(request.id);
                }}
              >
                <div>
                  <strong>{request.title}</strong>
                  <p>{request.documentName} | {request.recipients.map((recipient) => `${recipient.name} (${recipient.status})`).join(", ")}</p>
                </div>
                <span>{request.status}</span>
              </button>
            )) : <p className="muted">No sign requests yet.</p>}
          </div>
          {suiteReport?.recentRequests.length ? (
            <div className="workspace-list" style={{ marginTop: "1rem" }}>
              {suiteReport.recentRequests.map((request) => (
                <div className="workspace-list-item" key={`recent-${request.id}`}>
                  <div>
                    <strong>{request.title}</strong>
                    <p>{request.documentName} | {request.status}</p>
                  </div>
                  <span>{request.signedCount}/{request.recipientCount}</span>
                </div>
              ))}
            </div>
          ) : null}
        </article>

        <article className="panel auth-card workspace-wide">
          <div className="eyebrow">Request detail</div>
          <h2>{activeRequest?.title ?? "Choose a sign request"}</h2>
          {activeRequest ? (
            <>
              <div className="workspace-metrics">
                <div><strong>Status</strong><p>{activeRequest.status}</p></div>
                <div><strong>Recipients</strong><p>{activeRequest.recipients.length}</p></div>
                <div><strong>Signed</strong><p>{signedRecipients.length}</p></div>
                <div><strong>Pending</strong><p>{pendingRecipients.length}</p></div>
              </div>
              <div className="workspace-metrics" style={{ marginTop: "1rem" }}>
                <div><strong>Reminders</strong><p>{timeline?.summary.reminderCount ?? 0}</p></div>
                <div><strong>Next reminder</strong><p>{timeline?.summary.nextReminderAt ? new Date(timeline.summary.nextReminderAt).toLocaleString() : "None"}</p></div>
                <div><strong>Expires</strong><p>{activeRequest.expiresAt ? new Date(activeRequest.expiresAt).toLocaleDateString() : "No expiry"}</p></div>
                <div><strong>Audit events</strong><p>{timeline?.entries.length ?? 0}</p></div>
              </div>

              <div className="hero-actions">
                <button className="button button-secondary" type="button" onClick={() => void handleRequestStatus("SENT")}>Mark sent</button>
                <button className="button button-secondary" type="button" onClick={() => void handleRequestStatus("CANCELLED")}>Cancel</button>
                <button className="button button-secondary" type="button" onClick={() => void sendReminder(activeRecipient?.id)}>Send reminder</button>
                <button className="button button-secondary" type="button" onClick={() => void sendReminder()}>Remind next pending</button>
                <button className="button button-secondary" type="button" onClick={() => void duplicateRequest()}>Duplicate</button>
                <button className="button button-secondary" type="button" onClick={() => void exportRequest("json")}>Export JSON</button>
                <button className="button button-secondary" type="button" onClick={() => void exportRequest("txt")}>Export TXT</button>
              </div>
              {report ? (
                <div className="workspace-metrics" style={{ marginTop: "1rem" }}>
                  <div><strong>Signed</strong><p>{report.totals.signed}</p></div>
                  <div><strong>Declined</strong><p>{report.totals.declined}</p></div>
                  <div><strong>Pending</strong><p>{report.totals.pending}</p></div>
                  <div><strong>Reminders</strong><p>{report.totals.reminders}</p></div>
                </div>
              ) : null}
              {report?.nextPendingRecipient ? (
                <div className="stack-item" style={{ marginTop: "1rem" }}>
                  <strong>Next pending signer</strong>
                  <p>{report.nextPendingRecipient.name} | {report.nextPendingRecipient.email}</p>
                </div>
              ) : null}

              <div className="workspace-grid" style={{ marginTop: "16px" }}>
                <div className="panel auth-card">
                  <div className="eyebrow">Document preview</div>
                  <h3>{activeRequest.documentName}</h3>
                  {activeRequest.documentUrl ? (
                    <iframe
                      className="document-preview-frame"
                      src={activeRequest.documentUrl}
                      title={activeRequest.documentName}
                    />
                  ) : (
                    <div className="document-preview-fallback">
                      <strong>{activeRequest.documentName}</strong>
                      <p>{activeRequest.message ?? "No inline preview URL provided for this request yet."}</p>
                    </div>
                  )}
                </div>

                <div className="panel auth-card">
                  <div className="eyebrow">Recipients</div>
                  <div className="workspace-list">
                    {activeRequest.recipients.map((recipient) => (
                      <button
                        key={recipient.id}
                        type="button"
                        className={`workspace-list-item workspace-list-button${activeRecipient?.id === recipient.id ? " is-active" : ""}`}
                        onClick={() => {
                          setActiveRecipientId(recipient.id);
                          setSignatureData(recipient.signatureData ?? "");
                        }}
                      >
                        <div>
                          <strong>{recipient.name}</strong>
                          <p>{recipient.email}</p>
                          <p>{recipient.signedAt ? `Signed at ${new Date(recipient.signedAt).toLocaleString()}` : "Awaiting action"}</p>
                        </div>
                        <span>{recipient.status}</span>
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="workspace-grid" style={{ marginTop: "16px" }}>
                <div className="panel auth-card">
                  <div className="eyebrow">Signature capture</div>
                  <h3>{activeRecipient?.name ?? "No recipient selected"}</h3>
                  <p className="muted">{activeRecipient?.email ?? "Add a recipient to start signing."}</p>
                  <SignaturePad value={signatureData} onChange={setSignatureData} />
                  <div className="hero-actions">
                    <button className="button button-primary" type="button" onClick={() => void handleRecipientAction("SIGNED")}>Sign document</button>
                    <button className="button button-secondary" type="button" onClick={() => void handleRecipientAction("DECLINED")}>Decline</button>
                  </div>
                </div>

                <div className="panel auth-card">
                  <div className="eyebrow">Timeline</div>
                  <h3>Audit trail</h3>
                  <div className="workspace-list">
                    {timeline?.entries.length ? timeline.entries.map((entry) => (
                      <div className="workspace-list-item" key={entry.id}>
                        <div>
                          <strong>{entry.label}</strong>
                          <p>{entry.actor?.fullName ?? "System"} | {entry.entityType}</p>
                          {entry.payload ? <p>{JSON.stringify(entry.payload)}</p> : null}
                        </div>
                        <span>{new Date(entry.createdAt).toLocaleString()}</span>
                      </div>
                    )) : <p className="muted">No timeline entries yet.</p>}
                  </div>
                </div>
              </div>
            </>
          ) : <p className="muted">Select a request to preview the document and capture a signature.</p>}
        </article>
      </section>
    </SiteFrame>
  );
}
