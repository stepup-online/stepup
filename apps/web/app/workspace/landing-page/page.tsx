"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { SiteFrame } from "../../../components/site-frame";
import { authorizedRequest } from "../../../lib/auth/api";
import { getAuthToken } from "../../../lib/auth/storage";

type LandingPageBlock = {
  id: string;
  blockKey: string;
  title: string | null;
  sortOrder: number;
  configJson?: Record<string, unknown> | null;
};

type LandingPageRecord = {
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
  blocks: LandingPageBlock[];
};

type LandingPageSummary = {
  totalPages: number;
  draftPages: number;
  previewPages: number;
  publishedPages: number;
  totalBlocks: number;
};

type LandingPagePreview = {
  tenant: {
    id: string;
    slug: string;
    name: string;
  };
  preview: {
    status: string;
    isPubliclyViewable: boolean;
    previewPath: string;
    publishedPath: string | null;
    publishedAt: string | null;
    seo: {
      title: string;
      description: string | null;
      titleLength: number;
      descriptionLength: number;
    };
  };
  readiness: {
    score: number;
    maxScore: number;
    missing: string[];
  };
  conversion: {
    blockCount: number;
    strengths: string[];
    recommendations: string[];
    recommendedNextBlock: string;
  };
};

type LandingPagesExportResponse = {
  format: "json" | "csv";
  generatedAt: string;
  data: string | Record<string, unknown>;
};

const landingPageStatuses = ["DRAFT", "PREVIEW", "PUBLISHED", "ARCHIVED"] as const;

function downloadFile(filename: string, content: string, type: string) {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

export default function WorkspaceLandingPage() {
  const [landingPages, setLandingPages] = useState<LandingPageRecord[]>([]);
  const [summary, setSummary] = useState<LandingPageSummary | null>(null);
  const [activeLandingPageId, setActiveLandingPageId] = useState("");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState<string | null>(null);
  const [preview, setPreview] = useState<LandingPagePreview | null>(null);

  const activeLandingPage = useMemo(
    () => landingPages.find((item) => item.id === activeLandingPageId) ?? landingPages[0] ?? null,
    [activeLandingPageId, landingPages]
  );

  async function loadLandingPages(nextSearch = search, nextStatus = statusFilter) {
    const token = getAuthToken();
    if (!token) return;

    setLoading(true);

    const params = new URLSearchParams();
    if (nextSearch.trim()) params.set("q", nextSearch.trim());
    if (nextStatus) params.set("status", nextStatus);

    const path = params.toString() ? `/api/v1/landing-pages?${params.toString()}` : "/api/v1/landing-pages";

    try {
      const [pageResult, summaryResult] = await Promise.all([
        authorizedRequest<LandingPageRecord[]>(path, token),
        authorizedRequest<LandingPageSummary>("/api/v1/landing-pages/summary", token)
      ]);
      setLandingPages(pageResult);
      setSummary(summaryResult);
      setActiveLandingPageId((current) =>
        pageResult.some((page) => page.id === current) ? current : pageResult[0]?.id ?? ""
      );
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Unable to load landing pages.");
    } finally {
      setLoading(false);
    }
  }

  async function loadPreview(landingPageId: string) {
    const token = getAuthToken();
    if (!token || !landingPageId) {
      setPreview(null);
      return;
    }

    try {
      const result = await authorizedRequest<LandingPagePreview>(`/api/v1/landing-pages/${landingPageId}/preview`, token);
      setPreview(result);
    } catch {
      setPreview(null);
    }
  }

  useEffect(() => {
    void loadLandingPages();
  }, []);

  useEffect(() => {
    if (activeLandingPage?.id) {
      void loadPreview(activeLandingPage.id);
      return;
    }
    setPreview(null);
  }, [activeLandingPage?.id]);

  async function handleCreateLandingPage(formData: FormData) {
    const token = getAuthToken();
    if (!token) return;

    setMessage("Creating landing page...");

    try {
      await authorizedRequest("/api/v1/landing-pages", token, {
        method: "POST",
        body: JSON.stringify({
          name: String(formData.get("name") ?? "").trim(),
          slug: String(formData.get("slug") ?? "").trim(),
          goal: String(formData.get("goal") ?? "").trim() || undefined,
          audience: String(formData.get("audience") ?? "").trim() || undefined,
          headline: String(formData.get("headline") ?? "").trim(),
          subheadline: String(formData.get("subheadline") ?? "").trim() || undefined,
          ctaLabel: String(formData.get("ctaLabel") ?? "").trim() || undefined,
          ctaUrl: String(formData.get("ctaUrl") ?? "").trim() || undefined,
          status: String(formData.get("status") ?? "DRAFT")
        })
      });
      setMessage("Landing page created.");
      await loadLandingPages();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Unable to create landing page.");
    }
  }

  async function handlePublish() {
    const token = getAuthToken();
    if (!token || !activeLandingPage) return;

    setMessage("Publishing landing page...");

    try {
      await authorizedRequest(`/api/v1/landing-pages/${activeLandingPage.id}/publish`, token, {
        method: "POST"
      });
      setMessage("Landing page published.");
      await loadLandingPages();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Unable to publish landing page.");
    }
  }

  async function handleUpdateLandingPage(formData: FormData) {
    const token = getAuthToken();
    if (!token || !activeLandingPage) return;

    setMessage("Saving landing page...");

    try {
      await authorizedRequest(`/api/v1/landing-pages/${activeLandingPage.id}`, token, {
        method: "PATCH",
        body: JSON.stringify({
          name: String(formData.get("name") ?? "").trim(),
          slug: String(formData.get("slug") ?? "").trim(),
          goal: String(formData.get("goal") ?? "").trim() || undefined,
          audience: String(formData.get("audience") ?? "").trim() || undefined,
          headline: String(formData.get("headline") ?? "").trim(),
          subheadline: String(formData.get("subheadline") ?? "").trim() || undefined,
          ctaLabel: String(formData.get("ctaLabel") ?? "").trim() || undefined,
          ctaUrl: String(formData.get("ctaUrl") ?? "").trim() || undefined,
          status: String(formData.get("status") ?? activeLandingPage.status)
        })
      });
      setMessage("Landing page updated.");
      await loadLandingPages(search, statusFilter);
      await loadPreview(activeLandingPage.id);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Unable to update landing page.");
    }
  }

  async function handleCreateBlock(formData: FormData) {
    const token = getAuthToken();
    if (!token || !activeLandingPage) return;

    setMessage("Adding landing block...");

    try {
      const rawConfig = String(formData.get("configJson") ?? "").trim();
      await authorizedRequest(`/api/v1/landing-pages/${activeLandingPage.id}/blocks`, token, {
        method: "POST",
        body: JSON.stringify({
          blockKey: String(formData.get("blockKey") ?? "").trim(),
          title: String(formData.get("title") ?? "").trim() || undefined,
          sortOrder: Number(formData.get("sortOrder") ?? activeLandingPage.blocks.length),
          configJson: rawConfig ? JSON.parse(rawConfig) : undefined
        })
      });
      setMessage("Landing block added.");
      await loadLandingPages(search, statusFilter);
      await loadPreview(activeLandingPage.id);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Unable to add landing block.");
    }
  }

  async function copyText(value: string, label: string) {
    if (typeof window === "undefined") return;
    try {
      await window.navigator.clipboard.writeText(value);
      setMessage(`${label} copied.`);
    } catch {
      setMessage(`Unable to copy ${label.toLowerCase()}.`);
    }
  }

  async function handleExport(format: "json" | "csv") {
    const token = getAuthToken();
    if (!token) return;

    setMessage(`Exporting landing pages ${format.toUpperCase()}...`);

    try {
      const response = await authorizedRequest<LandingPagesExportResponse>(
        `/api/v1/landing-pages/export?format=${format}`,
        token
      );
      const content = format === "json" ? JSON.stringify(response.data, null, 2) : String(response.data ?? "");
      downloadFile(
        `landing-pages-export-${new Date(response.generatedAt).toISOString().slice(0, 10)}.${format}`,
        content,
        format === "json" ? "application/json;charset=utf-8" : "text/csv;charset=utf-8"
      );
      setMessage(`Landing pages ${format.toUpperCase()} exported.`);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Unable to export landing pages.");
    }
  }

  return (
    <SiteFrame>
      <section className="page-hero compact-hero">
        <div className="page-copy">
          <div className="eyebrow">StepUp Landing Page</div>
          <h1>Shape conversion-first pages with a real preview and publish lane.</h1>
          <p>
            Marketing can now manage draft through publish workflows for landing pages from a single
            workspace surface while keeping headline, CTA, and conversion structure visible.
          </p>
          <div className="hero-actions">
            <Link className="button button-primary" href="/workspace/page-sense">Open Page Sense</Link>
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
          <h2>New landing page</h2>
          <form className="auth-form workspace-form" action={(fd) => void handleCreateLandingPage(fd)}>
            <label className="field"><span>Name</span><input name="name" placeholder="StepUp Launch Page" required /></label>
            <label className="field"><span>Slug</span><input name="slug" placeholder="stepup-launch" required /></label>
            <label className="field"><span>Goal</span><input name="goal" placeholder="Drive demo requests" /></label>
            <label className="field"><span>Audience</span><input name="audience" placeholder="Founders and ops leaders" /></label>
            <label className="field"><span>Headline</span><input name="headline" placeholder="Launch faster with StepUp" required /></label>
            <label className="field"><span>Subheadline</span><textarea name="subheadline" rows={3} placeholder="Explain the value in one short paragraph." /></label>
            <label className="field"><span>CTA label</span><input name="ctaLabel" placeholder="Book a demo" /></label>
            <label className="field"><span>CTA URL</span><input name="ctaUrl" placeholder="/book-a-demo" /></label>
            <label className="field">
              <span>Status</span>
              <select name="status" defaultValue="DRAFT">
                {landingPageStatuses.map((status) => <option key={status} value={status}>{status}</option>)}
              </select>
            </label>
            {message ? <p className="muted">{message}</p> : null}
            <button className="button button-secondary" type="submit">Create landing page</button>
          </form>
        </article>

        <article className="panel auth-card">
          <div className="eyebrow">Summary</div>
          <h2>Drafts and previews</h2>
          <div className="workspace-metrics">
            <div><strong>Pages</strong><p>{summary?.totalPages ?? 0}</p></div>
            <div><strong>Draft</strong><p>{summary?.draftPages ?? 0}</p></div>
            <div><strong>Preview</strong><p>{summary?.previewPages ?? 0}</p></div>
            <div><strong>Published</strong><p>{summary?.publishedPages ?? 0}</p></div>
            <div><strong>Blocks</strong><p>{summary?.totalBlocks ?? 0}</p></div>
          </div>
        </article>

        <article className="panel auth-card">
          <div className="eyebrow">Landing pages</div>
          <h2>Workspace list</h2>
          <form
            className="auth-form workspace-form"
            action={(formData) => {
              const nextSearch = String(formData.get("q") ?? "").trim();
              const nextStatus = String(formData.get("status") ?? "");
              setSearch(nextSearch);
              setStatusFilter(nextStatus);
              void loadLandingPages(nextSearch, nextStatus);
            }}
          >
            <label className="field"><span>Search</span><input name="q" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="launch, demo, ops..." /></label>
            <label className="field">
              <span>Status</span>
              <select name="status" value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}>
                <option value="">All statuses</option>
                {landingPageStatuses.map((status) => <option key={status} value={status}>{status}</option>)}
              </select>
            </label>
            <button className="button button-secondary" type="submit" disabled={loading}>Apply filters</button>
          </form>
          <div className="workspace-list">
            {landingPages.length ? landingPages.map((landingPage) => (
              <button
                key={landingPage.id}
                type="button"
                className={`workspace-list-item workspace-list-button${activeLandingPage?.id === landingPage.id ? " is-active" : ""}`}
                onClick={() => setActiveLandingPageId(landingPage.id)}
              >
                <div>
                  <strong>{landingPage.name}</strong>
                  <p>{landingPage.slug}</p>
                  <p>{landingPage.goal ?? "No goal yet"} | {landingPage.blocks.length} blocks</p>
                </div>
                <span>{landingPage.status}</span>
              </button>
            )) : <p className="muted">{loading ? "Loading landing pages..." : "No landing pages yet."}</p>}
          </div>
        </article>

        <article className="panel auth-card workspace-wide">
          <div className="eyebrow">Landing detail</div>
          <h2>{activeLandingPage?.name ?? "Choose a landing page"}</h2>
          {activeLandingPage ? (
            <>
              <div className="workspace-metrics">
                <div><strong>Slug</strong><p>{activeLandingPage.slug}</p></div>
                <div><strong>Status</strong><p>{activeLandingPage.status}</p></div>
                <div><strong>Blocks</strong><p>{activeLandingPage.blocks.length}</p></div>
                <div><strong>Published</strong><p>{activeLandingPage.publishedAt ? new Date(activeLandingPage.publishedAt).toLocaleString() : "Not published"}</p></div>
              </div>
              <div className="stack-list">
                <div className="stack-item"><strong>Headline</strong><p>{activeLandingPage.headline}</p></div>
                <div className="stack-item"><strong>Subheadline</strong><p>{activeLandingPage.subheadline ?? "No subheadline yet."}</p></div>
                <div className="stack-item"><strong>Audience</strong><p>{activeLandingPage.audience ?? "No audience set"}</p></div>
                <div className="stack-item"><strong>CTA</strong><p>{activeLandingPage.ctaLabel ?? "No CTA label"} {activeLandingPage.ctaUrl ? `| ${activeLandingPage.ctaUrl}` : ""}</p></div>
              </div>
              <form className="auth-form workspace-form" action={(fd) => void handleUpdateLandingPage(fd)}>
                <label className="field"><span>Name</span><input name="name" defaultValue={activeLandingPage.name} required /></label>
                <label className="field"><span>Slug</span><input name="slug" defaultValue={activeLandingPage.slug} required /></label>
                <label className="field"><span>Goal</span><input name="goal" defaultValue={activeLandingPage.goal ?? ""} /></label>
                <label className="field"><span>Audience</span><input name="audience" defaultValue={activeLandingPage.audience ?? ""} /></label>
                <label className="field"><span>Headline</span><input name="headline" defaultValue={activeLandingPage.headline} required /></label>
                <label className="field"><span>Subheadline</span><textarea name="subheadline" rows={3} defaultValue={activeLandingPage.subheadline ?? ""} /></label>
                <label className="field"><span>CTA label</span><input name="ctaLabel" defaultValue={activeLandingPage.ctaLabel ?? ""} /></label>
                <label className="field"><span>CTA URL</span><input name="ctaUrl" defaultValue={activeLandingPage.ctaUrl ?? ""} /></label>
                <label className="field">
                  <span>Status</span>
                  <select name="status" defaultValue={activeLandingPage.status}>
                    {landingPageStatuses.map((status) => <option key={status} value={status}>{status}</option>)}
                  </select>
                </label>
                <button className="button button-secondary" type="submit">Save landing page</button>
              </form>
              {preview ? (
                <div className="panel auth-card">
                  <div className="eyebrow">Preview</div>
                  <h2>Readiness and publish lane</h2>
                  <div className="workspace-metrics">
                    <div><strong>Readiness</strong><p>{preview.readiness.score}/{preview.readiness.maxScore}</p></div>
                    <div><strong>SEO title</strong><p>{preview.preview.seo.titleLength}</p></div>
                    <div><strong>SEO desc</strong><p>{preview.preview.seo.descriptionLength}</p></div>
                    <div><strong>Next block</strong><p>{preview.conversion.recommendedNextBlock}</p></div>
                  </div>
                  <div className="hero-actions">
                    <button className="button button-secondary" type="button" onClick={() => void copyText(preview.preview.previewPath, "Preview path")}>
                      Copy preview path
                    </button>
                    {preview.preview.publishedPath ? (
                      <button className="button button-secondary" type="button" onClick={() => void copyText(preview.preview.publishedPath ?? "", "Published path")}>
                        Copy published path
                      </button>
                    ) : null}
                  </div>
                  <div className="workspace-list">
                    {preview.readiness.missing.length ? preview.readiness.missing.map((item) => (
                      <div className="workspace-list-item" key={item}>
                        <div><strong>Missing</strong><p>{item}</p></div>
                        <span>Fix</span>
                      </div>
                    )) : <p className="muted">Readiness checks are looking good.</p>}
                    {preview.conversion.strengths.map((item) => (
                      <div className="workspace-list-item" key={item}>
                        <div><strong>Strength</strong><p>{item}</p></div>
                        <span>Keep</span>
                      </div>
                    ))}
                    {preview.conversion.recommendations.map((item) => (
                      <div className="workspace-list-item" key={item}>
                        <div><strong>Recommendation</strong><p>{item}</p></div>
                        <span>Next</span>
                      </div>
                    ))}
                  </div>
                </div>
              ) : null}
              <div className="hero-actions">
                <button className="button button-primary" type="button" onClick={() => void handlePublish()}>Publish landing page</button>
              </div>
              <form className="auth-form workspace-form" action={(fd) => void handleCreateBlock(fd)}>
                <label className="field"><span>Block key</span><input name="blockKey" placeholder="hero" required /></label>
                <label className="field"><span>Title</span><input name="title" placeholder="Hero section" /></label>
                <label className="field"><span>Sort order</span><input name="sortOrder" type="number" min="0" defaultValue={activeLandingPage.blocks.length} /></label>
                <label className="field"><span>Config JSON</span><textarea name="configJson" rows={4} placeholder='{"headline":"Launch faster","cta":"Book a demo"}' /></label>
                <button className="button button-secondary" type="submit">Add block</button>
              </form>
              <div className="workspace-list">
                {activeLandingPage.blocks.length ? activeLandingPage.blocks.map((block) => (
                  <div className="workspace-list-item" key={block.id}>
                    <div>
                      <strong>{block.title ?? block.blockKey}</strong>
                      <p>{block.blockKey}</p>
                      <p>{block.configJson ? JSON.stringify(block.configJson) : "No config yet"}</p>
                    </div>
                    <span>#{block.sortOrder}</span>
                  </div>
                )) : <p className="muted">No landing page blocks yet.</p>}
              </div>
            </>
          ) : (
            <p className="muted">{loading ? "Loading landing page detail..." : "Choose a landing page to inspect."}</p>
          )}
        </article>
      </section>
    </SiteFrame>
  );
}
