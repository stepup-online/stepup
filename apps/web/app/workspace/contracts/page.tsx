"use client";

import { useEffect, useState } from "react";
import { SiteFrame } from "../../../components/site-frame";
import { authorizedRequest } from "../../../lib/auth/api";
import { getAuthToken } from "../../../lib/auth/storage";

type Contract = {
  id: string;
  title: string;
  status: string;
  content: string;
  value?: number;
  partyName?: string;
  partyEmail?: string;
  createdAt: string;
};

export default function WorkspaceContractsPage() {
  const [contracts, setContracts] = useState<Contract[]>([]);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState<string | null>(null);

  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [status, setStatus] = useState("DRAFT");

  async function loadContracts() {
    const token = getAuthToken();
    if (!token) {
      setMessage("Sign in to view contracts.");
      setLoading(false);
      return;
    }

    try {
      const payload = await authorizedRequest<{ items: Contract[] }>("/api/v1/contracts", token);
      setContracts(payload.items);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Failed to load contracts.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadContracts();
  }, []);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    const token = getAuthToken();
    if (!token) return;

    setMessage("Creating contract...");
    try {
      await authorizedRequest("/api/v1/contracts", token, {
        method: "POST",
        body: JSON.stringify({ title, content, status })
      });
      setMessage("Contract created.");
      setTitle("");
      setContent("");
      setStatus("DRAFT");
      void loadContracts();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Failed to create contract.");
    }
  }

  async function handleDelete(id: string) {
    const token = getAuthToken();
    if (!token) return;

    setMessage("Deleting contract...");
    try {
      await authorizedRequest(`/api/v1/contracts/${id}`, token, {
        method: "DELETE"
      });
      setMessage("Contract deleted.");
      void loadContracts();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Failed to delete contract.");
    }
  }

  return (
    <SiteFrame>
      <section className="page-hero compact-hero">
        <div className="page-copy">
          <div className="eyebrow">Contracts</div>
          <h1>Contract Lifecycle Management</h1>
          <p>
            This module provides a foundation for contract management, including templates, clauses,
            approvals, and e-sign tracking for the Legal suite.
          </p>
        </div>
      </section>

      <section className="section workspace-grid">
        <article className="panel auth-card workspace-wide">
          <div className="eyebrow">New</div>
          <h2>Create contract</h2>
          <form className="auth-form workspace-form" onSubmit={handleCreate}>
            <label className="field">
              <span>Title</span>
              <input value={title} onChange={(e) => setTitle(e.target.value)} required />
            </label>
            <label className="field">
              <span>Content</span>
              <textarea value={content} onChange={(e) => setContent(e.target.value)} required rows={4} />
            </label>
            <label className="field">
              <span>Status</span>
              <select value={status} onChange={(e) => setStatus(e.target.value)}>
                <option value="DRAFT">Draft</option>
                <option value="REVIEW">Review</option>
                <option value="APPROVED">Approved</option>
                <option value="SIGNED">Signed</option>
                <option value="EXPIRED">Expired</option>
              </select>
            </label>
            <button className="button button-primary" type="submit">
              Create
            </button>
          </form>
          {message && <p className="muted">{message}</p>}
        </article>

        <article className="panel auth-card workspace-wide">
          <div className="eyebrow">Directory</div>
          <h2>Tenant contracts</h2>
          <div className="workspace-list">
            {loading ? (
              <p className="muted">Loading contracts...</p>
            ) : contracts.length > 0 ? (
              contracts.map((c) => (
                <div className="workspace-list-item" key={c.id}>
                  <div>
                    <strong>{c.title}</strong>
                    <p className="muted">
                      Status: {c.status} | Created: {new Date(c.createdAt).toLocaleDateString()}
                    </p>
                    <p className="muted">{c.content.slice(0, 100)}...</p>
                  </div>
                  <button className="button button-secondary" type="button" onClick={() => handleDelete(c.id)}>
                    Delete
                  </button>
                </div>
              ))
            ) : (
              <p className="muted">No contracts found in this tenant.</p>
            )}
          </div>
        </article>
      </section>
    </SiteFrame>
  );
}
