"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { SiteFrame } from "../../../components/site-frame";
import { authorizedRequest } from "../../../lib/auth/api";
import { getAuthToken } from "../../../lib/auth/storage";

type WebinarRegistration = {
  id: string;
  registrantName: string;
  registrantEmail: string;
  company: string | null;
  source: string;
  status: string;
  utmCampaign: string | null;
  checkedInAt: string | null;
  attendedAt: string | null;
  watchMinutes: number;
  createdAt: string;
};

type WebinarSession = {
  id: string;
  title: string;
  status: string;
  livekitRoomName: string | null;
  summary: string | null;
  recordingUrl: string | null;
  startedAt: string;
  endedAt: string | null;
  peakAttendees: number;
  totalWatchMinutes: number;
};

type WebinarReminder = {
  id: string;
  title: string;
  channel: string;
  audienceSegment: string;
  scheduledFor: string;
  status: string;
  subject: string | null;
  message: string;
  audienceCount: number;
  sentAt: string | null;
};

type Webinar = {
  id: string;
  title: string;
  slug: string;
  description: string | null;
  hostUserId: string;
  status: string;
  registrationMode: string;
  scheduledStartAt: string | null;
  scheduledEndAt: string | null;
  timezone: string;
  capacity: number;
  isPublic: boolean;
  recordingEnabled: boolean;
  aiSummary: string | null;
  registrations: WebinarRegistration[];
  reminders: WebinarReminder[];
  sessions: WebinarSession[];
  registrationCount: number;
  attendanceRate: number;
  liveSessionCount: number;
  seatsRemaining: number;
  scheduledReminderCount: number;
  sentReminderCount: number;
  nextReminderAt: string | null;
};

type WebinarSummary = {
  totalWebinars: number;
  liveWebinars: number;
  completedWebinars: number;
  totalRegistrations: number;
  attendedRegistrations: number;
  totalSessions: number;
  totalReminders: number;
  scheduledReminders: number;
  attendanceRate: number;
  aiSummary: string;
};

type WebinarAnalytics = {
  webinar: Webinar;
  registrations: WebinarRegistration[];
  reminders: WebinarReminder[];
  sessions: WebinarSession[];
  summary: {
    totalRegistrations: number;
    attended: number;
    checkedIn: number;
    attendedOnly: number;
    noShows: number;
    liveSessions: number;
    totalWatchMinutes: number;
    averageWatchMinutes: number;
    peakAttendees: number;
    scheduledReminders: number;
    sentReminders: number;
    reminderAudience: number;
  };
  statusBreakdown: Array<{ status: string; count: number }>;
  sourceBreakdown: Array<{ source: string; count: number }>;
  campaignBreakdown: Array<{ campaign: string; count: number }>;
  companyBreakdown: Array<{ company: string; count: number }>;
  funnel: {
    registered: number;
    checkedIn: number;
    attended: number;
    noShow: number;
  };
  engagement: {
    watchMinutesPerRegistrant: number;
    peakAttendees: number;
    liveSessionCount: number;
    onDemandSessionCount: number;
  };
};

type LivekitJoinToken = {
  enabled: boolean;
  url: string | null;
  token: string | null;
  roomName: string;
};

type WebinarRegistrationStatus = "REGISTERED" | "CHECKED_IN" | "ATTENDED" | "NO_SHOW" | "CANCELLED";

type PaginatedResult<T> = {
  items: T[];
  meta: {
    page: number;
    pageSize: number;
    total?: number;
    hasNextPage: boolean;
  };
};

type WebinarExportResponse = {
  format: "json" | "csv";
  generatedAt: string;
  data: string | Record<string, unknown>;
};

function formatDateTime(value: string | null) {
  return value ? new Date(value).toLocaleString() : "TBA";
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

export default function WorkspaceWebinarPage() {
  const [webinars, setWebinars] = useState<Webinar[]>([]);
  const [summary, setSummary] = useState<WebinarSummary | null>(null);
  const [analytics, setAnalytics] = useState<WebinarAnalytics | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [registrationMessage, setRegistrationMessage] = useState<string | null>(null);
  const [hostingMessage, setHostingMessage] = useState<string | null>(null);
  const [reminderMessage, setReminderMessage] = useState<string | null>(null);
  const [joinMessage, setJoinMessage] = useState<string | null>(null);
  const [joinToken, setJoinToken] = useState<LivekitJoinToken | null>(null);
  const [joinUrl, setJoinUrl] = useState<string | null>(null);
  const [attendanceMessage, setAttendanceMessage] = useState<string | null>(null);
  const [activeWebinarId, setActiveWebinarId] = useState("");
  const [requestedWebinarSlug, setRequestedWebinarSlug] = useState("");
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [page, setPage] = useState(1);
  const [hasNextPage, setHasNextPage] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const activeWebinar = webinars.find((webinar) => webinar.id === activeWebinarId) ?? webinars[0] ?? null;
  const liveSession = activeWebinar?.sessions.find((session) => session.status === "LIVE") ?? null;
  const latestSession = activeWebinar?.sessions[0] ?? null;

  async function loadWebinarData(nextWebinarId?: string) {
    const token = getAuthToken();

    if (!token) {
      setError("Sign in first to open StepUp Webinar.");
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const params = new URLSearchParams({
        page: String(page),
        pageSize: "12"
      });
      if (query.trim()) {
        params.set("q", query.trim());
      }
      if (statusFilter !== "ALL") {
        params.set("status", statusFilter);
      }

      const [webinarResult, summaryResult] = await Promise.all([
        authorizedRequest<PaginatedResult<Webinar>>(`/api/v1/webinar/webinars?${params.toString()}`, token),
        authorizedRequest<WebinarSummary>("/api/v1/webinar/summary", token)
      ]);

      setWebinars(webinarResult.items);
      setHasNextPage(webinarResult.meta.hasNextPage);
      setSummary(summaryResult);
      setActiveWebinarId((current) => {
        if (requestedWebinarSlug) {
          const requested = webinarResult.items.find((webinar) => webinar.slug === requestedWebinarSlug);
          if (requested) {
            return requested.id;
          }
        }

        if (nextWebinarId && webinarResult.items.some((webinar) => webinar.id === nextWebinarId)) {
          return nextWebinarId;
        }

        return webinarResult.items.some((webinar) => webinar.id === current)
          ? current
          : webinarResult.items[0]?.id ?? "";
      });
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Unable to load webinars.");
    } finally {
      setLoading(false);
    }
  }

  async function loadAnalytics(webinarId: string) {
    const token = getAuthToken();

    if (!token || !webinarId) {
      setAnalytics(null);
      return;
    }

    try {
      const result = await authorizedRequest<WebinarAnalytics>(
        `/api/v1/webinar/webinars/${webinarId}/analytics`,
        token
      );

      setAnalytics(result);
    } catch {
      setAnalytics(null);
    }
  }

  useEffect(() => {
    if (typeof window === "undefined") {
      return;
    }

    const params = new URLSearchParams(window.location.search);
    setRequestedWebinarSlug(params.get("webinar")?.trim() ?? "");
  }, []);

  useEffect(() => {
    void loadWebinarData();
  }, [page, query, requestedWebinarSlug, statusFilter]);

  useEffect(() => {
    if (activeWebinar?.id) {
      void loadAnalytics(activeWebinar.id);
    }
  }, [activeWebinar?.id]);

  async function handleCreateWebinar(formData: FormData) {
    const token = getAuthToken();

    if (!token) {
      setMessage("Sign in again to create webinars.");
      return;
    }

    setMessage("Publishing webinar...");

    try {
      await authorizedRequest("/api/v1/webinar/webinars", token, {
        method: "POST",
        body: JSON.stringify({
          title: String(formData.get("title") ?? "").trim(),
          slug: String(formData.get("slug") ?? "").trim(),
          description: String(formData.get("description") ?? "").trim() || undefined,
          scheduledStartAt: String(formData.get("scheduledStartAt") ?? "").trim() || undefined,
          scheduledEndAt: String(formData.get("scheduledEndAt") ?? "").trim() || undefined,
          timezone: String(formData.get("timezone") ?? "Asia/Calcutta").trim(),
          registrationMode: String(formData.get("registrationMode") ?? "OPEN"),
          capacity: Number(formData.get("capacity") ?? 500),
          isPublic: String(formData.get("isPublic") ?? "") === "on",
          recordingEnabled: String(formData.get("recordingEnabled") ?? "") === "on"
        })
      });

      setMessage("Webinar created.");
      setPage(1);
      await loadWebinarData();
    } catch (requestError) {
      setMessage(requestError instanceof Error ? requestError.message : "Unable to create webinar.");
    }
  }

  async function handleRegister(formData: FormData) {
    const token = getAuthToken();

    if (!token || !activeWebinar) {
      setRegistrationMessage("Choose a webinar first.");
      return;
    }

    setRegistrationMessage("Registering attendee...");

    try {
      await authorizedRequest(`/api/v1/webinar/webinars/${activeWebinar.id}/register`, token, {
        method: "POST",
        body: JSON.stringify({
          registrantName: String(formData.get("registrantName") ?? "").trim(),
          registrantEmail: String(formData.get("registrantEmail") ?? "").trim(),
          company: String(formData.get("company") ?? "").trim() || undefined,
          source: String(formData.get("source") ?? "WORKSPACE").trim(),
          utmCampaign: String(formData.get("utmCampaign") ?? "").trim() || undefined,
          metadata: {
            referrer: String(formData.get("referrer") ?? "").trim() || undefined
          }
        })
      });

      setRegistrationMessage("Registration saved.");
      await loadWebinarData(activeWebinar.id);
    } catch (requestError) {
      setRegistrationMessage(
        requestError instanceof Error ? requestError.message : "Unable to register attendee."
      );
    }
  }

  async function handleStartHosting(formData: FormData) {
    const token = getAuthToken();

    if (!token || !activeWebinar) {
      setHostingMessage("Choose a webinar first.");
      return;
    }

    setHostingMessage("Starting webinar session...");

    try {
      await authorizedRequest(`/api/v1/webinar/webinars/${activeWebinar.id}/sessions`, token, {
        method: "POST",
        body: JSON.stringify({
          title: String(formData.get("title") ?? "").trim(),
          livekitRoomName: String(formData.get("livekitRoomName") ?? "").trim() || undefined,
          summary: String(formData.get("summary") ?? "").trim() || undefined
        })
      });

      setHostingMessage("Webinar session started.");
      await loadWebinarData(activeWebinar.id);
    } catch (requestError) {
      setHostingMessage(
        requestError instanceof Error ? requestError.message : "Unable to start webinar session."
      );
    }
  }

  async function handleCreateReminder(formData: FormData) {
    const token = getAuthToken();

    if (!token || !activeWebinar) {
      setReminderMessage("Choose a webinar first.");
      return;
    }

    setReminderMessage("Scheduling reminder...");

    try {
      const scheduledFor = String(formData.get("scheduledFor") ?? "").trim();
      await authorizedRequest(`/api/v1/webinar/webinars/${activeWebinar.id}/reminders`, token, {
        method: "POST",
        body: JSON.stringify({
          title: String(formData.get("title") ?? "").trim(),
          channel: String(formData.get("channel") ?? "EMAIL").trim(),
          audienceSegment: String(formData.get("audienceSegment") ?? "ALL_REGISTERED").trim(),
          scheduledFor: new Date(scheduledFor).toISOString(),
          subject: String(formData.get("subject") ?? "").trim() || undefined,
          message: String(formData.get("message") ?? "").trim()
        })
      });

      setReminderMessage("Reminder scheduled.");
      await loadWebinarData(activeWebinar.id);
      await loadAnalytics(activeWebinar.id);
    } catch (requestError) {
      setReminderMessage(
        requestError instanceof Error ? requestError.message : "Unable to schedule webinar reminder."
      );
    }
  }

  async function handleDispatchReminders() {
    const token = getAuthToken();

    if (!token || !activeWebinar) {
      setReminderMessage("Choose a webinar first.");
      return;
    }

    setReminderMessage("Dispatching due reminders...");

    try {
      const result = await authorizedRequest<{ sentCount: number }>(
        `/api/v1/webinar/webinars/${activeWebinar.id}/reminders/dispatch`,
        token,
        { method: "POST" }
      );

      setReminderMessage(result.sentCount ? `Sent ${result.sentCount} due reminders.` : "No due reminders to send.");
      await loadWebinarData(activeWebinar.id);
      await loadAnalytics(activeWebinar.id);
    } catch (requestError) {
      setReminderMessage(requestError instanceof Error ? requestError.message : "Unable to dispatch reminders.");
    }
  }

  async function handleEndHosting(sessionId: string, formData: FormData) {
    const token = getAuthToken();

    if (!token || !activeWebinar) {
      setHostingMessage("Choose a webinar first.");
      return;
    }

    setHostingMessage("Closing webinar session...");

    try {
      await authorizedRequest(`/api/v1/webinar/webinars/${activeWebinar.id}/sessions/${sessionId}/end`, token, {
        method: "POST",
        body: JSON.stringify({
          summary: String(formData.get("summary") ?? "").trim() || undefined,
          recordingUrl: String(formData.get("recordingUrl") ?? "").trim() || undefined,
          peakAttendees: Number(formData.get("peakAttendees") ?? 0),
          totalWatchMinutes: Number(formData.get("totalWatchMinutes") ?? 0)
        })
      });

      setHostingMessage("Webinar session closed.");
      await loadWebinarData(activeWebinar.id);
    } catch (requestError) {
      setHostingMessage(
        requestError instanceof Error ? requestError.message : "Unable to close webinar session."
      );
    }
  }

  async function handleUpdateRegistration(registrationId: string, formData: FormData) {
    const token = getAuthToken();

    if (!token || !activeWebinar) {
      setRegistrationMessage("Choose a webinar first.");
      return;
    }

    setRegistrationMessage("Updating registration...");

    try {
      await authorizedRequest(
        `/api/v1/webinar/webinars/${activeWebinar.id}/registrations/${registrationId}/status`,
        token,
        {
          method: "POST",
          body: JSON.stringify({
            status: String(formData.get("registrationStatusAction") ?? "CHECKED_IN") as WebinarRegistrationStatus,
            watchMinutes: Number(formData.get("watchMinutesAction") ?? 0)
          })
        }
      );

      setRegistrationMessage("Registration updated.");
      await loadWebinarData(activeWebinar.id);
      await loadAnalytics(activeWebinar.id);
    } catch (requestError) {
      setRegistrationMessage(
        requestError instanceof Error ? requestError.message : "Unable to update registration."
      );
    }
  }

  async function handleJoinWebinar(role: "HOST" | "PANELIST" | "ATTENDEE") {
    const token = getAuthToken();

    if (!token || !activeWebinar) {
      setJoinMessage("Choose a webinar first.");
      return;
    }

    setJoinMessage("Preparing webinar join...");

    try {
      const result = await authorizedRequest<{
        joinUrl: string;
        livekitRoomName: string;
        participantCount: number;
        livekit: LivekitJoinToken;
      }>(`/api/v1/webinar/webinars/${activeWebinar.id}/join`, token, {
        method: "POST",
        body: JSON.stringify({ role })
      });

      setJoinToken(result.livekit);
      setJoinUrl(result.joinUrl);
      setJoinMessage(
        result.livekit.enabled
          ? `Join ready. Workspace URL: ${result.joinUrl} | Live room: ${result.livekitRoomName} | Checked in: ${result.participantCount}`
          : `LiveKit is not configured yet. Webinar room ${result.livekitRoomName} is prepared locally.`
      );
      await loadWebinarData(activeWebinar.id);
      await loadAnalytics(activeWebinar.id);
    } catch (requestError) {
      setJoinMessage(requestError instanceof Error ? requestError.message : "Unable to join webinar.");
    }
  }

  async function handleCopyJoinUrl() {
    if (!joinUrl || typeof window === "undefined") {
      return;
    }

    try {
      await window.navigator.clipboard.writeText(`${window.location.origin}${joinUrl}`);
      setJoinMessage("Webinar join link copied.");
    } catch {
      setJoinMessage("Unable to copy webinar join link.");
    }
  }

  async function handleSyncAttendance(formData: FormData) {
    const token = getAuthToken();

    if (!token || !activeWebinar) {
      setAttendanceMessage("Choose a webinar first.");
      return;
    }

    setAttendanceMessage("Syncing attendee watch progress...");

    try {
      await authorizedRequest(`/api/v1/webinar/webinars/${activeWebinar.id}/attendance`, token, {
        method: "POST",
        body: JSON.stringify({
          registrantEmail: String(formData.get("registrantEmail") ?? "").trim(),
          watchMinutes: Number(formData.get("watchMinutes") ?? 0),
          status: String(formData.get("status") ?? "ATTENDED")
        })
      });

      setAttendanceMessage("Attendance synced.");
      await loadWebinarData(activeWebinar.id);
      await loadAnalytics(activeWebinar.id);
    } catch (requestError) {
      setAttendanceMessage(requestError instanceof Error ? requestError.message : "Unable to sync attendance.");
    }
  }

  async function handleExportWebinars(format: "json" | "csv") {
    const token = getAuthToken();

    if (!token) {
      return;
    }

    setMessage(`Exporting webinar ${format.toUpperCase()}...`);

    try {
      const params = new URLSearchParams({
        format,
        page: String(page),
        pageSize: "12"
      });
      if (query.trim()) {
        params.set("q", query.trim());
      }
      if (statusFilter !== "ALL") {
        params.set("status", statusFilter);
      }

      const response = await authorizedRequest<WebinarExportResponse>(`/api/v1/webinar/export?${params.toString()}`, token);
      const content = format === "json" ? JSON.stringify(response.data, null, 2) : String(response.data ?? "");
      downloadFile(
        `webinar-export-${new Date(response.generatedAt).toISOString().slice(0, 10)}.${format}`,
        content,
        format === "json" ? "application/json;charset=utf-8" : "text/csv;charset=utf-8"
      );
      setMessage(`Webinar ${format.toUpperCase()} exported.`);
    } catch (requestError) {
      setMessage(requestError instanceof Error ? requestError.message : "Unable to export webinar data.");
    }
  }

  return (
    <SiteFrame>
      <section className="page-hero compact-hero">
        <div className="page-copy">
          <div className="eyebrow">StepUp Webinar</div>
          <h1>Register attendees, host live sessions, and track webinar analytics.</h1>
          <p>
            Webinar now has a real foundation slice with registration capture, host sessions, and
            basic analytics so marketing can run events without leaving StepUp.
          </p>
          <div className="hero-actions">
            <Link className="button button-primary" href="/workspace/meet">
              Open Meet
            </Link>
            <Link className="button button-secondary" href="/workspace">
              Back to workspace
            </Link>
          </div>
        </div>
        <div className="page-visual page-image-card">
          <div className="stack-list">
            <div className="stack-item">
              <strong>Registration funnel</strong>
              <p>Capture leads, company context, and campaign source.</p>
            </div>
            <div className="workspace-metrics">
              <div><strong>Webinars</strong><p>{summary?.totalWebinars ?? 0}</p></div>
              <div><strong>Live</strong><p>{summary?.liveWebinars ?? 0}</p></div>
              <div><strong>Regs</strong><p>{summary?.totalRegistrations ?? 0}</p></div>
              <div><strong>Attendance</strong><p>{summary?.attendanceRate ?? 0}%</p></div>
            </div>
          </div>
        </div>
      </section>

      <section className="section workspace-grid">
        <article className="panel auth-card">
          <div className="eyebrow">Summary</div>
          <h2>Webinar snapshot</h2>
          <div className="workspace-metrics">
            <div><strong>Total</strong><p>{summary?.totalWebinars ?? 0}</p></div>
            <div><strong>Live</strong><p>{summary?.liveWebinars ?? 0}</p></div>
            <div><strong>Completed</strong><p>{summary?.completedWebinars ?? 0}</p></div>
            <div><strong>Sessions</strong><p>{summary?.totalSessions ?? 0}</p></div>
          </div>
          <div className="workspace-list">
            <div className="workspace-list-item">
              <div>
                <strong>Registrations</strong>
                <p>Captured across webinar programs</p>
              </div>
              <span>{summary?.totalRegistrations ?? 0}</span>
            </div>
            <div className="workspace-list-item">
              <div>
                <strong>Attended</strong>
                <p>Checked in or attended attendees</p>
              </div>
              <span>{summary?.attendedRegistrations ?? 0}</span>
            </div>
          </div>
          <div className="hero-actions">
            <button className="button button-secondary" type="button" onClick={() => void handleExportWebinars("json")}>
              Export JSON
            </button>
            <button className="button button-secondary" type="button" onClick={() => void handleExportWebinars("csv")}>
              Export CSV
            </button>
          </div>
          {summary?.aiSummary ? (
            <div className="stack-item">
              <strong>ATMA summary lane</strong>
              <p>{summary.aiSummary}</p>
            </div>
          ) : null}
        </article>

        <article className="panel auth-card">
          <div className="eyebrow">Create</div>
          <h2>Publish webinar</h2>
          <form className="auth-form workspace-form" action={(formData) => void handleCreateWebinar(formData)}>
            <label className="field"><span>Title</span><input name="title" placeholder="Q2 product launch" required /></label>
            <label className="field"><span>Slug</span><input name="slug" placeholder="q2-product-launch" required /></label>
            <label className="field"><span>Description</span><textarea name="description" rows={3} placeholder="Launch session for leads and customers." /></label>
            <label className="field"><span>Scheduled start (ISO)</span><input name="scheduledStartAt" placeholder="2026-03-25T10:00:00.000Z" /></label>
            <label className="field"><span>Scheduled end (ISO)</span><input name="scheduledEndAt" placeholder="2026-03-25T11:00:00.000Z" /></label>
            <label className="field"><span>Timezone</span><input name="timezone" defaultValue="Asia/Calcutta" /></label>
            <label className="field"><span>Capacity</span><input name="capacity" type="number" defaultValue={500} /></label>
            <label className="field"><span>Registration mode</span><select name="registrationMode" defaultValue="OPEN"><option value="OPEN">Open</option><option value="INVITE_ONLY">Invite only</option><option value="CLOSED">Closed</option></select></label>
            <label className="checkbox-row"><input type="checkbox" name="isPublic" defaultChecked /> Public page</label>
            <label className="checkbox-row"><input type="checkbox" name="recordingEnabled" defaultChecked /> Recording enabled</label>
            {message ? <p className="muted">{message}</p> : null}
            <button className="button button-secondary" type="submit">Create webinar</button>
          </form>
        </article>

        <article className="panel auth-card workspace-wide">
          <div className="eyebrow">Webinars</div>
          <h2>{activeWebinar?.title ?? "Choose a webinar"}</h2>
          <form
            className="auth-form workspace-form"
            action={(formData) => {
              setQuery(String(formData.get("q") ?? "").trim());
              setPage(1);
            }}
          >
            <label className="field"><span>Search</span><input name="q" defaultValue={query} placeholder="Search webinar, slug, or description" /></label>
            <label className="field">
              <span>Status</span>
              <select value={statusFilter} onChange={(event) => { setStatusFilter(event.target.value); setPage(1); }}>
                <option value="ALL">ALL</option>
                <option value="DRAFT">DRAFT</option>
                <option value="SCHEDULED">SCHEDULED</option>
                <option value="LIVE">LIVE</option>
                <option value="ON_DEMAND">ON_DEMAND</option>
                <option value="COMPLETED">COMPLETED</option>
                <option value="CANCELLED">CANCELLED</option>
              </select>
            </label>
            <button className="button button-secondary" type="submit">Refresh list</button>
          </form>
          <div className="workspace-list">
            {webinars.length ? webinars.map((webinar) => (
              <button
                key={webinar.id}
                type="button"
                className={`workspace-list-item workspace-list-button${activeWebinar?.id === webinar.id ? " is-active" : ""}`}
                onClick={() => setActiveWebinarId(webinar.id)}
              >
                <div>
                  <strong>{webinar.title}</strong>
                  <p>
                    {webinar.registrationMode} | {webinar.registrationCount} regs | {webinar.liveSessionCount} live | {webinar.seatsRemaining} seats left
                  </p>
                </div>
                <span>{webinar.status}</span>
              </button>
            )) : <p className="muted">{loading ? "Loading webinars..." : "No webinars yet."}</p>}
          </div>
          <div className="hero-actions">
            <button className="button button-secondary" type="button" onClick={() => void handleExportWebinars("csv")}>
              Export current view
            </button>
            <button className="button button-secondary" type="button" disabled={page <= 1} onClick={() => setPage((current) => Math.max(1, current - 1))}>
              Previous webinars
            </button>
            <button className="button button-secondary" type="button" disabled={!hasNextPage} onClick={() => setPage((current) => current + 1)}>
              Next webinars
            </button>
          </div>

          {activeWebinar ? (
            <>
              <div className="workspace-metrics">
                <div><strong>Status</strong><p>{activeWebinar.status}</p></div>
                <div><strong>Capacity</strong><p>{activeWebinar.capacity}</p></div>
                <div><strong>Public</strong><p>{activeWebinar.isPublic ? "Yes" : "No"}</p></div>
                <div><strong>Recording</strong><p>{activeWebinar.recordingEnabled ? "Enabled" : "Disabled"}</p></div>
                <div><strong>Regs</strong><p>{activeWebinar.registrationCount}</p></div>
                <div><strong>Attendance</strong><p>{activeWebinar.attendanceRate}%</p></div>
                <div><strong>Seats left</strong><p>{activeWebinar.seatsRemaining}</p></div>
              </div>
              {activeWebinar.isPublic ? (
                <div className="stack-item">
                  <strong>Public route</strong>
                  <p>{`/webinar/${activeWebinar.slug}?tenant=<your-tenant-slug>`}</p>
                  <p className="muted">
                    Share this path from your tenant-facing site once you know the live tenant slug.
                  </p>
                </div>
              ) : null}

              <form className="auth-form workspace-form" action={(formData) => void handleRegister(formData)}>
                <label className="field"><span>Registrant name</span><input name="registrantName" placeholder="Aditi Kumar" required /></label>
                <label className="field"><span>Registrant email</span><input name="registrantEmail" type="email" placeholder="aditi@example.com" required /></label>
                <label className="field"><span>Company</span><input name="company" placeholder="Example Co" /></label>
                <label className="field"><span>Source</span><input name="source" placeholder="campaign" defaultValue="WORKSPACE" /></label>
                <label className="field"><span>Campaign</span><input name="utmCampaign" placeholder="launch-q2" /></label>
                <label className="field"><span>Referrer</span><input name="referrer" placeholder="workspace/webinar" /></label>
                {registrationMessage ? <p className="muted">{registrationMessage}</p> : null}
                <button className="button button-primary" type="submit">Register attendee</button>
              </form>

              <form className="auth-form workspace-form" action={(formData) => void handleStartHosting(formData)}>
                <label className="field"><span>Session title</span><input name="title" placeholder={`${activeWebinar.title} live session`} required /></label>
                <label className="field"><span>LiveKit room</span><input name="livekitRoomName" placeholder="tenant-webinar-room" /></label>
                <label className="field"><span>Host summary</span><textarea name="summary" rows={3} placeholder="Kickoff, keynote, demos, and CTAs." defaultValue={activeWebinar.description ?? ""} /></label>
                {hostingMessage ? <p className="muted">{hostingMessage}</p> : null}
                <button className="button button-secondary" type="submit">Start webinar session</button>
              </form>

              <div className="stack-item">
                <strong>Join runtime</strong>
                <p>
                  Create a real webinar join token for the live room and validate the host or attendee
                  path before pushing public traffic into the session.
                </p>
                <div className="hero-actions">
                  <button className="button button-primary" type="button" onClick={() => void handleJoinWebinar("HOST")}>
                    Join as host
                  </button>
                  <button className="button button-secondary" type="button" onClick={() => void handleJoinWebinar("ATTENDEE")}>
                    Test attendee join
                  </button>
                </div>
                {joinMessage ? <p className="muted">{joinMessage}</p> : null}
                {joinUrl ? (
                  <div className="hero-actions">
                    <Link className="button button-secondary" href={joinUrl} target="_blank">
                      Open join page
                    </Link>
                    <button className="button button-secondary" type="button" onClick={() => void handleCopyJoinUrl()}>
                      Copy join link
                    </button>
                  </div>
                ) : null}
                {joinToken ? (
                  <p className="muted">
                    {joinToken.enabled
                      ? `LiveKit token ready for ${joinToken.roomName}.`
                      : `LiveKit is offline; local webinar room ${joinToken.roomName} is still prepared.`}
                  </p>
                ) : null}
              </div>

              <form className="auth-form workspace-form" action={(formData) => void handleCreateReminder(formData)}>
                <label className="field"><span>Reminder title</span><input name="title" placeholder="30 minute reminder" required /></label>
                <label className="field"><span>Channel</span><select name="channel" defaultValue="EMAIL"><option value="EMAIL">EMAIL</option><option value="SMS">SMS</option><option value="IN_APP">IN_APP</option></select></label>
                <label className="field"><span>Audience</span><select name="audienceSegment" defaultValue="ALL_REGISTERED"><option value="ALL_REGISTERED">ALL_REGISTERED</option><option value="NOT_CHECKED_IN">NOT_CHECKED_IN</option><option value="ATTENDED">ATTENDED</option><option value="NO_SHOW">NO_SHOW</option></select></label>
                <label className="field"><span>Scheduled for (ISO)</span><input name="scheduledFor" placeholder="2026-03-25T09:30:00.000Z" required /></label>
                <label className="field"><span>Subject</span><input name="subject" placeholder="We're live soon" /></label>
                <label className="field"><span>Message</span><textarea name="message" rows={3} placeholder="We're going live shortly. Join from your webinar link." required /></label>
                {reminderMessage ? <p className="muted">{reminderMessage}</p> : null}
                <div className="hero-actions">
                  <button className="button button-secondary" type="submit">Schedule reminder</button>
                  <button className="button button-secondary" type="button" onClick={() => void handleDispatchReminders()}>
                    Send due reminders
                  </button>
                </div>
              </form>

              <form className="auth-form workspace-form" action={(formData) => void handleSyncAttendance(formData)}>
                <label className="field"><span>Registrant email</span><input name="registrantEmail" type="email" placeholder="aditi@example.com" required /></label>
                <label className="field"><span>Watch minutes</span><input name="watchMinutes" type="number" min="0" defaultValue={15} /></label>
                <label className="field"><span>Status</span><select name="status" defaultValue="ATTENDED"><option value="CHECKED_IN">CHECKED_IN</option><option value="ATTENDED">ATTENDED</option><option value="NO_SHOW">NO_SHOW</option></select></label>
                {attendanceMessage ? <p className="muted">{attendanceMessage}</p> : null}
                <button className="button button-secondary" type="submit">Sync attendance</button>
              </form>

              <div className="stack-list">
                {activeWebinar.sessions.length ? activeWebinar.sessions.map((session) => (
                  <div className="stack-item" key={session.id}>
                    <div className="workspace-metrics">
                      <div><strong>Status</strong><p>{session.status}</p></div>
                      <div><strong>Peak</strong><p>{session.peakAttendees}</p></div>
                      <div><strong>Watch</strong><p>{session.totalWatchMinutes}</p></div>
                    </div>
                    <strong>{session.title}</strong>
                    <p>{session.summary ?? "No summary captured yet."}</p>
                    <p>
                      Started {new Date(session.startedAt).toLocaleString()}
                      {session.endedAt ? ` | Ended ${new Date(session.endedAt).toLocaleString()}` : ""}
                    </p>
                    {session.status === "LIVE" ? (
                      <form className="auth-form workspace-form" action={(formData) => void handleEndHosting(session.id, formData)}>
                        <label className="field"><span>Summary</span><textarea name="summary" rows={3} placeholder="Audience questions, CTA, and next steps." /></label>
                        <label className="field"><span>Recording URL</span><input name="recordingUrl" placeholder="https://..." /></label>
                        <label className="field"><span>Peak attendees</span><input name="peakAttendees" type="number" defaultValue={0} /></label>
                        <label className="field"><span>Total watch minutes</span><input name="totalWatchMinutes" type="number" defaultValue={0} /></label>
                        <button className="button button-secondary" type="submit">Close webinar session</button>
                      </form>
                    ) : null}
                  </div>
                )) : <p className="muted">No webinar sessions yet.</p>}
              </div>

              <div className="workspace-list">
                {activeWebinar.registrations.length ? activeWebinar.registrations.map((registration) => (
                  <div className="workspace-list-item" key={registration.id}>
                    <div>
                      <strong>{registration.registrantName}</strong>
                      <p>
                        {registration.registrantEmail}
                        {registration.company ? ` | ${registration.company}` : ""}
                      </p>
                      <p>
                        {registration.source} | {registration.status}
                        {registration.utmCampaign ? ` | ${registration.utmCampaign}` : ""}
                      </p>
                    </div>
                    <div className="workspace-stack">
                      <span>{registration.watchMinutes}m</span>
                      <form className="auth-form workspace-form" action={(fd) => void handleUpdateRegistration(registration.id, fd)}>
                        <label className="field">
                          <span>Status</span>
                          <select name="registrationStatusAction" defaultValue={registration.status}>
                            <option value="REGISTERED">REGISTERED</option>
                            <option value="CHECKED_IN">CHECKED_IN</option>
                            <option value="ATTENDED">ATTENDED</option>
                            <option value="NO_SHOW">NO_SHOW</option>
                            <option value="CANCELLED">CANCELLED</option>
                          </select>
                        </label>
                        <label className="field">
                          <span>Watch minutes</span>
                          <input name="watchMinutesAction" type="number" min="0" defaultValue={registration.watchMinutes} />
                        </label>
                        <button className="button button-secondary" type="submit">
                          Update
                        </button>
                      </form>
                    </div>
                  </div>
                )) : <p className="muted">No registrations yet.</p>}
              </div>

              {analytics ? (
                <div className="stack-item">
                  <strong>Analytics</strong>
                  <p>
                    {analytics.summary.totalRegistrations} registrations | {analytics.summary.attended} attended | {analytics.summary.noShows} no-shows
                  </p>
                  <p>
                    Peak attendees {analytics.summary.peakAttendees} | Watch minutes {analytics.summary.totalWatchMinutes}
                  </p>
                  <p>
                    Reminders scheduled {analytics.summary.scheduledReminders} | sent {analytics.summary.sentReminders} | audience {analytics.summary.reminderAudience}
                  </p>
                </div>
              ) : null}

              {activeWebinar.aiSummary ? (
                <div className="stack-item">
                  <strong>ATMA summary lane</strong>
                  <p>{activeWebinar.aiSummary}</p>
                </div>
              ) : null}

              {liveSession ? (
                <div className="stack-item">
                  <strong>Live session</strong>
                  <p>
                    {liveSession.title} | {liveSession.livekitRoomName ?? "LiveKit room pending"}
                  </p>
                </div>
              ) : latestSession ? (
                <div className="stack-item">
                  <strong>Latest session</strong>
                  <p>
                    {latestSession.title} | {latestSession.status} | {latestSession.livekitRoomName ?? "LiveKit room pending"}
                  </p>
                </div>
              ) : null}
            </>
          ) : null}

          {error ? <p className="form-error">{error}</p> : null}
        </article>
      </section>
    </SiteFrame>
  );
}
