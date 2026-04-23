"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { SiteFrame } from "../../../components/site-frame";
import { authorizedRequest } from "../../../lib/auth/api";
import { getAuthToken } from "../../../lib/auth/storage";

type VaultItem = {
  id: string;
  name: string;
  category: string;
  value: string;
  valuePreview: string;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
};

type VaultPayload = {
  items: VaultItem[];
  meta: {
    total: number;
    categories: string[];
  };
};

type VaultExportResponse = {
  format: "json" | "csv";
  filename: string;
  content: string;
  summary: {
    generatedAt: string;
    tenantId: string;
    totalItems: number;
    categories: string[];
    filters: {
      category: string | null;
      q: string | null;
    };
  };
};

function downloadFile(filename: string, content: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.append(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

export default function WorkspaceVaultPage() {
  const [data, setData] = useState<VaultPayload | null>(null);
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function loadVault() {
    const token = getAuthToken();

    if (!token) {
      setError("Sign in first to open StepUp Vault.");
      return;
    }

    try {
      const params = new URLSearchParams();
      if (query.trim()) params.set("q", query.trim());
      if (category.trim()) params.set("category", category.trim());
      const payload = await authorizedRequest<VaultPayload>(
        `/api/v1/vault/items${params.toString() ? `?${params.toString()}` : ""}`,
        token
      );
      setData(payload);
      setError(null);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Unable to load vault items.");
    }
  }

  useEffect(() => {
    void loadVault();
  }, [category]);

  async function handleCreate(formData: FormData) {
    const token = getAuthToken();
    if (!token) return;

    setMessage("Saving vault item...");
    try {
      await authorizedRequest("/api/v1/vault/items", token, {
        method: "POST",
        body: JSON.stringify({
          name: String(formData.get("name") ?? "").trim(),
          category: String(formData.get("category") ?? "").trim(),
          value: String(formData.get("value") ?? ""),
          notes: String(formData.get("notes") ?? "").trim() || undefined
        })
      });
      setMessage("Vault item saved.");
      await loadVault();
    } catch (requestError) {
      setMessage(requestError instanceof Error ? requestError.message : "Unable to save vault item.");
    }
  }

  async function handleDelete(id: string) {
    const token = getAuthToken();
    if (!token) return;

    setMessage("Deleting vault item...");
    try {
      await authorizedRequest(`/api/v1/vault/items/${id}`, token, {
        method: "DELETE"
      });
      setMessage("Vault item deleted.");
      await loadVault();
    } catch (requestError) {
      setMessage(requestError instanceof Error ? requestError.message : "Unable to delete vault item.");
    }
  }

  async function handleExport(format: "json" | "csv") {
    const token = getAuthToken();
    if (!token) return;

    setMessage(`Preparing ${format.toUpperCase()} export...`);

    try {
      const params = new URLSearchParams({ format });
      if (query.trim()) params.set("q", query.trim());
      if (category.trim()) params.set("category", category.trim());

      const payload = await authorizedRequest<VaultExportResponse>(
        `/api/v1/vault/export?${params.toString()}`,
        token
      );

      downloadFile(
        payload.filename,
        payload.content,
        format === "json" ? "application/json" : "text/csv;charset=utf-8"
      );
      setMessage(`Exported ${payload.summary.totalItems} vault items.`);
    } catch (requestError) {
      setMessage(requestError instanceof Error ? requestError.message : "Unable to export vault data.");
    }
  }

  return (
    <SiteFrame>
      <section className="page-hero compact-hero">
        <div className="page-copy">
          <div className="eyebrow">StepUp Vault</div>
          <h1>Store tenant secrets in an encrypted workspace vault.</h1>
          <p>
            This first slice gives StepUp a real secrets layer for passwords, tokens, and internal
            notes with encrypted-at-rest storage and audit logs on create and update.
          </p>
          <div className="hero-actions">
            <button className="button button-primary" type="button" onClick={() => void handleExport("json")}>
              Export JSON
            </button>
            <button className="button button-secondary" type="button" onClick={() => void handleExport("csv")}>
              Export CSV
            </button>
            <Link className="button button-secondary" href="/workspace/settings">
              Open Settings
            </Link>
            <Link className="button button-secondary" href="/workspace">
              Back to workspace
            </Link>
          </div>
        </div>
      </section>

      <section className="section workspace-grid">
        <article className="panel auth-card">
          <div className="eyebrow">Create</div>
          <h2>New vault item</h2>
          <form className="auth-form workspace-form" action={(fd) => void handleCreate(fd)}>
            <label className="field"><span>Name</span><input name="name" placeholder="Razorpay live secret" required /></label>
            <label className="field"><span>Category</span><input name="category" placeholder="Payments" required /></label>
            <label className="field"><span>Secret value</span><textarea name="value" rows={4} required /></label>
            <label className="field"><span>Notes</span><textarea name="notes" rows={3} placeholder="What this is used for" /></label>
            <button className="button button-primary" type="submit">Save secret</button>
            {message ? <p className="muted">{message}</p> : null}
            {error ? <p className="form-error">{error}</p> : null}
          </form>
        </article>

        <article className="panel auth-card">
          <div className="eyebrow">Filters</div>
          <h2>Find a secret</h2>
          <div className="auth-form workspace-form">
            <label className="field"><span>Search</span><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search by name or notes" /></label>
            <label className="field">
              <span>Category</span>
              <select value={category} onChange={(event) => setCategory(event.target.value)}>
                <option value="">All categories</option>
                {(data?.meta.categories ?? []).map((item) => (
                  <option key={item} value={item}>{item}</option>
                ))}
              </select>
            </label>
            <button className="button button-secondary" type="button" onClick={() => void loadVault()}>
              Refresh list
            </button>
          </div>
          <div className="workspace-metrics">
            <div><strong>Items</strong><p>{data?.meta.total ?? 0}</p></div>
            <div><strong>Categories</strong><p>{data?.meta.categories.length ?? 0}</p></div>
          </div>
        </article>

        <article className="panel auth-card workspace-wide">
          <div className="eyebrow">Vault items</div>
          <h2>Encrypted secret list</h2>
          <div className="workspace-list">
            {data?.items.length ? (
              data.items.map((item) => (
                <div className="workspace-list-item" key={item.id}>
                  <div>
                    <strong>{item.name}</strong>
                    <p>{item.category}</p>
                    <p>{item.notes ?? "No notes saved."}</p>
                    <p>Preview: {item.valuePreview}</p>
                  </div>
                  <div className="workspace-stack">
                    <span>{new Date(item.updatedAt).toLocaleDateString("en-IN")}</span>
                    <button className="button button-secondary" type="button" onClick={() => void handleDelete(item.id)}>
                      Delete
                    </button>
                  </div>
                </div>
              ))
            ) : (
              <p className="muted">No vault items yet. Save your first secret above.</p>
            )}
          </div>
        </article>
      </section>
    </SiteFrame>
  );
}
