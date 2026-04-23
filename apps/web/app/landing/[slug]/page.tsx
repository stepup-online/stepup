"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { SiteFrame } from "../../../components/site-frame";
import { apiRequest } from "../../../lib/auth/api";

type PublicLandingBlock = {
  id: string;
  blockKey: string;
  title: string | null;
  sortOrder: number;
  configJson: Record<string, unknown> | null;
};

type PublicLandingPayload = {
  tenant: { id: string; slug: string; name: string };
  landingPage: {
    id: string;
    name: string;
    slug: string;
    goal: string | null;
    audience: string | null;
    headline: string;
    subheadline: string | null;
    ctaLabel: string | null;
    ctaUrl: string | null;
    status: string;
    publishedAt: string | null;
    blocks: PublicLandingBlock[];
  };
  preview: {
    status: string;
    seo: { title: string; description: string | null };
  };
  readiness: { score: number; maxScore: number };
  mode: "preview" | "published";
};

function asStringArray(value: unknown) {
  return Array.isArray(value) ? value.filter((item): item is string => typeof item === "string") : [];
}

export default function PublicLandingPage({ params }: { params: Promise<{ slug: string }> }) {
  const [slug, setSlug] = useState("");
  const [tenant, setTenant] = useState("");
  const [payload, setPayload] = useState<PublicLandingPayload | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    void params.then((resolved) => setSlug(resolved.slug));
  }, [params]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    setTenant(new URLSearchParams(window.location.search).get("tenant")?.trim() ?? "");
  }, []);

  useEffect(() => {
    if (!slug || !tenant) {
      if (slug) {
        setLoading(false);
        setError("A tenant query is required to open this landing page.");
      }
      return;
    }

    setLoading(true);
    setError(null);
    void apiRequest<PublicLandingPayload>(`/api/v1/landing-pages/public/${encodeURIComponent(slug)}?tenant=${encodeURIComponent(tenant)}`)
      .then(setPayload)
      .catch((requestError) => {
        setPayload(null);
        setError(requestError instanceof Error ? requestError.message : "Unable to load landing page.");
      })
      .finally(() => setLoading(false));
  }, [slug, tenant]);

  const orderedBlocks = useMemo(
    () => [...(payload?.landingPage.blocks ?? [])].sort((left, right) => left.sortOrder - right.sortOrder),
    [payload?.landingPage.blocks]
  );

  return (
    <SiteFrame>
      <section className="page-hero compact-hero">
        <div className="page-copy">
          <div className="eyebrow">{payload?.mode === "preview" ? "Landing Preview" : payload?.tenant.name ?? "Landing Page"}</div>
          <h1>{payload?.landingPage.headline ?? "Landing page preview"}</h1>
          <p>{payload?.landingPage.subheadline ?? payload?.preview.seo.description ?? "Loading landing content..."}</p>
          <div className="hero-actions">
            {payload?.landingPage.ctaLabel ? <a className="button button-primary" href={payload.landingPage.ctaUrl ?? "#"}>{payload.landingPage.ctaLabel}</a> : null}
            <Link className="button button-secondary" href="/">StepUp</Link>
          </div>
        </div>
      </section>

      <section className="section workspace-grid">
        <article className="panel auth-card">
          <div className="eyebrow">Status</div>
          <h2>{payload?.mode === "preview" ? "Preview route" : "Published route"}</h2>
          <div className="workspace-metrics">
            <div><strong>Tenant</strong><p>{payload?.tenant.slug ?? "..."}</p></div>
            <div><strong>Status</strong><p>{payload?.landingPage.status ?? "..."}</p></div>
            <div><strong>Readiness</strong><p>{payload?.readiness.score ?? 0}/{payload?.readiness.maxScore ?? 0}</p></div>
          </div>
          {payload?.mode === "preview" ? <p className="muted">This page is publicly viewable for preview but not yet published live.</p> : null}
        </article>

        <article className="panel auth-card workspace-wide">
          <div className="eyebrow">Blocks</div>
          <h2>{payload?.landingPage.name ?? "Landing content"}</h2>
          {orderedBlocks.length ? orderedBlocks.map((block) => {
            const proofPoints = asStringArray(block.configJson?.proofPoints);
            const stats = Array.isArray(block.configJson?.items) ? block.configJson?.items as Array<{ label?: string; value?: string }> : [];
            return (
              <div className="panel auth-card" key={block.id}>
                <div className="eyebrow">{block.blockKey}</div>
                <h2>{block.title ?? block.blockKey}</h2>
                {typeof block.configJson?.headline === "string" ? <p>{block.configJson.headline}</p> : null}
                {typeof block.configJson?.supportingCopy === "string" ? <p>{block.configJson.supportingCopy}</p> : null}
                {proofPoints.length ? <div className="workspace-list">{proofPoints.map((item) => <div className="workspace-list-item" key={item}><div><strong>Proof</strong><p>{item}</p></div><span>Point</span></div>)}</div> : null}
                {stats.length ? <div className="workspace-metrics">{stats.map((item, index) => <div key={`${block.id}-${index}`}><strong>{item.label ?? "Metric"}</strong><p>{item.value ?? "-"}</p></div>)}</div> : null}
                {!proofPoints.length && !stats.length && !block.configJson?.headline ? <pre className="workspace-code-block">{JSON.stringify(block.configJson ?? {}, null, 2)}</pre> : null}
              </div>
            );
          }) : <p className="muted">{loading ? "Loading content..." : error ?? "No blocks configured yet."}</p>}
          {error ? <p className="form-error">{error}</p> : null}
        </article>
      </section>
    </SiteFrame>
  );
}
