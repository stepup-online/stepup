"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { SiteFrame } from "../../../components/site-frame";
import { authorizedRequest } from "../../../lib/auth/api";
import { getAuthToken } from "../../../lib/auth/storage";

type SiteRecord = {
  id: string;
  name: string;
  slug: string;
  status: string;
  visibility: string;
  updatedAt: string;
  themeConfig?: Record<string, unknown> | null;
  brandingJson?: Record<string, unknown> | null;
  buildProject: {
    id: string;
    name: string;
    slug: string;
  } | null;
  verticalPack: {
    id: string;
    name: string;
    slug: string;
  } | null;
  pages: Array<{
    id: string;
    title: string;
    slug: string;
    pageType: string;
    status: string;
    visibility: string;
    seoMeta?: Record<string, unknown> | null;
    sections: Array<{
      id: string;
      sectionKey: string;
      title: string | null;
      sortOrder: number;
    }>;
  }>;
};

type SiteReadiness = {
  site: {
    id: string;
    name: string;
    slug: string;
    status: string;
    visibility: string;
  };
  blockers: string[];
  warnings: string[];
  metrics: {
    pages: number;
    publicPages: number;
    pagesWithoutSections: number;
    pagesWithoutSeoTitle: number;
    publishedPages: number;
    navigationItems: number;
    hasDomain: boolean;
    previewReady: boolean;
  };
};

type SitePageReadiness = {
  page: {
    id: string;
    title: string;
    slug: string;
    status: string;
    visibility: string;
    siteId: string;
  };
  blockers: string[];
  warnings: string[];
  metrics: {
    sections: number;
    duplicateSectionKeys: number;
    hasSeoTitle: boolean;
    hasSeoDescription: boolean;
    hasCanonicalUrl: boolean;
    formFieldCount: number;
  };
};

type SiteRuntimeConfig = {
  navigation: Array<{
    label: string;
    pageSlug: string | null;
    kind: "PAGE" | "EXTERNAL";
    url: string | null;
    sortOrder: number;
  }>;
  preview: {
    status: "DRAFT" | "READY";
    path: string | null;
    lastGeneratedAt: string | null;
  };
  domain: {
    primaryDomain: string | null;
    subdomain: string | null;
    sslStatus: "PENDING" | "READY" | "ERROR";
    dnsStatus: "PENDING" | "READY" | "ERROR";
  };
};

type PageSubmission = {
  id: string;
  createdAt: string;
  submittedAt: string;
  submitter: string | null;
  data: Record<string, unknown>;
};

type PageSubmissionsResponse = {
  pageId: string;
  pageTitle: string;
  submissions: PageSubmission[];
};

type SitesOpsQueue = {
  counts: {
    total: number;
    critical: number;
    high: number;
    medium: number;
  };
  items: Array<{
    id: string;
    type: string;
    priority: "critical" | "high" | "medium";
    title: string;
    summary: string;
    reasons: string[];
    actionLabel: string;
    site: {
      id: string;
      name: string;
      slug: string;
      status: string;
    };
  }>;
};

function asObject(value: unknown) {
  return value && typeof value === "object" ? (value as Record<string, unknown>) : {};
}

function getPageSeoMeta(page: SiteRecord["pages"][number] | null | undefined) {
  const seoMeta = asObject(page?.seoMeta);
  const form = asObject(seoMeta.form);
  const fields = Array.isArray(form.fields) ? form.fields : [];
  return {
    title: typeof seoMeta.title === "string" ? seoMeta.title : "",
    description: typeof seoMeta.description === "string" ? seoMeta.description : "",
    canonicalUrl: typeof seoMeta.canonicalUrl === "string" ? seoMeta.canonicalUrl : "",
    ogTitle: typeof seoMeta.ogTitle === "string" ? seoMeta.ogTitle : "",
    ogDescription: typeof seoMeta.ogDescription === "string" ? seoMeta.ogDescription : "",
    robots: typeof seoMeta.robots === "string" ? seoMeta.robots : "index,follow",
    form: {
      submitLabel: typeof form.submitLabel === "string" ? form.submitLabel : "Submit",
      successMessage: typeof form.successMessage === "string" ? form.successMessage : "Submitted successfully.",
      notifyEmail: typeof form.notifyEmail === "string" ? form.notifyEmail : "",
      fields: fields
        .map((field) => {
          const record = asObject(field);
          if (typeof record.key !== "string" || typeof record.label !== "string") {
            return null;
          }
          return {
            key: record.key,
            label: record.label,
            type: typeof record.type === "string" ? record.type : "text",
            required: Boolean(record.required),
            placeholder: typeof record.placeholder === "string" ? record.placeholder : ""
          };
        })
        .filter((field): field is { key: string; label: string; type: string; required: boolean; placeholder: string } => Boolean(field))
    }
  };
}

function navigationToText(navigation: SiteRuntimeConfig["navigation"]) {
  return navigation.map((item) => `${item.label}|${item.kind}|${item.pageSlug ?? ""}|${item.url ?? ""}`).join("\n");
}

function formFieldsToText(page: SiteRecord["pages"][number] | null | undefined) {
  return getPageSeoMeta(page).form.fields
    .map((field) => `${field.key}|${field.label}|${field.type}|${field.required ? "required" : "optional"}|${field.placeholder}`)
    .join("\n");
}

export default function WorkspaceSitesPage() {
  const [requestedSiteId, setRequestedSiteId] = useState("");
  const [sites, setSites] = useState<SiteRecord[]>([]);
  const [activeSiteId, setActiveSiteId] = useState("");
  const [activePageId, setActivePageId] = useState("");
  const [loading, setLoading] = useState(true);
  const [readiness, setReadiness] = useState<SiteReadiness | null>(null);
  const [pageReadiness, setPageReadiness] = useState<SitePageReadiness | null>(null);
  const [opsQueue, setOpsQueue] = useState<SitesOpsQueue>({
    counts: { total: 0, critical: 0, high: 0, medium: 0 },
    items: []
  });
  const [runtimeConfig, setRuntimeConfig] = useState<SiteRuntimeConfig | null>(null);
  const [submissions, setSubmissions] = useState<PageSubmission[]>([]);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const activeSite = useMemo(
    () => sites.find((site) => site.id === activeSiteId) ?? sites[0] ?? null,
    [activeSiteId, sites]
  );
  const activePage = useMemo(
    () => activeSite?.pages.find((page) => page.id === activePageId) ?? activeSite?.pages[0] ?? null,
    [activePageId, activeSite]
  );

  async function loadSites() {
    const token = getAuthToken();

    if (!token) {
      setError("Sign in first to open the site runtime.");
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const [result, opsResult] = await Promise.all([
        authorizedRequest<SiteRecord[]>("/api/v1/sites", token),
        authorizedRequest<SitesOpsQueue>("/api/v1/sites/ops-queue", token).catch(() => ({
          counts: { total: 0, critical: 0, high: 0, medium: 0 },
          items: []
        }))
      ]);
      setSites(result);
      setOpsQueue(opsResult);
      setActiveSiteId((current) => {
        if (requestedSiteId && result.some((site) => site.id === requestedSiteId)) {
          return requestedSiteId;
        }

        return result.some((site) => site.id === current) ? current : result[0]?.id ?? "";
      });
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Unable to load sites.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (typeof window === "undefined") {
      return;
    }

    const params = new URLSearchParams(window.location.search);
    setRequestedSiteId(params.get("site") ?? "");
  }, []);

  useEffect(() => {
    void loadSites();
  }, [requestedSiteId]);

  useEffect(() => {
    const nextPageId = activeSite?.pages[0]?.id ?? "";
    setActivePageId((current) =>
      activeSite?.pages.some((page) => page.id === current) ? current : nextPageId
    );
  }, [activeSite?.id, activeSite?.pages]);

  useEffect(() => {
    const token = getAuthToken();
    if (!token || !activeSite) {
      setReadiness(null);
      setRuntimeConfig(null);
      return;
    }

    void Promise.all([
      authorizedRequest<SiteReadiness>(`/api/v1/sites/${activeSite.id}/readiness`, token).catch(() => null),
      authorizedRequest<SiteRuntimeConfig>(`/api/v1/sites/${activeSite.id}/runtime`, token).catch(() => null),
      authorizedRequest<SitesOpsQueue>(`/api/v1/sites/ops-queue?siteId=${activeSite.id}`, token).catch(() => ({
        counts: { total: 0, critical: 0, high: 0, medium: 0 },
        items: []
      }))
    ]).then(([readinessResult, runtimeResult, opsResult]) => {
      setReadiness(readinessResult);
      setRuntimeConfig(runtimeResult);
      setOpsQueue(opsResult);
    });
  }, [activeSite?.id]);

  useEffect(() => {
    const token = getAuthToken();
    if (!token || !activePage) {
      setPageReadiness(null);
      setSubmissions([]);
      return;
    }

    void Promise.all([
      authorizedRequest<SitePageReadiness>(`/api/v1/pages/${activePage.id}/readiness`, token).catch(() => null),
      authorizedRequest<PageSubmissionsResponse>(`/api/v1/pages/${activePage.id}/submissions`, token).catch(() => null)
    ]).then(([pageReadinessResult, submissionsResult]) => {
      setPageReadiness(pageReadinessResult);
      setSubmissions(submissionsResult?.submissions ?? []);
    });
  }, [activePage?.id]);

  async function handleCreatePage(formData: FormData) {
    const token = getAuthToken();
    if (!token || !activeSite) return;

    setMessage("Creating page...");

    try {
      const sections = String(formData.get("sections") ?? "")
        .split("\n")
        .map((line) => line.trim())
        .filter(Boolean)
        .map((sectionKey, index) => ({
          sectionKey,
          title: sectionKey.replace(/-/g, " "),
          sortOrder: index
        }));
      const formFields = String(formData.get("formFields") ?? "")
        .split("\n")
        .map((line) => line.trim())
        .filter(Boolean)
        .map((line) => {
          const [key, label, type, required, placeholder] = line.split("|").map((value) => value.trim());
          return {
            key,
            label,
            type: (type || "text").toLowerCase(),
            required: required === "required",
            placeholder: placeholder || undefined
          };
        });

      await authorizedRequest(`/api/v1/sites/${activeSite.id}/pages`, token, {
        method: "POST",
        body: JSON.stringify({
          title: String(formData.get("title") ?? "").trim(),
          slug: String(formData.get("slug") ?? "").trim(),
          pageType: String(formData.get("pageType") ?? "CONTENT"),
          status: String(formData.get("status") ?? "DRAFT"),
          visibility: String(formData.get("visibility") ?? "PUBLIC"),
          sortOrder: Number(formData.get("sortOrder") ?? activeSite.pages.length),
          seoMeta: {
            title: String(formData.get("seoTitle") ?? "").trim() || undefined,
            description: String(formData.get("seoDescription") ?? "").trim() || undefined,
            canonicalUrl: String(formData.get("canonicalUrl") ?? "").trim() || undefined,
            ogTitle: String(formData.get("ogTitle") ?? "").trim() || undefined,
            ogDescription: String(formData.get("ogDescription") ?? "").trim() || undefined,
            robots: String(formData.get("robots") ?? "").trim() || undefined,
            form: formFields.length
              ? {
                  submitLabel: String(formData.get("submitLabel") ?? "").trim() || undefined,
                  successMessage: String(formData.get("successMessage") ?? "").trim() || undefined,
                  notifyEmail: String(formData.get("notifyEmail") ?? "").trim() || undefined,
                  fields: formFields
                }
              : undefined
          },
          sections
        })
      });

      setMessage("Page created.");
      await loadSites();
    } catch (requestError) {
      setMessage(requestError instanceof Error ? requestError.message : "Unable to create page.");
    }
  }

  async function handleUpdatePage(formData: FormData) {
    const token = getAuthToken();
    if (!token || !activePage) return;

    setMessage("Updating page...");

    try {
      const formFields = String(formData.get("formFields") ?? "")
        .split("\n")
        .map((line) => line.trim())
        .filter(Boolean)
        .map((line) => {
          const [key, label, type, required, placeholder] = line.split("|").map((value) => value.trim());
          return {
            key,
            label,
            type: (type || "text").toLowerCase(),
            required: required === "required",
            placeholder: placeholder || undefined
          };
        });
      await authorizedRequest(`/api/v1/pages/${activePage.id}`, token, {
        method: "PATCH",
        body: JSON.stringify({
          title: String(formData.get("title") ?? "").trim(),
          status: String(formData.get("status") ?? activePage.status),
          visibility: String(formData.get("visibility") ?? activePage.visibility),
          sortOrder: Number(formData.get("sortOrder") ?? 0),
          seoMeta: {
            title: String(formData.get("seoTitle") ?? "").trim() || undefined,
            description: String(formData.get("seoDescription") ?? "").trim() || undefined,
            canonicalUrl: String(formData.get("canonicalUrl") ?? "").trim() || undefined,
            ogTitle: String(formData.get("ogTitle") ?? "").trim() || undefined,
            ogDescription: String(formData.get("ogDescription") ?? "").trim() || undefined,
            robots: String(formData.get("robots") ?? "").trim() || undefined,
            form: formFields.length
              ? {
                  submitLabel: String(formData.get("submitLabel") ?? "").trim() || undefined,
                  successMessage: String(formData.get("successMessage") ?? "").trim() || undefined,
                  notifyEmail: String(formData.get("notifyEmail") ?? "").trim() || undefined,
                  fields: formFields
                }
              : undefined
          },
          sections: String(formData.get("sections") ?? "")
            .split("\n")
            .map((line) => line.trim())
            .filter(Boolean)
            .map((sectionKey, index) => ({
              sectionKey,
              title: sectionKey.replace(/-/g, " "),
              sortOrder: index
            }))
        })
      });

      setMessage("Page updated.");
      await loadSites();
    } catch (requestError) {
      setMessage(requestError instanceof Error ? requestError.message : "Unable to update page.");
    }
  }

  async function handleUpdateSite(formData: FormData) {
    const token = getAuthToken();
    if (!token || !activeSite) return;

    setMessage("Updating site...");

    try {
      await authorizedRequest(`/api/v1/sites/${activeSite.id}`, token, {
        method: "PATCH",
        body: JSON.stringify({
          name: String(formData.get("name") ?? "").trim(),
          status: String(formData.get("status") ?? activeSite.status),
          visibility: String(formData.get("visibility") ?? activeSite.visibility)
        })
      });

      setMessage("Site updated.");
      await loadSites();
    } catch (requestError) {
      setMessage(requestError instanceof Error ? requestError.message : "Unable to update site.");
    }
  }

  async function handleUpdateRuntime(formData: FormData) {
    const token = getAuthToken();
    if (!token || !activeSite) return;

    setMessage("Updating site runtime...");

    try {
      const navigation = String(formData.get("navigation") ?? "")
        .split("\n")
        .map((line) => line.trim())
        .filter(Boolean)
        .map((line, index) => {
          const [label, kind, pageSlug, url] = line.split("|").map((value) => value.trim());
          return {
            label,
            kind: kind === "EXTERNAL" ? "EXTERNAL" : "PAGE",
            pageSlug: pageSlug || undefined,
            url: url || undefined,
            sortOrder: index
          };
        });

      await authorizedRequest(`/api/v1/sites/${activeSite.id}/runtime`, token, {
        method: "PATCH",
        body: JSON.stringify({
          navigation,
          preview: {
            status: String(formData.get("previewStatus") ?? "DRAFT"),
            path: String(formData.get("previewPath") ?? "").trim() || undefined
          },
          domain: {
            primaryDomain: String(formData.get("primaryDomain") ?? "").trim() || undefined,
            subdomain: String(formData.get("subdomain") ?? "").trim() || undefined,
            sslStatus: String(formData.get("sslStatus") ?? "PENDING"),
            dnsStatus: String(formData.get("dnsStatus") ?? "PENDING")
          }
        })
      });

      setMessage("Site runtime updated.");
      await loadSites();
    } catch (requestError) {
      setMessage(requestError instanceof Error ? requestError.message : "Unable to update site runtime.");
    }
  }

  async function handlePublishSite() {
    const token = getAuthToken();
    if (!token || !activeSite) return;

    setMessage("Publishing site...");

    try {
      await authorizedRequest(`/api/v1/sites/${activeSite.id}/publish`, token, {
        method: "POST"
      });

      setMessage("Site published.");
      await loadSites();
    } catch (requestError) {
      setMessage(requestError instanceof Error ? requestError.message : "Unable to publish site.");
    }
  }

  async function handleSyncFromBuild() {
    const token = getAuthToken();
    if (!token || !activeSite) return;

    setMessage("Syncing latest generated site blueprint...");

    try {
      await authorizedRequest(`/api/v1/sites/${activeSite.id}/sync-from-build`, token, {
        method: "POST"
      });
      setMessage("Site draft refreshed from the latest linked Build artifact.");
      await loadSites();
    } catch (requestError) {
      setMessage(requestError instanceof Error ? requestError.message : "Unable to sync site from Build.");
    }
  }

  function focusSite(siteId: string) {
    setActiveSiteId(siteId);
    if (typeof window !== "undefined") {
      window.requestAnimationFrame(() => {
        document.getElementById("sites-detail")?.scrollIntoView({ behavior: "smooth", block: "start" });
      });
    }
  }

  return (
    <SiteFrame>
      <section className="page-hero compact-hero">
        <div className="page-copy">
          <div className="eyebrow">StepUp Sites Runtime</div>
          <h1>Review generated websites as real tenant-scoped records.</h1>
          <p>
            This workspace turns Sprint 2 output into something inspectable: generated sites, their
            linked Build project, page structure, and section shells.
          </p>
          <div className="hero-actions">
            <Link className="button button-primary" href="/workspace/build">
              Back to Build
            </Link>
            <Link className="button button-secondary" href="/workspace">
              Workspace hub
            </Link>
          </div>
        </div>
      </section>

      <section className="section workspace-grid">
        <article className="panel auth-card">
          <div className="eyebrow">Generated sites</div>
          <h2>Draft websites</h2>
          <div className="workspace-metrics">
            <div><strong>Ops queue</strong><p>{opsQueue.counts.total}</p></div>
            <div><strong>Critical</strong><p>{opsQueue.counts.critical}</p></div>
            <div><strong>Medium</strong><p>{opsQueue.counts.medium}</p></div>
          </div>
          <div className="workspace-list">
            {opsQueue.items.length ? (
              opsQueue.items.slice(0, 3).map((item) => (
                <div className="workspace-list-item" key={item.id}>
                  <div>
                    <strong>{item.title}</strong>
                    <p>{item.summary}</p>
                  </div>
                  <button className="button button-secondary" type="button" onClick={() => focusSite(item.site.id)}>
                    {item.actionLabel}
                  </button>
                </div>
              ))
            ) : null}
            {sites.length ? (
              sites.map((site) => (
                <button
                  key={site.id}
                  type="button"
                  className={`workspace-list-item workspace-list-button${activeSite?.id === site.id ? " is-active" : ""}`}
                  onClick={() => setActiveSiteId(site.id)}
                >
                  <div>
                    <strong>{site.name}</strong>
                    <p>{site.slug}</p>
                    <p>{site.buildProject?.name ?? "Manual site"} | {site.verticalPack?.name ?? "Custom"}</p>
                  </div>
                  <span>{site.status}</span>
                </button>
              ))
            ) : (
              <p className="muted">{loading ? "Loading generated sites..." : "No generated sites yet."}</p>
            )}
          </div>
        </article>

        <article className="panel auth-card workspace-wide" id="sites-detail">
          <div className="eyebrow">Structure</div>
          <h2>{activeSite?.name ?? "Choose a site"}</h2>
          {activeSite ? (
            <>
              <div className="build-runtime-grid">
                <div className="workspace-list-item">
                  <div>
                    <strong>Slug</strong>
                    <p>{activeSite.slug}</p>
                  </div>
                  <span>{activeSite.visibility}</span>
                </div>
                <div className="workspace-list-item">
                  <div>
                    <strong>Build project</strong>
                    <p>{activeSite.buildProject?.name ?? "Created outside Build"}</p>
                  </div>
                  <div className="workspace-inline-actions">
                    {activeSite.buildProject ? (
                      <button className="button button-secondary" type="button" onClick={() => void handleSyncFromBuild()}>
                        Sync from Build
                      </button>
                    ) : null}
                    <span>{activeSite.verticalPack?.slug ?? "custom"}</span>
                  </div>
                </div>
                <div className="workspace-list-item">
                  <div>
                    <strong>Pages</strong>
                    <p>{activeSite.pages.length} draft pages</p>
                  </div>
                  <span>{new Date(activeSite.updatedAt).toLocaleString()}</span>
                </div>
              </div>

              {readiness ? (
                <div className="stack-item">
                  <strong>
                    {readiness.blockers.length
                      ? "Site blocked"
                      : readiness.warnings.length
                        ? "Site needs attention"
                        : "Site ready"}
                  </strong>
                  <div className="workspace-metrics">
                    <div><strong>Pages</strong><p>{readiness.metrics.pages}</p></div>
                    <div><strong>Public pages</strong><p>{readiness.metrics.publicPages}</p></div>
                    <div><strong>No sections</strong><p>{readiness.metrics.pagesWithoutSections}</p></div>
                    <div><strong>No SEO title</strong><p>{readiness.metrics.pagesWithoutSeoTitle}</p></div>
                    <div><strong>Published pages</strong><p>{readiness.metrics.publishedPages}</p></div>
                    <div><strong>Nav items</strong><p>{readiness.metrics.navigationItems}</p></div>
                    <div><strong>Domain</strong><p>{readiness.metrics.hasDomain ? "Ready" : "Missing"}</p></div>
                    <div><strong>Preview</strong><p>{readiness.metrics.previewReady ? "Ready" : "Draft"}</p></div>
                  </div>
                  {readiness.blockers.length ? (
                    <div className="workspace-list">
                      {readiness.blockers.map((blocker) => (
                        <div className="workspace-list-item" key={blocker}>
                          <div><strong>Blocker</strong><p>{blocker}</p></div>
                          <span>Fix now</span>
                        </div>
                      ))}
                    </div>
                  ) : null}
                  {readiness.warnings.length ? (
                    <div className="workspace-list">
                      {readiness.warnings.map((warning) => (
                        <div className="workspace-list-item" key={warning}>
                          <div><strong>Watch item</strong><p>{warning}</p></div>
                          <span>Review</span>
                        </div>
                      ))}
                    </div>
                  ) : null}
                </div>
              ) : null}

              <form className="auth-form workspace-form" action={(fd) => void handleUpdateSite(fd)}>
                <label className="field"><span>Site name</span><input name="name" defaultValue={activeSite.name} required /></label>
                <label className="field"><span>Status</span><select name="status" defaultValue={activeSite.status}><option value="DRAFT">DRAFT</option><option value="PREVIEW_READY">PREVIEW_READY</option><option value="PUBLISHED">PUBLISHED</option></select></label>
                <label className="field"><span>Visibility</span><select name="visibility" defaultValue={activeSite.visibility}><option value="PRIVATE">PRIVATE</option><option value="PUBLIC">PUBLIC</option></select></label>
                <div className="hero-actions">
                  <button className="button button-secondary" type="submit">Update site</button>
                  <button
                    className="button button-primary"
                    type="button"
                    disabled={Boolean(readiness?.blockers.length)}
                    onClick={() => void handlePublishSite()}
                  >
                    Publish site
                  </button>
                </div>
              </form>

              <form className="auth-form workspace-form" action={(fd) => void handleUpdateRuntime(fd)}>
                <label className="field"><span>Preview status</span><select name="previewStatus" defaultValue={runtimeConfig?.preview.status ?? "DRAFT"}><option value="DRAFT">DRAFT</option><option value="READY">READY</option></select></label>
                <label className="field"><span>Preview path</span><input name="previewPath" defaultValue={runtimeConfig?.preview.path ?? ""} placeholder="/preview/site-slug" /></label>
                <label className="field"><span>Primary domain</span><input name="primaryDomain" defaultValue={runtimeConfig?.domain.primaryDomain ?? ""} placeholder="www.example.com" /></label>
                <label className="field"><span>Subdomain</span><input name="subdomain" defaultValue={runtimeConfig?.domain.subdomain ?? ""} placeholder="launch.example.com" /></label>
                <label className="field"><span>SSL</span><select name="sslStatus" defaultValue={runtimeConfig?.domain.sslStatus ?? "PENDING"}><option value="PENDING">PENDING</option><option value="READY">READY</option><option value="ERROR">ERROR</option></select></label>
                <label className="field"><span>DNS</span><select name="dnsStatus" defaultValue={runtimeConfig?.domain.dnsStatus ?? "PENDING"}><option value="PENDING">PENDING</option><option value="READY">READY</option><option value="ERROR">ERROR</option></select></label>
                <label className="field field-full"><span>Navigation</span><textarea name="navigation" rows={5} defaultValue={runtimeConfig ? navigationToText(runtimeConfig.navigation) : ""} placeholder={"Home|PAGE|home|\nPricing|PAGE|pricing|\nDocs|EXTERNAL||https://docs.example.com"} /></label>
                <button className="button button-secondary" type="submit">Update runtime config</button>
              </form>

              <div className="build-site-page-grid">
                {activeSite.pages.map((page) => (
                  <button
                    type="button"
                    className={`workspace-list-item workspace-list-button build-site-page-card${activePage?.id === page.id ? " is-active" : ""}`}
                    key={page.id}
                    onClick={() => setActivePageId(page.id)}
                  >
                    <div>
                      <strong>{page.title}</strong>
                      <p>{page.slug} | {page.pageType}</p>
                      <p>{page.status} | {page.visibility}</p>
                    </div>
                    <div className="build-site-section-stack">
                      {page.sections.map((section) => (
                        <div className="build-site-section-row" key={section.id}>
                          <strong>{section.title ?? section.sectionKey}</strong>
                          <span>{section.sectionKey}</span>
                        </div>
                      ))}
                      {!page.sections.length ? <p className="muted">No sections yet.</p> : null}
                    </div>
                  </button>
                ))}
              </div>

              <div className="workspace-grid">
                <article className="panel auth-card">
                  <div className="eyebrow">Create page</div>
                  <h2>Add page to site</h2>
                  <form className="auth-form workspace-form" action={(fd) => void handleCreatePage(fd)}>
                    <label className="field"><span>Title</span><input name="title" placeholder="Pricing" required /></label>
                    <label className="field"><span>Slug</span><input name="slug" placeholder="pricing" required /></label>
                    <label className="field"><span>Page type</span><select name="pageType" defaultValue="CONTENT"><option value="CONTENT">CONTENT</option><option value="LANDING">LANDING</option><option value="FORM">FORM</option></select></label>
                    <label className="field"><span>Status</span><select name="status" defaultValue="DRAFT"><option value="DRAFT">DRAFT</option><option value="PREVIEW_READY">PREVIEW_READY</option><option value="PUBLISHED">PUBLISHED</option></select></label>
                    <label className="field"><span>Visibility</span><select name="visibility" defaultValue="PUBLIC"><option value="PUBLIC">PUBLIC</option><option value="PRIVATE">PRIVATE</option></select></label>
                    <label className="field"><span>Sort order</span><input name="sortOrder" type="number" min="0" defaultValue={activeSite.pages.length} /></label>
                    <label className="field"><span>SEO title</span><input name="seoTitle" placeholder="Pricing | Your Brand" /></label>
                    <label className="field"><span>SEO description</span><textarea name="seoDescription" rows={3} placeholder="Short search description." /></label>
                    <label className="field"><span>Canonical URL</span><input name="canonicalUrl" placeholder="https://example.com/pricing" /></label>
                    <label className="field"><span>OG title</span><input name="ogTitle" placeholder="Open Graph title" /></label>
                    <label className="field"><span>OG description</span><textarea name="ogDescription" rows={3} placeholder="Open Graph description." /></label>
                    <label className="field"><span>Robots</span><select name="robots" defaultValue="index,follow"><option value="index,follow">index,follow</option><option value="noindex,nofollow">noindex,nofollow</option></select></label>
                    <label className="field"><span>Submit label</span><input name="submitLabel" placeholder="Send request" /></label>
                    <label className="field"><span>Success message</span><input name="successMessage" placeholder="Thanks, we received your request." /></label>
                    <label className="field"><span>Notify email</span><input name="notifyEmail" type="email" placeholder="ops@example.com" /></label>
                    <label className="field"><span>Form fields</span><textarea name="formFields" rows={5} placeholder={"full_name|Full name|text|required|Your name\nemail|Email|email|required|you@example.com"} /></label>
                    <label className="field"><span>Sections</span><textarea name="sections" rows={5} placeholder={"hero\npricing-cards\nfaq\ncontact"} /></label>
                    <button className="button button-primary" type="submit">Create page</button>
                  </form>
                </article>

                <article className="panel auth-card">
                  <div className="eyebrow">Page editor</div>
                  <h2>{activePage?.title ?? "Choose a page"}</h2>
                  {activePage ? (
                    <form className="auth-form workspace-form" action={(fd) => void handleUpdatePage(fd)}>
                      {(() => {
                        const seo = getPageSeoMeta(activePage);
                        return (
                          <>
                      <label className="field"><span>Title</span><input name="title" defaultValue={activePage.title} required /></label>
                      <label className="field"><span>Status</span><select name="status" defaultValue={activePage.status}><option value="DRAFT">DRAFT</option><option value="PREVIEW_READY">PREVIEW_READY</option><option value="PUBLISHED">PUBLISHED</option></select></label>
                      <label className="field"><span>Visibility</span><select name="visibility" defaultValue={activePage.visibility}><option value="PUBLIC">PUBLIC</option><option value="PRIVATE">PRIVATE</option></select></label>
                      <label className="field"><span>Sort order</span><input name="sortOrder" type="number" min="0" defaultValue={activeSite.pages.findIndex((page) => page.id === activePage.id)} /></label>
                      <label className="field"><span>SEO title</span><input name="seoTitle" defaultValue={seo.title || activePage.title} /></label>
                      <label className="field"><span>SEO description</span><textarea name="seoDescription" rows={3} defaultValue={seo.description} placeholder="Short search description." /></label>
                      <label className="field"><span>Canonical URL</span><input name="canonicalUrl" defaultValue={seo.canonicalUrl} placeholder="https://example.com/page" /></label>
                      <label className="field"><span>OG title</span><input name="ogTitle" defaultValue={seo.ogTitle} placeholder="Open Graph title" /></label>
                      <label className="field"><span>OG description</span><textarea name="ogDescription" rows={3} defaultValue={seo.ogDescription} placeholder="Open Graph description." /></label>
                      <label className="field"><span>Robots</span><select name="robots" defaultValue={seo.robots || "index,follow"}><option value="index,follow">index,follow</option><option value="noindex,nofollow">noindex,nofollow</option></select></label>
                      {activePage.pageType === "FORM" ? (
                        <>
                          <label className="field"><span>Submit label</span><input name="submitLabel" defaultValue={seo.form.submitLabel} placeholder="Send request" /></label>
                          <label className="field"><span>Success message</span><input name="successMessage" defaultValue={seo.form.successMessage} placeholder="Thanks, we received your request." /></label>
                          <label className="field"><span>Notify email</span><input name="notifyEmail" type="email" defaultValue={seo.form.notifyEmail} placeholder="ops@example.com" /></label>
                          <label className="field"><span>Form fields</span><textarea name="formFields" rows={5} defaultValue={formFieldsToText(activePage)} placeholder={"full_name|Full name|text|required|Your name\nemail|Email|email|required|you@example.com"} /></label>
                        </>
                      ) : (
                        <input type="hidden" name="formFields" value="" />
                      )}
                      {pageReadiness ? (
                        <div className="workspace-list">
                          <div className="workspace-list-item">
                            <div>
                              <strong>Page readiness</strong>
                              <p>{pageReadiness.blockers.length ? pageReadiness.blockers.join(" ") : "No hard blockers."}</p>
                              <p>{pageReadiness.warnings.length ? pageReadiness.warnings.join(" ") : "No warnings."}</p>
                            </div>
                            <span>{pageReadiness.metrics.sections} sections | {pageReadiness.metrics.formFieldCount} fields</span>
                          </div>
                        </div>
                      ) : null}
                      <label className="field">
                        <span>Sections</span>
                        <textarea
                          name="sections"
                          rows={6}
                          defaultValue={activePage.sections.map((section) => section.sectionKey).join("\n")}
                          placeholder={"hero\nfeatures\ntestimonials\nfaq"}
                        />
                      </label>
                      <div className="workspace-list">
                        {activePage.sections.map((section) => (
                          <div className="workspace-list-item" key={section.id}>
                            <div>
                              <strong>{section.title ?? section.sectionKey}</strong>
                              <p>{section.sectionKey}</p>
                            </div>
                            <span>#{section.sortOrder}</span>
                          </div>
                        ))}
                        {!activePage.sections.length ? <p className="muted">No sections on this page yet.</p> : null}
                      </div>
                      {activePage.pageType === "FORM" ? (
                        <div className="workspace-list" style={{ marginTop: "1rem" }}>
                          {submissions.length ? submissions.map((submission) => (
                            <div className="workspace-list-item" key={submission.id}>
                              <div>
                                <strong>{submission.submitter ?? "Anonymous submission"}</strong>
                                <p>{new Date(submission.submittedAt).toLocaleString()}</p>
                                <p>{Object.entries(submission.data).map(([key, value]) => `${key}: ${String(value)}`).join(" | ")}</p>
                              </div>
                              <span>Captured</span>
                            </div>
                          )) : <p className="muted">No form submissions captured yet.</p>}
                        </div>
                      ) : null}
                      <button className="button button-secondary" type="submit">Update page</button>
                          </>
                        );
                      })()}
                    </form>
                  ) : (
                    <p className="muted">Choose a page to update metadata.</p>
                  )}
                </article>
              </div>
            </>
          ) : (
            <p className="muted">{loading ? "Loading site detail..." : "Choose a generated site to inspect."}</p>
          )}
          {message ? <p className="muted">{message}</p> : null}
          {error ? <p className="form-error">{error}</p> : null}
        </article>
      </section>
    </SiteFrame>
  );
}
