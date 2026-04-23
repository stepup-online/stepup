"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { SiteFrame } from "../../../components/site-frame";
import { apiRequest } from "../../../lib/auth/api";

type PublicKnowledgeArticle = {
  id: string;
  title: string;
  slug: string;
  summary: string | null;
  body: string;
  category: string;
  tags: string[] | null;
  tenantSlug?: string;
  helpfulCount: number;
  notHelpfulCount: number;
  updatedAt: string;
};

type PublicKnowledgeArticleDetail = {
  article: PublicKnowledgeArticle;
  relatedArticles: PublicKnowledgeArticle[];
  theme?: {
    brandName: string;
    heroTitle: string;
    heroDescription: string;
    primaryColor: string;
    accentColor: string;
    supportLabel: string;
    chatCtaLabel: string;
  };
  tenantName?: string;
};

function buildLiveChatArticleHref(article: PublicKnowledgeArticle, tenant: string) {
  const params = new URLSearchParams({
    tenant,
    articleTitle: article.title,
    articleSlug: article.slug
  });

  if (article.category) {
    params.set("articleCategory", article.category);
  }

  return `/live-chat?${params.toString()}`;
}

function HelpArticleContent({
  params
}: {
  params: Promise<{ slug: string }>;
}) {
  const [tenant, setTenant] = useState("");
  const [slug, setSlug] = useState("");
  const [article, setArticle] = useState<PublicKnowledgeArticle | null>(null);
  const [relatedArticles, setRelatedArticles] = useState<PublicKnowledgeArticle[]>([]);
  const [message, setMessage] = useState("Loading article...");
  const [feedbackMessage, setFeedbackMessage] = useState<string | null>(null);
  const [lastFeedbackHelpful, setLastFeedbackHelpful] = useState<boolean | null>(null);
  const [contactMessage, setContactMessage] = useState<string | null>(null);
  const [theme, setTheme] = useState<PublicKnowledgeArticleDetail["theme"] | null>(null);
  const [tenantName, setTenantName] = useState("");

  useEffect(() => {
    void params.then((resolved) => setSlug(resolved.slug));
  }, [params]);

  useEffect(() => {
    if (typeof window === "undefined") {
      return;
    }

    const searchParams = new URLSearchParams(window.location.search);
    setTenant(searchParams.get("tenant")?.trim() ?? "");
  }, []);

  useEffect(() => {
    if (!slug) {
      return;
    }

    void (async () => {
      if (!tenant) {
        setArticle(null);
        setRelatedArticles([]);
        setMessage("A tenant link is required to open this help article.");
        return;
      }

      setMessage("Loading article...");

      try {
        const result = await apiRequest<PublicKnowledgeArticleDetail>(
          `/api/v1/knowledge-base/public/articles/${slug}?tenant=${encodeURIComponent(tenant)}`
        );
        setArticle(result.article);
        setRelatedArticles(result.relatedArticles);
        setTheme(result.theme ?? null);
        setTenantName(result.tenantName ?? "");
        setMessage("");
      } catch (error) {
        setArticle(null);
        setRelatedArticles([]);
        setMessage(error instanceof Error ? error.message : "Unable to load help article.");
      }
    })();
  }, [slug, tenant]);

  async function handleFeedback(helpful: boolean) {
    if (!article) {
      return;
    }

    setFeedbackMessage("Saving feedback...");

    try {
      const result = await apiRequest<{ helpfulCount: number; notHelpfulCount: number }>(
        `/api/v1/knowledge-base/public/articles/${article.slug}/feedback?tenant=${encodeURIComponent(tenant)}`,
        {
          method: "POST",
          body: JSON.stringify({ helpful })
        }
      );

      setArticle((current) =>
        current
          ? {
              ...current,
              helpfulCount: result.helpfulCount,
              notHelpfulCount: result.notHelpfulCount
            }
          : current
      );
      setLastFeedbackHelpful(helpful);
      setFeedbackMessage(
        helpful
          ? "Thanks, that helped us confirm this article works."
          : "Thanks, we'll improve this article."
      );
    } catch (error) {
      setFeedbackMessage(error instanceof Error ? error.message : "Unable to save feedback.");
    }
  }

  async function handleContactSupport(formData: FormData) {
    if (!article) {
      return;
    }

    setContactMessage("Creating support request...");

    try {
      const result = await apiRequest<{
        ticketId: string;
        inbox: string;
        status: string;
        publicToken?: string | null;
        statusUrl?: string | null;
      }>(
        `/api/v1/knowledge-base/public/articles/${article.slug}/contact?tenant=${encodeURIComponent(tenant)}`,
        {
          method: "POST",
          body: JSON.stringify({
            requesterName: String(formData.get("requesterName") ?? "").trim() || undefined,
            requesterEmail: String(formData.get("requesterEmail") ?? "").trim(),
            requesterPhone: String(formData.get("requesterPhone") ?? "").trim() || undefined,
            message: String(formData.get("requestMessage") ?? "").trim()
          })
        }
      );

      setContactMessage(
        result.statusUrl
          ? `Support request created in ${result.inbox}. Reference: ${result.ticketId}. Track it here: ${result.statusUrl}`
          : `Support request created in ${result.inbox}. Reference: ${result.ticketId}`
      );
    } catch (error) {
      setContactMessage(error instanceof Error ? error.message : "Unable to create support request.");
    }
  }

  return (
    <SiteFrame>
      <section className="page-hero compact-hero">
        <div className="page-copy" style={theme ? { borderLeft: `4px solid ${theme.primaryColor}`, paddingLeft: "1rem" } : undefined}>
          <div className="eyebrow" style={theme ? { color: theme.primaryColor } : undefined}>{theme?.brandName ?? "StepUp Help"}</div>
          <h1 style={theme ? { color: theme.accentColor } : undefined}>{article?.title ?? "Public help article"}</h1>
          <p>
            {article?.summary ??
              "Public support content shared from StepUp Knowledge Base, ready for customers and visitors."}
          </p>
          {tenantName ? <p className="muted">Published by {tenantName}</p> : null}
          <div className="hero-actions">
            <Link className="button button-primary" href={`/help?tenant=${encodeURIComponent(tenant)}`}>
              All help articles
            </Link>
            <Link
              className="button button-secondary"
              href={article && tenant ? buildLiveChatArticleHref(article, tenant) : tenant ? `/live-chat?tenant=${encodeURIComponent(tenant)}` : "/live-chat"}
            >
              {theme?.chatCtaLabel ?? "Contact support"}
            </Link>
          </div>
        </div>
      </section>

      <section className="section workspace-grid">
        <article className="panel auth-card workspace-wide">
          {article ? (
            <div className="stack-list">
              <div className="stack-item">
                <strong>Category</strong>
                <p>{article.category}</p>
                <Link
                  className="button button-secondary"
                  href={`/help?tenant=${encodeURIComponent(tenant)}&category=${encodeURIComponent(article.category)}`}
                >
                  Browse this category
                </Link>
              </div>
              <div className="stack-item">
                <strong>Updated</strong>
                <p>{new Date(article.updatedAt).toLocaleString()}</p>
              </div>
              <div className="stack-item">
                <strong>Feedback</strong>
                <p>{article.helpfulCount} helpful | {article.notHelpfulCount} not helpful</p>
                <div className="workspace-inline-actions">
                  <button className="button button-secondary" type="button" onClick={() => void handleFeedback(true)}>
                    Helpful
                  </button>
                  <button className="button button-secondary" type="button" onClick={() => void handleFeedback(false)}>
                    Not helpful
                  </button>
                </div>
                {feedbackMessage ? <p className="muted">{feedbackMessage}</p> : null}
                {lastFeedbackHelpful === false ? (
                  <div className="workspace-inline-actions">
                    <Link
                      className="button button-primary"
                      href={article && tenant ? buildLiveChatArticleHref(article, tenant) : tenant ? `/live-chat?tenant=${encodeURIComponent(tenant)}` : "/live-chat"}
                    >
                      Chat with support
                    </Link>
                    <a className="button button-secondary" href="#contact-support-form">
                      Create support request
                    </a>
                  </div>
                ) : null}
              </div>
              <div className="stack-item">
                <strong>Article</strong>
                <p>{article.body}</p>
              </div>
              <div className="stack-item">
                <strong>Tags</strong>
                <p>{article.tags?.length ? article.tags.join(", ") : "No tags listed."}</p>
              </div>
              <div className="stack-item">
                <strong>Related help</strong>
                <div className="workspace-list">
                  {relatedArticles.length ? (
                    relatedArticles.map((related) => (
                      <Link
                        className="workspace-list-item"
                        key={related.id}
                        href={`/help/${related.slug}?tenant=${encodeURIComponent(tenant)}`}
                      >
                        <div>
                          <strong>{related.title}</strong>
                          <p>{related.summary ?? related.body.slice(0, 120)}</p>
                        </div>
                        <span>{related.category}</span>
                      </Link>
                    ))
                  ) : (
                    <p className="muted">No related public articles yet.</p>
                  )}
                </div>
              </div>
              <div className="stack-item">
                <strong>Need more help?</strong>
                <p>Send this article context straight into StepUp Desk and let the {theme?.supportLabel ?? "support team"} follow up.</p>
                <form
                  id="contact-support-form"
                  className="auth-form workspace-form"
                  action={(formData) => void handleContactSupport(formData)}
                >
                  <label className="field">
                    <span>Name</span>
                    <input name="requesterName" placeholder="Your name" />
                  </label>
                  <label className="field">
                    <span>Email</span>
                    <input name="requesterEmail" type="email" placeholder="you@example.com" required />
                  </label>
                  <label className="field">
                    <span>Phone</span>
                    <input name="requesterPhone" placeholder="+91..." />
                  </label>
                  <label className="field">
                    <span>What do you still need help with?</span>
                    <textarea
                      name="requestMessage"
                      rows={4}
                      placeholder="Tell support what is still blocked after reading this article."
                      required
                    />
                  </label>
                  {contactMessage ? <p className="muted">{contactMessage}</p> : null}
                  <button className="button button-primary" type="submit">
                    Create {theme?.supportLabel ?? "support"} request
                  </button>
                </form>
              </div>
            </div>
          ) : (
            <p className="muted">{message}</p>
          )}
        </article>
      </section>
    </SiteFrame>
  );
}

export default function HelpArticlePage({
  params
}: {
  params: Promise<{ slug: string }>;
}) {
  return <HelpArticleContent params={params} />;
}
