"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { SiteFrame } from "../../../components/site-frame";
import { authorizedRequest } from "../../../lib/auth/api";
import { getAuthToken } from "../../../lib/auth/storage";

type AssistSession = {
  id: string;
  requesterName: string;
  requesterEmail: string;
  deviceLabel: string;
  sessionCode: string;
  accessMode: string;
  status: string;
  notes: string | null;
  scheduledFor: string | null;
  startedAt: string | null;
  endedAt: string | null;
  updatedAt: string;
};

type AssistPayload = {
  items: AssistSession[];
  meta: {
    total: number;
    active: number;
  };
};

type AssistExportResponse = {
  format: "json" | "csv";
  generatedAt: string;
  data: string | Record<string, unknown>;
};

type AssistReadiness = {
  sessionId: string;
  requesterName: string;
  status: string;
  accessMode: string;
  isReady: boolean;
  blockers: string[];
  warnings: string[];
  scheduledInHours: number | null;
  updatedHoursAgo: number;
};

type AssistOpsQueue = {
  totals: {
    items: number;
    critical: number;
    high: number;
    blockedSessions: number;
    overdueSessions: number;
  };
  items: Array<{
    sessionId: string;
    requesterName: string;
    deviceLabel: string;
    status: string;
    accessMode: string;
    blockerCount: number;
    warningCount: number;
    reasons: string[];
    priority: "critical" | "high" | "medium";
    scheduledFor: string | null;
    updatedAt: string;
  }>;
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

function readinessLabel(reason: string) {
  switch (reason) {
    case "prep_notes_missing":
      return "Prep notes missing";
    case "start_timestamp_missing":
      return "Start timestamp missing";
    case "scheduled_window_missed":
      return "Scheduled window missed";
    case "session_running_too_long":
      return "Session running too long";
    case "completion_timestamp_missing":
      return "Completion timestamp missing";
    default:
      return reason;
  }
}

export default function WorkspaceAssistPage() {
  const [data, setData] = useState<AssistPayload | null>(null);
  const [status, setStatus] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [readiness, setReadiness] = useState<AssistReadiness | null>(null);
  const [opsQueue, setOpsQueue] = useState<AssistOpsQueue | null>(null);
  const [activeSessionId, setActiveSessionId] = useState("");

  async function loadAssist() {
    const token = getAuthToken();

    if (!token) {
      setError("Sign in first to open StepUp Assist.");
      return;
    }

    try {
      const params = new URLSearchParams();
      if (status) params.set("status", status);
      const [payload, opsQueueResult] = await Promise.all([
        authorizedRequest<AssistPayload>(
          `/api/v1/assist/sessions${params.toString() ? `?${params.toString()}` : ""}`,
          token
        ),
        authorizedRequest<AssistOpsQueue>("/api/v1/assist/ops-queue?limit=12", token)
      ]);
      setData(payload);
      setOpsQueue(opsQueueResult);
      setActiveSessionId((current) => payload.items.some((item) => item.id === current) ? current : payload.items[0]?.id ?? "");
      setError(null);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Unable to load assist sessions.");
    }
  }

  useEffect(() => {
    void loadAssist();
  }, [status]);

  useEffect(() => {
    const token = getAuthToken();
    if (!token || !activeSessionId) {
      setReadiness(null);
      return;
    }

    void authorizedRequest<AssistReadiness>(`/api/v1/assist/sessions/${activeSessionId}/readiness`, token)
      .then(setReadiness)
      .catch(() => setReadiness(null));
  }, [activeSessionId]);

  async function handleCreate(formData: FormData) {
    const token = getAuthToken();
    if (!token) return;

    setMessage("Creating assist session...");
    try {
      await authorizedRequest("/api/v1/assist/sessions", token, {
        method: "POST",
        body: JSON.stringify({
          requesterName: String(formData.get("requesterName") ?? "").trim(),
          requesterEmail: String(formData.get("requesterEmail") ?? "").trim(),
          deviceLabel: String(formData.get("deviceLabel") ?? "").trim(),
          accessMode: String(formData.get("accessMode") ?? "ATTENDED"),
          notes: String(formData.get("notes") ?? "").trim() || undefined,
          scheduledFor: String(formData.get("scheduledFor") ?? "").trim() || undefined
        })
      });
      setMessage("Assist session created.");
      await loadAssist();
    } catch (requestError) {
      setMessage(requestError instanceof Error ? requestError.message : "Unable to create assist session.");
    }
  }

  async function handleStatusUpdate(sessionId: string, nextStatus: string) {
    const token = getAuthToken();
    if (!token) return;

    setMessage("Updating assist session...");
    try {
      await authorizedRequest(`/api/v1/assist/sessions/${sessionId}`, token, {
        method: "PUT",
        body: JSON.stringify({
          status: nextStatus
        })
      });
      setMessage("Assist session updated.");
      await loadAssist();
    } catch (requestError) {
      setMessage(requestError instanceof Error ? requestError.message : "Unable to update assist session.");
    }
  }

  async function handleExport(format: "json" | "csv") {
    const token = getAuthToken();
    if (!token) return;

    setMessage(`Exporting assist ${format.toUpperCase()}...`);
    try {
      const response = await authorizedRequest<AssistExportResponse>(`/api/v1/assist/export?format=${format}`, token);
      const content = format === "json" ? JSON.stringify(response.data, null, 2) : String(response.data ?? "");
      downloadFile(
        `assist-export-${new Date(response.generatedAt).toISOString().slice(0, 10)}.${format}`,
        content,
        format === "json" ? "application/json;charset=utf-8" : "text/csv;charset=utf-8"
      );
      setMessage(`Assist ${format.toUpperCase()} exported.`);
    } catch (requestError) {
      setMessage(requestError instanceof Error ? requestError.message : "Unable to export assist.");
    }
  }

  return (
    <SiteFrame>
      <section className="page-hero compact-hero">
        <div className="page-copy">
          <div className="eyebrow">StepUp Assist</div>
          <h1>Coordinate remote support sessions for attended and unattended help.</h1>
          <p>
            This foundation slice gives StepUp a real support-session registry with request intake,
            session codes, scheduled callbacks, and operator status handling.
          </p>
          <div className="hero-actions">
            <Link className="button button-secondary" href="/workspace/desk">
              Open Desk
            </Link>
            <Link className="button button-secondary" href="/workspace">
              Back to workspace
            </Link>
            <button className="button button-secondary" type="button" onClick={() => void handleExport("json")}>
              Export JSON
            </button>
            <button className="button button-secondary" type="button" onClick={() => void handleExport("csv")}>
              Export CSV
            </button>
          </div>
        </div>
      </section>

      <section className="section workspace-grid">
        <article className="panel auth-card">
          <div className="eyebrow">New session</div>
          <h2>Create support session</h2>
          <form className="auth-form workspace-form" action={(fd) => void handleCreate(fd)}>
            <label className="field"><span>Requester name</span><input name="requesterName" placeholder="Aarav Sharma" required /></label>
            <label className="field"><span>Requester email</span><input name="requesterEmail" type="email" placeholder="aarav@client.com" required /></label>
            <label className="field"><span>Device label</span><input name="deviceLabel" placeholder="Reception desktop" required /></label>
            <label className="field">
              <span>Access mode</span>
              <select name="accessMode" defaultValue="ATTENDED">
                <option value="ATTENDED">Attended</option>
                <option value="UNATTENDED">Unattended</option>
              </select>
            </label>
            <label className="field"><span>Schedule (optional)</span><input name="scheduledFor" placeholder="2026-03-21T10:00:00.000Z" /></label>
            <label className="field"><span>Notes</span><textarea name="notes" rows={3} placeholder="Issue summary and prep steps" /></label>
            <button className="button button-primary" type="submit">Create session</button>
            {message ? <p className="muted">{message}</p> : null}
            {error ? <p className="form-error">{error}</p> : null}
          </form>
        </article>

        <article className="panel auth-card">
          <div className="eyebrow">Queue</div>
          <h2>Session status</h2>
          <div className="auth-form workspace-form">
            <label className="field">
              <span>Status filter</span>
              <select value={status} onChange={(event) => setStatus(event.target.value)}>
                <option value="">All</option>
                <option value="REQUESTED">Requested</option>
                <option value="READY">Ready</option>
                <option value="IN_PROGRESS">In progress</option>
                <option value="COMPLETED">Completed</option>
                <option value="CANCELLED">Cancelled</option>
              </select>
            </label>
            <div className="workspace-metrics">
              <div><strong>Total</strong><p>{data?.meta.total ?? 0}</p></div>
              <div><strong>Active</strong><p>{data?.meta.active ?? 0}</p></div>
            </div>
          </div>
          {opsQueue ? (
            <>
              <div className="workspace-metrics">
                <div><strong>Ops items</strong><p>{opsQueue.totals.items}</p></div>
                <div><strong>Critical</strong><p>{opsQueue.totals.critical}</p></div>
                <div><strong>High</strong><p>{opsQueue.totals.high}</p></div>
                <div><strong>Blocked</strong><p>{opsQueue.totals.blockedSessions}</p></div>
                <div><strong>Overdue</strong><p>{opsQueue.totals.overdueSessions}</p></div>
              </div>
              <div className="workspace-list">
                {opsQueue.items.length ? opsQueue.items.map((item) => (
                  <button
                    key={item.sessionId}
                    type="button"
                    className="workspace-list-item workspace-list-button"
                    onClick={() => setActiveSessionId(item.sessionId)}
                  >
                    <div>
                      <strong>{item.requesterName}</strong>
                      <p>{item.deviceLabel} | {item.accessMode} | {item.priority.toUpperCase()} priority</p>
                      <p>{item.reasons.map(readinessLabel).join(", ")}</p>
                    </div>
                    <span>{item.status}</span>
                  </button>
                )) : <p className="muted">No assist ops issues are waiting right now.</p>}
              </div>
            </>
          ) : null}
        </article>

        <article className="panel auth-card workspace-wide">
          <div className="eyebrow">Sessions</div>
          <h2>Remote support queue</h2>
          {readiness ? (
            <div className="workspace-list">
              <div className="workspace-list-item">
                <div>
                  <strong>{readiness.isReady ? "Session ready" : "Session blocked"}</strong>
                  <p>{readiness.requesterName} | {readiness.accessMode}</p>
                  <p>
                    {readiness.scheduledInHours === null
                      ? "No schedule set"
                      : `${readiness.scheduledInHours.toFixed(1)} hours to scheduled window`} | Updated {readiness.updatedHoursAgo.toFixed(1)}h ago
                  </p>
                </div>
                <span>{readiness.status}</span>
              </div>
              {readiness.blockers.map((blocker) => (
                <div className="workspace-list-item" key={`assist-blocker-${blocker}`}>
                  <div>
                    <strong>Blocker</strong>
                    <p>{readinessLabel(blocker)}</p>
                  </div>
                </div>
              ))}
              {readiness.warnings.map((warning) => (
                <div className="workspace-list-item" key={`assist-warning-${warning}`}>
                  <div>
                    <strong>Warning</strong>
                    <p>{readinessLabel(warning)}</p>
                  </div>
                </div>
              ))}
            </div>
          ) : null}
          <div className="workspace-list">
            {data?.items.length ? (
              data.items.map((item) => (
                <div className={`workspace-list-item${activeSessionId === item.id ? " is-active" : ""}`} key={item.id} onClick={() => setActiveSessionId(item.id)} onKeyDown={(event) => {
                  if (event.key === "Enter" || event.key === " ") {
                    event.preventDefault();
                    setActiveSessionId(item.id);
                  }
                }} role="button" tabIndex={0}>
                  <div>
                    <strong>{item.requesterName}</strong>
                    <p>{item.requesterEmail}</p>
                    <p>{item.deviceLabel} | {item.accessMode}</p>
                    <p>Session code: {item.sessionCode}</p>
                    <p>{item.notes ?? "No notes saved."}</p>
                  </div>
                  <div className="workspace-stack">
                    <span>{item.status}</span>
                    <button className="button button-secondary" type="button" onClick={() => void handleStatusUpdate(item.id, "READY")}>
                      Ready
                    </button>
                    <button className="button button-secondary" type="button" onClick={() => void handleStatusUpdate(item.id, "IN_PROGRESS")}>
                      Start
                    </button>
                    <button className="button button-secondary" type="button" onClick={() => void handleStatusUpdate(item.id, "COMPLETED")}>
                      Complete
                    </button>
                  </div>
                </div>
              ))
            ) : (
              <p className="muted">No assist sessions yet. Create one to start the queue.</p>
            )}
          </div>
        </article>
      </section>
    </SiteFrame>
  );
}
