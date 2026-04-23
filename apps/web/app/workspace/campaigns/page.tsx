"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { SiteFrame } from "../../../components/site-frame";
import { authorizedRequest } from "../../../lib/auth/api";
import { getAuthToken } from "../../../lib/auth/storage";

type CampaignMessage = {
  id: string;
  subject: string;
  body: string;
  channel: string;
  sortOrder: number;
  createdAt: string;
};

type Campaign = {
  id: string;
  name: string;
  slug: string;
  objective: string | null;
  audience: string | null;
  channel: string;
  status: string;
  scheduledAt: string | null;
  sentAt: string | null;
  openRate?: number | null;
  clickRate?: number | null;
  messages: CampaignMessage[];
  messageCount: number;
  audienceCount?: number;
  deliveryCount?: number;
  deliveredCount?: number;
  openedCount?: number;
  clickedCount?: number;
  nextStep?: CampaignMessage | null;
};

type CampaignSummary = {
  totalCampaigns: number;
  activeCampaigns: number;
  scheduledCampaigns: number;
  sentCampaigns: number;
  totalMessages: number;
  averageOpenRate: number;
  averageClickRate: number;
};

type PaginatedResult<T> = {
  items: T[];
  meta: {
    page: number;
    pageSize: number;
    total?: number;
    hasNextPage: boolean;
  };
};

type CampaignReport = {
  campaignId: string;
  audienceCount: number;
  deliveryCount: number;
  delivered: number;
  opened: number;
  clicked: number;
  openRate: number;
  clickRate: number;
  deliveryByDepartment: Record<string, number>;
  deliveries: Array<{
    id: string;
    status: string;
    channel: string;
    deliveredAt?: string | null;
    openedAt?: string | null;
    clickedAt?: string | null;
    audienceMember?: { fullName?: string; email?: string; department?: string | null };
    message?: { subject?: string };
  }>;
};

type CampaignsExportResponse = {
  format: "json" | "csv";
  generatedAt: string;
  data: string | Record<string, unknown>;
};

type CampaignReadiness = {
  campaignId: string;
  name: string;
  status: string;
  isReady: boolean;
  blockers: string[];
  warnings: string[];
  audienceCount: number;
  messageCount: number;
  deliveryCount: number;
  scheduledInHours: number | null;
};

type CampaignOpsQueue = {
  totals: {
    items: number;
    critical: number;
    high: number;
    blockedCampaigns: number;
    underperformingCampaigns: number;
  };
  items: Array<{
    campaignId: string;
    name: string;
    status: string;
    channel: string;
    audienceCount: number;
    messageCount: number;
    scheduledAt: string | null;
    blockerCount: number;
    warningCount: number;
    reasons: string[];
    priority: "critical" | "high" | "medium";
  }>;
};

const campaignStatuses = ["DRAFT", "SCHEDULED", "ACTIVE", "PAUSED", "SENT", "ARCHIVED"] as const;
const campaignChannels = ["EMAIL", "SMS", "WHATSAPP", "PUSH"] as const;

function toDatetimeLocalValue(value: string | null | undefined) {
  if (!value) {
    return "";
  }

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "";
  }

  const offset = date.getTimezoneOffset();
  return new Date(date.getTime() - offset * 60000).toISOString().slice(0, 16);
}

function toIsoDate(value: FormDataEntryValue | null) {
  const input = String(value ?? "").trim();

  if (!input) {
    return undefined;
  }

  return new Date(input).toISOString();
}

function renderCampaignPreview(template: string, campaign: Campaign) {
  return template
    .replace(/\{\{\s*first_name\s*\}\}/gi, "Aditi")
    .replace(/\{\{\s*company\s*\}\}/gi, "StepUp Labs")
    .replace(/\{\{\s*campaign_name\s*\}\}/gi, campaign.name)
    .replace(/\{\{\s*channel\s*\}\}/gi, campaign.channel);
}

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
    case "messages_missing":
      return "Messages missing";
    case "audience_missing":
      return "Audience missing";
    case "schedule_missing":
      return "Schedule missing";
    case "schedule_past_due":
      return "Schedule past due";
    case "deliveries_not_generated":
      return "Deliveries not generated";
    case "message_channel_mismatch":
      return "Message channel mismatch";
    case "low_open_rate":
      return "Low open rate";
    case "low_click_rate":
      return "Low click rate";
    default:
      return reason;
  }
}

export default function WorkspaceCampaignsPage() {
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [summary, setSummary] = useState<CampaignSummary | null>(null);
  const [activeCampaignId, setActiveCampaignId] = useState("");
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [channelFilter, setChannelFilter] = useState<string>("ALL");
  const [page, setPage] = useState(1);
  const [hasNextPage, setHasNextPage] = useState(false);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [report, setReport] = useState<CampaignReport | null>(null);
  const [readiness, setReadiness] = useState<CampaignReadiness | null>(null);
  const [opsQueue, setOpsQueue] = useState<CampaignOpsQueue | null>(null);

  const activeCampaign = useMemo(
    () => campaigns.find((campaign) => campaign.id === activeCampaignId) ?? campaigns[0] ?? null,
    [activeCampaignId, campaigns]
  );

  async function loadCampaigns(nextCampaignId?: string) {
    const token = getAuthToken();

    if (!token) {
      setError("Sign in first to open StepUp Campaigns.");
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const params = new URLSearchParams({
        page: String(page),
        pageSize: "12"
      });
      if (query.trim()) {
        params.set("q", query.trim());
      }
      if (statusFilter !== "ALL") {
        params.set("status", statusFilter);
      }
      if (channelFilter !== "ALL") {
        params.set("channel", channelFilter);
      }

      const [result, summaryResult, opsQueueResult] = await Promise.all([
        authorizedRequest<PaginatedResult<Campaign>>(`/api/v1/campaigns?${params.toString()}`, token),
        authorizedRequest<CampaignSummary>("/api/v1/campaigns/summary", token),
        authorizedRequest<CampaignOpsQueue>("/api/v1/campaigns/ops-queue?limit=12", token)
      ]);
      setCampaigns(result.items);
      setHasNextPage(result.meta.hasNextPage);
      setSummary(summaryResult);
      setOpsQueue(opsQueueResult);
      setActiveCampaignId((current) => {
        if (nextCampaignId && result.items.some((campaign) => campaign.id === nextCampaignId)) {
          return nextCampaignId;
        }

        return result.items.some((campaign) => campaign.id === current) ? current : result.items[0]?.id ?? "";
      });
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Unable to load campaigns.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    const token = getAuthToken();
    if (!token || !activeCampaign?.id) {
      setReport(null);
      setReadiness(null);
      return;
    }

    void Promise.all([
      authorizedRequest<CampaignReport>(`/api/v1/campaigns/${activeCampaign.id}/report`, token),
      authorizedRequest<CampaignReadiness>(`/api/v1/campaigns/${activeCampaign.id}/readiness`, token)
    ])
      .then(([reportResult, readinessResult]) => {
        setReport(reportResult);
        setReadiness(readinessResult);
      })
      .catch(() => {
        setReport(null);
        setReadiness(null);
      });
  }, [activeCampaign?.id]);

  useEffect(() => {
    void loadCampaigns();
  }, [page, query, statusFilter, channelFilter]);

  async function handleCreateCampaign(formData: FormData) {
    const token = getAuthToken();

    if (!token) {
      setMessage("Sign in again to create campaigns.");
      return;
    }

    setMessage("Creating campaign...");

    try {
      await authorizedRequest("/api/v1/campaigns", token, {
        method: "POST",
        body: JSON.stringify({
          name: String(formData.get("name") ?? "").trim(),
          slug: String(formData.get("slug") ?? "").trim(),
          objective: String(formData.get("objective") ?? "").trim() || undefined,
          audience: String(formData.get("audience") ?? "").trim() || undefined,
          channel: String(formData.get("channel") ?? "EMAIL"),
          status: String(formData.get("status") ?? "DRAFT"),
          scheduledAt: toIsoDate(formData.get("scheduledAt"))
        })
      });

      setMessage("Campaign created.");
      setPage(1);
      await loadCampaigns();
    } catch (requestError) {
      setMessage(requestError instanceof Error ? requestError.message : "Unable to create campaign.");
    }
  }

  async function handleUpdateCampaign(formData: FormData) {
    const token = getAuthToken();

    if (!token || !activeCampaign) {
      setMessage("Choose a campaign first.");
      return;
    }

    setMessage("Saving campaign...");

    try {
      await authorizedRequest(`/api/v1/campaigns/${activeCampaign.id}`, token, {
        method: "PATCH",
        body: JSON.stringify({
          name: String(formData.get("name") ?? "").trim(),
          slug: String(formData.get("slug") ?? "").trim(),
          objective: String(formData.get("objective") ?? "").trim() || undefined,
          audience: String(formData.get("audience") ?? "").trim() || undefined,
          channel: String(formData.get("channel") ?? activeCampaign.channel),
          status: String(formData.get("status") ?? activeCampaign.status),
          scheduledAt: toIsoDate(formData.get("scheduledAt"))
        })
      });

      setMessage("Campaign updated.");
      await loadCampaigns(activeCampaign.id);
    } catch (requestError) {
      setMessage(requestError instanceof Error ? requestError.message : "Unable to update campaign.");
    }
  }

  async function handleCreateMessage(formData: FormData) {
    const token = getAuthToken();

    if (!token || !activeCampaign) {
      setMessage("Choose a campaign first.");
      return;
    }

    setMessage("Adding campaign message...");

    try {
      await authorizedRequest(`/api/v1/campaigns/${activeCampaign.id}/messages`, token, {
        method: "POST",
        body: JSON.stringify({
          subject: String(formData.get("subject") ?? "").trim(),
          body: String(formData.get("body") ?? "").trim(),
          channel: String(formData.get("messageChannel") ?? activeCampaign.channel),
          sortOrder: Number(formData.get("sortOrder") ?? activeCampaign.messages.length)
        })
      });

      setMessage("Campaign message added.");
      await loadCampaigns(activeCampaign.id);
    } catch (requestError) {
      setMessage(requestError instanceof Error ? requestError.message : "Unable to add campaign message.");
    }
  }

  async function handleUpdateCampaignStatus(formData: FormData) {
    const token = getAuthToken();

    if (!token || !activeCampaign) {
      setMessage("Choose a campaign first.");
      return;
    }

    setMessage("Updating campaign rollout...");

    try {
      await authorizedRequest(`/api/v1/campaigns/${activeCampaign.id}/status`, token, {
        method: "POST",
        body: JSON.stringify({
          status: String(formData.get("statusAction") ?? activeCampaign.status)
        })
      });

      setMessage("Campaign rollout updated.");
      await loadCampaigns(activeCampaign.id);
    } catch (requestError) {
      setMessage(
        requestError instanceof Error ? requestError.message : "Unable to update campaign rollout."
      );
    }
  }

  async function handleSyncAudience() {
    const token = getAuthToken();
    if (!token || !activeCampaign) {
      setMessage("Choose a campaign first.");
      return;
    }
    setMessage("Syncing audience...");
    try {
      await authorizedRequest(`/api/v1/campaigns/${activeCampaign.id}/audience/sync`, token, {
        method: "POST",
        body: JSON.stringify({ mode: "AUTO" })
      });
      setMessage("Audience synced.");
      await loadCampaigns(activeCampaign.id);
    } catch (requestError) {
      setMessage(requestError instanceof Error ? requestError.message : "Unable to sync audience.");
    }
  }

  async function handleLaunchCampaign(markSent: boolean) {
    const token = getAuthToken();
    if (!token || !activeCampaign) {
      setMessage("Choose a campaign first.");
      return;
    }
    setMessage(markSent ? "Launching and marking delivered..." : "Launching campaign...");
    try {
      await authorizedRequest(`/api/v1/campaigns/${activeCampaign.id}/launch`, token, {
        method: "POST",
        body: JSON.stringify({ markSent })
      });
      setMessage(markSent ? "Campaign launched and deliveries generated." : "Campaign launched.");
      await loadCampaigns(activeCampaign.id);
    } catch (requestError) {
      setMessage(requestError instanceof Error ? requestError.message : "Unable to launch campaign.");
    }
  }

  async function handleExportCampaigns(format: "json" | "csv") {
    const token = getAuthToken();
    if (!token) {
      setMessage("Sign in again to export campaigns.");
      return;
    }

    setMessage(`Exporting campaigns ${format.toUpperCase()}...`);
    try {
      const response = await authorizedRequest<CampaignsExportResponse>(`/api/v1/campaigns/export?format=${format}`, token);
      const content = format === "json" ? JSON.stringify(response.data, null, 2) : String(response.data ?? "");
      downloadFile(
        `campaigns-export-${new Date(response.generatedAt).toISOString().slice(0, 10)}.${format}`,
        content,
        format === "json" ? "application/json;charset=utf-8" : "text/csv;charset=utf-8"
      );
      setMessage(`Campaigns ${format.toUpperCase()} exported.`);
    } catch (requestError) {
      setMessage(requestError instanceof Error ? requestError.message : "Unable to export campaigns.");
    }
  }

  return (
    <SiteFrame>
      <section className="page-hero compact-hero">
        <div className="page-copy">
          <div className="eyebrow">StepUp Campaigns</div>
          <h1>Plan tenant-scoped email journeys and message sequences.</h1>
          <p>
            This foundation slice keeps campaign drafts, delivery channels, and message steps in one
            workspace so marketing can shape journeys before automation depth lands.
          </p>
          <div className="hero-actions">
            <Link className="button button-primary" href="/workspace/events">
              Open Events
            </Link>
            <Link className="button button-secondary" href="/workspace">
              Workspace hub
            </Link>
            <button className="button button-secondary" type="button" onClick={() => void handleExportCampaigns("json")}>
              Export JSON
            </button>
            <button className="button button-secondary" type="button" onClick={() => void handleExportCampaigns("csv")}>
              Export CSV
            </button>
          </div>
        </div>
      </section>

      <section className="section workspace-grid">
        <article className="panel auth-card">
          <div className="eyebrow">Summary</div>
          <h2>Campaign snapshot</h2>
          <div className="workspace-metrics">
            <div><strong>Total</strong><p>{summary?.totalCampaigns ?? 0}</p></div>
            <div><strong>Active</strong><p>{summary?.activeCampaigns ?? 0}</p></div>
            <div><strong>Scheduled</strong><p>{summary?.scheduledCampaigns ?? 0}</p></div>
            <div><strong>Sent</strong><p>{summary?.sentCampaigns ?? 0}</p></div>
          </div>
          <div className="workspace-list">
            <div className="workspace-list-item">
              <div>
                <strong>Total messages</strong>
                <p>Across all campaign journeys</p>
              </div>
              <span>{summary?.totalMessages ?? 0}</span>
            </div>
            <div className="workspace-list-item">
              <div>
                <strong>Average engagement</strong>
                <p>Open and click baseline</p>
              </div>
              <span>{summary?.averageOpenRate ?? 0}% / {summary?.averageClickRate ?? 0}%</span>
            </div>
          </div>
          {opsQueue ? (
            <>
              <div className="workspace-metrics">
                <div><strong>Ops items</strong><p>{opsQueue.totals.items}</p></div>
                <div><strong>Critical</strong><p>{opsQueue.totals.critical}</p></div>
                <div><strong>High</strong><p>{opsQueue.totals.high}</p></div>
                <div><strong>Blocked</strong><p>{opsQueue.totals.blockedCampaigns}</p></div>
                <div><strong>Underperforming</strong><p>{opsQueue.totals.underperformingCampaigns}</p></div>
              </div>
              <div className="workspace-list">
                {opsQueue.items.length ? (
                  opsQueue.items.map((item) => (
                    <button
                      key={item.campaignId}
                      type="button"
                      className="workspace-list-item workspace-list-button"
                      onClick={() => setActiveCampaignId(item.campaignId)}
                    >
                      <div>
                        <strong>{item.name}</strong>
                        <p>{item.status} | {item.channel} | {item.priority.toUpperCase()} priority</p>
                        <p>{item.reasons.map(readinessLabel).join(", ")}</p>
                      </div>
                      <span>{item.audienceCount} audience</span>
                    </button>
                  ))
                ) : (
                  <p className="muted">No campaign ops issues are waiting right now.</p>
                )}
              </div>
            </>
          ) : null}
        </article>

        <article className="panel auth-card">
          <div className="eyebrow">Create</div>
          <h2>New campaign</h2>
          <form className="auth-form workspace-form" action={(fd) => void handleCreateCampaign(fd)}>
            <label className="field">
              <span>Name</span>
              <input name="name" placeholder="Q4 launch nurture" required />
            </label>
            <label className="field">
              <span>Slug</span>
              <input name="slug" placeholder="q4-launch-nurture" required />
            </label>
            <label className="field">
              <span>Objective</span>
              <textarea name="objective" rows={3} placeholder="Drive trial upgrades with a 3-step email sequence." />
            </label>
            <label className="field">
              <span>Audience</span>
              <textarea name="audience" rows={2} placeholder="Leads from the demo funnel." />
            </label>
            <label className="field">
              <span>Channel</span>
              <select name="channel" defaultValue="EMAIL">
                {campaignChannels.map((channel) => (
                  <option key={channel} value={channel}>
                    {channel}
                  </option>
                ))}
              </select>
            </label>
            <label className="field">
              <span>Status</span>
              <select name="status" defaultValue="DRAFT">
                {campaignStatuses.map((status) => (
                  <option key={status} value={status}>
                    {status}
                  </option>
                ))}
              </select>
            </label>
            <label className="field">
              <span>Schedule at</span>
              <input name="scheduledAt" type="datetime-local" />
            </label>
            <button className="button button-secondary" type="submit">
              Create campaign
            </button>
          </form>
        </article>

        <article className="panel auth-card">
          <div className="eyebrow">Campaigns</div>
          <h2>Drafts and journeys</h2>
          <form
            className="auth-form workspace-form"
            action={(formData) => {
              setQuery(String(formData.get("q") ?? "").trim());
              setPage(1);
            }}
          >
            <label className="field">
              <span>Search</span>
              <input name="q" defaultValue={query} placeholder="Search campaign, slug, objective, or audience" />
            </label>
            <label className="field">
              <span>Status</span>
              <select value={statusFilter} onChange={(event) => { setStatusFilter(event.target.value); setPage(1); }}>
                <option value="ALL">ALL</option>
                {campaignStatuses.map((status) => (
                  <option key={status} value={status}>
                    {status}
                  </option>
                ))}
              </select>
            </label>
            <label className="field">
              <span>Channel</span>
              <select value={channelFilter} onChange={(event) => { setChannelFilter(event.target.value); setPage(1); }}>
                <option value="ALL">ALL</option>
                {campaignChannels.map((channel) => (
                  <option key={channel} value={channel}>
                    {channel}
                  </option>
                ))}
              </select>
            </label>
            <button className="button button-secondary" type="submit">
              Refresh list
            </button>
          </form>
          <div className="workspace-list">
            {campaigns.length ? (
              campaigns.map((campaign) => (
                <button
                  key={campaign.id}
                  type="button"
                  className={`workspace-list-item workspace-list-button${activeCampaign?.id === campaign.id ? " is-active" : ""}`}
                  onClick={() => setActiveCampaignId(campaign.id)}
                >
                  <div>
                    <strong>{campaign.name}</strong>
                    <p>{campaign.slug}</p>
                    <p>{campaign.channel} | {campaign.messageCount} messages</p>
                    <p>{campaign.nextStep ? `Next: ${campaign.nextStep.subject}` : "No message steps yet"}</p>
                  </div>
                  <span>{campaign.status}</span>
                </button>
              ))
            ) : (
              <p className="muted">{loading ? "Loading campaigns..." : "No campaigns yet."}</p>
            )}
          </div>
          <div className="hero-actions">
            <button className="button button-secondary" type="button" disabled={page <= 1} onClick={() => setPage((current) => Math.max(1, current - 1))}>
              Previous campaigns
            </button>
            <button className="button button-secondary" type="button" disabled={!hasNextPage} onClick={() => setPage((current) => current + 1)}>
              Next campaigns
            </button>
          </div>
        </article>

        <article className="panel auth-card workspace-wide">
          <div className="eyebrow">Campaign detail</div>
          <h2>{activeCampaign?.name ?? "Choose a campaign"}</h2>
          {activeCampaign ? (
            <>
              <div className="build-runtime-grid">
                <div className="workspace-list-item">
                  <div>
                    <strong>Objective</strong>
                    <p>{activeCampaign.objective ?? "No objective yet"}</p>
                  </div>
                  <span>{activeCampaign.channel}</span>
                </div>
                <div className="workspace-list-item">
                  <div>
                    <strong>Audience</strong>
                    <p>{activeCampaign.audience ?? "No audience segment yet"}</p>
                  </div>
                  <span>{activeCampaign.status}</span>
                </div>
                <div className="workspace-list-item">
                  <div>
                    <strong>Schedule</strong>
                    <p>{activeCampaign.scheduledAt ? new Date(activeCampaign.scheduledAt).toLocaleString() : "Unscheduled"}</p>
                  </div>
                  <span>{activeCampaign.sentAt ? new Date(activeCampaign.sentAt).toLocaleString() : "Draft"}</span>
                </div>
                <div className="workspace-list-item">
                  <div>
                    <strong>Sequence</strong>
                    <p>{activeCampaign.messageCount} message steps</p>
                  </div>
                  <span>{activeCampaign.nextStep?.subject ?? "No next step"}</span>
                </div>
                <div className="workspace-list-item">
                  <div>
                    <strong>Audience</strong>
                    <p>{activeCampaign.audienceCount ?? 0} synced recipients</p>
                  </div>
                  <span>{activeCampaign.deliveryCount ?? 0} deliveries</span>
                </div>
              </div>

              <form className="auth-form workspace-form" action={(fd) => void handleUpdateCampaign(fd)}>
                <label className="field">
                  <span>Name</span>
                  <input name="name" defaultValue={activeCampaign.name} required />
                </label>
                <label className="field">
                  <span>Slug</span>
                  <input name="slug" defaultValue={activeCampaign.slug} required />
                </label>
                <label className="field">
                  <span>Objective</span>
                  <textarea name="objective" rows={3} defaultValue={activeCampaign.objective ?? ""} />
                </label>
                <label className="field">
                  <span>Audience</span>
                  <textarea name="audience" rows={2} defaultValue={activeCampaign.audience ?? ""} />
                </label>
                <label className="field">
                  <span>Channel</span>
                  <select name="channel" defaultValue={activeCampaign.channel}>
                    {campaignChannels.map((channel) => (
                      <option key={channel} value={channel}>
                        {channel}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="field">
                  <span>Status</span>
                  <select name="status" defaultValue={activeCampaign.status}>
                    {campaignStatuses.map((status) => (
                      <option key={status} value={status}>
                        {status}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="field">
                  <span>Schedule at</span>
                  <input
                    name="scheduledAt"
                    type="datetime-local"
                    defaultValue={toDatetimeLocalValue(activeCampaign.scheduledAt)}
                  />
                </label>
                <button className="button button-primary" type="submit">
                  Save campaign
                </button>
              </form>

              <form className="auth-form workspace-form" action={(fd) => void handleCreateMessage(fd)}>
                <label className="field">
                  <span>Message subject</span>
                  <input name="subject" placeholder="Welcome to the launch" required />
                </label>
                <label className="field">
                  <span>Message body</span>
                  <textarea
                    name="body"
                    rows={4}
                    placeholder="Write the email or message copy here."
                    required
                  />
                </label>
                <label className="field">
                  <span>Message channel</span>
                  <select name="messageChannel" defaultValue={activeCampaign.channel}>
                    {campaignChannels.map((channel) => (
                      <option key={channel} value={channel}>
                        {channel}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="field">
                  <span>Sort order</span>
                  <input name="sortOrder" type="number" min="0" defaultValue={activeCampaign.messages.length} />
                </label>
                <button className="button button-secondary" type="submit">
                  Add message
                </button>
              </form>

              <form className="auth-form workspace-form" action={(fd) => void handleUpdateCampaignStatus(fd)}>
                <label className="field">
                  <span>Rollout status</span>
                  <select name="statusAction" defaultValue={activeCampaign.status}>
                    {campaignStatuses.map((status) => (
                      <option key={status} value={status}>
                        {status}
                      </option>
                    ))}
                  </select>
                </label>
                <div className="stack-item">
                  <strong>Engagement</strong>
                  <p>
                    Open rate {activeCampaign.openRate ?? 0}% | Click rate {activeCampaign.clickRate ?? 0}%
                  </p>
                  <p className="muted">
                    These stay read-only until real delivery and tracking events update the campaign.
                  </p>
                </div>
                <button className="button button-secondary" type="submit">
                  Update rollout
                </button>
              </form>
              <div className="hero-actions">
                <button className="button button-secondary" type="button" onClick={() => void handleSyncAudience()}>
                  Sync audience
                </button>
                <button className="button button-secondary" type="button" onClick={() => {
                  const formData = new FormData();
                  formData.set("statusAction", "SCHEDULED");
                  void handleUpdateCampaignStatus(formData);
                }}>
                  Mark scheduled
                </button>
                <button className="button button-secondary" type="button" onClick={() => {
                  const formData = new FormData();
                  formData.set("statusAction", "ACTIVE");
                  void handleUpdateCampaignStatus(formData);
                }}>
                  Launch now
                </button>
                <button className="button button-secondary" type="button" onClick={() => void handleLaunchCampaign(true)}>
                  Generate deliveries
                </button>
                <button className="button button-secondary" type="button" onClick={() => {
                  const formData = new FormData();
                  formData.set("statusAction", "PAUSED");
                  void handleUpdateCampaignStatus(formData);
                }}>
                  Pause
                </button>
              </div>

              <div className="workspace-list">
                {activeCampaign.messages.length ? (
                  activeCampaign.messages.map((messageItem) => (
                    <div className="workspace-list-item" key={messageItem.id}>
                      <div>
                        <strong>{messageItem.subject}</strong>
                        <p>{messageItem.body}</p>
                        <p>{messageItem.channel} | step {messageItem.sortOrder}</p>
                        <p className="muted">
                          Preview: {renderCampaignPreview(messageItem.subject, activeCampaign)}
                        </p>
                      </div>
                      <span>{new Date(messageItem.createdAt).toLocaleString()}</span>
                    </div>
                  ))
                ) : (
                  <p className="muted">No campaign messages yet.</p>
                )}
              </div>
              {activeCampaign.nextStep ? (
                <div className="stack-item">
                  <strong>Next-step personalization preview</strong>
                  <p><strong>Subject:</strong> {renderCampaignPreview(activeCampaign.nextStep.subject, activeCampaign)}</p>
                  <p>{renderCampaignPreview(activeCampaign.nextStep.body, activeCampaign)}</p>
                </div>
              ) : null}
              {readiness ? (
                <div className="workspace-list">
                  <div className="workspace-list-item">
                    <div>
                      <strong>{readiness.isReady ? "Campaign ready" : "Campaign blocked"}</strong>
                      <p>{readiness.messageCount} messages | {readiness.audienceCount} audience | {readiness.deliveryCount} deliveries</p>
                      <p>
                        {readiness.scheduledInHours === null
                          ? "No schedule set"
                          : `${readiness.scheduledInHours.toFixed(1)} hours to schedule window`}
                      </p>
                    </div>
                    <span>{readiness.status}</span>
                  </div>
                  {readiness.blockers.map((blocker) => (
                    <div className="workspace-list-item" key={`campaign-blocker-${blocker}`}>
                      <div>
                        <strong>Blocker</strong>
                        <p>{readinessLabel(blocker)}</p>
                      </div>
                    </div>
                  ))}
                  {readiness.warnings.map((warning) => (
                    <div className="workspace-list-item" key={`campaign-warning-${warning}`}>
                      <div>
                        <strong>Warning</strong>
                        <p>{readinessLabel(warning)}</p>
                      </div>
                    </div>
                  ))}
                </div>
              ) : null}
              {report ? (
                <>
                  <div className="build-runtime-grid">
                    <div className="workspace-list-item">
                      <div>
                        <strong>Delivered</strong>
                        <p>{report.delivered} of {report.deliveryCount}</p>
                      </div>
                      <span>{report.openRate}% open</span>
                    </div>
                    <div className="workspace-list-item">
                      <div>
                        <strong>Clicks</strong>
                        <p>{report.clicked} tracked clicks</p>
                      </div>
                      <span>{report.clickRate}% click</span>
                    </div>
                    <div className="workspace-list-item">
                      <div>
                        <strong>Audience mix</strong>
                        <p>{Object.entries(report.deliveryByDepartment).slice(0, 2).map(([name, count]) => `${name} (${count})`).join(", ") || "No segments yet"}</p>
                      </div>
                      <span>{report.audienceCount} people</span>
                    </div>
                  </div>
                  <div className="workspace-list">
                    {report.deliveries.slice(0, 8).map((delivery) => (
                      <div className="workspace-list-item" key={delivery.id}>
                        <div>
                          <strong>{delivery.audienceMember?.fullName ?? delivery.audienceMember?.email ?? "Recipient"}</strong>
                          <p>{delivery.message?.subject ?? "Campaign message"} | {delivery.channel}</p>
                          <p>{delivery.audienceMember?.department ?? "No department"} | opened {delivery.openedAt ? new Date(delivery.openedAt).toLocaleString() : "not yet"}</p>
                        </div>
                        <span>{delivery.status}</span>
                      </div>
                    ))}
                  </div>
                </>
              ) : null}
            </>
          ) : (
            <p className="muted">{loading ? "Loading campaign detail..." : "Choose a campaign to inspect."}</p>
          )}
          {message ? <p className="muted">{message}</p> : null}
          {error ? <p className="form-error">{error}</p> : null}
        </article>
      </section>
    </SiteFrame>
  );
}
