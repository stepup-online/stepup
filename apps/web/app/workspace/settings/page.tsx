"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useLocale } from "../../../components/locale-provider";
import { SiteFrame } from "../../../components/site-frame";
import { apiBase, authorizedRequest } from "../../../lib/auth/api";
import { getAuthToken } from "../../../lib/auth/storage";

type CompanyPayload = {
  id: string;
  slug: string;
  name: string;
  createdAt: string;
  updatedAt: string;
};

type ApiKeyPayload = Array<{
  id: string;
  name: string;
  keyPreview: string;
  scopesJson: string[] | null;
  expiresAt: string | null;
  revokedAt: string | null;
  createdAt: string;
}>;

type WebhookPayload = Array<{
  id: string;
  name: string;
  url: string;
  eventKey: string;
  status: string;
  secretPreview: string | null;
  lastTriggeredAt: string | null;
}>;

type AuditPayload = {
  items: Array<{
    id: string;
    action: string;
    entityType: string;
    entityId: string;
    createdAt: string;
    actor: {
      fullName: string;
      email: string;
    } | null;
  }>;
};

type StorageStatusPayload = {
  status: {
    provider: string;
    bucket: string;
    region: string;
    endpoint: string | null;
    publicBaseUrl: string | null;
    localRoot: string;
    minioConfigured: boolean;
  };
  recentAssets: Array<{
    id: string;
    name: string;
    provider: string;
    contentType: string;
    sizeBytes: number;
    publicUrl: string | null;
    createdAt: string;
  }>;
};

type SettingsReport = {
  company: CompanyPayload | null;
  apiKeys: {
    total: number;
    revoked: number;
  };
  webhooks: {
    total: number;
    paused: number;
  };
  audit: {
    total: number;
  };
  storage: StorageStatusPayload;
};

export default function WorkspaceSettingsPage() {
  const { t } = useLocale();
  const [company, setCompany] = useState<CompanyPayload | null>(null);
  const [apiKeys, setApiKeys] = useState<ApiKeyPayload>([]);
  const [webhooks, setWebhooks] = useState<WebhookPayload>([]);
  const [audit, setAudit] = useState<AuditPayload | null>(null);
  const [storage, setStorage] = useState<StorageStatusPayload | null>(null);
  const [report, setReport] = useState<SettingsReport | null>(null);
  const [companyName, setCompanyName] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function loadData() {
    const token = getAuthToken();
    if (!token) {
      setError("Sign in first to open StepUp Settings.");
      return;
    }

    try {
      const [companyResult, apiKeyResult, webhookResult, auditResult, storageResult] = await Promise.all([
        authorizedRequest<CompanyPayload>("/api/v1/settings/company", token),
        authorizedRequest<ApiKeyPayload>("/api/v1/settings/api-keys", token),
        authorizedRequest<WebhookPayload>("/api/v1/settings/webhooks", token),
        authorizedRequest<AuditPayload>("/api/v1/settings/audit-logs", token),
        authorizedRequest<StorageStatusPayload>("/api/v1/settings/storage", token)
      ]);
      const reportResult = await authorizedRequest<SettingsReport>("/api/v1/settings/report", token);

      setCompany(companyResult);
      setCompanyName(companyResult.name);
      setApiKeys(apiKeyResult);
      setWebhooks(webhookResult);
      setAudit(auditResult);
      setStorage(storageResult);
      setReport(reportResult);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Unable to load settings.");
    }
  }

  useEffect(() => {
    void loadData();
  }, []);

  async function handleCompanySave(formData: FormData) {
    const token = getAuthToken();
    if (!token) return;
    setMessage("Saving company settings...");
    try {
      const updated = await authorizedRequest<CompanyPayload>("/api/v1/settings/company", token, {
        method: "PUT",
        body: JSON.stringify({
          name: String(formData.get("name") ?? "").trim()
        })
      });
      setCompany(updated);
      setCompanyName(updated.name);
      setMessage("Company settings updated.");
      await loadData();
    } catch (requestError) {
      setMessage(requestError instanceof Error ? requestError.message : "Unable to save company settings.");
    }
  }

  async function handleCreateApiKey(formData: FormData) {
    const token = getAuthToken();
    if (!token) return;
    setMessage("Creating API key...");
    try {
      await authorizedRequest("/api/v1/settings/api-keys", token, {
        method: "POST",
        body: JSON.stringify({
          name: String(formData.get("name") ?? "").trim(),
          scopes: String(formData.get("scopes") ?? "")
            .split(",")
            .map((item) => item.trim())
            .filter(Boolean),
          expiresAt: String(formData.get("expiresAt") ?? "").trim() || undefined
        })
      });
      setMessage("API key created.");
      await loadData();
    } catch (requestError) {
      setMessage(requestError instanceof Error ? requestError.message : "Unable to create API key.");
    }
  }

  async function handleRevokeApiKey(id: string) {
    const token = getAuthToken();
    if (!token) return;
    setMessage("Revoking API key...");
    try {
      await authorizedRequest(`/api/v1/settings/api-keys/${id}/revoke`, token, {
        method: "POST",
        body: JSON.stringify({ revoked: true })
      });
      setMessage("API key revoked.");
      await loadData();
    } catch (requestError) {
      setMessage(requestError instanceof Error ? requestError.message : "Unable to revoke API key.");
    }
  }

  async function handleDeleteApiKey(id: string) {
    const token = getAuthToken();
    if (!token) return;
    setMessage("Deleting API key...");
    try {
      await authorizedRequest(`/api/v1/settings/api-keys/${id}`, token, {
        method: "DELETE"
      });
      setMessage("API key deleted.");
      await loadData();
    } catch (requestError) {
      setMessage(requestError instanceof Error ? requestError.message : "Unable to delete API key.");
    }
  }

  async function handleCreateWebhook(formData: FormData) {
    const token = getAuthToken();
    if (!token) return;
    setMessage("Creating webhook...");
    try {
      await authorizedRequest("/api/v1/settings/webhooks", token, {
        method: "POST",
        body: JSON.stringify({
          name: String(formData.get("name") ?? "").trim(),
          url: String(formData.get("url") ?? "").trim(),
          eventKey: String(formData.get("eventKey") ?? "").trim(),
          secretPreview: String(formData.get("secretPreview") ?? "").trim() || undefined
        })
      });
      setMessage("Webhook created.");
      await loadData();
    } catch (requestError) {
      setMessage(requestError instanceof Error ? requestError.message : "Unable to create webhook.");
    }
  }

  async function handleWebhookStatus(id: string, status: "ACTIVE" | "PAUSED") {
    const token = getAuthToken();
    if (!token) return;
    setMessage(status === "ACTIVE" ? "Activating webhook..." : "Pausing webhook...");
    try {
      await authorizedRequest(`/api/v1/settings/webhooks/${id}/status`, token, {
        method: "PATCH",
        body: JSON.stringify({ status })
      });
      setMessage(status === "ACTIVE" ? "Webhook activated." : "Webhook paused.");
      await loadData();
    } catch (requestError) {
      setMessage(requestError instanceof Error ? requestError.message : "Unable to update webhook status.");
    }
  }

  async function handleTestWebhook(id: string) {
    const token = getAuthToken();
    if (!token) return;
    setMessage("Triggering webhook test...");
    try {
      await authorizedRequest(`/api/v1/settings/webhooks/${id}/test`, token, {
        method: "POST"
      });
      setMessage("Webhook test recorded.");
      await loadData();
    } catch (requestError) {
      setMessage(requestError instanceof Error ? requestError.message : "Unable to trigger webhook test.");
    }
  }

  async function handleDeleteWebhook(id: string) {
    const token = getAuthToken();
    if (!token) return;
    setMessage("Deleting webhook...");
    try {
      await authorizedRequest(`/api/v1/settings/webhooks/${id}`, token, {
        method: "DELETE"
      });
      setMessage("Webhook deleted.");
      await loadData();
    } catch (requestError) {
      setMessage(requestError instanceof Error ? requestError.message : "Unable to delete webhook.");
    }
  }

  async function handleExport(format: "json" | "txt" | "csv") {
    const token = getAuthToken();
    if (!token) return;

    try {
      const response = await fetch(`${apiBase}/api/v1/settings/export?format=${format}`, {
        headers: {
          Authorization: `Bearer ${token}`
        }
      });

      if (!response.ok) {
        const body = await response.json().catch(() => ({}));
        throw new Error(body.message ?? "Unable to export settings report.");
      }

      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = `stepup-settings-report.${format}`;
      anchor.click();
      URL.revokeObjectURL(url);
      setMessage(`Settings report exported as ${format.toUpperCase()}.`);
    } catch (requestError) {
      setMessage(requestError instanceof Error ? requestError.message : "Unable to export settings report.");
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

  return (
    <SiteFrame>
      <section className="page-hero compact-hero">
        <div className="page-copy">
          <div className="eyebrow">{t("settings.eyebrow")}</div>
          <h1>{t("settings.hero_title")}</h1>
          <p>{t("settings.hero_body")}</p>
          <div className="hero-actions">
            <Link className="button button-primary" href="/workspace">{t("settings.workspace_hub")}</Link>
            <Link className="button button-secondary" href="/security">Open trust center</Link>
          </div>
        </div>
      </section>

      <section className="section workspace-grid">
        <article className="panel auth-card">
          <div className="eyebrow">{t("settings.company")}</div>
          <h2>{t("settings.tenant_profile")}</h2>
          <form className="auth-form workspace-form" action={(fd) => void handleCompanySave(fd)}>
            <label className="field"><span>{t("settings.company_name")}</span><input name="name" value={companyName} onChange={(event) => setCompanyName(event.target.value)} required /></label>
            <div className="stack-list">
              <div className="stack-item"><strong>Slug</strong><p>{company?.slug ?? "..."}</p></div>
              <div className="stack-item"><strong>{t("settings.created")}</strong><p>{company ? new Date(company.createdAt).toLocaleDateString() : "..."}</p></div>
            </div>
            <button className="button button-secondary" type="submit">{t("settings.save_settings")}</button>
          </form>
        </article>

        <article className="panel auth-card">
          <div className="eyebrow">{t("settings.api_keys")}</div>
          <h2>{t("settings.create_key")}</h2>
          <form className="auth-form workspace-form" action={(fd) => void handleCreateApiKey(fd)}>
            <label className="field"><span>{t("settings.name")}</span><input name="name" placeholder="Build integration key" required /></label>
            <label className="field"><span>{t("settings.scopes")}</span><input name="scopes" placeholder="users.read, campaigns.write" /></label>
            <label className="field"><span>{t("settings.expires_at")}</span><input name="expiresAt" placeholder="2026-12-31T23:59:59.000Z" /></label>
            <button className="button button-secondary" type="submit">{t("settings.create_api_key")}</button>
          </form>
        </article>

        <article className="panel auth-card">
          <div className="eyebrow">{t("settings.storage")}</div>
          <h2>{t("settings.storage_foundation")}</h2>
          <div className="workspace-metrics">
            <div><strong>{t("settings.provider")}</strong><p>{storage?.status.provider ?? "..."}</p></div>
            <div><strong>{t("settings.bucket")}</strong><p>{storage?.status.bucket ?? "..."}</p></div>
            <div><strong>{t("settings.region")}</strong><p>{storage?.status.region ?? "..."}</p></div>
            <div><strong>{t("settings.mode")}</strong><p>{storage?.status.minioConfigured ? t("settings.minio") : t("settings.local_fallback")}</p></div>
          </div>
          <div className="hero-actions">
            <button className="button button-secondary" type="button" onClick={() => void handleExport("json")}>Export JSON</button>
            <button className="button button-secondary" type="button" onClick={() => void handleExport("csv")}>Export CSV</button>
            <button className="button button-secondary" type="button" onClick={() => void handleExport("txt")}>Export TXT</button>
          </div>
          <div className="stack-list">
            <div className="stack-item">
              <strong>{t("settings.endpoint")}</strong>
              <p>{storage?.status.endpoint ?? "Using local storage path for now."}</p>
            </div>
            <div className="stack-item">
              <strong>{t("settings.local_root")}</strong>
              <p>{storage?.status.localRoot ?? "..."}</p>
            </div>
          </div>
        </article>

        <article className="panel auth-card">
          <div className="eyebrow">{t("settings.webhooks")}</div>
          <h2>{t("settings.create_endpoint")}</h2>
          <form className="auth-form workspace-form" action={(fd) => void handleCreateWebhook(fd)}>
            <label className="field"><span>{t("settings.name")}</span><input name="name" placeholder="CRM sync hook" required /></label>
            <label className="field"><span>{t("settings.url")}</span><input name="url" type="url" placeholder="https://example.com/webhooks/stepup" required /></label>
            <label className="field"><span>{t("settings.event_key")}</span><input name="eventKey" placeholder="campaign.sent" required /></label>
            <label className="field"><span>{t("settings.secret_preview")}</span><input name="secretPreview" placeholder="whsec_live_..." /></label>
            <button className="button button-secondary" type="submit">{t("settings.create_webhook")}</button>
          </form>
        </article>

        <article className="panel auth-card workspace-wide">
          <div className="eyebrow">{t("settings.api_access")}</div>
          <h2>{t("settings.tenant_api_keys")}</h2>
          <div className="stack-list">
            <div className="stack-item">
              <strong>Report</strong>
              <p>{report ? `${report.apiKeys.total} keys, ${report.apiKeys.revoked} revoked` : "..."}</p>
            </div>
          </div>
          <div className="workspace-list">
            {apiKeys.length ? apiKeys.map((key) => (
              <div className="workspace-list-item" key={key.id}>
                <div>
                  <strong>{key.name}</strong>
                  <p>{key.keyPreview}</p>
                  <p>{(key.scopesJson ?? []).join(", ") || "No scopes assigned"}</p>
                  <p>Created {new Date(key.createdAt).toLocaleString()}</p>
                  <p>{key.expiresAt ? `Expires ${new Date(key.expiresAt).toLocaleString()}` : "No expiry set"}</p>
                </div>
                <div className="workspace-stack">
                  <span>{key.revokedAt ? t("settings.revoked") : t("settings.active")}</span>
                  <button className="button button-secondary" type="button" onClick={() => void copyText(key.keyPreview, "Key preview")}>
                    Copy preview
                  </button>
                  {!key.revokedAt ? (
                    <button className="button button-secondary" type="button" onClick={() => void handleRevokeApiKey(key.id)}>
                      {t("settings.revoke")}
                    </button>
                  ) : null}
                  <button className="button button-secondary" type="button" onClick={() => void handleDeleteApiKey(key.id)}>
                    Delete
                  </button>
                </div>
              </div>
            )) : <p className="muted">{t("settings.no_api_keys")}</p>}
          </div>
        </article>

        <article className="panel auth-card workspace-wide">
          <div className="eyebrow">{t("settings.stored_assets")}</div>
          <h2>{t("settings.recent_file_assets")}</h2>
          <div className="workspace-list">
            {storage?.recentAssets.length ? storage.recentAssets.map((asset) => (
              <div className="workspace-list-item" key={asset.id}>
                <div>
                  <strong>{asset.name}</strong>
                  <p>{asset.provider} | {asset.contentType} | {asset.sizeBytes} bytes</p>
                  <p>{asset.publicUrl ?? t("settings.no_public_url")}</p>
                </div>
                <div className="workspace-stack">
                  <span>{new Date(asset.createdAt).toLocaleDateString()}</span>
                  {asset.publicUrl ? (
                    <button className="button button-secondary" type="button" onClick={() => void copyText(asset.publicUrl ?? "", "Asset URL")}>
                      Copy URL
                    </button>
                  ) : null}
                  {asset.publicUrl ? (
                    <a className="button button-secondary" href={asset.publicUrl} target="_blank" rel="noreferrer">
                      Open file
                    </a>
                  ) : null}
                </div>
              </div>
            )) : <p className="muted">{t("settings.no_assets")}</p>}
          </div>
        </article>

        <article className="panel auth-card workspace-wide">
          <div className="eyebrow">{t("settings.outbound_hooks")}</div>
          <h2>{t("settings.webhook_endpoints")}</h2>
          <div className="stack-list">
            <div className="stack-item">
              <strong>Webhook report</strong>
              <p>{report ? `${report.webhooks.total} hooks, ${report.webhooks.paused} paused` : "..."}</p>
            </div>
          </div>
          <div className="workspace-list">
            {webhooks.length ? webhooks.map((webhook) => (
              <div className="workspace-list-item" key={webhook.id}>
                <div>
                  <strong>{webhook.name}</strong>
                  <p>{webhook.url}</p>
                  <p>{webhook.eventKey}</p>
                  <p>{webhook.secretPreview ? `Secret ${webhook.secretPreview}` : "No secret preview"}</p>
                  <p>{webhook.lastTriggeredAt ? `Last triggered ${new Date(webhook.lastTriggeredAt).toLocaleString()}` : "Never triggered yet"}</p>
                </div>
                <div className="workspace-stack">
                  <span>{webhook.status}</span>
                  <button className="button button-secondary" type="button" onClick={() => void copyText(webhook.url, "Webhook URL")}>
                    Copy URL
                  </button>
                  <button className="button button-secondary" type="button" onClick={() => void handleTestWebhook(webhook.id)}>
                    Test
                  </button>
                  <button
                    className="button button-secondary"
                    type="button"
                    onClick={() => void handleWebhookStatus(webhook.id, webhook.status === "ACTIVE" ? "PAUSED" : "ACTIVE")}
                  >
                    {webhook.status === "ACTIVE" ? "Pause" : "Activate"}
                  </button>
                  <button className="button button-secondary" type="button" onClick={() => void handleDeleteWebhook(webhook.id)}>
                    Delete
                  </button>
                </div>
              </div>
            )) : <p className="muted">{t("settings.no_webhooks")}</p>}
          </div>
        </article>

        <article className="panel auth-card workspace-wide">
          <div className="eyebrow">{t("settings.recent_audit")}</div>
          <h2>{t("settings.configuration_activity")}</h2>
          <div className="workspace-list">
            {audit?.items.length ? audit.items.map((entry) => (
              <div className="workspace-list-item" key={entry.id}>
                <div>
                  <strong>{entry.action}</strong>
                  <p>{entry.actor?.fullName ?? "System"} on {entry.entityType}:{entry.entityId}</p>
                </div>
                <span>{new Date(entry.createdAt).toLocaleString()}</span>
              </div>
            )) : <p className="muted">{t("settings.no_audit")}</p>}
          </div>
          {message ? <p className="muted">{message}</p> : null}
          {error ? <p className="form-error">{error}</p> : null}
        </article>
      </section>
    </SiteFrame>
  );
}
