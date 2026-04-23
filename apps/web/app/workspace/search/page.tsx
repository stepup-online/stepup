"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { SiteFrame } from "../../../components/site-frame";
import { authorizedRequest } from "../../../lib/auth/api";
import { getAuthToken } from "../../../lib/auth/storage";

type SearchResultItem = {
  id: string;
  module: string;
  entityType: string;
  title: string;
  snippet: string;
  href: string;
  score: number;
  lane: "keyword" | "knowledge";
  metadata?: Record<string, unknown>;
};

type SearchPayload = {
  query: string;
  mode: "keyword" | "blended";
  total: number;
  tookMs: number;
  grouped: Record<string, SearchResultItem[]>;
  items: SearchResultItem[];
};

export default function WorkspaceSearchPage() {
  const [query, setQuery] = useState("invoice");
  const [mode, setMode] = useState<"keyword" | "blended">("blended");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [results, setResults] = useState<SearchPayload | null>(null);

  async function runSearch(nextQuery = query, nextMode = mode) {
    const token = getAuthToken();

    if (!token) {
      setMessage("Sign in again to use tenant search.");
      setResults(null);
      return;
    }

    if (nextQuery.trim().length < 2) {
      setMessage("Enter at least two characters to search.");
      setResults(null);
      return;
    }

    setLoading(true);
    setMessage("Searching workspace data...");

    try {
      const params = new URLSearchParams({
        q: nextQuery.trim(),
        mode: nextMode,
        limit: "24"
      });

      const payload = await authorizedRequest<SearchPayload>(`/api/v1/search?${params.toString()}`, token);
      setResults(payload);
      setMessage(`Found ${payload.total} results in ${payload.tookMs}ms.`);
    } catch (error) {
      setResults(null);
      setMessage(error instanceof Error ? error.message : "Unable to search workspace data.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void runSearch("invoice", "blended");
  }, []);

  return (
    <SiteFrame>
      <section className="page-hero compact-hero">
        <div className="page-copy">
          <div className="eyebrow">Search</div>
          <h1>Tenant-wide search for projects, docs, tickets, finance, and ATMA knowledge.</h1>
          <p>
            This foundation slice gives StepUp a shared search lane instead of isolated module filters. It
            now spans projects, docs, desk, invoicing, books, payroll, GST, billing, reports, automate,
            and ATMA knowledge so teams can find context faster from one entry point.
          </p>
        </div>
      </section>

      <section className="section workspace-grid">
        <article className="panel auth-card workspace-wide">
          <div className="eyebrow">Query</div>
          <h2>Search workspace data</h2>
          <form
            className="auth-form workspace-form"
            action={(formData) => {
              const nextQuery = String(formData.get("q") ?? "").trim();
              const nextMode = String(formData.get("mode") ?? "blended") as "keyword" | "blended";
              setQuery(nextQuery);
              setMode(nextMode);
              void runSearch(nextQuery, nextMode);
            }}
          >
            <label className="field">
              <span>Search</span>
              <input
                name="q"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="invoice, payroll, renewal, onboarding..."
              />
            </label>
            <label className="field">
              <span>Mode</span>
              <select name="mode" value={mode} onChange={(event) => setMode(event.target.value as "keyword" | "blended")}>
                <option value="blended">Blended</option>
                <option value="keyword">Keyword only</option>
              </select>
            </label>
            <button className="button button-primary" type="submit" disabled={loading}>
              {loading ? "Searching..." : "Run search"}
            </button>
          </form>
          {message ? <p className="muted">{message}</p> : null}
          {results ? (
            <div className="workspace-metrics">
              <div>
                <strong>Results</strong>
                <p>{results.total}</p>
              </div>
              <div>
                <strong>Mode</strong>
                <p>{results.mode}</p>
              </div>
              <div>
                <strong>Latency</strong>
                <p>{results.tookMs} ms</p>
              </div>
              <div>
                <strong>Modules hit</strong>
                <p>{Object.keys(results.grouped).length}</p>
              </div>
            </div>
          ) : null}
        </article>

        <article className="panel auth-card workspace-wide">
          <div className="eyebrow">Results</div>
          <h2>Ranked tenant search results</h2>
          <div className="workspace-list">
            {results?.items.length ? (
              results.items.map((item) => (
                <div className="workspace-list-item" key={`${item.module}:${item.id}`}>
                  <div>
                    <strong>{item.title}</strong>
                    <p>{item.snippet || "No snippet available."}</p>
                    <p>
                      {item.module} | {item.entityType} | {item.lane} | score {item.score}
                    </p>
                  </div>
                  <Link className="button button-secondary" href={item.href}>
                    Open {item.module}
                  </Link>
                </div>
              ))
            ) : (
              <p className="muted">Run a search to see ranked results across the tenant.</p>
            )}
          </div>
        </article>
      </section>
    </SiteFrame>
  );
}
