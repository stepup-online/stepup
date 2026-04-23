"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { SiteFrame } from "../../../components/site-frame";
import { authorizedRequest } from "../../../lib/auth/api";
import { getAuthToken } from "../../../lib/auth/storage";

type OverviewPayload = {
  tenant: {
    id: string;
    name: string;
    slug: string;
    createdAt: string;
    updatedAt: string;
  } | null;
  metrics: {
    users: { total: number; active: number; owners: number; admins: number };
    sessions: { total: number; active: number; revoked: number };
    roles: { total: number; system: number; custom: number };
    auditEvents: { total: number };
    apps: { total: number; foundation: number; inProgress: number; ready: number; planned: number };
    timestamps: {
      latestUserLoginAt: string | null;
      latestAuditAt: string | null;
      latestSessionExpiryAt: string | null;
    };
  };
  appRollout: Array<{
    id: string;
    slug: string;
    name: string;
    category: string;
    status: string;
  }>;
  users: Array<{
    id: string;
    fullName: string;
    email: string;
    role: string;
    isActive: boolean;
    lastLoginAt: string | null;
  }>;
  sessions: Array<{
    id: string;
    userAgent: string | null;
    ipAddress: string | null;
    expiresAt: string;
    revokedAt: string | null;
    user: { fullName: string; email: string };
  }>;
  roles: Array<{
    id: string;
    key: string;
    name: string;
    isSystem: boolean;
    _count: { assignments: number; permissions: number };
  }>;
  auditLogs: Array<{
    id: string;
    action: string;
    entityType: string;
    entityId: string;
    createdAt: string;
    actor: { fullName: string; email: string } | null;
  }>;
};

type AdminReport = OverviewPayload & {
  health: {
    activeUserRate: number;
    activeSessionRate: number;
    readyAppRate: number;
  };
};

type AdminExportResponse = {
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

export default function WorkspaceAdminConsolePage() {
  const [data, setData] = useState<OverviewPayload | null>(null);
  const [report, setReport] = useState<AdminReport | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  async function load() {
    const token = getAuthToken();
    if (!token) {
      setError("Sign in first to view the admin console.");
      return;
    }

    try {
      const [result, reportResult] = await Promise.all([
        authorizedRequest<OverviewPayload>("/api/v1/admin-console/overview", token),
        authorizedRequest<AdminReport>("/api/v1/admin-console/report", token)
      ]);
      setData(result);
      setReport(reportResult);
      setError(null);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Unable to load admin console.");
    }
  }

  useEffect(() => {
    void load();
  }, []);

  async function handleUserStatus(userId: string, isActive: boolean) {
    const token = getAuthToken();
    if (!token) return;
    setMessage(isActive ? "Activating user..." : "Deactivating user...");
    try {
      await authorizedRequest(`/api/v1/admin-console/users/${userId}/status`, token, {
        method: "PATCH",
        body: JSON.stringify({ isActive })
      });
      setMessage(isActive ? "User activated." : "User deactivated.");
      await load();
    } catch (requestError) {
      setMessage(requestError instanceof Error ? requestError.message : "Unable to update user status.");
    }
  }

  async function handleRevokeSession(sessionId: string) {
    const token = getAuthToken();
    if (!token) return;
    setMessage("Revoking session...");
    try {
      await authorizedRequest(`/api/v1/admin-console/sessions/${sessionId}/revoke`, token, {
        method: "POST"
      });
      setMessage("Session revoked.");
      await load();
    } catch (requestError) {
      setMessage(requestError instanceof Error ? requestError.message : "Unable to revoke session.");
    }
  }

  async function handleExport(format: "json" | "csv") {
    const token = getAuthToken();
    if (!token) return;
    setMessage(`Exporting admin console ${format.toUpperCase()}...`);
    try {
      const response = await authorizedRequest<AdminExportResponse>(`/api/v1/admin-console/export?format=${format}`, token);
      const content = format === "json" ? JSON.stringify(response.data, null, 2) : String(response.data ?? "");
      downloadFile(
        `admin-console-export-${new Date(response.generatedAt).toISOString().slice(0, 10)}.${format}`,
        content,
        format === "json" ? "application/json;charset=utf-8" : "text/csv;charset=utf-8"
      );
      setMessage(`Admin console ${format.toUpperCase()} exported.`);
    } catch (requestError) {
      setMessage(requestError instanceof Error ? requestError.message : "Unable to export admin console.");
    }
  }

  return (
    <SiteFrame>
      <section className="page-hero compact-hero">
        <div className="page-copy">
          <div className="eyebrow">StepUp Admin Console</div>
          <h1>Monitor tenant health, access, activity, and app rollout from one place.</h1>
          <p>
            This is the operational control plane for admins: live workspace counts, recent
            sessions, role coverage, audit activity, and app rollout status.
          </p>
          <div className="hero-actions">
            <Link className="button button-primary" href="/workspace/settings">
              Open StepUp Settings
            </Link>
            <Link className="button button-secondary" href="/workspace">
              Back to workspace
            </Link>
          </div>
        </div>
      </section>

      <section className="section workspace-grid">
        <article className="panel auth-card">
          <div className="eyebrow">Tenant</div>
          <h2>Workspace identity</h2>
          <div className="stack-list">
            <div className="stack-item">
              <strong>{data?.tenant?.name ?? "Loading..."}</strong>
              <p>{data?.tenant?.slug ?? "Workspace slug unavailable."}</p>
            </div>
            <div className="stack-item">
              <strong>Created</strong>
              <p>{data?.tenant ? new Date(data.tenant.createdAt).toLocaleDateString() : "..."}</p>
            </div>
          </div>
        </article>

        <article className="panel auth-card">
          <div className="eyebrow">Users</div>
          <h2>Identity coverage</h2>
          <div className="workspace-metrics">
            <div><strong>Total</strong><p>{data?.metrics.users.total ?? 0}</p></div>
            <div><strong>Active</strong><p>{data?.metrics.users.active ?? 0}</p></div>
            <div><strong>Admins</strong><p>{data?.metrics.users.admins ?? 0}</p></div>
            <div><strong>Owners</strong><p>{data?.metrics.users.owners ?? 0}</p></div>
            <div><strong>Active rate</strong><p>{report?.health.activeUserRate ?? 0}%</p></div>
          </div>
        </article>

        <article className="panel auth-card">
          <div className="eyebrow">Sessions</div>
          <h2>Access health</h2>
          <div className="workspace-metrics">
            <div><strong>Total</strong><p>{data?.metrics.sessions.total ?? 0}</p></div>
            <div><strong>Active</strong><p>{data?.metrics.sessions.active ?? 0}</p></div>
            <div><strong>Revoked</strong><p>{data?.metrics.sessions.revoked ?? 0}</p></div>
            <div><strong>Active rate</strong><p>{report?.health.activeSessionRate ?? 0}%</p></div>
          </div>
        </article>

        <article className="panel auth-card">
          <div className="eyebrow">Roles</div>
          <h2>Permission model</h2>
          <div className="workspace-metrics">
            <div><strong>Total</strong><p>{data?.metrics.roles.total ?? 0}</p></div>
            <div><strong>System</strong><p>{data?.metrics.roles.system ?? 0}</p></div>
            <div><strong>Custom</strong><p>{data?.metrics.roles.custom ?? 0}</p></div>
          </div>
        </article>

        <article className="panel auth-card">
          <div className="eyebrow">Ops timing</div>
          <h2>Latest activity</h2>
          <div className="stack-list">
            <div className="stack-item">
              <strong>Latest login</strong>
              <p>{data?.metrics.timestamps.latestUserLoginAt ? new Date(data.metrics.timestamps.latestUserLoginAt).toLocaleString() : "No user login recorded yet."}</p>
            </div>
            <div className="stack-item">
              <strong>Latest audit</strong>
              <p>{data?.metrics.timestamps.latestAuditAt ? new Date(data.metrics.timestamps.latestAuditAt).toLocaleString() : "No audit activity yet."}</p>
            </div>
            <div className="stack-item">
              <strong>Latest session expiry</strong>
              <p>{data?.metrics.timestamps.latestSessionExpiryAt ? new Date(data.metrics.timestamps.latestSessionExpiryAt).toLocaleString() : "No session expiry data yet."}</p>
            </div>
          </div>
        </article>

        <article className="panel auth-card workspace-wide">
          <div className="eyebrow">Rollout</div>
          <h2>StepUp app status</h2>
          <div className="workspace-metrics">
            <div><strong>Total apps</strong><p>{data?.metrics.apps.total ?? 0}</p></div>
            <div><strong>Ready</strong><p>{data?.metrics.apps.ready ?? 0}</p></div>
            <div><strong>Foundation</strong><p>{data?.metrics.apps.foundation ?? 0}</p></div>
            <div><strong>In progress</strong><p>{data?.metrics.apps.inProgress ?? 0}</p></div>
            <div><strong>Planned</strong><p>{data?.metrics.apps.planned ?? 0}</p></div>
            <div><strong>Ready rate</strong><p>{report?.health.readyAppRate ?? 0}%</p></div>
          </div>
          <div className="hero-actions">
            <button className="button button-secondary" type="button" onClick={() => void handleExport("json")}>Export JSON</button>
            <button className="button button-secondary" type="button" onClick={() => void handleExport("csv")}>Export CSV</button>
          </div>
        </article>

        <article className="panel auth-card workspace-wide">
          <div className="eyebrow">Rollout detail</div>
          <h2>App-by-app rollout</h2>
          <div className="workspace-list">
            {data?.appRollout.length ? data.appRollout.slice(0, 18).map((app) => (
              <div className="workspace-list-item" key={app.id}>
                <div>
                  <strong>{app.name}</strong>
                  <p>{app.slug}</p>
                  <p>{app.category}</p>
                </div>
                <span>{app.status}</span>
              </div>
            )) : <p className="muted">No app rollout data yet.</p>}
          </div>
        </article>

        <article className="panel auth-card workspace-wide">
          <div className="eyebrow">Recent users</div>
          <h2>Newest team members</h2>
          <div className="workspace-list">
            {data?.users.length ? data.users.map((user) => (
              <div className="workspace-list-item" key={user.id}>
                <div>
                  <strong>{user.fullName}</strong>
                  <p>{user.email}</p>
                  <p>{user.lastLoginAt ? `Last login ${new Date(user.lastLoginAt).toLocaleString()}` : "No login recorded yet"}</p>
                </div>
                <div className="workspace-inline-actions">
                  <span>{user.role}{user.isActive ? "" : " | inactive"}</span>
                  <button
                    className="button button-secondary"
                    type="button"
                    onClick={() => void handleUserStatus(user.id, !user.isActive)}
                  >
                    {user.isActive ? "Deactivate" : "Activate"}
                  </button>
                </div>
              </div>
            )) : <p className="muted">No users found yet.</p>}
          </div>
        </article>

        <article className="panel auth-card workspace-wide">
          <div className="eyebrow">Roles</div>
          <h2>Role coverage</h2>
          <div className="workspace-list">
            {data?.roles.length ? data.roles.map((role) => (
              <div className="workspace-list-item" key={role.id}>
                <div>
                  <strong>{role.name}</strong>
                  <p>{role.key}</p>
                  <p>{role._count.assignments} assignments | {role._count.permissions} permissions</p>
                </div>
                <span>{role.isSystem ? "System" : "Custom"}</span>
              </div>
            )) : <p className="muted">No roles found yet.</p>}
          </div>
        </article>

        <article className="panel auth-card workspace-wide">
          <div className="eyebrow">Recent sessions</div>
          <h2>Session monitor</h2>
          <div className="workspace-list">
            {data?.sessions.length ? data.sessions.map((session) => (
              <div className="workspace-list-item" key={session.id}>
                <div>
                  <strong>{session.user.fullName}</strong>
                  <p>{session.user.email}</p>
                  <p>{session.ipAddress ?? "Unknown IP"} | {session.userAgent ?? "Unknown device"}</p>
                  <p>Expires {new Date(session.expiresAt).toLocaleString()}</p>
                </div>
                <div className="workspace-inline-actions">
                  <span>{session.revokedAt ? "Revoked" : "Active"}</span>
                  {!session.revokedAt ? (
                    <button
                      className="button button-secondary"
                      type="button"
                      onClick={() => void handleRevokeSession(session.id)}
                    >
                      Revoke
                    </button>
                  ) : null}
                </div>
              </div>
            )) : <p className="muted">No recent sessions yet.</p>}
          </div>
        </article>

        <article className="panel auth-card workspace-wide">
          <div className="eyebrow">Recent audit</div>
          <h2>Operational activity</h2>
          <div className="workspace-list">
            {data?.auditLogs.length ? data.auditLogs.map((entry) => (
              <div className="workspace-list-item" key={entry.id}>
                <div>
                  <strong>{entry.action}</strong>
                  <p>{entry.actor?.fullName ?? "System"} on {entry.entityType}:{entry.entityId}</p>
                </div>
                <span>{new Date(entry.createdAt).toLocaleString()}</span>
              </div>
            )) : <p className="muted">No audit activity yet.</p>}
          </div>
          {message ? <p className="muted">{message}</p> : null}
          {error ? <p className="form-error">{error}</p> : null}
        </article>
      </section>
    </SiteFrame>
  );
}
