"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { SiteFrame } from "../../../components/site-frame";
import { authorizedRequest } from "../../../lib/auth/api";
import { getAuthToken } from "../../../lib/auth/storage";
import { Shield, Key, FileJson, Download, Plus, Trash } from "lucide-react";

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

type VaultTotp = {
  id: string;
  name: string;
  issuer: string;
  account: string;
  createdAt: string;
};

type VaultPolicy = {
  id: string;
  name: string;
  allowedCategories: string[];
  allowedRoles: string[];
  requireApproval: boolean;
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

export default function WorkspaceVaultPage() {
  const [activeTab, setActiveTab] = useState<"items" | "totp" | "policies">("items");
  const [data, setData] = useState<VaultPayload | null>(null);
  const [totps, setTotps] = useState<VaultTotp[]>([]);
  const [policies, setPolicies] = useState<VaultPolicy[]>([]);
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function loadVault() {
    const token = getAuthToken();
    if (!token) return setError("Sign in first to open StepUp Vault.");

    try {
      if (activeTab === "items") {
        const params = new URLSearchParams();
        if (query.trim()) params.set("q", query.trim());
        if (category.trim()) params.set("category", category.trim());
        const payload = await authorizedRequest<VaultPayload>(
          `/api/v1/vault/items${params.toString() ? `?${params.toString()}` : ""}`,
          token
        );
        setData(payload);
      } else if (activeTab === "totp") {
        const payload = await authorizedRequest<VaultTotp[]>("/api/v1/vault/totp", token);
        setTotps(payload);
      } else if (activeTab === "policies") {
        const payload = await authorizedRequest<VaultPolicy[]>("/api/v1/vault/policies", token);
        setPolicies(payload);
      }
      setError(null);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Unable to load vault data.");
    }
  }

  useEffect(() => {
    void loadVault();
  }, [category, activeTab]);

  async function handleCreateItem(formData: FormData) {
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

  async function handleCreateTotp(formData: FormData) {
    const token = getAuthToken();
    if (!token) return;

    setMessage("Creating TOTP...");
    try {
      await authorizedRequest("/api/v1/vault/totp", token, {
        method: "POST",
        body: JSON.stringify({
          name: String(formData.get("name") ?? "").trim(),
          issuer: String(formData.get("issuer") ?? "").trim(),
          account: String(formData.get("account") ?? "").trim(),
        })
      });
      setMessage("TOTP generated.");
      await loadVault();
    } catch (requestError) {
      setMessage(requestError instanceof Error ? requestError.message : "Unable to create TOTP.");
    }
  }

  async function handleCreatePolicy(formData: FormData) {
    const token = getAuthToken();
    if (!token) return;

    setMessage("Creating Policy...");
    try {
      await authorizedRequest("/api/v1/vault/policies", token, {
        method: "POST",
        body: JSON.stringify({
          name: String(formData.get("name") ?? "").trim(),
          allowedCategories: String(formData.get("categories") ?? "").split(",").map(s => s.trim()),
          allowedRoles: String(formData.get("roles") ?? "").split(",").map(s => s.trim()),
          requireApproval: formData.get("requireApproval") === "on",
        })
      });
      setMessage("Policy created.");
      await loadVault();
    } catch (requestError) {
      setMessage(requestError instanceof Error ? requestError.message : "Unable to create policy.");
    }
  }

  async function handleDeleteItem(id: string) {
    const token = getAuthToken();
    if (!token) return;

    setMessage("Deleting vault item...");
    try {
      await authorizedRequest(`/api/v1/vault/items/${id}`, token, { method: "DELETE" });
      setMessage("Vault item deleted.");
      await loadVault();
    } catch (requestError) {
      setMessage(requestError instanceof Error ? requestError.message : "Unable to delete vault item.");
    }
  }

  return (
    <SiteFrame>
      <section className="page-hero compact-hero">
        <div className="page-copy">
          <div className="eyebrow flex items-center gap-2"><Shield className="w-4 h-4" /> StepUp Vault</div>
          <h1>Store tenant secrets in an encrypted workspace vault.</h1>
          <p>
            Secure password manager, multi-factor codes, and access policies with zero-knowledge
            encryption algorithms and full audit tracking.
          </p>
          <div className="hero-actions">
            <Link className="button button-secondary" href="/workspace/settings">Open Settings</Link>
          </div>
        </div>
      </section>

      <section className="section workspace-grid">
        <div className="flex gap-4 border-b pb-4 mb-4 col-span-full">
          <button className={`button ${activeTab === "items" ? "button-primary" : "button-secondary"}`} onClick={() => setActiveTab("items")}>Secrets</button>
          <button className={`button ${activeTab === "totp" ? "button-primary" : "button-secondary"}`} onClick={() => setActiveTab("totp")}>Authenticator Codes</button>
          <button className={`button ${activeTab === "policies" ? "button-primary" : "button-secondary"}`} onClick={() => setActiveTab("policies")}>Access Policies</button>
        </div>

        {error && <div className="col-span-full form-error mb-4">{error}</div>}
        {message && <div className="col-span-full muted mb-4">{message}</div>}

        {activeTab === "items" && (
          <>
            <article className="panel auth-card">
              <div className="eyebrow">Create</div>
              <h2>New vault item</h2>
              <form className="auth-form workspace-form" action={handleCreateItem}>
                <label className="field"><span>Name</span><input name="name" placeholder="Razorpay live secret" required /></label>
                <label className="field"><span>Category</span><input name="category" placeholder="Payments" required /></label>
                <label className="field"><span>Secret value</span><textarea name="value" rows={4} required /></label>
                <label className="field"><span>Notes</span><textarea name="notes" rows={3} placeholder="What this is used for" /></label>
                <button className="button button-primary" type="submit"><Plus className="w-4 h-4 mr-2 inline" />Save secret</button>
              </form>
            </article>

            <article className="panel auth-card workspace-wide">
              <div className="eyebrow flex justify-between">
                Vault items
                <div className="flex gap-2">
                  <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search..." className="text-sm px-2 py-1 border rounded" />
                  <select value={category} onChange={(e) => setCategory(e.target.value)} className="text-sm px-2 py-1 border rounded">
                    <option value="">All categories</option>
                    {(data?.meta.categories ?? []).map(c => <option key={c} value={c}>{c}</option>)}
                  </select>
                </div>
              </div>
              <h2>Encrypted secret list</h2>
              <div className="workspace-list">
                {data?.items.length ? (
                  data.items.map((item) => (
                    <div className="workspace-list-item" key={item.id}>
                      <div>
                        <strong>{item.name}</strong>
                        <p>{item.category}</p>
                        <p className="font-mono text-xs mt-1 bg-gray-100 p-1 rounded">{item.valuePreview}</p>
                      </div>
                      <div className="workspace-stack text-right">
                        <span className="text-sm muted">{new Date(item.updatedAt).toLocaleDateString()}</span>
                        <button className="button button-secondary text-red-600 border-red-200" onClick={() => handleDeleteItem(item.id)}>
                          <Trash className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ))
                ) : <p className="muted">No vault items found.</p>}
              </div>
            </article>
          </>
        )}

        {activeTab === "totp" && (
          <>
            <article className="panel auth-card">
              <div className="eyebrow">Authenticator</div>
              <h2>New TOTP</h2>
              <form className="auth-form workspace-form" action={handleCreateTotp}>
                <label className="field"><span>Name</span><input name="name" placeholder="AWS Root" required /></label>
                <label className="field"><span>Issuer</span><input name="issuer" placeholder="Amazon Web Services" required /></label>
                <label className="field"><span>Account</span><input name="account" placeholder="admin@stepup.net" required /></label>
                <button className="button button-primary" type="submit"><Key className="w-4 h-4 mr-2 inline" />Generate TOTP</button>
              </form>
            </article>

            <article className="panel auth-card workspace-wide">
              <div className="eyebrow">Codes</div>
              <h2>Generated Authenticator Tokens</h2>
              <div className="workspace-list">
                {totps.length ? (
                  totps.map(totp => (
                    <div className="workspace-list-item" key={totp.id}>
                      <div>
                        <strong>{totp.name}</strong>
                        <p>{totp.issuer} ({totp.account})</p>
                      </div>
                      <div className="workspace-stack text-right">
                        <span className="text-sm muted">Created {new Date(totp.createdAt).toLocaleDateString()}</span>
                      </div>
                    </div>
                  ))
                ) : <p className="muted">No TOTP tokens created yet.</p>}
              </div>
            </article>
          </>
        )}

        {activeTab === "policies" && (
          <>
            <article className="panel auth-card">
              <div className="eyebrow">Governance</div>
              <h2>New Access Policy</h2>
              <form className="auth-form workspace-form" action={handleCreatePolicy}>
                <label className="field"><span>Policy Name</span><input name="name" placeholder="Finance Read Access" required /></label>
                <label className="field"><span>Allowed Categories (comma separated)</span><input name="categories" placeholder="Payments, Payroll" required /></label>
                <label className="field"><span>Allowed Roles (comma separated)</span><input name="roles" placeholder="ADMIN, MANAGER" required /></label>
                <label className="field flex items-center gap-2">
                  <input type="checkbox" name="requireApproval" />
                  <span>Require Manual Approval for Reveal</span>
                </label>
                <button className="button button-primary" type="submit"><Shield className="w-4 h-4 mr-2 inline" />Create Policy</button>
              </form>
            </article>

            <article className="panel auth-card workspace-wide">
              <div className="eyebrow">Enforced Rules</div>
              <h2>Vault Access Policies</h2>
              <div className="workspace-list">
                {policies.length ? (
                  policies.map(policy => (
                    <div className="workspace-list-item" key={policy.id}>
                      <div>
                        <strong>{policy.name}</strong>
                        <div className="flex gap-2 mt-1">
                          <span className="text-xs bg-blue-100 text-blue-800 px-2 py-1 rounded">Categories: {policy.allowedCategories.join(", ")}</span>
                          <span className="text-xs bg-purple-100 text-purple-800 px-2 py-1 rounded">Roles: {policy.allowedRoles.join(", ")}</span>
                        </div>
                        {policy.requireApproval && <p className="text-sm text-amber-600 mt-2 font-medium">Approval Required</p>}
                      </div>
                    </div>
                  ))
                ) : <p className="muted">No policies enforced.</p>}
              </div>
            </article>
          </>
        )}
      </section>
    </SiteFrame>
  );
}
