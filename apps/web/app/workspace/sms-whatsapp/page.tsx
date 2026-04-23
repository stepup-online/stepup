"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { SiteFrame } from "../../../components/site-frame";
import { authorizedRequest } from "../../../lib/auth/api";
import { getAuthToken } from "../../../lib/auth/storage";

const smsWhatsAppStatuses = ["DRAFT", "SCHEDULED", "ACTIVE", "PAUSED", "SENT", "ARCHIVED"] as const;
const smsWhatsAppChannels = ["SMS", "WHATSAPP"] as const;

type SmsWhatsAppCampaign = {
  id: string;
  name: string;
  slug: string;
  channel: string;
  status: string;
  audience: string | null;
  templateName: string | null;
  messageBody: string;
  scheduledAt: string | null;
  deliveredCount: number;
  failedCount: number;
};

type SmsWhatsAppSummary = {
  totalCampaigns: number;
  smsCampaigns: number;
  whatsappCampaigns: number;
  activeCampaigns: number;
  sentCampaigns: number;
  deliveredCount: number;
  failedCount: number;
};

function toDatetimeLocalValue(value: string | null | undefined) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const offset = date.getTimezoneOffset();
  return new Date(date.getTime() - offset * 60000).toISOString().slice(0, 16);
}

function toIsoDate(value: FormDataEntryValue | null) {
  const input = String(value ?? "").trim();
  if (!input) return undefined;
  return new Date(input).toISOString();
}

export default function WorkspaceSmsWhatsAppPage() {
  const [campaigns, setCampaigns] = useState<SmsWhatsAppCampaign[]>([]);
  const [summary, setSummary] = useState<SmsWhatsAppSummary | null>(null);
  const [activeId, setActiveId] = useState("");
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [channelFilter, setChannelFilter] = useState<string>("ALL");
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const activeCampaign = useMemo(
    () => campaigns.find((campaign) => campaign.id === activeId) ?? campaigns[0] ?? null,
    [activeId, campaigns]
  );

  async function loadData() {
    const token = getAuthToken();
    if (!token) {
      setError("Sign in first to open StepUp SMS & WhatsApp.");
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const params = new URLSearchParams();
      if (query.trim()) {
        params.set("q", query.trim());
      }
      if (statusFilter !== "ALL") {
        params.set("status", statusFilter);
      }
      if (channelFilter !== "ALL") {
        params.set("channel", channelFilter);
      }

      const campaignUrl = params.toString()
        ? `/api/v1/sms-whatsapp/campaigns?${params.toString()}`
        : "/api/v1/sms-whatsapp/campaigns";

      const [campaignResult, summaryResult] = await Promise.all([
        authorizedRequest<SmsWhatsAppCampaign[]>(campaignUrl, token),
        authorizedRequest<SmsWhatsAppSummary>("/api/v1/sms-whatsapp/summary", token)
      ]);
      setCampaigns(campaignResult);
      setSummary(summaryResult);
      setActiveId((current) =>
        campaignResult.some((campaign) => campaign.id === current) ? current : campaignResult[0]?.id ?? ""
      );
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Unable to load SMS/WhatsApp campaigns.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadData();
  }, [query, statusFilter, channelFilter]);

  async function handleCreate(formData: FormData) {
    const token = getAuthToken();
    if (!token) return;
    setMessage("Creating SMS/WhatsApp campaign...");
    try {
      await authorizedRequest("/api/v1/sms-whatsapp/campaigns", token, {
        method: "POST",
        body: JSON.stringify({
          name: String(formData.get("name") ?? "").trim(),
          slug: String(formData.get("slug") ?? "").trim(),
          channel: String(formData.get("channel") ?? "SMS"),
          audience: String(formData.get("audience") ?? "").trim() || undefined,
          templateName: String(formData.get("templateName") ?? "").trim() || undefined,
          messageBody: String(formData.get("messageBody") ?? "").trim(),
          status: String(formData.get("status") ?? "DRAFT"),
          scheduledAt: toIsoDate(formData.get("scheduledAt"))
        })
      });
      setMessage("Campaign created.");
      await loadData();
    } catch (requestError) {
      setMessage(requestError instanceof Error ? requestError.message : "Unable to create campaign.");
    }
  }

  async function handleUpdate(formData: FormData) {
    const token = getAuthToken();
    if (!token || !activeCampaign) return;
    setMessage("Saving campaign...");
    try {
      await authorizedRequest(`/api/v1/sms-whatsapp/campaigns/${activeCampaign.id}`, token, {
        method: "PATCH",
        body: JSON.stringify({
          name: String(formData.get("name") ?? "").trim(),
          slug: String(formData.get("slug") ?? "").trim(),
          channel: String(formData.get("channel") ?? activeCampaign.channel),
          audience: String(formData.get("audience") ?? "").trim() || undefined,
          templateName: String(formData.get("templateName") ?? "").trim() || undefined,
          messageBody: String(formData.get("messageBody") ?? "").trim(),
          status: String(formData.get("status") ?? activeCampaign.status),
          scheduledAt: toIsoDate(formData.get("scheduledAt"))
        })
      });
      setMessage("Campaign updated.");
      await loadData();
    } catch (requestError) {
      setMessage(requestError instanceof Error ? requestError.message : "Unable to update campaign.");
    }
  }

  async function handleUpdateStatus(formData: FormData) {
    const token = getAuthToken();
    if (!token || !activeCampaign) return;
    setMessage("Updating delivery state...");
    try {
      await authorizedRequest(`/api/v1/sms-whatsapp/campaigns/${activeCampaign.id}/status`, token, {
        method: "POST",
        body: JSON.stringify({
          status: String(formData.get("statusAction") ?? activeCampaign.status),
          deliveredCount: Number(formData.get("deliveredCount") ?? activeCampaign.deliveredCount),
          failedCount: Number(formData.get("failedCount") ?? activeCampaign.failedCount)
        })
      });
      setMessage("Delivery state updated.");
      await loadData();
    } catch (requestError) {
      setMessage(requestError instanceof Error ? requestError.message : "Unable to update delivery state.");
    }
  }

  return (
    <SiteFrame>
      <section className="page-hero compact-hero">
        <div className="page-copy">
          <div className="eyebrow">StepUp SMS & WhatsApp</div>
          <h1>Run India-first outbound messaging with tenant-safe campaign control.</h1>
          <p>Manage SMS and WhatsApp campaign drafts, delivery states, and audience segments from one workspace.</p>
          <div className="hero-actions">
            <Link className="button button-primary" href="/workspace/campaigns">Open Campaigns</Link>
            <Link className="button button-secondary" href="/workspace">Workspace hub</Link>
          </div>
        </div>
      </section>

      <section className="section workspace-grid">
        <article className="panel auth-card">
          <div className="eyebrow">Summary</div>
          <h2>Messaging snapshot</h2>
          <div className="workspace-metrics">
            <div><strong>Total</strong><p>{summary?.totalCampaigns ?? 0}</p></div>
            <div><strong>SMS</strong><p>{summary?.smsCampaigns ?? 0}</p></div>
            <div><strong>WhatsApp</strong><p>{summary?.whatsappCampaigns ?? 0}</p></div>
            <div><strong>Sent</strong><p>{summary?.sentCampaigns ?? 0}</p></div>
          </div>
          <div className="workspace-list">
            <div className="workspace-list-item"><div><strong>Delivered</strong><p>Successful sends</p></div><span>{summary?.deliveredCount ?? 0}</span></div>
            <div className="workspace-list-item"><div><strong>Failed</strong><p>Delivery issues</p></div><span>{summary?.failedCount ?? 0}</span></div>
          </div>
        </article>

        <article className="panel auth-card">
          <div className="eyebrow">Create</div>
          <h2>New campaign</h2>
          <form className="auth-form workspace-form" action={(fd) => void handleCreate(fd)}>
            <label className="field"><span>Name</span><input name="name" placeholder="Diwali reminder blast" required /></label>
            <label className="field"><span>Slug</span><input name="slug" placeholder="diwali-reminder-blast" required /></label>
            <label className="field"><span>Channel</span><select name="channel" defaultValue="SMS"><option value="SMS">SMS</option><option value="WHATSAPP">WHATSAPP</option></select></label>
            <label className="field"><span>Audience</span><textarea name="audience" rows={2} placeholder="Dormant leads from festive funnel" /></label>
            <label className="field"><span>Template name</span><input name="templateName" placeholder="festive_offer_v1" /></label>
            <label className="field"><span>Message body</span><textarea name="messageBody" rows={4} placeholder="Write the approved message copy here." required /></label>
                <label className="field">
                  <span>Status</span>
                  <select name="status" defaultValue="DRAFT">
                    {smsWhatsAppStatuses.map((status) => (
                      <option key={status} value={status}>{status}</option>
                    ))}
                  </select>
                </label>
            <label className="field"><span>Schedule at</span><input name="scheduledAt" type="datetime-local" /></label>
            <button className="button button-secondary" type="submit">Create campaign</button>
          </form>
        </article>

        <article className="panel auth-card workspace-wide">
          <div className="eyebrow">Campaigns</div>
          <h2>{activeCampaign?.name ?? "Choose a campaign"}</h2>
          <div className="workspace-list">
            <div className="auth-form workspace-form">
              <label className="field">
                <span>Search</span>
                <input
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder="Search name, slug, template, or body"
                />
              </label>
              <label className="field">
                <span>Status</span>
                <select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}>
                  <option value="ALL">All statuses</option>
                  {smsWhatsAppStatuses.map((status) => (
                    <option key={status} value={status}>
                      {status}
                    </option>
                  ))}
                </select>
              </label>
              <label className="field">
                <span>Channel</span>
                <select value={channelFilter} onChange={(event) => setChannelFilter(event.target.value)}>
                  <option value="ALL">All channels</option>
                  {smsWhatsAppChannels.map((channel) => (
                    <option key={channel} value={channel}>
                      {channel}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            {campaigns.length ? campaigns.map((campaign) => (
              <button
                key={campaign.id}
                type="button"
                className={`workspace-list-item workspace-list-button${activeCampaign?.id === campaign.id ? " is-active" : ""}`}
                onClick={() => setActiveId(campaign.id)}
              >
                <div>
                  <strong>{campaign.name}</strong>
                  <p>{campaign.slug}</p>
                  <p>{campaign.channel} | delivered {campaign.deliveredCount} | failed {campaign.failedCount}</p>
                </div>
                <span>{campaign.status}</span>
              </button>
            )) : <p className="muted">{loading ? "Loading campaigns..." : "No SMS/WhatsApp campaigns yet."}</p>}
          </div>

          {activeCampaign ? (
            <>
              <form className="auth-form workspace-form" action={(fd) => void handleUpdate(fd)}>
                <label className="field"><span>Name</span><input name="name" defaultValue={activeCampaign.name} required /></label>
                <label className="field"><span>Slug</span><input name="slug" defaultValue={activeCampaign.slug} required /></label>
                <label className="field"><span>Channel</span><select name="channel" defaultValue={activeCampaign.channel}><option value="SMS">SMS</option><option value="WHATSAPP">WHATSAPP</option></select></label>
                <label className="field"><span>Audience</span><textarea name="audience" rows={2} defaultValue={activeCampaign.audience ?? ""} /></label>
                <label className="field"><span>Template</span><input name="templateName" defaultValue={activeCampaign.templateName ?? ""} /></label>
                <label className="field"><span>Message</span><textarea name="messageBody" rows={4} defaultValue={activeCampaign.messageBody} required /></label>
                <label className="field">
                  <span>Status</span>
                  <select name="status" defaultValue={activeCampaign.status}>
                    {smsWhatsAppStatuses.map((status) => (
                      <option key={status} value={status}>{status}</option>
                    ))}
                  </select>
                </label>
                <label className="field"><span>Schedule at</span><input name="scheduledAt" type="datetime-local" defaultValue={toDatetimeLocalValue(activeCampaign.scheduledAt)} /></label>
                <button className="button button-primary" type="submit">Save campaign</button>
              </form>

              <form className="auth-form workspace-form" action={(fd) => void handleUpdateStatus(fd)}>
                <label className="field">
                  <span>Delivery status</span>
                  <select name="statusAction" defaultValue={activeCampaign.status}>
                    {smsWhatsAppStatuses.map((status) => (
                      <option key={status} value={status}>{status}</option>
                    ))}
                  </select>
                </label>
                <label className="field"><span>Delivered count</span><input name="deliveredCount" type="number" min="0" defaultValue={activeCampaign.deliveredCount} /></label>
                <label className="field"><span>Failed count</span><input name="failedCount" type="number" min="0" defaultValue={activeCampaign.failedCount} /></label>
                <button className="button button-secondary" type="submit">Update delivery</button>
              </form>
            </>
          ) : null}

          {message ? <p className="muted">{message}</p> : null}
          {error ? <p className="form-error">{error}</p> : null}
        </article>
      </section>
    </SiteFrame>
  );
}
