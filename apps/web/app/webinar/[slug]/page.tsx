"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { SiteFrame } from "../../../components/site-frame";
import { apiRequest } from "../../../lib/auth/api";

type PublicWebinarSession = {
  id: string;
  title: string;
  status: string;
  summary: string | null;
  recordingUrl: string | null;
  startedAt: string;
  endedAt: string | null;
  peakAttendees: number;
  totalWatchMinutes: number;
};

type PublicWebinar = {
  id: string;
  title: string;
  slug: string;
  description: string | null;
  status: string;
  registrationMode: string;
  scheduledStartAt: string | null;
  scheduledEndAt: string | null;
  timezone: string;
  capacity: number;
  isPublic: boolean;
  recordingEnabled: boolean;
  aiSummary: string | null;
  registrationCount: number;
  attendanceRate: number;
  liveSessionCount: number;
  seatsRemaining: number;
};

type PublicWebinarPayload = {
  tenant: {
    id: string;
    slug: string;
    name: string;
  };
  webinar: PublicWebinar;
  latestSession: PublicWebinarSession | null;
};

type PublicRegistrationResponse = {
  registrationId: string;
  webinarId: string;
  status: string;
  webinarTitle: string;
};

type LivekitJoinToken = {
  enabled: boolean;
  url: string | null;
  token: string | null;
  roomName: string;
};

type PublicJoinResponse = {
  webinarId: string;
  webinarTitle: string;
  registrationId: string;
  participantCount: number;
  joinUrl: string;
  livekitRoomName: string;
  livekit: LivekitJoinToken;
};

function toLocalSchedule(value: string | null) {
  if (!value) {
    return "TBA";
  }

  return new Date(value).toLocaleString();
}

export default function PublicWebinarPage({ params }: { params: Promise<{ slug: string }> }) {
  const [slug, setSlug] = useState("");
  const [searchParams, setSearchParams] = useState<URLSearchParams | null>(null);
  const [payload, setPayload] = useState<PublicWebinarPayload | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [joinMessage, setJoinMessage] = useState<string | null>(null);
  const [joinToken, setJoinToken] = useState<LivekitJoinToken | null>(null);
  const [joinUrl, setJoinUrl] = useState<string | null>(null);
  const [attendanceMessage, setAttendanceMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [registrantName, setRegistrantName] = useState("");
  const [registrantEmail, setRegistrantEmail] = useState("");
  const [company, setCompany] = useState("");

  const tenant = searchParams?.get("tenant")?.trim() ?? "";
  const utmCampaign = searchParams?.get("utm_campaign")?.trim() ?? "";
  const source = useMemo(() => {
    if (utmCampaign) {
      return "CAMPAIGN";
    }
    return "PUBLIC_WEB";
  }, [utmCampaign]);
  const registrationBlockedReason = useMemo(() => {
    if (!payload) {
      return null;
    }

    if (!payload.webinar.isPublic) {
      return "This webinar is not open on a public page.";
    }

    if (payload.webinar.registrationMode === "CLOSED") {
      return "Registration is closed for this webinar.";
    }

    if (payload.webinar.registrationMode === "INVITE_ONLY") {
      return "This webinar is invite only.";
    }

    if (payload.webinar.seatsRemaining <= 0) {
      return "All seats are currently full.";
    }

    return null;
  }, [payload]);

  useEffect(() => {
    void params.then((resolved) => setSlug(resolved.slug));
  }, [params]);

  useEffect(() => {
    if (typeof window === "undefined") {
      return;
    }

    setSearchParams(new URLSearchParams(window.location.search));
  }, []);

  useEffect(() => {
    if (!slug || !tenant) {
      if (slug) {
        setError("A tenant query is required to open this webinar.");
        setLoading(false);
      }
      return;
    }

    setLoading(true);
    setError(null);

    void apiRequest<PublicWebinarPayload>(
      `/api/v1/webinar/public/webinars/${encodeURIComponent(slug)}?tenant=${encodeURIComponent(tenant)}`
    )
      .then((result) => {
        setPayload(result);
      })
      .catch((requestError) => {
        setPayload(null);
        setError(requestError instanceof Error ? requestError.message : "Unable to load webinar.");
      })
      .finally(() => setLoading(false));
  }, [slug, tenant]);

  async function handleRegister(formData: FormData) {
    if (!payload || !tenant) {
      return;
    }

    setMessage("Saving your webinar registration...");
    setError(null);

    try {
      const result = await apiRequest<PublicRegistrationResponse>(
        `/api/v1/webinar/public/webinars/${encodeURIComponent(payload.webinar.slug)}/register?tenant=${encodeURIComponent(tenant)}`,
        {
          method: "POST",
          body: JSON.stringify({
            registrantName: String(formData.get("registrantName") ?? "").trim(),
            registrantEmail: String(formData.get("registrantEmail") ?? "").trim(),
            company: String(formData.get("company") ?? "").trim() || undefined,
            source,
            utmCampaign: utmCampaign || undefined,
            metadata: {
              sourcePage: typeof window !== "undefined" ? window.location.href : undefined
            }
          })
        }
      );

      setMessage(`You are registered for ${result.webinarTitle}.`);
      setRegistrantName("");
      setRegistrantEmail("");
      setCompany("");
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Unable to register for webinar.");
      setMessage(null);
    }
  }

  async function handleJoinLive() {
    if (!payload || !tenant) {
      return;
    }

    setJoinMessage("Preparing webinar join...");
    setError(null);

    try {
      const result = await apiRequest<PublicJoinResponse>(
        `/api/v1/webinar/public/webinars/${encodeURIComponent(payload.webinar.slug)}/join?tenant=${encodeURIComponent(tenant)}`,
        {
          method: "POST",
          body: JSON.stringify({
            registrantName: registrantName.trim(),
            registrantEmail: registrantEmail.trim(),
            company: company.trim() || undefined
          })
        }
      );

      setJoinToken(result.livekit);
      setJoinUrl(result.joinUrl);
      setJoinMessage(
        result.livekit.enabled
          ? `Live join is ready for ${result.webinarTitle}. Room: ${result.livekitRoomName} | Checked in: ${result.participantCount}`
          : `LiveKit is not configured yet. Webinar room ${result.livekitRoomName} is prepared locally.`
      );
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Unable to join webinar.");
      setJoinMessage(null);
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

  async function handleSyncPlaybackProgress(watchMinutes: number) {
    if (!payload || !tenant || !registrantEmail.trim()) {
      setAttendanceMessage("Enter the same registration email to sync your watch progress.");
      return;
    }

    try {
      await apiRequest(
        `/api/v1/webinar/public/webinars/${encodeURIComponent(payload.webinar.slug)}/attendance?tenant=${encodeURIComponent(tenant)}`,
        {
          method: "POST",
          body: JSON.stringify({
            registrantEmail: registrantEmail.trim(),
            watchMinutes,
            status: "ATTENDED"
          })
        }
      );

      setAttendanceMessage(`Saved ${watchMinutes} minutes of watch progress.`);
    } catch (requestError) {
      setAttendanceMessage(requestError instanceof Error ? requestError.message : "Unable to save watch progress.");
    }
  }

  return (
    <SiteFrame>
      <section className="page-hero compact-hero">
        <div className="page-copy">
          <div className="eyebrow">StepUp Webinar</div>
          <h1>{payload?.webinar.title ?? "Public webinar registration"}</h1>
          <p>
            Register for this webinar, review the schedule, and keep track of the latest session summary
            or on-demand recording once the host wraps the event.
          </p>
          <div className="hero-actions">
            <Link className="button button-primary" href={tenant ? `/help?tenant=${encodeURIComponent(tenant)}` : "/help"}>
              Help Center
            </Link>
            <Link className="button button-secondary" href="/">
              StepUp home
            </Link>
          </div>
        </div>
      </section>

      <section className="section workspace-grid">
        <article className="panel auth-card">
          <div className="eyebrow">Overview</div>
          <h2>{payload?.tenant.name ?? "Webinar details"}</h2>
          {payload ? (
            <>
              <div className="workspace-metrics">
                <div><strong>Status</strong><p>{payload.webinar.status}</p></div>
                <div><strong>Regs</strong><p>{payload.webinar.registrationCount}</p></div>
                <div><strong>Seats left</strong><p>{payload.webinar.seatsRemaining}</p></div>
                <div><strong>Attendance</strong><p>{payload.webinar.attendanceRate}%</p></div>
              </div>
              <div className="workspace-list">
                <div className="workspace-list-item">
                  <div>
                    <strong>Start</strong>
                    <p>{toLocalSchedule(payload.webinar.scheduledStartAt)}</p>
                  </div>
                  <span>{payload.webinar.timezone}</span>
                </div>
                <div className="workspace-list-item">
                  <div>
                    <strong>Registration</strong>
                    <p>{payload.webinar.registrationMode}</p>
                  </div>
                  <span>{payload.webinar.isPublic ? "Public" : "Private"}</span>
                </div>
                <div className="workspace-list-item">
                  <div>
                    <strong>Session mode</strong>
                    <p>{payload.webinar.recordingEnabled ? "Live + on-demand" : "Live only"}</p>
                  </div>
                  <span>{payload.webinar.liveSessionCount} sessions</span>
                </div>
              </div>
              {payload.webinar.description ? (
                <div className="stack-item">
                  <strong>About this webinar</strong>
                  <p>{payload.webinar.description}</p>
                </div>
              ) : null}
            </>
          ) : (
            <p className="muted">{loading ? "Loading webinar..." : error ?? "Webinar details are unavailable."}</p>
          )}
        </article>

        <article className="panel auth-card">
          <div className="eyebrow">Register</div>
          <h2>Save your seat</h2>
          <form className="auth-form workspace-form" action={(formData) => void handleRegister(formData)}>
            <label className="field">
              <span>Name</span>
              <input
                name="registrantName"
                placeholder="Aditi Kumar"
                value={registrantName}
                onChange={(event) => setRegistrantName(event.target.value)}
                required
              />
            </label>
            <label className="field">
              <span>Email</span>
              <input
                name="registrantEmail"
                type="email"
                placeholder="aditi@example.com"
                value={registrantEmail}
                onChange={(event) => setRegistrantEmail(event.target.value)}
                required
              />
            </label>
            <label className="field">
              <span>Company</span>
              <input
                name="company"
                placeholder="Example Co"
                value={company}
                onChange={(event) => setCompany(event.target.value)}
              />
            </label>
            {registrationBlockedReason ? <p className="form-error">{registrationBlockedReason}</p> : null}
            {message ? <p className="muted">{message}</p> : null}
            {joinMessage ? <p className="muted">{joinMessage}</p> : null}
            {attendanceMessage ? <p className="muted">{attendanceMessage}</p> : null}
            {error ? <p className="form-error">{error}</p> : null}
            <div className="hero-actions">
              <button
                className="button button-primary"
                type="submit"
                disabled={!payload || Boolean(registrationBlockedReason)}
              >
                Register now
              </button>
              {payload?.latestSession?.recordingUrl ? (
                <a className="button button-secondary" href={payload.latestSession.recordingUrl} target="_blank" rel="noreferrer">
                  Watch recording
                </a>
              ) : null}
              {payload?.latestSession?.status === "LIVE" ? (
                <button
                  className="button button-secondary"
                  type="button"
                  disabled={!payload || !registrantName.trim() || !registrantEmail.trim()}
                  onClick={() => void handleJoinLive()}
                >
                  Join live webinar
                </button>
              ) : null}
            </div>
            {joinToken ? (
              <>
                <p className="muted">
                  {joinToken.enabled
                    ? `LiveKit token ready for ${joinToken.roomName}.`
                    : `LiveKit is offline; local webinar room ${joinToken.roomName} is still prepared.`}
                </p>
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
              </>
            ) : null}
          </form>
        </article>

        <article className="panel auth-card workspace-wide">
          <div className="eyebrow">Session</div>
          <h2>{payload?.latestSession?.title ?? "Latest webinar session"}</h2>
          {payload?.latestSession ? (
            <div className="stack-list">
              <div className="workspace-list-item">
                <div>
                  <strong>Status</strong>
                  <p>{payload.latestSession.status}</p>
                </div>
                <span>{payload.latestSession.peakAttendees} peak</span>
              </div>
              <div className="workspace-list-item">
                <div>
                  <strong>Started</strong>
                  <p>{toLocalSchedule(payload.latestSession.startedAt)}</p>
                </div>
                <span>{payload.latestSession.totalWatchMinutes} min watched</span>
              </div>
              <div className="stack-item">
                <strong>Summary</strong>
                <p>
                  {payload.latestSession.summary ??
                    payload.webinar.aiSummary ??
                    "Session summary will appear here after the host wraps the webinar."}
                </p>
              </div>
              {payload.latestSession.recordingUrl ? (
                <div className="hero-actions">
                  <a className="button button-secondary" href={payload.latestSession.recordingUrl} target="_blank" rel="noreferrer">
                    Open recording
                  </a>
                  <button className="button button-secondary" type="button" onClick={() => void handleSyncPlaybackProgress(15)}>
                    Sync 15 min watched
                  </button>
                  <button className="button button-secondary" type="button" onClick={() => void handleSyncPlaybackProgress(45)}>
                    Sync 45 min watched
                  </button>
                </div>
              ) : null}
            </div>
          ) : (
            <p className="muted">
              The host has not started a webinar session yet. Registration remains open while the event is in planning or scheduled mode.
            </p>
          )}
        </article>
      </section>
    </SiteFrame>
  );
}
