"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { SiteFrame } from "../../../components/site-frame";
import { authorizedRequest } from "../../../lib/auth/api";
import { getAuthToken } from "../../../lib/auth/storage";

type StudioApp = {
  id: string;
  name: string;
  slug: string;
  status: string;
  description?: string | null;
  screens: Array<{ key: string; title: string; type: string }> | null;
  dataSources?: Array<{ key: string; type: string }> | null;
  publishedAt?: string | null;
};

type StudioPayload = {
  items: StudioApp[];
  meta: {
    total: number;
    published: number;
    draft: number;
    archived: number;
    totalScreens: number;
    totalDataSources: number;
  };
};

type StudioReport = StudioPayload & {
  statusMix: {
    draft: number;
    published: number;
    archived: number;
  };
  averages: {
    screensPerApp: number;
    dataSourcesPerApp: number;
  };
};

type StudioReadiness = {
  app: {
    id: string;
    name: string;
    slug: string;
    status: string;
    publishedAt: string | null;
  };
  blockers: string[];
  warnings: string[];
  recommendedAction: string;
  metrics: {
    screenCount: number;
    dataSourceCount: number;
    hasHomeScreen: boolean;
    hasDescription: boolean;
  };
};

type StudioOpsQueue = {
  summary: {
    total: number;
    critical: number;
    high: number;
    medium: number;
  };
  items: Array<{
    id: string;
    name: string;
    status: string;
    priority: string;
    reasons: string[];
    recommendedAction: string;
    updatedAt: string;
  }>;
};

type StudioExportResponse = {
  format: "csv" | "json";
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

export default function WorkspaceStudioPage() {
  const [data, setData] = useState<StudioPayload | null>(null);
  const [report, setReport] = useState<StudioReport | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [activeAppId, setActiveAppId] = useState("");
  const [readiness, setReadiness] = useState<StudioReadiness | null>(null);
  const [opsQueue, setOpsQueue] = useState<StudioOpsQueue | null>(null);

  const activeApp = useMemo(
    () => data?.items.find((item) => item.id === activeAppId) ?? data?.items[0] ?? null,
    [activeAppId, data?.items]
  );

  async function load(nextStatus = statusFilter, nextAppId?: string) {
    const token = getAuthToken();
    if (!token) return;
    const suffix = nextStatus !== "ALL" ? `?status=${encodeURIComponent(nextStatus)}` : "";
    const [result, reportResult, opsResult] = await Promise.all([
      authorizedRequest<StudioPayload>(`/api/v1/studio/apps${suffix}`, token),
      authorizedRequest<StudioReport>(`/api/v1/studio/apps/report${suffix}`, token),
      authorizedRequest<StudioOpsQueue>(`/api/v1/studio/apps/ops-queue${suffix}`, token)
    ]);
    setData(result);
    setReport(reportResult);
    setOpsQueue(opsResult);
    const selected = nextAppId || activeAppId;
    setActiveAppId(result.items.some((item) => item.id === selected) ? selected : result.items[0]?.id ?? "");
  }

  useEffect(() => {
    void load();
  }, []);

  useEffect(() => {
    const token = getAuthToken();
    if (!token || !activeAppId) {
      setReadiness(null);
      return;
    }

    void authorizedRequest<StudioReadiness>(`/api/v1/studio/apps/${activeAppId}/readiness`, token)
      .then(setReadiness)
      .catch(() => setReadiness(null));
  }, [activeAppId]);

  async function handleCreate(formData: FormData) {
    const token = getAuthToken();
    if (!token) return;
    setMessage("Creating studio app...");
    try {
      await authorizedRequest("/api/v1/studio/apps", token, {
        method: "POST",
        body: JSON.stringify({
          name: String(formData.get("name") ?? "").trim(),
          slug: String(formData.get("slug") ?? "").trim(),
          description: String(formData.get("description") ?? "").trim() || undefined,
          screens: [
            { key: "home", title: "Home", type: "LIST" },
            { key: "details", title: "Details", type: "DETAIL" }
          ],
          dataSources: [{ key: "primary", type: "STEPUP_API" }]
        })
      });
      setMessage("Studio app created.");
      await load();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Unable to create studio app.");
    }
  }

  async function handleUpdateStatus(status: "DRAFT" | "PUBLISHED" | "ARCHIVED") {
    const token = getAuthToken();
    if (!token || !activeApp) return;
    setMessage(`Updating app to ${status.toLowerCase()}...`);
    try {
      await authorizedRequest(`/api/v1/studio/apps/${activeApp.id}`, token, {
        method: "PUT",
        body: JSON.stringify({ status })
      });
      setMessage("Studio app updated.");
      await load(statusFilter, activeApp.id);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Unable to update studio app.");
    }
  }

  async function handleUpdateDetails(formData: FormData) {
    const token = getAuthToken();
    if (!token || !activeApp) return;
    setMessage("Saving app details...");
    try {
      await authorizedRequest(`/api/v1/studio/apps/${activeApp.id}`, token, {
        method: "PATCH",
        body: JSON.stringify({
          name: String(formData.get("name") ?? "").trim(),
          slug: String(formData.get("slug") ?? "").trim(),
          description: String(formData.get("description") ?? "").trim() || null
        })
      });
      setMessage("Studio app details updated.");
      await load(statusFilter, activeApp.id);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Unable to update studio app details.");
    }
  }

  async function handleAddScreen(formData: FormData) {
    const token = getAuthToken();
    if (!token || !activeApp) return;
    setMessage("Adding screen...");
    try {
      await authorizedRequest(`/api/v1/studio/apps/${activeApp.id}/screens`, token, {
        method: "POST",
        body: JSON.stringify({
          key: String(formData.get("key") ?? "").trim(),
          title: String(formData.get("title") ?? "").trim(),
          type: String(formData.get("type") ?? "").trim()
        })
      });
      setMessage("Screen added.");
      await load(statusFilter, activeApp.id);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Unable to add screen.");
    }
  }

  async function handleRemoveScreen(key: string) {
    const token = getAuthToken();
    if (!token || !activeApp) return;
    setMessage("Removing screen...");
    try {
      await authorizedRequest(`/api/v1/studio/apps/${activeApp.id}/screens/${encodeURIComponent(key)}`, token, {
        method: "DELETE"
      });
      setMessage("Screen removed.");
      await load(statusFilter, activeApp.id);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Unable to remove screen.");
    }
  }

  async function handleAddDataSource(formData: FormData) {
    const token = getAuthToken();
    if (!token || !activeApp) return;
    setMessage("Adding data source...");
    try {
      await authorizedRequest(`/api/v1/studio/apps/${activeApp.id}/data-sources`, token, {
        method: "POST",
        body: JSON.stringify({
          key: String(formData.get("key") ?? "").trim(),
          type: String(formData.get("type") ?? "").trim()
        })
      });
      setMessage("Data source added.");
      await load(statusFilter, activeApp.id);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Unable to add data source.");
    }
  }

  async function handleRemoveDataSource(key: string) {
    const token = getAuthToken();
    if (!token || !activeApp) return;
    setMessage("Removing data source...");
    try {
      await authorizedRequest(`/api/v1/studio/apps/${activeApp.id}/data-sources/${encodeURIComponent(key)}`, token, {
        method: "DELETE"
      });
      setMessage("Data source removed.");
      await load(statusFilter, activeApp.id);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Unable to remove data source.");
    }
  }

  async function handleDuplicateApp() {
    const token = getAuthToken();
    if (!token || !activeApp) return;
    setMessage("Duplicating app...");
    try {
      const nextName = `${activeApp.name} Copy`;
      const nextSlug = `${activeApp.slug}-copy-${Date.now().toString().slice(-4)}`;
      const created = await authorizedRequest<StudioApp>(`/api/v1/studio/apps/${activeApp.id}/duplicate`, token, {
        method: "POST",
        body: JSON.stringify({
          name: nextName,
          slug: nextSlug
        })
      });
      setMessage("Studio app duplicated.");
      await load(statusFilter, created.id);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Unable to duplicate studio app.");
    }
  }

  async function handleExport(format: "csv" | "json") {
    const token = getAuthToken();
    if (!token) return;
    setMessage(`Exporting studio ${format.toUpperCase()}...`);
    try {
      const suffix = statusFilter !== "ALL" ? `&status=${encodeURIComponent(statusFilter)}` : "";
      const response = await authorizedRequest<StudioExportResponse>(`/api/v1/studio/apps/export?format=${format}${suffix}`, token);
      const content = format === "json" ? JSON.stringify(response.data, null, 2) : String(response.data ?? "");
      downloadFile(
        `studio-export-${new Date(response.generatedAt).toISOString().slice(0, 10)}.${format}`,
        content,
        format === "json" ? "application/json;charset=utf-8" : "text/csv;charset=utf-8"
      );
      setMessage(`Studio ${format.toUpperCase()} exported.`);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Unable to export studio data.");
    }
  }

  return (
    <SiteFrame>
      <section className="page-hero compact-hero">
        <div className="page-copy">
          <div className="eyebrow">StepUp Studio</div>
          <h1>Create, edit, structure, and publish internal tools with real screen and data-source management.</h1>
          <p>
            Studio now behaves more like a proper internal app builder: app details can be updated,
            screens can be managed, and data sources can be added or removed from one workspace.
          </p>
          <div className="hero-actions">
            <Link className="button button-primary" href="/workspace/tables">Open Tables</Link>
            <Link className="button button-secondary" href="/workspace">Back to workspace</Link>
          </div>
        </div>
      </section>

      <section className="section workspace-grid">
        <article className="panel auth-card">
          <div className="eyebrow">Summary</div>
          <h2>Studio snapshot</h2>
          <div className="workspace-metrics">
            <div><strong>Apps</strong><p>{data?.meta.total ?? 0}</p></div>
            <div><strong>Draft</strong><p>{data?.meta.draft ?? 0}</p></div>
            <div><strong>Published</strong><p>{data?.meta.published ?? 0}</p></div>
            <div><strong>Archived</strong><p>{data?.meta.archived ?? 0}</p></div>
            <div><strong>Screens</strong><p>{data?.meta.totalScreens ?? 0}</p></div>
            <div><strong>Sources</strong><p>{data?.meta.totalDataSources ?? 0}</p></div>
            <div><strong>Avg screens</strong><p>{report?.averages.screensPerApp ?? 0}</p></div>
            <div><strong>Avg sources</strong><p>{report?.averages.dataSourcesPerApp ?? 0}</p></div>
          </div>
          <div className="hero-actions">
            <button className="button button-secondary" type="button" onClick={() => void handleExport("csv")}>Export CSV</button>
            <button className="button button-secondary" type="button" onClick={() => void handleExport("json")}>Export JSON</button>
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
          <div className="eyebrow">New app</div>
          <h2>Create studio app</h2>
          <form className="auth-form workspace-form" action={(fd) => void handleCreate(fd)}>
            <label className="field"><span>Name</span><input name="name" required /></label>
            <label className="field"><span>Slug</span><input name="slug" required /></label>
            <label className="field"><span>Description</span><textarea name="description" rows={3} /></label>
            {message ? <p className="muted">{message}</p> : null}
            <button className="button button-secondary" type="submit">Create app</button>
          </form>
        </article>

        <article className="panel auth-card workspace-wide">
          <div className="eyebrow">Apps</div>
          <h2>Studio app list</h2>
          <div className="workspace-inline-actions">
            <label className="field">
              <span>Status</span>
              <select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}>
                <option value="ALL">All</option>
                <option value="DRAFT">Draft</option>
                <option value="PUBLISHED">Published</option>
                <option value="ARCHIVED">Archived</option>
              </select>
            </label>
            <button className="button button-secondary" type="button" onClick={() => void load(statusFilter)}>
              Apply filter
            </button>
          </div>

          <div className="workspace-list">
            {data?.items.length ? data.items.map((item) => (
              <button
                key={item.id}
                type="button"
                className={`workspace-list-item workspace-list-button${activeApp?.id === item.id ? " is-active" : ""}`}
                onClick={() => setActiveAppId(item.id)}
              >
                <div>
                  <strong>{item.name}</strong>
                  <p>{item.slug} | {(item.screens ?? []).length} screens | {(item.dataSources ?? []).length} sources</p>
                </div>
                <span>{item.status}</span>
              </button>
            )) : <p className="muted">No studio apps yet.</p>}
          </div>

          {activeApp ? (
            <div className="workspace-grid">
              <article className="panel auth-card">
                <div className="eyebrow">Details</div>
                <h2>Edit app</h2>
                {readiness ? (
                  <div className="stack-list">
                    <div className="stack-item">
                      <strong>
                        {readiness.blockers.length > 0
                          ? "Studio app blocked"
                          : readiness.warnings.length > 0
                            ? "Studio app needs review"
                            : "Studio app publish-ready"}
                      </strong>
                      <p>
                        Recommended action: {readiness.recommendedAction.replace(/_/g, " ")} | Screens:{" "}
                        {readiness.metrics.screenCount} | Sources: {readiness.metrics.dataSourceCount}
                      </p>
                      <p>
                        Home screen: {readiness.metrics.hasHomeScreen ? "Yes" : "No"} | Description:{" "}
                        {readiness.metrics.hasDescription ? "Yes" : "No"}
                      </p>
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
                <form className="auth-form workspace-form" action={(fd) => void handleUpdateDetails(fd)}>
                  <label className="field"><span>Name</span><input name="name" defaultValue={activeApp.name} required /></label>
                  <label className="field"><span>Slug</span><input name="slug" defaultValue={activeApp.slug} required /></label>
                  <label className="field"><span>Description</span><textarea name="description" rows={3} defaultValue={activeApp.description ?? ""} /></label>
                  <button className="button button-secondary" type="submit">Save details</button>
                </form>
                <div className="workspace-inline-actions">
                  <button className="button button-secondary" type="button" onClick={() => void handleUpdateStatus("DRAFT")}>Mark draft</button>
                  <button className="button button-secondary" type="button" onClick={() => void handleUpdateStatus("PUBLISHED")}>Publish</button>
                  <button className="button button-secondary" type="button" onClick={() => void handleUpdateStatus("ARCHIVED")}>Archive</button>
                  <button className="button button-secondary" type="button" onClick={() => void handleDuplicateApp()}>Duplicate</button>
                </div>
                <p className="muted">
                  {activeApp.publishedAt
                    ? `Published ${new Date(activeApp.publishedAt).toLocaleString()}`
                    : `Current status: ${activeApp.status}`}
                </p>
              </article>

              <article className="panel auth-card">
                <div className="eyebrow">Screens</div>
                <h2>Manage screens</h2>
                <form className="auth-form workspace-form" action={(fd) => void handleAddScreen(fd)}>
                  <label className="field"><span>Key</span><input name="key" placeholder="dashboard" required /></label>
                  <label className="field"><span>Title</span><input name="title" placeholder="Dashboard" required /></label>
                  <label className="field"><span>Type</span><input name="type" placeholder="LIST" required /></label>
                  <button className="button button-secondary" type="submit">Add screen</button>
                </form>
                <div className="workspace-list">
                  {(activeApp.screens ?? []).map((screen) => (
                    <div key={screen.key} className="workspace-list-item">
                      <div>
                        <strong>{screen.title}</strong>
                        <p>{screen.key}</p>
                      </div>
                      <div className="workspace-inline-actions">
                        <span>{screen.type}</span>
                        <button className="button button-secondary" type="button" onClick={() => void handleRemoveScreen(screen.key)}>
                          Remove
                        </button>
                      </div>
                    </div>
                  ))}
                  {!(activeApp.screens ?? []).length ? <p className="muted">No screens configured.</p> : null}
                </div>
              </article>

              <article className="panel auth-card">
                <div className="eyebrow">Data sources</div>
                <h2>Manage connections</h2>
                <form className="auth-form workspace-form" action={(fd) => void handleAddDataSource(fd)}>
                  <label className="field"><span>Key</span><input name="key" placeholder="crm" required /></label>
                  <label className="field"><span>Type</span><input name="type" placeholder="STEPUP_API" required /></label>
                  <button className="button button-secondary" type="submit">Add source</button>
                </form>
                <div className="workspace-list">
                  {(activeApp.dataSources ?? []).map((source) => (
                    <div key={source.key} className="workspace-list-item">
                      <div>
                        <strong>{source.key}</strong>
                        <p>Connected data source</p>
                      </div>
                      <div className="workspace-inline-actions">
                        <span>{source.type}</span>
                        <button className="button button-secondary" type="button" onClick={() => void handleRemoveDataSource(source.key)}>
                          Remove
                        </button>
                      </div>
                    </div>
                  ))}
                  {!(activeApp.dataSources ?? []).length ? <p className="muted">No data sources configured.</p> : null}
                </div>
              </article>
            </div>
          ) : null}
        </article>

        <article className="panel auth-card workspace-wide">
          <div className="eyebrow">Builder ops</div>
          <h2>Apps that need publish fixes or builder review</h2>
          <div className="workspace-list">
            {opsQueue?.items.length ? (
              opsQueue.items.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  className={`workspace-list-item workspace-list-button${activeApp?.id === item.id ? " is-active" : ""}`}
                  onClick={() => setActiveAppId(item.id)}
                >
                  <div>
                    <strong>{item.name}</strong>
                    <p>
                      {item.priority.toUpperCase()} | {item.status} | {new Date(item.updatedAt).toLocaleString()}
                    </p>
                    <p>{item.reasons[0]}</p>
                  </div>
                  <span>{item.recommendedAction.replace(/_/g, " ")}</span>
                </button>
              ))
            ) : (
              <p className="muted">Studio queue is healthy right now.</p>
            )}
          </div>
        </article>
      </section>
    </SiteFrame>
  );
}
