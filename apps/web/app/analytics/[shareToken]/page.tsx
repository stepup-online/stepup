"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { SiteFrame } from "../../../components/site-frame";
import { apiBase } from "../../../lib/auth/api";

type PublicWidget = {
  id: string;
  type: string;
  title: string;
  refreshRate: number | null;
  data?: {
    metric: string;
    value: number;
    note?: string;
  };
};

type PublicDashboard = {
  id: string;
  name: string;
  description: string | null;
  refreshRate: number;
  widgets: PublicWidget[];
};

export default function PublicAnalyticsDashboardPage({
  params
}: {
  params: Promise<{ shareToken: string }>;
}) {
  const [dashboard, setDashboard] = useState<PublicDashboard | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [shareToken, setShareToken] = useState("");

  useEffect(() => {
    const loadDashboard = async () => {
      try {
        const resolved = await params;
        setShareToken(resolved.shareToken);
        const response = await fetch(`${apiBase}/api/v1/analytics/public/${resolved.shareToken}`);
        const body = await response.json().catch(() => ({}));
        if (!response.ok) {
          throw new Error(body.message ?? "Unable to load public dashboard.");
        }
        setDashboard(body as PublicDashboard);
      } catch (requestError) {
        setError(requestError instanceof Error ? requestError.message : "Unable to load public dashboard.");
      }
    };

    void loadDashboard();
  }, [params]);

  return (
    <SiteFrame>
      <section className="page-hero compact-hero">
        <div className="page-copy">
          <div className="eyebrow">StepUp Analytics</div>
          <h1>{dashboard?.name ?? "Shared analytics dashboard"}</h1>
          <p>
            {dashboard?.description ??
              "This public dashboard shares live tenant-safe metrics from the workspace without exposing admin controls."}
          </p>
          <div className="hero-actions">
            <Link className="button button-primary" href="/">
              StepUp home
            </Link>
            <Link className="button button-secondary" href="/workspace/analytics">
              Open workspace analytics
            </Link>
          </div>
        </div>
      </section>
      <section className="section workspace-grid">
        <article className="panel auth-card workspace-wide">
          <div className="eyebrow">Public dashboard</div>
          <h2>{dashboard?.widgets.length ?? 0} widgets</h2>
          {!dashboard && !error && shareToken ? <p className="muted">Opening shared dashboard {shareToken}...</p> : null}
          {error ? <p className="form-error">{error}</p> : null}
          <div className="workspace-list">
            {dashboard?.widgets.length ? (
              dashboard.widgets.map((widget) => (
                <div className="workspace-list-item" key={widget.id}>
                  <div>
                    <strong>{widget.title}</strong>
                    <p>{widget.type} widget</p>
                    <p>
                      {widget.data?.metric ?? "metric"}: {widget.data?.value ?? 0}
                    </p>
                    {widget.data?.note ? <p>{widget.data.note}</p> : null}
                  </div>
                  <span>{widget.refreshRate ?? dashboard.refreshRate}s</span>
                </div>
              ))
            ) : (
              <p className="muted">{error ? "Unable to render widgets." : "Loading dashboard..."}</p>
            )}
          </div>
        </article>
      </section>
    </SiteFrame>
  );
}
