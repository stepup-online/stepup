"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { SiteFrame } from "../../../components/site-frame";
import { authorizedRequest } from "../../../lib/auth/api";
import { getAuthToken } from "../../../lib/auth/storage";

type KnowledgeArticle = {
  id: string;
  title: string;
  slug: string;
  tenantSlug?: string;
  summary: string | null;
  body: string;
  category: string;
  tags: string[] | null;
  status: string;
  visibility: string;
  helpfulCount: number;
  notHelpfulCount: number;
  publishedAt: string | null;
  updatedAt: string;
};

type KnowledgeResponse = {
  items: KnowledgeArticle[];
  meta: {
    total: number;
    published: number;
    drafts: number;
  };
};

type KnowledgeArticleVersion = {
  id: string;
  versionNo: number;
  title: string;
  status: string;
  visibility: string;
  createdAt: string;
};

type KnowledgeExportResponse = {
  format: "json" | "csv";
  generatedAt: string;
  data: string | Record<string, unknown>;
};

type KnowledgeReadiness = {
  articleId: string;
  title: string;
  status: string;
  visibility: string;
  isReady: boolean;
  blockers: string[];
  warnings: string[];
  helpfulCount: number;
  notHelpfulCount: number;
  updatedHoursAgo: number;
};

type KnowledgeOpsQueue = {
  totals: {
    items: number;
    critical: number;
    high: number;
    blockedArticles: number;
    staleArticles: number;
  };
  items: Array<{
    articleId: string;
    title: string;
    status: string;
    visibility: string;
    category: string;
    blockerCount: number;
    warningCount: number;
    reasons: string[];
    priority: "critical" | "high" | "medium";
    updatedAt: string;
  }>;
};

type KnowledgeInsights = {
  articleId: string;
  title: string;
  status: string;
  visibility: string;
  insights: {
    seoScore: number;
    readingMinutes: number;
    bodyWords: number;
    tagCount: number;
    publicReady: boolean;
    articleAngles: {
      titleLength: number;
      summaryLength: number;
    };
    relatedArticles: Array<{
      id: string;
      title: string;
      slug: string;
      category: string;
      visibility: string;
      status: string;
      helpfulCount: number;
      relatedScore: number;
    }>;
    supportPrompt: string;
  };
};

type HelpCenterThemeResponse = {
  tenantSlug: string;
  tenantName: string;
  theme: {
    brandName: string;
    heroTitle: string;
    heroDescription: string;
    primaryColor: string;
    accentColor: string;
    supportLabel: string;
    chatCtaLabel: string;
  };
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

function readinessLabel(reason: string) {
  switch (reason) {
    case "title_too_short":
      return "Title too short";
    case "body_too_short":
      return "Body too short";
    case "public_summary_missing":
      return "Public summary missing";
    case "tags_missing":
      return "Tags missing";
    case "no_feedback_yet":
      return "No feedback yet";
    case "stale_draft":
      return "Stale draft";
    case "stale_published_content":
      return "Stale published content";
    default:
      return reason;
  }
}

export default function WorkspaceKnowledgeBasePage() {
  const [articles, setArticles] = useState<KnowledgeArticle[]>([]);
  const [meta, setMeta] = useState<KnowledgeResponse["meta"] | null>(null);
  const [activeArticleId, setActiveArticleId] = useState("");
  const [query, setQuery] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [versions, setVersions] = useState<KnowledgeArticleVersion[]>([]);
  const [readiness, setReadiness] = useState<KnowledgeReadiness | null>(null);
  const [opsQueue, setOpsQueue] = useState<KnowledgeOpsQueue | null>(null);
  const [insights, setInsights] = useState<KnowledgeInsights | null>(null);
  const [helpCenterTheme, setHelpCenterTheme] = useState<HelpCenterThemeResponse | null>(null);

  const activeArticle = useMemo(
    () => articles.find((article) => article.id === activeArticleId) ?? articles[0] ?? null,
    [activeArticleId, articles]
  );

  async function loadKnowledge(search = query) {
    const token = getAuthToken();
    if (!token) {
      setError("Sign in first to open StepUp Knowledge Base.");
      return;
    }

    setError(null);

    try {
      const suffix = search.trim() ? `?q=${encodeURIComponent(search.trim())}` : "";
      const [result, opsQueueResult, themeResult] = await Promise.all([
        authorizedRequest<KnowledgeResponse>(`/api/v1/knowledge-base/articles${suffix}`, token),
        authorizedRequest<KnowledgeOpsQueue>("/api/v1/knowledge-base/ops-queue?limit=12", token),
        authorizedRequest<HelpCenterThemeResponse>("/api/v1/knowledge-base/help-center-theme", token)
      ]);
      setArticles(result.items);
      setMeta(result.meta);
      setOpsQueue(opsQueueResult);
      setHelpCenterTheme(themeResult);
      setActiveArticleId((current) => result.items.some((item) => item.id === current) ? current : result.items[0]?.id ?? "");
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Unable to load knowledge base.");
    }
  }

  useEffect(() => {
    void loadKnowledge("");
  }, []);

  useEffect(() => {
    const token = getAuthToken();
    if (!token || !activeArticle?.id) {
      setVersions([]);
      setReadiness(null);
      setInsights(null);
      return;
    }

    void Promise.all([
      authorizedRequest<KnowledgeArticleVersion[]>(
        `/api/v1/knowledge-base/articles/${activeArticle.id}/versions`,
        token
      ),
      authorizedRequest<KnowledgeReadiness>(
        `/api/v1/knowledge-base/articles/${activeArticle.id}/readiness`,
        token
      ),
      authorizedRequest<KnowledgeInsights>(
        `/api/v1/knowledge-base/articles/${activeArticle.id}/insights`,
        token
      )
    ])
      .then(([versionResult, readinessResult, insightsResult]) => {
        setVersions(versionResult);
        setReadiness(readinessResult);
        setInsights(insightsResult);
      })
      .catch(() => {
        setVersions([]);
        setReadiness(null);
        setInsights(null);
      });
  }, [activeArticle?.id]);

  async function handleCreateArticle(formData: FormData) {
    const token = getAuthToken();
    if (!token) return;

    setMessage("Creating article...");

    try {
      await authorizedRequest("/api/v1/knowledge-base/articles", token, {
        method: "POST",
        body: JSON.stringify({
          title: String(formData.get("title") ?? "").trim(),
          slug: String(formData.get("slug") ?? "").trim(),
          summary: String(formData.get("summary") ?? "").trim() || undefined,
          body: String(formData.get("body") ?? "").trim(),
          category: String(formData.get("category") ?? "General").trim(),
          tags: String(formData.get("tags") ?? "").split(",").map((value) => value.trim()).filter(Boolean),
          status: String(formData.get("status") ?? "DRAFT"),
          visibility: String(formData.get("visibility") ?? "INTERNAL")
        })
      });

      setMessage("Article created.");
      await loadKnowledge();
    } catch (requestError) {
      setMessage(requestError instanceof Error ? requestError.message : "Unable to create article.");
    }
  }

  async function handleCopyPublicLink(article: KnowledgeArticle) {
    try {
      const tenantQuery = article.tenantSlug
        ? `?tenant=${encodeURIComponent(article.tenantSlug)}`
        : "";
      await navigator.clipboard.writeText(`${window.location.origin}/help/${article.slug}${tenantQuery}`);
      setMessage(`Copied public link for ${article.title}.`);
    } catch {
      setMessage("Clipboard access was blocked in this browser.");
    }
  }

  async function handleRestoreVersion(versionId: string) {
    const token = getAuthToken();
    if (!token || !activeArticle) return;

    setMessage("Restoring article version...");

    try {
      await authorizedRequest(`/api/v1/knowledge-base/articles/${activeArticle.id}/restore`, token, {
        method: "POST",
        body: JSON.stringify({ versionId })
      });
      setMessage("Article version restored.");
      await loadKnowledge(query);
    } catch (requestError) {
      setMessage(requestError instanceof Error ? requestError.message : "Unable to restore article version.");
    }
  }

  async function handleUpdateArticle(formData: FormData) {
    const token = getAuthToken();
    if (!token || !activeArticle) {
      setMessage("Choose an article first.");
      return;
    }

    setMessage("Saving article changes...");

    try {
      await authorizedRequest(`/api/v1/knowledge-base/articles/${activeArticle.id}`, token, {
        method: "PUT",
        body: JSON.stringify({
          title: String(formData.get("editTitle") ?? "").trim(),
          slug: String(formData.get("editSlug") ?? "").trim(),
          summary: String(formData.get("editSummary") ?? "").trim() || undefined,
          body: String(formData.get("editBody") ?? "").trim(),
          category: String(formData.get("editCategory") ?? "").trim(),
          tags: String(formData.get("editTags") ?? "")
            .split(",")
            .map((value) => value.trim())
            .filter(Boolean),
          status: String(formData.get("editStatus") ?? activeArticle.status),
          visibility: String(formData.get("editVisibility") ?? activeArticle.visibility)
        })
      });

      setMessage("Article updated.");
      await loadKnowledge(query);
    } catch (requestError) {
      setMessage(requestError instanceof Error ? requestError.message : "Unable to update article.");
    }
  }

  async function handleExportKnowledgeBase(format: "json" | "csv") {
    const token = getAuthToken();
    if (!token) {
      setMessage("Sign in first to export knowledge base data.");
      return;
    }

    setMessage(`Exporting knowledge base ${format.toUpperCase()}...`);

    try {
      const response = await authorizedRequest<KnowledgeExportResponse>(
        `/api/v1/knowledge-base/export?format=${format}`,
        token
      );
      const content = format === "json" ? JSON.stringify(response.data, null, 2) : String(response.data ?? "");
      downloadFile(
        `knowledge-base-export-${new Date(response.generatedAt).toISOString().slice(0, 10)}.${format}`,
        content,
        format === "json" ? "application/json;charset=utf-8" : "text/csv;charset=utf-8"
      );
      setMessage(`Knowledge base ${format.toUpperCase()} exported.`);
    } catch (requestError) {
      setMessage(
        requestError instanceof Error ? requestError.message : "Unable to export knowledge base."
      );
    }
  }

  async function handleUpdateHelpCenterTheme(formData: FormData) {
    const token = getAuthToken();
    if (!token) {
      setMessage("Sign in first to update help center branding.");
      return;
    }

    setMessage("Saving help center theme...");

    try {
      const result = await authorizedRequest<HelpCenterThemeResponse>("/api/v1/knowledge-base/help-center-theme", token, {
        method: "PUT",
        body: JSON.stringify({
          brandName: String(formData.get("brandName") ?? "").trim(),
          heroTitle: String(formData.get("heroTitle") ?? "").trim(),
          heroDescription: String(formData.get("heroDescription") ?? "").trim(),
          primaryColor: String(formData.get("primaryColor") ?? "").trim(),
          accentColor: String(formData.get("accentColor") ?? "").trim(),
          supportLabel: String(formData.get("supportLabel") ?? "").trim(),
          chatCtaLabel: String(formData.get("chatCtaLabel") ?? "").trim()
        })
      });
      setHelpCenterTheme(result);
      setMessage("Help center theme updated.");
    } catch (requestError) {
      setMessage(requestError instanceof Error ? requestError.message : "Unable to update help center theme.");
    }
  }

  return (
    <SiteFrame>
      <section className="page-hero compact-hero">
        <div className="page-copy">
          <div className="eyebrow">StepUp Knowledge Base</div>
          <h1>Turn support answers into reusable internal and public help content.</h1>
          <p>
            This foundation slice gives Developer 3 a real self-serve support surface next to Desk:
            searchable articles, draft/published states, and category-based knowledge organization.
          </p>
          {helpCenterTheme ? (
            <p className="muted">
              Public brand: {helpCenterTheme.theme.brandName} | tenant {helpCenterTheme.tenantSlug}
            </p>
          ) : null}
          <div className="hero-actions">
            <Link className="button button-primary" href="/workspace/desk">
              Open StepUp Desk
            </Link>
            <Link className="button button-secondary" href="/workspace">
              Workspace
            </Link>
            <button
              className="button button-secondary"
              type="button"
              onClick={() => void handleExportKnowledgeBase("json")}
            >
              Export JSON
            </button>
            <button
              className="button button-secondary"
              type="button"
              onClick={() => void handleExportKnowledgeBase("csv")}
            >
              Export CSV
            </button>
          </div>
        </div>
      </section>

      <section className="section workspace-grid">
        <article className="panel auth-card">
          <div className="eyebrow">Overview</div>
          <h2>Knowledge health</h2>
          <div className="workspace-metrics">
            <div><strong>Total</strong><p>{meta?.total ?? 0}</p></div>
            <div><strong>Published</strong><p>{meta?.published ?? 0}</p></div>
            <div><strong>Drafts</strong><p>{meta?.drafts ?? 0}</p></div>
            <div><strong>Search</strong><p>{query.trim() ? "Filtered" : "All"}</p></div>
          </div>
          <form className="auth-form workspace-form" action={(formData) => {
            const nextQuery = String(formData.get("query") ?? "");
            setQuery(nextQuery);
            void loadKnowledge(nextQuery);
          }}>
            <label className="field"><span>Search</span><input name="query" defaultValue={query} placeholder="Search title, summary, body, or category" /></label>
            <button className="button button-secondary" type="submit">Search knowledge</button>
          </form>
          {opsQueue ? (
            <>
              <div className="workspace-metrics">
                <div><strong>Ops items</strong><p>{opsQueue.totals.items}</p></div>
                <div><strong>Critical</strong><p>{opsQueue.totals.critical}</p></div>
                <div><strong>High</strong><p>{opsQueue.totals.high}</p></div>
                <div><strong>Blocked</strong><p>{opsQueue.totals.blockedArticles}</p></div>
                <div><strong>Stale</strong><p>{opsQueue.totals.staleArticles}</p></div>
              </div>
              <div className="workspace-list">
                {opsQueue.items.length ? opsQueue.items.map((item) => (
                  <button
                    key={item.articleId}
                    type="button"
                    className="workspace-list-item workspace-list-button"
                    onClick={() => setActiveArticleId(item.articleId)}
                  >
                    <div>
                      <strong>{item.title}</strong>
                      <p>{item.category} | {item.visibility} | {item.priority.toUpperCase()} priority</p>
                      <p>{item.reasons.map(readinessLabel).join(", ")}</p>
                    </div>
                    <span>{item.status}</span>
                  </button>
                )) : <p className="muted">No editorial ops issues are waiting right now.</p>}
              </div>
            </>
          ) : null}
        </article>

        <article className="panel auth-card">
          <div className="eyebrow">Author</div>
          <h2>Create article</h2>
          <form className="auth-form workspace-form" action={(formData) => void handleCreateArticle(formData)}>
            <label className="field"><span>Title</span><input name="title" placeholder="How to resolve payment failures" required /></label>
            <label className="field"><span>Slug</span><input name="slug" placeholder="resolve-payment-failures" required /></label>
            <label className="field"><span>Summary</span><textarea name="summary" rows={2} placeholder="Quick internal summary for support agents." /></label>
            <label className="field"><span>Body</span><textarea name="body" rows={6} placeholder="Write the article body." required /></label>
            <label className="field"><span>Category</span><input name="category" defaultValue="Support" /></label>
            <label className="field"><span>Tags</span><input name="tags" placeholder="payments, checkout, recovery" /></label>
            <label className="field"><span>Status</span><select name="status" defaultValue="DRAFT"><option value="DRAFT">Draft</option><option value="PUBLISHED">Published</option><option value="ARCHIVED">Archived</option></select></label>
            <label className="field"><span>Visibility</span><select name="visibility" defaultValue="INTERNAL"><option value="INTERNAL">Internal</option><option value="PUBLIC">Public</option></select></label>
            {message ? <p className="muted">{message}</p> : null}
            <button className="button button-secondary" type="submit">Create article</button>
          </form>
        </article>

        <article className="panel auth-card">
          <div className="eyebrow">Branding</div>
          <h2>Public help center theme</h2>
          <form className="auth-form workspace-form" action={(formData) => void handleUpdateHelpCenterTheme(formData)}>
            <label className="field"><span>Brand name</span><input name="brandName" defaultValue={helpCenterTheme?.theme.brandName ?? "StepUp Help"} required /></label>
            <label className="field"><span>Hero title</span><input name="heroTitle" defaultValue={helpCenterTheme?.theme.heroTitle ?? "Browse public help articles shared from support."} required /></label>
            <label className="field"><span>Hero description</span><textarea name="heroDescription" rows={3} defaultValue={helpCenterTheme?.theme.heroDescription ?? "Find answers, review related articles, and escalate to support when self-serve guidance is not enough."} required /></label>
            <label className="field"><span>Primary color</span><input name="primaryColor" defaultValue={helpCenterTheme?.theme.primaryColor ?? "#165DFF"} required /></label>
            <label className="field"><span>Accent color</span><input name="accentColor" defaultValue={helpCenterTheme?.theme.accentColor ?? "#0F172A"} required /></label>
            <label className="field"><span>Support label</span><input name="supportLabel" defaultValue={helpCenterTheme?.theme.supportLabel ?? "Support team"} required /></label>
            <label className="field"><span>Chat CTA label</span><input name="chatCtaLabel" defaultValue={helpCenterTheme?.theme.chatCtaLabel ?? "Contact support"} required /></label>
            <button className="button button-secondary" type="submit">Save public theme</button>
          </form>
        </article>

        <article className="panel auth-card">
          <div className="eyebrow">Articles</div>
          <h2>Knowledge list</h2>
          <div className="workspace-list">
            {articles.length ? articles.map((article) => (
              <button
                key={article.id}
                type="button"
                className={`workspace-list-item workspace-list-button${activeArticle?.id === article.id ? " is-active" : ""}`}
                onClick={() => setActiveArticleId(article.id)}
              >
                <div>
                  <strong>{article.title}</strong>
                  <p>{article.category} | {article.visibility}</p>
                </div>
                <span>{article.status}</span>
              </button>
            )) : <p className="muted">No knowledge articles yet.</p>}
          </div>
        </article>

        <article className="panel auth-card workspace-wide">
          <div className="eyebrow">Article detail</div>
          <h2>{activeArticle?.title ?? "Choose an article"}</h2>
          {activeArticle ? (
            <>
              <div className="build-runtime-grid">
                <div className="workspace-list-item">
                  <div>
                    <strong>Category</strong>
                    <p>{activeArticle.category}</p>
                  </div>
                  <span>{activeArticle.status}</span>
                </div>
                <div className="workspace-list-item">
                  <div>
                    <strong>Visibility</strong>
                    <p>{activeArticle.visibility}</p>
                  </div>
                  <span>{activeArticle.publishedAt ? new Date(activeArticle.publishedAt).toLocaleDateString() : "Not published"}</span>
                </div>
                <div className="workspace-list-item">
                  <div>
                    <strong>Feedback</strong>
                    <p>{activeArticle.helpfulCount} helpful / {activeArticle.notHelpfulCount} not helpful</p>
                  </div>
                  <span>{new Date(activeArticle.updatedAt).toLocaleString()}</span>
                </div>
              </div>
              <div className="stack-list">
                {activeArticle.summary ? (
                  <div className="stack-item">
                    <strong>Summary</strong>
                    <p>{activeArticle.summary}</p>
                  </div>
                ) : null}
                <div className="stack-item">
                  <strong>Body</strong>
                  <p>{activeArticle.body}</p>
                </div>
                <div className="stack-item">
                  <strong>Tags</strong>
                  <p>{activeArticle.tags?.length ? activeArticle.tags.join(", ") : "No tags yet."}</p>
                </div>
                <div className="stack-item">
                  <strong>SEO and public readiness</strong>
                  <p>
                    Title length: {activeArticle.title.length} chars | Summary length: {activeArticle.summary?.length ?? 0} chars
                  </p>
                  <p>
                    Public slug: /help/{activeArticle.slug}
                    {activeArticle.tenantSlug ? `?tenant=${activeArticle.tenantSlug}` : ""}
                  </p>
                  {insights ? (
                    <>
                      <p>
                        SEO score {insights.insights.seoScore} | Reading time {insights.insights.readingMinutes} min | Words {insights.insights.bodyWords} | Tags {insights.insights.tagCount}
                      </p>
                      <p>{insights.insights.supportPrompt}</p>
                    </>
                  ) : null}
                </div>
                {readiness ? (
                  <div className="stack-item">
                    <strong>{readiness.isReady ? "Article ready" : "Article blocked"}</strong>
                    <p>
                      Helpful {readiness.helpfulCount} | Not helpful {readiness.notHelpfulCount} | Updated {readiness.updatedHoursAgo.toFixed(1)}h ago
                    </p>
                    <div className="workspace-list">
                      {readiness.blockers.map((blocker) => (
                        <div className="workspace-list-item" key={`kb-blocker-${blocker}`}>
                          <div>
                            <strong>Blocker</strong>
                            <p>{readinessLabel(blocker)}</p>
                          </div>
                        </div>
                      ))}
                      {readiness.warnings.map((warning) => (
                        <div className="workspace-list-item" key={`kb-warning-${warning}`}>
                          <div>
                            <strong>Warning</strong>
                            <p>{readinessLabel(warning)}</p>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                ) : null}
                <div className="stack-item">
                  <strong>Version history</strong>
                  <div className="workspace-list">
                    {versions.length ? versions.map((version) => (
                      <div className="workspace-list-item" key={version.id}>
                        <div>
                          <strong>Version {version.versionNo}</strong>
                          <p>{version.title} | {version.status} | {version.visibility}</p>
                        </div>
                        <div className="workspace-inline-actions">
                          <span>{new Date(version.createdAt).toLocaleString()}</span>
                          <button className="button button-secondary" type="button" onClick={() => void handleRestoreVersion(version.id)}>
                            Restore
                          </button>
                        </div>
                      </div>
                    )) : <p className="muted">No saved versions yet.</p>}
                  </div>
                </div>
                {insights?.insights.relatedArticles?.length ? (
                  <div className="stack-item">
                    <strong>Suggested related coverage</strong>
                    <div className="workspace-list">
                      {insights.insights.relatedArticles.map((item) => (
                        <div className="workspace-list-item" key={`kb-related-${item.id}`}>
                          <div>
                            <strong>{item.title}</strong>
                            <p>{item.category} | {item.visibility} | helpful {item.helpfulCount}</p>
                          </div>
                          <span>{item.relatedScore}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                ) : null}
                {activeArticle.status === "PUBLISHED" && activeArticle.visibility === "PUBLIC" ? (
                  <div className="stack-item">
                    <strong>Public article</strong>
                    <div className="workspace-inline-actions">
                      <Link
                        className="button button-secondary"
                        href={`/help/${activeArticle.slug}${activeArticle.tenantSlug ? `?tenant=${encodeURIComponent(activeArticle.tenantSlug)}` : ""}`}
                        target="_blank"
                      >
                        Open public page
                      </Link>
                      <button
                        className="button button-secondary"
                        type="button"
                        onClick={() => void handleCopyPublicLink(activeArticle)}
                      >
                        Copy public link
                      </button>
                    </div>
                  </div>
                ) : null}
                <div className="stack-item">
                  <strong>Edit article</strong>
                  <form className="auth-form workspace-form" action={(formData) => void handleUpdateArticle(formData)}>
                    <label className="field"><span>Title</span><input name="editTitle" defaultValue={activeArticle.title} required /></label>
                    <label className="field"><span>Slug</span><input name="editSlug" defaultValue={activeArticle.slug} required /></label>
                    <label className="field"><span>Summary</span><textarea name="editSummary" rows={2} defaultValue={activeArticle.summary ?? ""} /></label>
                    <label className="field"><span>Body</span><textarea name="editBody" rows={8} defaultValue={activeArticle.body} required /></label>
                    <label className="field"><span>Category</span><input name="editCategory" defaultValue={activeArticle.category} /></label>
                    <label className="field"><span>Tags</span><input name="editTags" defaultValue={activeArticle.tags?.join(", ") ?? ""} /></label>
                    <label className="field">
                      <span>Status</span>
                      <select name="editStatus" defaultValue={activeArticle.status}>
                        <option value="DRAFT">Draft</option>
                        <option value="PUBLISHED">Published</option>
                        <option value="ARCHIVED">Archived</option>
                      </select>
                    </label>
                    <label className="field">
                      <span>Visibility</span>
                      <select name="editVisibility" defaultValue={activeArticle.visibility}>
                        <option value="INTERNAL">Internal</option>
                        <option value="PUBLIC">Public</option>
                      </select>
                    </label>
                    <button className="button button-secondary" type="submit">Save article changes</button>
                  </form>
                </div>
              </div>
            </>
          ) : (
            <p className="muted">Choose an article to read its content.</p>
          )}
          {error ? <p className="form-error">{error}</p> : null}
        </article>
      </section>
    </SiteFrame>
  );
}
