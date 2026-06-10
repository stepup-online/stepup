"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { SiteFrame } from "../../components/site-frame";
import { apiRequest } from "../../lib/auth/api";


type PublicKnowledgeArticle = {
  id: string;
  title: string;
  slug: string;
  summary: string | null;
  body: string;
  category: string;
  tags: string[] | null;
  tenantSlug?: string;
  updatedAt: string;
};

type PublicKnowledgeResponse = {
  items: PublicKnowledgeArticle[];
  meta: {
    total: number;
  };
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

function HelpIndexContent() {
  const [tenant, setTenant] = useState("");
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("");
  const [articles, setArticles] = useState<PublicKnowledgeArticle[]>([]);
  const [message, setMessage] = useState<string | null>(null);
  const [knownCategories, setKnownCategories] = useState<string[]>([]);
  const [theme, setTheme] = useState<PublicKnowledgeResponse["theme"] | null>(null);
  const [tenantName, setTenantName] = useState<string>("");

  useEffect(() => {
    if (typeof window === "undefined") {
      return;
    }

    const searchParams = new URLSearchParams(window.location.search);
    setTenant(searchParams.get("tenant")?.trim() ?? "");
    setCategory(searchParams.get("category")?.trim() ?? "");
  }, []);

  async function loadArticles(search = query, nextCategory = category) {
    if (!tenant) {
      setArticles([]);
      setMessage("A tenant link is required to open public help content.");
      return;
    }

    setMessage("Loading help articles...");

    try {
      const queryParams = new URLSearchParams({ tenant });
      if (search.trim()) {
        queryParams.set("q", search.trim());
      }
      if (nextCategory.trim()) {
        queryParams.set("category", nextCategory.trim());
      }
      const result = await apiRequest<PublicKnowledgeResponse>(
        `/api/v1/knowledge-base/public/articles?${queryParams.toString()}`
      );
      setArticles(result.items);
      setTheme(result.theme ?? null);
      setTenantName(result.tenantName ?? "");
      setKnownCategories((current) => {
        const merged = new Set([
          ...current,
          ...result.items.map((item) => item.category).filter(Boolean)
        ]);
        return Array.from(merged).sort((left, right) => left.localeCompare(right));
      });
      setMessage(result.items.length ? null : "No public help articles matched.");
    } catch (error) {
      setArticles([]);
      setMessage(error instanceof Error ? error.message : "Unable to load help articles.");
    }
  }

  useEffect(() => {
    void loadArticles("", category);
  }, [tenant, category]);

  useEffect(() => {
    if (typeof window === "undefined" || !tenant) {
      return;
    }

    const params = new URLSearchParams();
    params.set("tenant", tenant);
    if (category.trim()) {
      params.set("category", category.trim());
    }
    if (query.trim()) {
      params.set("q", query.trim());
    }

    window.history.replaceState({}, "", `/help?${params.toString()}`);
  }, [tenant, category, query]);

  const visibleCategories = useMemo(
    () =>
      Array.from(
        new Set([
          ...knownCategories,
          ...articles.map((article) => article.category).filter(Boolean)
        ])
      ).sort((left, right) => left.localeCompare(right)),
    [articles, knownCategories]
  );

  return (
    <SiteFrame>
      <section className="page-hero compact-hero">
        <div className="page-copy" style={theme ? { borderLeft: `4px solid ${theme.primaryColor}`, paddingLeft: "1rem" } : undefined}>
          <div className="eyebrow" style={theme ? { color: theme.primaryColor } : undefined}>{theme?.brandName ?? "StepUp Help"}</div>
          <h1 style={theme ? { color: theme.accentColor } : undefined}>{theme?.heroTitle ?? "Browse public help articles shared from support."}</h1>
          <p>
            {theme?.heroDescription ??
              "This is the first customer-facing knowledge layer for public troubleshooting, setup, and how-to content."}
          </p>
          {tenantName ? <p className="muted">Published by {tenantName}</p> : null}
          <div className="hero-actions">
            <Link className="button button-primary" href="/workspace/knowledge-base">
              Open Knowledge Base
            </Link>
            <Link className="button button-secondary" href={tenant ? `/live-chat?tenant=${encodeURIComponent(tenant)}` : "/live-chat"}>
              {theme?.chatCtaLabel ?? "Open Live Chat"}
            </Link>
          </div>
        </div>
      </section>

      <section className="section workspace-grid">
        <article className="panel auth-card">
          <div className="eyebrow">Search</div>
          <h2>Find an answer</h2>
          <form
            className="auth-form workspace-form"
            action={(formData) => {
              const nextQuery = String(formData.get("query") ?? "");
              setQuery(nextQuery);
              void loadArticles(nextQuery, category);
            }}
          >
            <label className="field">
              <span>Search public help</span>
              <input name="query" defaultValue={query} placeholder="Payments, setup, booking, support" />
            </label>
            <button className="button button-secondary" type="submit">
              Search
            </button>
          </form>
          {visibleCategories.length ? (
            <div className="build-chip-grid">
              <button
                className={`build-check-chip${!category ? " is-active" : ""}`}
                type="button"
                onClick={() => setCategory("")}
              >
                All categories
              </button>
              {visibleCategories.map((item) => (
                <button
                  key={item}
                  className={`build-check-chip${category === item ? " is-active" : ""}`}
                  type="button"
                  onClick={() => setCategory(item)}
                >
                  {item}
                </button>
              ))}
            </div>
          ) : null}
          {message ? <p className="muted">{message}</p> : null}
        </article>

        <article className="panel auth-card workspace-wide">
          <div className="eyebrow">Articles</div>
          <h2>Published help</h2>
          <div className="workspace-list">
            {articles.length ? (
              articles.map((article) => (
                <Link
                  className="workspace-list-item"
                  key={article.id}
                  href={`/help/${article.slug}?tenant=${encodeURIComponent(tenant)}`}
                >
                  <div>
                    <strong>{article.title}</strong>
                    <p>{article.summary ?? article.body.slice(0, 180)}</p>
                    <p>{article.category}</p>
                  </div>
                  <span>{new Date(article.updatedAt).toLocaleDateString()}</span>
                </Link>
              ))
            ) : (
              <p className="muted">No public help articles available yet.</p>
            )}
          </div>
        </article>
      </section>
    </SiteFrame>
  );
}

export default function HelpIndexPage() {
  return <HelpIndexContent />;
}
