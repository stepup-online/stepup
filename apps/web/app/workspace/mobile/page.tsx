"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { SiteFrame } from "../../../components/site-frame";
import { apiBase, authorizedRequest } from "../../../lib/auth/api";
import { getAuthToken } from "../../../lib/auth/storage";

type MobileOverview = {
  metrics: {
    totalDevices: number;
    activeDevices: number;
    unreadNotifications: number;
    archivedNotifications: number;
  };
  devices: Array<{
    id: string;
    label: string;
    platform: string;
    appVersion: string | null;
    pushToken: string | null;
    lastSeenAt: string | null;
    status: string;
  }>;
  notifications: Array<{
    id: string;
    status: string;
    createdAt: string;
    notification: {
      title: string;
      body: string;
      category: string;
      actionUrl: string | null;
    };
  }>;
};

type MobileReport = MobileOverview & {
  platformMix: Record<string, number>;
  notificationStatuses: Record<string, number>;
};

type MobileDeviceReadiness = {
  device: {
    id: string;
    label: string;
    platform: string;
    status: string;
    appVersion: string | null;
    lastSeenAt: string | null;
  };
  blockers: string[];
  warnings: string[];
  recommendedAction: string;
  metrics: {
    hasPushToken: boolean;
    hasAppVersion: boolean;
    staleDays: number | null;
  };
};

type MobileOpsQueue = {
  summary: {
    total: number;
    critical: number;
    high: number;
    medium: number;
  };
  items: Array<{
    id: string;
    kind: string;
    title: string;
    status: string;
    priority: string;
    reasons: string[];
    recommendedAction: string;
    updatedAt: string;
  }>;
};

export default function WorkspaceMobilePage() {
  const [data, setData] = useState<MobileOverview | null>(null);
  const [report, setReport] = useState<MobileReport | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [opsQueue, setOpsQueue] = useState<MobileOpsQueue | null>(null);
  const [activeDeviceId, setActiveDeviceId] = useState<string>("");
  const [readiness, setReadiness] = useState<MobileDeviceReadiness | null>(null);

  const activeDevice = useMemo(
    () => data?.devices.find((device) => device.id === activeDeviceId) ?? data?.devices[0] ?? null,
    [activeDeviceId, data?.devices]
  );

  async function loadData() {
    const token = getAuthToken();
    if (!token) {
      setError("Sign in first to open StepUp Mobile.");
      return;
    }

    try {
      const [overviewResult, reportResult, opsResult] = await Promise.all([
        authorizedRequest<MobileOverview>("/api/v1/mobile/overview", token),
        authorizedRequest<MobileReport>("/api/v1/mobile/overview/report", token),
        authorizedRequest<MobileOpsQueue>("/api/v1/mobile/ops-queue", token)
      ]);

      setData(overviewResult);
      setReport(reportResult);
      setOpsQueue(opsResult);
      setActiveDeviceId((current) =>
        overviewResult.devices.some((device) => device.id === current) ? current : overviewResult.devices[0]?.id ?? ""
      );
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Unable to load mobile overview.");
    }
  }

  useEffect(() => {
    void loadData();
  }, []);

  useEffect(() => {
    const token = getAuthToken();
    if (!token || !activeDevice) {
      setReadiness(null);
      return;
    }

    void authorizedRequest<MobileDeviceReadiness>(`/api/v1/mobile/devices/${activeDevice.id}/readiness`, token)
      .then(setReadiness)
      .catch(() => setReadiness(null));
  }, [activeDevice?.id]);

  async function handleRegisterDevice(formData: FormData) {
    const token = getAuthToken();
    if (!token) return;
    setMessage("Registering mobile device...");
    try {
      await authorizedRequest("/api/v1/mobile/devices", token, {
        method: "POST",
        body: JSON.stringify({
          label: String(formData.get("label") ?? "").trim(),
          platform: String(formData.get("platform") ?? "ANDROID"),
          appVersion: String(formData.get("appVersion") ?? "").trim() || undefined,
          pushToken: String(formData.get("pushToken") ?? "").trim() || undefined
        })
      });
      setMessage("Device registered.");
      await loadData();
    } catch (requestError) {
      setMessage(requestError instanceof Error ? requestError.message : "Unable to register device.");
    }
  }

  async function handleUpdateDeviceStatus(id: string, status: string) {
    const token = getAuthToken();
    if (!token) return;
    setMessage("Updating device state...");
    try {
      await authorizedRequest(`/api/v1/mobile/devices/${id}/status`, token, {
        method: "POST",
        body: JSON.stringify({ status })
      });
      setMessage("Device state updated.");
      await loadData();
    } catch (requestError) {
      setMessage(requestError instanceof Error ? requestError.message : "Unable to update device.");
    }
  }

  async function handleNotificationStatus(id: string, status: "READ" | "ARCHIVED" | "UNREAD") {
    const token = getAuthToken();
    if (!token) return;
    setMessage(`Updating notification to ${status.toLowerCase()}...`);
    try {
      await authorizedRequest(`/api/v1/mobile/notifications/${id}/status`, token, {
        method: "POST",
        body: JSON.stringify({ status })
      });
      setMessage("Notification updated.");
      await loadData();
    } catch (requestError) {
      setMessage(requestError instanceof Error ? requestError.message : "Unable to update notification.");
    }
  }

  async function handleDeleteDevice(id: string) {
    const token = getAuthToken();
    if (!token) return;
    setMessage("Removing mobile device...");
    try {
      await authorizedRequest(`/api/v1/mobile/devices/${id}`, token, {
        method: "DELETE"
      });
      setMessage("Device removed.");
      await loadData();
    } catch (requestError) {
      setMessage(requestError instanceof Error ? requestError.message : "Unable to delete device.");
    }
  }

  async function handleExport(format: "json" | "txt" | "csv") {
    const token = getAuthToken();
    if (!token) return;

    try {
      const response = await fetch(`${apiBase}/api/v1/mobile/overview/export?format=${format}`, {
        headers: {
          Authorization: `Bearer ${token}`
        }
      });

      if (!response.ok) {
        const body = await response.json().catch(() => ({}));
        throw new Error(body.message ?? "Unable to export mobile overview.");
      }

      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = `stepup-mobile-overview.${format}`;
      anchor.click();
      URL.revokeObjectURL(url);
      setMessage(`Mobile overview exported as ${format.toUpperCase()}.`);
    } catch (requestError) {
      setMessage(requestError instanceof Error ? requestError.message : "Unable to export mobile overview.");
    }
  }

  return (
    <SiteFrame>
      <section className="page-hero compact-hero">
        <div className="page-copy">
          <div className="eyebrow">StepUp Mobile</div>
          <h1>Track devices, push readiness, and mobile notifications from one command center.</h1>
          <p>This slice gives the mobile app a real workspace surface with device registration and notification visibility.</p>
          <div className="hero-actions">
            <Link className="button button-primary" href="/workspace/settings">Open Settings</Link>
            <Link className="button button-secondary" href="/workspace">Workspace hub</Link>
          </div>
        </div>
      </section>

      <section className="section workspace-grid">
        <article className="panel auth-card">
          <div className="eyebrow">Summary</div>
          <h2>Mobile snapshot</h2>
          <div className="workspace-metrics">
            <div><strong>Devices</strong><p>{data?.metrics.totalDevices ?? 0}</p></div>
            <div><strong>Active</strong><p>{data?.metrics.activeDevices ?? 0}</p></div>
            <div><strong>Unread</strong><p>{data?.metrics.unreadNotifications ?? 0}</p></div>
            <div><strong>Archived</strong><p>{data?.metrics.archivedNotifications ?? 0}</p></div>
          </div>
          <div className="stack-list">
            <div className="stack-item">
              <strong>Platform mix</strong>
              <p>{report ? Object.entries(report.platformMix).map(([platform, count]) => `${platform}: ${count}`).join(" | ") : "..."}</p>
            </div>
            <div className="stack-item">
              <strong>Notification states</strong>
              <p>{report ? Object.entries(report.notificationStatuses).map(([status, count]) => `${status}: ${count}`).join(" | ") : "..."}</p>
            </div>
          </div>
          <div className="hero-actions">
            <button className="button button-secondary" type="button" onClick={() => void handleExport("json")}>Export JSON</button>
            <button className="button button-secondary" type="button" onClick={() => void handleExport("csv")}>Export CSV</button>
            <button className="button button-secondary" type="button" onClick={() => void handleExport("txt")}>Export TXT</button>
          </div>
          {opsQueue ? (
            <div className="workspace-metrics">
              <div><strong>Ops items</strong><p>{opsQueue.summary.total}</p></div>
              <div><strong>Critical</strong><p>{opsQueue.summary.critical}</p></div>
              <div><strong>High</strong><p>{opsQueue.summary.high}</p></div>
              <div><strong>Medium</strong><p>{opsQueue.summary.medium}</p></div>
            </div>
          ) : null}
        </article>

        <article className="panel auth-card">
          <div className="eyebrow">Register</div>
          <h2>New device</h2>
          <form className="auth-form workspace-form" action={(fd) => void handleRegisterDevice(fd)}>
            <label className="field"><span>Label</span><input name="label" placeholder="Vidit iPhone 15" required /></label>
            <label className="field"><span>Platform</span><select name="platform" defaultValue="ANDROID"><option value="ANDROID">ANDROID</option><option value="IOS">IOS</option><option value="WEB">WEB</option></select></label>
            <label className="field"><span>App version</span><input name="appVersion" placeholder="1.0.0" /></label>
            <label className="field"><span>Push token</span><textarea name="pushToken" rows={3} placeholder="Expo/APNS/FCM token" /></label>
            <button className="button button-secondary" type="submit">Register device</button>
          </form>
        </article>

        <article className="panel auth-card workspace-wide">
          <div className="eyebrow">Devices</div>
          <h2>Registered mobile devices</h2>
          <div className="workspace-list">
            {data?.devices.length ? data.devices.map((device) => (
              <button
                type="button"
                className={`workspace-list-item workspace-list-button${activeDevice?.id === device.id ? " is-active" : ""}`}
                key={device.id}
                onClick={() => setActiveDeviceId(device.id)}
              >
                <div>
                  <strong>{device.label}</strong>
                  <p>{device.platform}{device.appVersion ? ` | ${device.appVersion}` : ""}</p>
                  <p>{device.lastSeenAt ? new Date(device.lastSeenAt).toLocaleString() : "Never seen"}</p>
                </div>
                <div className="workspace-stack">
                  <span>{device.status}</span>
                  <div className="hero-actions">
                    <button className="button button-secondary" type="button" onClick={() => void handleUpdateDeviceStatus(device.id, "ACTIVE")}>Activate</button>
                    <button className="button button-secondary" type="button" onClick={() => void handleUpdateDeviceStatus(device.id, "PAUSED")}>Pause</button>
                    <button className="button button-secondary" type="button" onClick={() => void handleDeleteDevice(device.id)}>Delete</button>
                  </div>
                </div>
              </button>
            )) : <p className="muted">No devices registered yet.</p>}
          </div>
          {readiness ? (
            <div className="stack-list">
              <div className="stack-item">
                <strong>
                  {readiness.blockers.length > 0
                    ? "Mobile readiness blocked"
                    : readiness.warnings.length > 0
                      ? "Mobile readiness needs review"
                      : "Mobile device ready"}
                </strong>
                <p>
                  Recommended action: {readiness.recommendedAction.replace(/_/g, " ")} | Push token:{" "}
                  {readiness.metrics.hasPushToken ? "Yes" : "No"} | Version: {readiness.metrics.hasAppVersion ? "Yes" : "No"}
                </p>
                <p>Stale days: {readiness.metrics.staleDays ?? 0}</p>
              </div>
              {readiness.blockers.map((blocker) => (
                <div className="stack-item" key={`blocker-${blocker}`}>
                  <strong>Blocker</strong>
                  <p>{blocker}</p>
                </div>
              ))}
              {readiness.warnings.map((warning) => (
                <div className="stack-item" key={`warning-${warning}`}>
                  <strong>Warning</strong>
                  <p>{warning}</p>
                </div>
              ))}
            </div>
          ) : null}
        </article>

        <article className="panel auth-card workspace-wide">
          <div className="eyebrow">Push inbox</div>
          <h2>Recent notifications</h2>
          <div className="workspace-list">
            {data?.notifications.length ? data.notifications.map((recipient) => (
              <div className="workspace-list-item" key={recipient.id}>
                <div>
                  <strong>{recipient.notification.title}</strong>
                  <p>{recipient.notification.body}</p>
                  <p>{recipient.notification.category}</p>
                  <p>{new Date(recipient.createdAt).toLocaleString()}</p>
                </div>
                <div className="workspace-stack">
                  <span>{recipient.status}</span>
                  <div className="hero-actions">
                    {recipient.status !== "READ" ? (
                      <button className="button button-secondary" type="button" onClick={() => void handleNotificationStatus(recipient.id, "READ")}>
                        Mark read
                      </button>
                    ) : (
                      <button className="button button-secondary" type="button" onClick={() => void handleNotificationStatus(recipient.id, "UNREAD")}>
                        Mark unread
                      </button>
                    )}
                    <button className="button button-secondary" type="button" onClick={() => void handleNotificationStatus(recipient.id, "ARCHIVED")}>
                      Archive
                    </button>
                    {recipient.notification.actionUrl ? (
                      <a className="button button-secondary" href={recipient.notification.actionUrl}>
                        Open
                      </a>
                    ) : null}
                  </div>
                </div>
              </div>
            )) : <p className="muted">No mobile notifications yet.</p>}
          </div>
          {message ? <p className="muted">{message}</p> : null}
          {error ? <p className="form-error">{error}</p> : null}
        </article>

        <article className="panel auth-card workspace-wide">
          <div className="eyebrow">Mobile ops</div>
          <h2>Devices and notifications that need operator follow-up</h2>
          <div className="workspace-list">
            {opsQueue?.items.length ? (
              opsQueue.items.map((item) => (
                <button
                  key={`${item.kind}-${item.id}`}
                  type="button"
                  className={`workspace-list-item workspace-list-button${activeDevice?.id === item.id ? " is-active" : ""}`}
                  onClick={() => {
                    if (item.kind === "device") {
                      setActiveDeviceId(item.id);
                    }
                  }}
                >
                  <div>
                    <strong>{item.title}</strong>
                    <p>{item.kind.toUpperCase()} | {item.priority.toUpperCase()} | {item.status}</p>
                    <p>{item.reasons[0]}</p>
                  </div>
                  <span>{item.recommendedAction.replace(/_/g, " ")}</span>
                </button>
              ))
            ) : (
              <p className="muted">Mobile queue is healthy right now.</p>
            )}
          </div>
        </article>
      </section>
    </SiteFrame>
  );
}
