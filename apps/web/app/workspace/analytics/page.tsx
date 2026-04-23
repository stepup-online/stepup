"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { SiteFrame } from "../../../components/site-frame";
import { authorizedRequest } from "../../../lib/auth/api";
import { getAuthToken } from "../../../lib/auth/storage";

type Widget = {
  id: string;
  type: string;
  metricKey?: string | null;
  unit?: string | null;
  title: string;
  refreshRate: number | null;
  data?: {
    metric: string;
    value: number;
    note?: string;
    area?: string;
    unit?: string;
    sourceModule?: string;
  };
  preview?: {
    chartType: string;
    metricKey?: string | null;
    sourceModule?: string;
    metricLabel?: string;
    queryConfig?: Record<string, unknown>;
    chartConfig?: Record<string, unknown>;
  };
};

type Dashboard = {
  id: string;
  name: string;
  description: string | null;
  isPublic: boolean;
  shareToken?: string | null;
  refreshRate: number;
  widgets: Widget[];
};

type AnalyticsSemanticLayer = {
  metrics: Array<{
    key: string;
    label: string;
    area: string;
    sourceModule: string;
    unit: string;
    defaultWidgetType: string;
    value: number;
    note: string;
  }>;
  areas: string[];
  modules: string[];
};

type AnalyticsEmbedManifest = {
  dashboardId: string;
  name: string;
  shareToken: string | null;
  iframePath: string | null;
  iframeSnippet: string | null;
};

type AnalyticsSummary = {
  totalDashboards: number;
  totalWidgets: number;
  dataSources: Array<{ name: string; records: number }>;
  aiInsight: string;
};

type AnalyticsActionBoard = {
  total: number;
  critical: number;
  high: number;
  medium: number;
  items: Array<{
    id: string;
    area: string;
    priority: "CRITICAL" | "HIGH" | "MEDIUM";
    metric: number;
    detail: string;
    href: string;
  }>;
};

type AnalyticsAnswer = {
  question: string;
  answer: string;
  insights: Array<{ metric: string; value: number; detail: string }>;
  suggestedMetrics?: string[];
};

type AnalyticsExportResponse = {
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

export default function WorkspaceAnalyticsPage() {
  const [dashboards, setDashboards] = useState<Dashboard[]>([]);
  const [summary, setSummary] = useState<AnalyticsSummary | null>(null);
  const [actionBoard, setActionBoard] = useState<AnalyticsActionBoard | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeDashboardId, setActiveDashboardId] = useState("");
  const [answer, setAnswer] = useState<AnalyticsAnswer | null>(null);
  const [semanticLayer, setSemanticLayer] = useState<AnalyticsSemanticLayer | null>(null);
  const [embedManifest, setEmbedManifest] = useState<AnalyticsEmbedManifest | null>(null);

  const activeDashboard =
    dashboards.find((dashboard) => dashboard.id === activeDashboardId) ?? dashboards[0] ?? null;

  async function loadAnalytics() {
    const token = getAuthToken();
    if (!token) {
      setError("Sign in first to open StepUp Analytics.");
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const [dashboardResult, summaryResult, actionBoardResult, semanticLayerResult] = await Promise.all([
        authorizedRequest<Dashboard[]>("/api/v1/analytics/dashboards", token),
        authorizedRequest<AnalyticsSummary>("/api/v1/analytics/summary", token),
        authorizedRequest<AnalyticsActionBoard>("/api/v1/analytics/action-board", token),
        authorizedRequest<AnalyticsSemanticLayer>("/api/v1/analytics/semantic-layer", token)
      ]);
      setDashboards(dashboardResult);
      setSummary(summaryResult);
      setActionBoard(actionBoardResult);
      setSemanticLayer(semanticLayerResult);
      if (!activeDashboardId && dashboardResult[0]?.id) {
        setActiveDashboardId(dashboardResult[0].id);
      }
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Unable to load analytics.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadAnalytics();
  }, []);

  useEffect(() => {
    const token = getAuthToken();
    if (!token || !activeDashboard?.id || !activeDashboard.isPublic) {
      setEmbedManifest(null);
      return;
    }

    void authorizedRequest<AnalyticsEmbedManifest>(`/api/v1/analytics/dashboards/${activeDashboard.id}/embed`, token)
      .then(setEmbedManifest)
      .catch(() => setEmbedManifest(null));
  }, [activeDashboard?.id, activeDashboard?.isPublic]);

  async function handleCreateDashboard(formData: FormData) {
    const token = getAuthToken();
    if (!token) return;

    setMessage("Creating dashboard...");

    try {
      await authorizedRequest("/api/v1/analytics/dashboards", token, {
        method: "POST",
        body: JSON.stringify({
          name: String(formData.get("name") ?? "").trim(),
          description: String(formData.get("description") ?? "").trim() || undefined,
          isPublic: String(formData.get("isPublic") ?? "") === "on",
          refreshRate: Number(formData.get("refreshRate") ?? 300),
          filters: [],
          layout: []
        })
      });
      setMessage("Dashboard created.");
      await loadAnalytics();
    } catch (requestError) {
      setMessage(requestError instanceof Error ? requestError.message : "Unable to create dashboard.");
    }
  }

  async function handleCreateWidget(formData: FormData) {
    const token = getAuthToken();
    if (!token || !activeDashboard) return;

    setMessage("Adding widget...");

    try {
          await authorizedRequest("/api/v1/analytics/widgets", token, {
        method: "POST",
        body: JSON.stringify({
          dashboardId: activeDashboard.id,
          type: String(formData.get("type") ?? "").trim(),
          title: String(formData.get("title") ?? "").trim(),
          metricKey: String(formData.get("metricKey") ?? "").trim() || undefined,
          unit: String(formData.get("unit") ?? "").trim() || undefined,
          queryConfig: {
            source: String(formData.get("source") ?? "stepup"),
            semanticMetric: String(formData.get("metricKey") ?? "").trim() || undefined
          },
          chartConfig: {
            palette: "stepup-earth",
            variant: String(formData.get("variant") ?? "default")
          },
          position: {},
          refreshRate: Number(formData.get("refreshRate") ?? 300)
        })
      });
      setMessage("Widget added.");
      await loadAnalytics();
    } catch (requestError) {
      setMessage(requestError instanceof Error ? requestError.message : "Unable to add widget.");
    }
  }

  async function copyShareLink() {
    if (!activeDashboard?.isPublic || !activeDashboard.shareToken || typeof window === "undefined") {
      return;
    }

    const shareUrl = `${window.location.origin}/analytics/${activeDashboard.shareToken}`;
    await navigator.clipboard.writeText(shareUrl);
    setMessage("Public dashboard link copied.");
  }

  async function copyEmbedSnippet() {
    if (!embedManifest?.iframeSnippet) {
      return;
    }
    await navigator.clipboard.writeText(embedManifest.iframeSnippet);
    setMessage("Embed snippet copied.");
  }

  async function handleUpdateDashboard(formData: FormData) {
    const token = getAuthToken();
    if (!token || !activeDashboard) return;

    setMessage("Updating dashboard...");

    try {
      await authorizedRequest(`/api/v1/analytics/dashboards/${activeDashboard.id}`, token, {
        method: "PATCH",
        body: JSON.stringify({
          name: String(formData.get("name") ?? "").trim(),
          description: String(formData.get("description") ?? "").trim() || undefined,
          isPublic: String(formData.get("isPublic") ?? "") === "on",
          refreshRate: Number(formData.get("refreshRate") ?? 300),
          filters: [],
          layout: []
        })
      });
      setMessage("Dashboard updated.");
      await loadAnalytics();
    } catch (requestError) {
      setMessage(requestError instanceof Error ? requestError.message : "Unable to update dashboard.");
    }
  }

  async function handleAskAnalytics(formData: FormData) {
    const token = getAuthToken();
    if (!token) return;

    setMessage("Asking StepUp Analytics...");

    try {
      const result = await authorizedRequest<AnalyticsAnswer>("/api/v1/analytics/ask", token, {
        method: "POST",
        body: JSON.stringify({
          question: String(formData.get("question") ?? "").trim()
        })
      });
      setAnswer(result);
      setMessage("Analytics answer ready.");
    } catch (requestError) {
      setMessage(requestError instanceof Error ? requestError.message : "Unable to answer analytics question.");
    }
  }

  async function handleExportAnalytics(format: "json" | "csv") {
    const token = getAuthToken();
    if (!token) return;
    setMessage(`Exporting analytics ${format.toUpperCase()}...`);
    try {
      const response = await authorizedRequest<AnalyticsExportResponse>(`/api/v1/analytics/export?format=${format}`, token);
      const content = format === "json" ? JSON.stringify(response.data, null, 2) : String(response.data ?? "");
      downloadFile(
        `analytics-export-${new Date(response.generatedAt).toISOString().slice(0, 10)}.${format}`,
        content,
        format === "json" ? "application/json;charset=utf-8" : "text/csv;charset=utf-8"
      );
      setMessage(`Analytics ${format.toUpperCase()} exported.`);
    } catch (requestError) {
      setMessage(requestError instanceof Error ? requestError.message : "Unable to export analytics.");
    }
  }

  return (
    <SiteFrame>
      <section className="page-hero compact-hero">
        <div className="page-copy">
          <div className="eyebrow">StepUp Analytics</div>
          <h1>Build dashboards and embed tenant-wide operational insight.</h1>
          <p>
            This first Analytics slice creates dashboards, attaches widgets, and surfaces a simple
            AI insight based on live tenant activity across Books, Desk, and Automate.
          </p>
          <div className="hero-actions">
            <Link className="button button-primary" href="/workspace/reports">
              Open Reports
            </Link>
            <Link className="button button-secondary" href="/workspace">
              Back to workspace
            </Link>
          </div>
        </div>
        <div className="page-visual page-image-card">
          <Image src="/assets/generated/Luxury_enterprise_analytics_dashboard_with_charts__981903ec4f.jpeg" alt="StepUp Analytics" width={960} height={720} />
        </div>
      </section>

      <section className="section workspace-grid">
        <article className="panel auth-card">
          <div className="eyebrow">Summary</div>
          <h2>Analytics snapshot</h2>
          <div className="workspace-metrics">
            <div><strong>Dashboards</strong><p>{summary?.totalDashboards ?? 0}</p></div>
            <div><strong>Widgets</strong><p>{summary?.totalWidgets ?? 0}</p></div>
          </div>
          <div className="hero-actions">
            <button className="button button-secondary" type="button" onClick={() => void handleExportAnalytics("json")}>Export JSON</button>
            <button className="button button-secondary" type="button" onClick={() => void handleExportAnalytics("csv")}>Export CSV</button>
          </div>
          <div className="workspace-list">
            {(summary?.dataSources ?? []).map((source) => (
              <div className="workspace-list-item" key={source.name}>
                <div>
                  <strong>{source.name}</strong>
                  <p>Records available for analysis</p>
                </div>
                <span>{source.records}</span>
              </div>
            ))}
          </div>
          {summary?.aiInsight ? <div className="stack-item"><strong>ATMA insight</strong><p>{summary.aiInsight}</p></div> : null}
          {semanticLayer ? (
            <div className="stack-item">
              <strong>Semantic layer</strong>
              <p>{semanticLayer.metrics.length} metrics across {semanticLayer.modules.length} source modules.</p>
            </div>
          ) : null}
        </article>

        <article className="panel auth-card">
          <div className="eyebrow">Action board</div>
          <h2>Cross-app priorities</h2>
          <div className="workspace-metrics">
            <div><strong>Total</strong><p>{actionBoard?.total ?? 0}</p></div>
            <div><strong>Critical</strong><p>{actionBoard?.critical ?? 0}</p></div>
            <div><strong>High</strong><p>{actionBoard?.high ?? 0}</p></div>
            <div><strong>Medium</strong><p>{actionBoard?.medium ?? 0}</p></div>
          </div>
          <div className="workspace-list">
            {actionBoard?.items.length ? actionBoard.items.map((item) => (
              <div className="workspace-list-item" key={item.id}>
                <div>
                  <strong>{item.area}</strong>
                  <p>{item.detail}</p>
                </div>
                <div className="hero-actions">
                  <span>{item.priority}</span>
                  <span>{item.metric}</span>
                  <Link className="button button-secondary" href={item.href}>
                    Open
                  </Link>
                </div>
              </div>
            )) : <p className="muted">No cross-app priority items right now.</p>}
          </div>
        </article>

        <article className="panel auth-card">
          <div className="eyebrow">Dashboard setup</div>
          <h2>Create dashboard</h2>
          <form className="auth-form workspace-form" action={(fd) => void handleCreateDashboard(fd)}>
            <label className="field"><span>Name</span><input name="name" placeholder="Operations pulse" required /></label>
            <label className="field"><span>Description</span><textarea name="description" rows={3} placeholder="Track tickets, finance, and automation in one view." /></label>
            <label className="field"><span>Refresh rate</span><input name="refreshRate" type="number" defaultValue={300} /></label>
            <label className="checkbox-row"><input type="checkbox" name="isPublic" /> Public share link</label>
            {message ? <p className="muted">{message}</p> : null}
            <button className="button button-secondary" type="submit">Create dashboard</button>
          </form>
        </article>

        <article className="panel auth-card">
          <div className="eyebrow">Ask your data</div>
          <h2>Quick analytics copilot</h2>
          <form className="auth-form workspace-form" action={(fd) => void handleAskAnalytics(fd)}>
            <label className="field">
              <span>Question</span>
              <textarea
                name="question"
                rows={4}
                placeholder="How much cash position do we have and how many open tickets are waiting?"
                required
              />
            </label>
            <button className="button button-secondary" type="submit">Ask analytics</button>
          </form>
          {answer ? (
            <div className="workspace-list" style={{ marginTop: "1rem" }}>
              <div className="workspace-list-item">
                <div>
                  <strong>{answer.question}</strong>
                  <p>{answer.answer}</p>
                </div>
              </div>
              {answer.insights.map((insight) => (
                <div className="workspace-list-item" key={insight.metric}>
                  <div>
                    <strong>{insight.metric}</strong>
                    <p>{insight.detail}</p>
                  </div>
                  <span>{insight.value}</span>
                </div>
              ))}
              {answer.suggestedMetrics?.length ? (
                <div className="workspace-list-item">
                  <div>
                    <strong>Suggested metrics</strong>
                    <p>{answer.suggestedMetrics.join(", ")}</p>
                  </div>
                </div>
              ) : null}
            </div>
          ) : null}
        </article>

        <article className="panel auth-card">
          <div className="eyebrow">Metric catalog</div>
          <h2>Shared semantic metrics</h2>
          <div className="workspace-list">
            {semanticLayer?.metrics.length ? semanticLayer.metrics.map((metric) => (
              <div className="workspace-list-item" key={metric.key}>
                <div>
                  <strong>{metric.label}</strong>
                  <p>{metric.area} | {metric.sourceModule} | {metric.defaultWidgetType}</p>
                  <p>{metric.note}</p>
                </div>
                <span>{metric.value}</span>
              </div>
            )) : <p className="muted">No semantic metrics available yet.</p>}
          </div>
        </article>

        <article className="panel auth-card workspace-wide">
          <div className="eyebrow">Dashboards</div>
          <h2>{activeDashboard?.name ?? "Choose a dashboard"}</h2>
          <div className="workspace-list">
            {dashboards.length ? dashboards.map((dashboard) => (
              <button
                key={dashboard.id}
                type="button"
                className={`workspace-list-item workspace-list-button${activeDashboard?.id === dashboard.id ? " is-active" : ""}`}
                onClick={() => setActiveDashboardId(dashboard.id)}
              >
                <div>
                  <strong>{dashboard.name}</strong>
                  <p>{dashboard.description ?? "No description"}</p>
                </div>
                <span>{dashboard.widgets.length} widgets</span>
              </button>
            )) : <p className="muted">{loading ? "Loading dashboards..." : "No dashboards yet."}</p>}
          </div>
          {activeDashboard ? (
            <>
              <form key={`dashboard-${activeDashboard.id}`} className="auth-form workspace-form" action={(fd) => void handleUpdateDashboard(fd)}>
                <label className="field"><span>Name</span><input name="name" defaultValue={activeDashboard.name} required /></label>
                <label className="field"><span>Description</span><textarea name="description" rows={3} defaultValue={activeDashboard.description ?? ""} /></label>
                <label className="field"><span>Refresh rate</span><input name="refreshRate" type="number" defaultValue={activeDashboard.refreshRate} /></label>
                <label className="checkbox-row"><input type="checkbox" name="isPublic" defaultChecked={activeDashboard.isPublic} /> Public share link</label>
                <button className="button button-secondary" type="submit">Save dashboard</button>
              </form>
              <form className="auth-form workspace-form" action={(fd) => void handleCreateWidget(fd)}>
                <label className="field"><span>Widget title</span><input name="title" placeholder="Open tickets by inbox" required /></label>
                <label className="field">
                  <span>Widget type</span>
                  <select name="type" defaultValue="KPI">
                    <option value="KPI">KPI</option>
                    <option value="BAR">Bar</option>
                    <option value="LINE">Line</option>
                    <option value="TABLE">Table</option>
                  </select>
                </label>
                <label className="field">
                  <span>Metric</span>
                  <select name="metricKey" defaultValue="desk_open">
                    {(semanticLayer?.metrics ?? []).map((metric) => (
                      <option key={metric.key} value={metric.key}>{metric.label}</option>
                    ))}
                  </select>
                </label>
                <label className="field"><span>Unit</span><input name="unit" placeholder="count" defaultValue="count" /></label>
                <label className="field"><span>Source</span><input name="source" placeholder="desk" defaultValue="desk" /></label>
                <label className="field"><span>Variant</span><input name="variant" placeholder="default" defaultValue="default" /></label>
                <label className="field"><span>Refresh rate</span><input name="refreshRate" type="number" defaultValue={300} /></label>
                <button className="button button-primary" type="submit">Add widget</button>
              </form>
              {activeDashboard.isPublic && activeDashboard.shareToken ? (
                <div className="stack-item">
                  <strong>Public share link</strong>
                  <p>/analytics/{activeDashboard.shareToken}</p>
                  <div className="hero-actions">
                    <button className="button button-secondary" type="button" onClick={() => void copyShareLink()}>
                      Copy share link
                    </button>
                    <Link className="button button-secondary" href={`/analytics/${activeDashboard.shareToken}`} target="_blank">
                      Open public view
                    </Link>
                    <button className="button button-secondary" type="button" onClick={() => void copyEmbedSnippet()}>
                      Copy embed
                    </button>
                  </div>
                  {embedManifest?.iframeSnippet ? <p className="muted">{embedManifest.iframeSnippet}</p> : null}
                </div>
              ) : null}
              <div className="workspace-list">
                {activeDashboard.widgets.length ? activeDashboard.widgets.map((widget) => (
                  <div className="workspace-list-item" key={widget.id}>
                    <div>
                      <strong>{widget.title}</strong>
                      <p>{widget.type} widget | {widget.preview?.sourceModule ?? "analytics"} | {widget.metricKey ?? "analytics_dashboards"}</p>
                      <p>
                        {widget.data?.metric ?? "metric"}: {widget.data?.value ?? 0}
                      </p>
                      {widget.data?.note ? <p>{widget.data.note}</p> : null}
                      {widget.preview?.chartConfig ? <p>Variant: {String((widget.preview.chartConfig as Record<string, unknown>).variant ?? "default")}</p> : null}
                    </div>
                    <span>{widget.refreshRate ?? activeDashboard.refreshRate}s</span>
                  </div>
                )) : <p className="muted">No widgets yet.</p>}
              </div>
            </>
          ) : null}
          {error ? <p className="form-error">{error}</p> : null}
        </article>
      </section>
    </SiteFrame>
  );
}
