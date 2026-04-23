"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { SiteFrame } from "../../../components/site-frame";
import { authorizedRequest } from "../../../lib/auth/api";
import { getAuthToken } from "../../../lib/auth/storage";

type PageSenseSession = {
  id: string;
  visitorId: string;
  pagePath: string;
  referrer: string | null;
  deviceType: string | null;
  browser: string | null;
  country: string | null;
  durationSeconds: number;
  converted: boolean;
  notes: string | null;
  createdAt: string;
};

type PageSenseProject = {
  id: string;
  name: string;
  slug: string;
  siteUrl: string;
  trackingScriptKey: string | null;
  status: string;
  sampleRate: number;
  sessions: PageSenseSession[];
};

type PageSenseSummary = {
  totalProjects: number;
  activeProjects: number;
  totalSessions: number;
  convertedSessions: number;
  conversionRate: number;
  averageDuration: number;
};

type PageSenseProjectReport = {
  project: PageSenseProject;
  install: {
    scriptKey: string;
    scriptSrc: string;
    scriptTag: string;
    inlineSnippet: string;
    verificationSteps: string[];
  };
  analytics: {
    totalSessions: number;
    convertedSessions: number;
    conversionRate: number;
    averageDuration: number;
    topPages: Array<{ pagePath: string; sessions: number; conversions: number; conversionRate: number; averageDuration: number }>;
    topReferrers: Array<{ referrer: string; sessions: number; conversions: number }>;
    repeatVisitors: Array<{ visitorId: string; sessions: number; conversions: number; lastSeenAt: string | null; topPath: string }>;
    recentConversions: Array<{ id: string; visitorId: string; pagePath: string; referrer: string | null; durationSeconds: number; createdAt: string; notes: string | null }>;
    atRiskSessions: Array<{ id: string; visitorId: string; pagePath: string; durationSeconds: number; createdAt: string; risk: string; notes: string | null }>;
    deviceBreakdown: Array<{ label: string; value: number }>;
    browserBreakdown: Array<{ label: string; value: number }>;
    countryBreakdown: Array<{ label: string; value: number }>;
  };
};

type PageSenseExportResponse = {
  format: "json" | "csv";
  generatedAt: string;
  data: string | Record<string, unknown>;
};

const projectStatuses = ["DRAFT", "ACTIVE", "PAUSED", "ARCHIVED"] as const;

function formatTimestamp(value: string | null) {
  return value ? new Date(value).toLocaleString() : "Not available";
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

export default function WorkspacePageSensePage() {
  const [projects, setProjects] = useState<PageSenseProject[]>([]);
  const [summary, setSummary] = useState<PageSenseSummary | null>(null);
  const [report, setReport] = useState<PageSenseProjectReport | null>(null);
  const [reportLoading, setReportLoading] = useState(false);
  const [activeProjectId, setActiveProjectId] = useState("");
  const [selectedSessionId, setSelectedSessionId] = useState("");
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const activeProject = useMemo(
    () => projects.find((project) => project.id === activeProjectId) ?? projects[0] ?? null,
    [activeProjectId, projects]
  );

  const selectedSession = useMemo(
    () => activeProject?.sessions.find((session) => session.id === selectedSessionId) ?? activeProject?.sessions[0] ?? null,
    [activeProject?.sessions, selectedSessionId]
  );

  async function copyText(value: string, label: string) {
    if (typeof window === "undefined") return;
    try {
      await window.navigator.clipboard.writeText(value);
      setMessage(`${label} copied.`);
    } catch {
      setMessage(`Unable to copy ${label.toLowerCase()}.`);
    }
  }

  async function loadProjects() {
    const token = getAuthToken();
    if (!token) {
      setError("Sign in first to open StepUp Page Sense.");
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const [result, summaryResult] = await Promise.all([
        authorizedRequest<PageSenseProject[]>("/api/v1/page-sense/projects", token),
        authorizedRequest<PageSenseSummary>("/api/v1/page-sense/summary", token)
      ]);
      setProjects(result);
      setSummary(summaryResult);
      setActiveProjectId((current) =>
        result.some((project) => project.id === current) ? current : result[0]?.id ?? ""
      );
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Unable to load Page Sense.");
    } finally {
      setLoading(false);
    }
  }

  async function loadReport(projectId: string) {
    const token = getAuthToken();
    if (!token || !projectId) {
      setReport(null);
      return;
    }

    setReportLoading(true);
    try {
      const result = await authorizedRequest<PageSenseProjectReport>(
        `/api/v1/page-sense/projects/${projectId}/report`,
        token
      );
      setReport(result);
      setSelectedSessionId((current) =>
        result.project.sessions.some((session) => session.id === current)
          ? current
          : result.project.sessions[0]?.id ?? ""
      );
    } catch (requestError) {
      setReport(null);
      setMessage(requestError instanceof Error ? requestError.message : "Unable to load Page Sense report.");
    } finally {
      setReportLoading(false);
    }
  }

  useEffect(() => {
    void loadProjects();
  }, []);

  useEffect(() => {
    if (activeProject?.id) {
      void loadReport(activeProject.id);
      return;
    }
    setReport(null);
  }, [activeProject?.id]);

  async function handleCreateProject(formData: FormData) {
    const token = getAuthToken();
    if (!token) {
      setMessage("Sign in again to create projects.");
      return;
    }

    setMessage("Creating Page Sense project...");
    try {
      await authorizedRequest("/api/v1/page-sense/projects", token, {
        method: "POST",
        body: JSON.stringify({
          name: String(formData.get("name") ?? "").trim(),
          slug: String(formData.get("slug") ?? "").trim(),
          siteUrl: String(formData.get("siteUrl") ?? "").trim(),
          trackingScriptKey: String(formData.get("trackingScriptKey") ?? "").trim() || undefined,
          status: String(formData.get("status") ?? "DRAFT"),
          sampleRate: Number(formData.get("sampleRate") ?? 1)
        })
      });

      setMessage("Page Sense project created.");
      await loadProjects();
    } catch (requestError) {
      setMessage(requestError instanceof Error ? requestError.message : "Unable to create Page Sense project.");
    }
  }

  async function handleUpdateProject(formData: FormData) {
    const token = getAuthToken();
    if (!token || !activeProject) {
      setMessage("Choose a project first.");
      return;
    }

    setMessage("Saving Page Sense project...");
    try {
      await authorizedRequest(`/api/v1/page-sense/projects/${activeProject.id}`, token, {
        method: "PATCH",
        body: JSON.stringify({
          name: String(formData.get("name") ?? "").trim(),
          slug: String(formData.get("slug") ?? "").trim(),
          siteUrl: String(formData.get("siteUrl") ?? "").trim(),
          trackingScriptKey: String(formData.get("trackingScriptKey") ?? "").trim() || undefined,
          status: String(formData.get("status") ?? activeProject.status),
          sampleRate: Number(formData.get("sampleRate") ?? activeProject.sampleRate)
        })
      });

      setMessage("Page Sense project updated.");
      await loadProjects();
      await loadReport(activeProject.id);
    } catch (requestError) {
      setMessage(requestError instanceof Error ? requestError.message : "Unable to update Page Sense project.");
    }
  }

  async function handleRecordSession(formData: FormData) {
    const token = getAuthToken();
    if (!token || !activeProject) {
      setMessage("Choose a project first.");
      return;
    }

    setMessage("Recording session...");
    try {
      await authorizedRequest(`/api/v1/page-sense/projects/${activeProject.id}/sessions`, token, {
        method: "POST",
        body: JSON.stringify({
          visitorId: String(formData.get("visitorId") ?? "").trim(),
          pagePath: String(formData.get("pagePath") ?? "").trim(),
          referrer: String(formData.get("referrer") ?? "").trim() || undefined,
          deviceType: String(formData.get("deviceType") ?? "").trim() || undefined,
          browser: String(formData.get("browser") ?? "").trim() || undefined,
          country: String(formData.get("country") ?? "").trim() || undefined,
          durationSeconds: Number(formData.get("durationSeconds") ?? 0),
          converted: String(formData.get("converted") ?? "") === "on",
          notes: String(formData.get("notes") ?? "").trim() || undefined
        })
      });

      setMessage("Session recorded.");
      await loadProjects();
      await loadReport(activeProject.id);
    } catch (requestError) {
      setMessage(requestError instanceof Error ? requestError.message : "Unable to record session.");
    }
  }

  async function handleUpdateSession(formData: FormData) {
    const token = getAuthToken();
    const sessionId = String(formData.get("sessionId") ?? "");
    if (!token || !activeProject || !sessionId) {
      setMessage("Choose a project and session first.");
      return;
    }

    setMessage("Updating session...");
    try {
      await authorizedRequest(`/api/v1/page-sense/projects/${activeProject.id}/sessions/${sessionId}`, token, {
        method: "PATCH",
        body: JSON.stringify({
          converted: String(formData.get("converted") ?? "") === "on",
          notes: String(formData.get("notes") ?? "").trim() || undefined,
          durationSeconds: Number(formData.get("durationSeconds") ?? 0) || undefined
        })
      });

      setMessage("Session updated.");
      await loadProjects();
      await loadReport(activeProject.id);
    } catch (requestError) {
      setMessage(requestError instanceof Error ? requestError.message : "Unable to update session.");
    }
  }

  async function handleQuickSessionUpdate(sessionId: string, payload: { converted?: boolean; durationSeconds?: number }) {
    const token = getAuthToken();
    if (!token || !activeProject) {
      setMessage("Choose a project and session first.");
      return;
    }

    setMessage("Updating session...");
    try {
      await authorizedRequest(`/api/v1/page-sense/projects/${activeProject.id}/sessions/${sessionId}`, token, {
        method: "PATCH",
        body: JSON.stringify(payload)
      });

      setMessage("Session updated.");
      await loadProjects();
      await loadReport(activeProject.id);
    } catch (requestError) {
      setMessage(requestError instanceof Error ? requestError.message : "Unable to update session.");
    }
  }

  async function handleExport(format: "json" | "csv") {
    const token = getAuthToken();
    if (!token) {
      setMessage("Sign in first to export Page Sense.");
      return;
    }

    setMessage(`Exporting Page Sense ${format.toUpperCase()}...`);
    try {
      const response = await authorizedRequest<PageSenseExportResponse>(`/api/v1/page-sense/export?format=${format}`, token);
      const content = format === "json" ? JSON.stringify(response.data, null, 2) : String(response.data ?? "");
      downloadFile(
        `page-sense-export-${new Date(response.generatedAt).toISOString().slice(0, 10)}.${format}`,
        content,
        format === "json" ? "application/json;charset=utf-8" : "text/csv;charset=utf-8"
      );
      setMessage(`Page Sense ${format.toUpperCase()} exported.`);
    } catch (requestError) {
      setMessage(requestError instanceof Error ? requestError.message : "Unable to export Page Sense.");
    }
  }

  return (
    <SiteFrame>
      <section className="page-hero compact-hero">
        <div className="page-copy">
          <div className="eyebrow">StepUp Page Sense</div>
          <h1>Turn raw session shells into installable reporting and conversion insight.</h1>
          <p>
            Growth teams now get stronger project reporting, copy-ready install snippets, and clearer
            signals on referrers, repeat visitors, conversion paths, and risky drop-offs.
          </p>
          <div className="hero-actions">
            <Link className="button button-primary" href="/workspace/landing-page">Open Landing Page</Link>
            <Link className="button button-secondary" href="/workspace">Workspace hub</Link>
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
          <div className="eyebrow">Create</div>
          <h2>New tracking project</h2>
          <form className="auth-form workspace-form" action={(fd) => void handleCreateProject(fd)}>
            <label className="field"><span>Name</span><input name="name" placeholder="Marketing site analytics" required /></label>
            <label className="field"><span>Slug</span><input name="slug" placeholder="marketing-site-analytics" required /></label>
            <label className="field"><span>Site URL</span><input name="siteUrl" placeholder="https://stepup.example" required /></label>
            <label className="field"><span>Tracking script key</span><input name="trackingScriptKey" placeholder="page-sense-snippet" /></label>
            <label className="field"><span>Sample rate</span><input name="sampleRate" type="number" min="0" max="1" step="0.1" defaultValue={1} /></label>
            <label className="field">
              <span>Status</span>
              <select name="status" defaultValue="DRAFT">
                {projectStatuses.map((status) => <option key={status} value={status}>{status}</option>)}
              </select>
            </label>
            <button className="button button-secondary" type="submit">Create project</button>
          </form>
        </article>

        <article className="panel auth-card">
          <div className="eyebrow">Summary</div>
          <h2>Tracking footprint</h2>
          <div className="workspace-metrics">
            <div><strong>Projects</strong><p>{summary?.totalProjects ?? 0}</p></div>
            <div><strong>Active</strong><p>{summary?.activeProjects ?? 0}</p></div>
            <div><strong>Sessions</strong><p>{summary?.totalSessions ?? 0}</p></div>
            <div><strong>Conversion</strong><p>{summary?.conversionRate ?? 0}%</p></div>
          </div>
          <p className="muted">Average tracked session duration: {summary?.averageDuration ?? 0} seconds.</p>
          <p className="muted">Current report load: {reportLoading ? "Refreshing insight panels..." : "Ready"}</p>
        </article>
        <article className="panel auth-card">
          <div className="eyebrow">Projects</div>
          <h2>Workspace list</h2>
          <div className="workspace-list">
            {projects.length ? projects.map((project) => (
              <button
                key={project.id}
                type="button"
                className={`workspace-list-item workspace-list-button${activeProject?.id === project.id ? " is-active" : ""}`}
                onClick={() => setActiveProjectId(project.id)}
              >
                <div><strong>{project.name}</strong><p>{project.slug}</p><p>{project.siteUrl}</p></div>
                <span>{project.status}</span>
              </button>
            )) : <p className="muted">{loading ? "Loading projects..." : "No tracking projects yet."}</p>}
          </div>
        </article>

        <article className="panel auth-card workspace-wide">
          <div className="eyebrow">Project detail</div>
          <h2>{activeProject?.name ?? "Choose a project"}</h2>
          {activeProject ? (
            <>
              <div className="build-runtime-grid">
                <div className="workspace-list-item"><div><strong>Conversion rate</strong><p>{report?.analytics.conversionRate ?? 0}%</p></div><span>{report?.analytics.totalSessions ?? 0} sessions</span></div>
                <div className="workspace-list-item"><div><strong>Average duration</strong><p>{report?.analytics.averageDuration ?? 0} seconds</p></div><span>{report?.analytics.convertedSessions ?? 0} conversions</span></div>
                <div className="workspace-list-item"><div><strong>Top path</strong><p>{report?.analytics.topPages[0]?.pagePath ?? "No paths yet"}</p></div><span>{activeProject.sampleRate} sample rate</span></div>
                <div className="workspace-list-item"><div><strong>Top referrer</strong><p>{report?.analytics.topReferrers[0]?.referrer ?? "Direct / unknown"}</p></div><span>{report?.analytics.repeatVisitors.length ?? 0} repeat visitors</span></div>
              </div>

              <div className="panel auth-card">
                <div className="eyebrow">Install</div>
                <h2>Tracking snippet</h2>
                <div className="stack-list">
                  <div className="stack-item"><strong>Script key</strong><p>{report?.install.scriptKey ?? activeProject.trackingScriptKey ?? activeProject.slug}</p></div>
                  <div className="stack-item"><strong>Script source</strong><p>{report?.install.scriptSrc ?? "Waiting for report..."}</p></div>
                </div>
                <div className="hero-actions">
                  <button className="button button-secondary" type="button" onClick={() => void copyText(report?.install.scriptTag ?? "", "Script snippet")} disabled={!report?.install.scriptTag}>Copy script tag</button>
                  <button className="button button-secondary" type="button" onClick={() => void copyText(report?.install.inlineSnippet ?? "", "Inline config")} disabled={!report?.install.inlineSnippet}>Copy inline config</button>
                  <button className="button button-secondary" type="button" onClick={() => void copyText(report?.install.scriptSrc ?? "", "Script source")} disabled={!report?.install.scriptSrc}>Copy script source</button>
                </div>
                <pre className="workspace-code-block">{report?.install.scriptTag ?? "Loading snippet..."}</pre>
                <pre className="workspace-code-block">{report?.install.inlineSnippet ?? "Loading inline config..."}</pre>
                <div className="workspace-list">
                  {report?.install.verificationSteps.map((item) => (
                    <div className="workspace-list-item" key={item}>
                      <div><strong>Verification</strong><p>{item}</p></div>
                      <span>Install</span>
                    </div>
                  )) ?? <p className="muted">Install guidance will appear after the report loads.</p>}
                </div>
              </div>

              <form className="auth-form workspace-form" action={(fd) => void handleUpdateProject(fd)}>
                <label className="field"><span>Name</span><input name="name" defaultValue={activeProject.name} required /></label>
                <label className="field"><span>Slug</span><input name="slug" defaultValue={activeProject.slug} required /></label>
                <label className="field"><span>Site URL</span><input name="siteUrl" defaultValue={activeProject.siteUrl} required /></label>
                <label className="field"><span>Tracking script key</span><input name="trackingScriptKey" defaultValue={activeProject.trackingScriptKey ?? ""} /></label>
                <label className="field"><span>Sample rate</span><input name="sampleRate" type="number" min="0" max="1" step="0.1" defaultValue={activeProject.sampleRate} /></label>
                <label className="field">
                  <span>Status</span>
                  <select name="status" defaultValue={activeProject.status}>
                    {projectStatuses.map((status) => <option key={status} value={status}>{status}</option>)}
                  </select>
                </label>
                <button className="button button-primary" type="submit">Save project</button>
              </form>
              <div className="panel auth-card">
                <div className="eyebrow">Reporting</div>
                <h2>Top paths and channels</h2>
                <div className="workspace-list">
                  {report?.analytics.topPages.map((item) => (
                    <div className="workspace-list-item" key={item.pagePath}>
                      <div><strong>{item.pagePath}</strong><p>{item.sessions} sessions | {item.conversions} conversions</p></div>
                      <span>{item.conversionRate}% | {item.averageDuration}s</span>
                    </div>
                  )) ?? <p className="muted">Loading path report...</p>}
                </div>
                <div className="workspace-list">
                  {report?.analytics.topReferrers.map((item) => (
                    <div className="workspace-list-item" key={item.referrer}>
                      <div><strong>{item.referrer}</strong><p>{item.sessions} sessions</p></div>
                      <span>{item.conversions} conversions</span>
                    </div>
                  )) ?? <p className="muted">Loading referrer report...</p>}
                </div>
              </div>

              <div className="panel auth-card">
                <div className="eyebrow">Audience mix</div>
                <h2>Device, browser, and country breakdown</h2>
                <div className="workspace-list">
                  {report?.analytics.deviceBreakdown.map((item) => (
                    <div className="workspace-list-item" key={`device-${item.label}`}>
                      <div><strong>Device</strong><p>{item.label}</p></div>
                      <span>{item.value}</span>
                    </div>
                  )) ?? <p className="muted">Loading device mix...</p>}
                  {report?.analytics.browserBreakdown.map((item) => (
                    <div className="workspace-list-item" key={`browser-${item.label}`}>
                      <div><strong>Browser</strong><p>{item.label}</p></div>
                      <span>{item.value}</span>
                    </div>
                  )) ?? null}
                  {report?.analytics.countryBreakdown.map((item) => (
                    <div className="workspace-list-item" key={`country-${item.label}`}>
                      <div><strong>Country</strong><p>{item.label}</p></div>
                      <span>{item.value}</span>
                    </div>
                  )) ?? null}
                </div>
              </div>

              <form className="auth-form workspace-form" action={(fd) => void handleRecordSession(fd)}>
                <label className="field"><span>Visitor ID</span><input name="visitorId" placeholder="visitor-001" required /></label>
                <label className="field"><span>Page path</span><input name="pagePath" placeholder="/pricing" required /></label>
                <label className="field"><span>Referrer</span><input name="referrer" placeholder="https://google.com" /></label>
                <label className="field"><span>Device type</span><input name="deviceType" placeholder="desktop" /></label>
                <label className="field"><span>Browser</span><input name="browser" placeholder="Chrome" /></label>
                <label className="field"><span>Country</span><input name="country" placeholder="IN" /></label>
                <label className="field"><span>Duration seconds</span><input name="durationSeconds" type="number" min="0" defaultValue={0} /></label>
                <label className="checkbox-row"><input name="converted" type="checkbox" /><span>Converted</span></label>
                <label className="field"><span>Notes</span><textarea name="notes" rows={3} placeholder="Drop-off reason, campaign source, or experiment note." /></label>
                <button className="button button-secondary" type="submit">Record session</button>
              </form>

              <form key={selectedSession?.id ?? activeProject.id} className="auth-form workspace-form" action={(fd) => void handleUpdateSession(fd)}>
                <label className="field">
                  <span>Session</span>
                  <select name="sessionId" value={selectedSession?.id ?? ""} onChange={(event) => setSelectedSessionId(event.target.value)}>
                    {activeProject.sessions.map((session) => <option key={session.id} value={session.id}>{session.visitorId} - {session.pagePath}</option>)}
                  </select>
                </label>
                <label className="field"><span>Duration seconds</span><input name="durationSeconds" type="number" min="0" defaultValue={selectedSession?.durationSeconds ?? report?.analytics.averageDuration ?? 0} /></label>
                <label className="checkbox-row"><input name="converted" type="checkbox" defaultChecked={selectedSession?.converted ?? false} /><span>Converted</span></label>
                <label className="field"><span>Notes</span><textarea name="notes" rows={2} defaultValue={selectedSession?.notes ?? ""} placeholder="Add insight or drop-off note." /></label>
                <button className="button button-primary" type="submit">Update session</button>
              </form>

              <div className="panel auth-card">
                <div className="eyebrow">Session insights</div>
                <h2>Recent conversions and at-risk visits</h2>
                <div className="workspace-list">
                  {report?.analytics.recentConversions.length ? report.analytics.recentConversions.map((item) => (
                    <div className="workspace-list-item" key={item.id}>
                      <div><strong>{item.pagePath}</strong><p>{item.visitorId} | {item.referrer ?? "Direct / unknown"}</p><p>{item.notes ?? "No notes captured."}</p></div>
                      <span>{item.durationSeconds}s | {formatTimestamp(item.createdAt)}</span>
                    </div>
                  )) : <p className="muted">No converted sessions yet.</p>}
                  {report?.analytics.atRiskSessions.map((item) => (
                    <div className="workspace-list-item" key={item.id}>
                      <div><strong>{item.pagePath}</strong><p>{item.visitorId} | {item.risk}</p><p>{item.notes ?? "No notes captured."}</p></div>
                      <span>{item.durationSeconds}s | {formatTimestamp(item.createdAt)}</span>
                    </div>
                  )) ?? null}
                </div>
              </div>

              <div className="panel auth-card">
                <div className="eyebrow">Repeat visitors</div>
                <h2>Sessions worth follow-up</h2>
                <div className="workspace-list">
                  {report?.analytics.repeatVisitors.length ? report.analytics.repeatVisitors.map((item) => (
                    <div className="workspace-list-item" key={item.visitorId}>
                      <div><strong>{item.visitorId}</strong><p>{item.sessions} sessions | {item.conversions} conversions</p><p>Top path: {item.topPath}</p></div>
                      <span>{formatTimestamp(item.lastSeenAt)}</span>
                    </div>
                  )) : <p className="muted">No repeat visitors yet.</p>}
                </div>
              </div>

              <div className="workspace-list">
                {activeProject.sessions.length ? activeProject.sessions.map((session) => (
                  <div className="workspace-list-item" key={session.id}>
                    <div>
                      <strong>{session.pagePath}</strong>
                      <p>{session.visitorId}</p>
                      <p>{session.deviceType ?? "Unknown device"} | {session.browser ?? "Unknown browser"} | {session.country ?? "Unknown country"}</p>
                      <p>{session.referrer ?? "Direct / unknown"}</p>
                    </div>
                    <div className="build-inline-actions">
                      <span>{session.converted ? "Converted" : "Viewed"}</span>
                      <span>{session.durationSeconds}s</span>
                      <button className="button button-secondary" type="button" onClick={() => void handleQuickSessionUpdate(session.id, { converted: !session.converted })}>
                        {session.converted ? "Mark view" : "Mark converted"}
                      </button>
                      <button className="button button-secondary" type="button" onClick={() => void handleQuickSessionUpdate(session.id, { durationSeconds: session.durationSeconds + 30 })}>
                        +30s
                      </button>
                    </div>
                  </div>
                )) : <p className="muted">No sessions recorded yet.</p>}
              </div>
            </>
          ) : (
            <p className="muted">{loading ? "Loading project detail..." : "Choose a project to inspect."}</p>
          )}
          {message ? <p className="muted">{message}</p> : null}
          {error ? <p className="form-error">{error}</p> : null}
        </article>
      </section>
    </SiteFrame>
  );
}
