"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { SiteFrame } from "../../../components/site-frame";
import { authorizedRequest } from "../../../lib/auth/api";
import { getAuthToken } from "../../../lib/auth/storage";

type SocialMediaAccount = {
  id: string;
  platform: string;
  accountName: string;
  handle: string;
  status: string;
  followerCount: number;
};

type SocialMediaPost = {
  id: string;
  accountId: string;
  title: string;
  caption: string;
  status: string;
  scheduledAt: string | null;
  publishedAt: string | null;
  mediaUrls: string[] | null;
  engagementJson: { likes?: number; comments?: number; shares?: number } | null;
  account: SocialMediaAccount;
};

type SocialMediaSummary = {
  totalAccounts: number;
  connectedAccounts: number;
  totalFollowers: number;
  totalPosts: number;
  scheduledPosts: number;
  publishedPosts: number;
};

type SocialMediaExportResponse = {
  format: "json" | "csv";
  generatedAt: string;
  data: string | Record<string, unknown>;
};

type SocialMediaReadiness = {
  postId: string;
  title: string;
  status: string;
  isReady: boolean;
  blockers: string[];
  warnings: string[];
  platform: string;
  handle: string;
  scheduledInHours: number | null;
};

type SocialMediaOpsQueue = {
  totals: {
    items: number;
    critical: number;
    high: number;
    blockedPosts: number;
    overduePosts: number;
  };
  items: Array<{
    postId: string;
    title: string;
    platform: string;
    handle: string;
    status: string;
    scheduledAt: string | null;
    blockerCount: number;
    warningCount: number;
    reasons: string[];
    priority: "critical" | "high" | "medium";
  }>;
};

const socialMediaPostStatuses = ["DRAFT", "SCHEDULED", "PUBLISHED", "ARCHIVED"] as const;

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
    case "account_not_connected":
      return "Account not connected";
    case "caption_missing":
      return "Caption missing";
    case "schedule_missing":
      return "Schedule missing";
    case "schedule_past_due":
      return "Schedule past due";
    case "media_missing":
      return "Media missing";
    case "publish_timestamp_missing":
      return "Publish timestamp missing";
    case "no_engagement_yet":
      return "No engagement yet";
    default:
      return reason;
  }
}

export default function WorkspaceSocialMediaPage() {
  const [accounts, setAccounts] = useState<SocialMediaAccount[]>([]);
  const [posts, setPosts] = useState<SocialMediaPost[]>([]);
  const [summary, setSummary] = useState<SocialMediaSummary | null>(null);
  const [activePostId, setActivePostId] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [readiness, setReadiness] = useState<SocialMediaReadiness | null>(null);
  const [opsQueue, setOpsQueue] = useState<SocialMediaOpsQueue | null>(null);

  const activePost = useMemo(
    () => posts.find((post) => post.id === activePostId) ?? posts[0] ?? null,
    [activePostId, posts]
  );

  async function loadData() {
    const token = getAuthToken();
    if (!token) {
      setError("Sign in first to open StepUp Social Media Manager.");
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const [accountResult, postResult, summaryResult, opsQueueResult] = await Promise.all([
        authorizedRequest<SocialMediaAccount[]>("/api/v1/social-media/accounts", token),
        authorizedRequest<SocialMediaPost[]>("/api/v1/social-media/posts", token),
        authorizedRequest<SocialMediaSummary>("/api/v1/social-media/summary", token),
        authorizedRequest<SocialMediaOpsQueue>("/api/v1/social-media/ops-queue?limit=12", token)
      ]);
      setAccounts(accountResult);
      setPosts(postResult);
      setSummary(summaryResult);
      setOpsQueue(opsQueueResult);
      setActivePostId((current) => postResult.some((post) => post.id === current) ? current : postResult[0]?.id ?? "");
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Unable to load social media workspace.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadData();
  }, []);

  useEffect(() => {
    const token = getAuthToken();
    if (!token || !activePost?.id) {
      setReadiness(null);
      return;
    }

    void authorizedRequest<SocialMediaReadiness>(`/api/v1/social-media/posts/${activePost.id}/readiness`, token)
      .then(setReadiness)
      .catch(() => setReadiness(null));
  }, [activePost?.id]);

  async function handleCreateAccount(formData: FormData) {
    const token = getAuthToken();
    if (!token) return;
    setMessage("Connecting social account...");
    try {
      await authorizedRequest("/api/v1/social-media/accounts", token, {
        method: "POST",
        body: JSON.stringify({
          platform: String(formData.get("platform") ?? "INSTAGRAM"),
          accountName: String(formData.get("accountName") ?? "").trim(),
          handle: String(formData.get("handle") ?? "").trim(),
          status: String(formData.get("status") ?? "CONNECTED"),
          followerCount: Number(formData.get("followerCount") ?? 0)
        })
      });
      setMessage("Account connected.");
      await loadData();
    } catch (requestError) {
      setMessage(requestError instanceof Error ? requestError.message : "Unable to connect account.");
    }
  }

  async function handleCreatePost(formData: FormData) {
    const token = getAuthToken();
    if (!token) return;
    setMessage("Creating social post...");
    try {
      await authorizedRequest("/api/v1/social-media/posts", token, {
        method: "POST",
        body: JSON.stringify({
          accountId: String(formData.get("accountId") ?? "").trim(),
          title: String(formData.get("title") ?? "").trim(),
          caption: String(formData.get("caption") ?? "").trim(),
          status: String(formData.get("status") ?? "DRAFT"),
          scheduledAt: toIsoDate(formData.get("scheduledAt")),
          mediaUrls: String(formData.get("mediaUrls") ?? "")
            .split(",")
            .map((item) => item.trim())
            .filter(Boolean)
        })
      });
      setMessage("Post created.");
      await loadData();
    } catch (requestError) {
      setMessage(requestError instanceof Error ? requestError.message : "Unable to create social post.");
    }
  }

  async function handleUpdatePost(formData: FormData) {
    const token = getAuthToken();
    if (!token || !activePost) return;
    setMessage("Saving social post...");
    try {
      await authorizedRequest(`/api/v1/social-media/posts/${activePost.id}`, token, {
        method: "PATCH",
        body: JSON.stringify({
          title: String(formData.get("title") ?? "").trim(),
          caption: String(formData.get("caption") ?? "").trim(),
          status: String(formData.get("status") ?? activePost.status),
          scheduledAt: toIsoDate(formData.get("scheduledAt")),
          mediaUrls: String(formData.get("mediaUrls") ?? "")
            .split(",")
            .map((item) => item.trim())
            .filter(Boolean)
        })
      });
      setMessage("Post updated.");
      await loadData();
    } catch (requestError) {
      setMessage(requestError instanceof Error ? requestError.message : "Unable to update post.");
    }
  }

  async function handleUpdateStatus(formData: FormData) {
    const token = getAuthToken();
    if (!token || !activePost) return;
    setMessage("Updating publish state...");
    try {
      const selectedStatus = String(formData.get("statusAction") ?? "").trim();
      const quickStatus = String(formData.get("statusQuickAction") ?? "").trim();
      const status = socialMediaPostStatuses.includes(quickStatus as (typeof socialMediaPostStatuses)[number])
        ? quickStatus
        : selectedStatus || activePost.status;
      await authorizedRequest(`/api/v1/social-media/posts/${activePost.id}/status`, token, {
        method: "POST",
        body: JSON.stringify({
          status,
          likes: Number(formData.get("likes") ?? activePost.engagementJson?.likes ?? 0),
          comments: Number(formData.get("comments") ?? activePost.engagementJson?.comments ?? 0),
          shares: Number(formData.get("shares") ?? activePost.engagementJson?.shares ?? 0)
        })
      });
      setMessage("Publish state updated.");
      await loadData();
    } catch (requestError) {
      setMessage(requestError instanceof Error ? requestError.message : "Unable to update publish state.");
    }
  }

  async function handleExport(format: "json" | "csv") {
    const token = getAuthToken();
    if (!token) return;
    setMessage(`Exporting social media ${format.toUpperCase()}...`);
    try {
      const response = await authorizedRequest<SocialMediaExportResponse>(
        `/api/v1/social-media/export?format=${format}`,
        token
      );
      const content = format === "json" ? JSON.stringify(response.data, null, 2) : String(response.data ?? "");
      downloadFile(
        `social-media-export-${new Date(response.generatedAt).toISOString().slice(0, 10)}.${format}`,
        content,
        format === "json" ? "application/json;charset=utf-8" : "text/csv;charset=utf-8"
      );
      setMessage(`Social media ${format.toUpperCase()} exported.`);
    } catch (requestError) {
      setMessage(requestError instanceof Error ? requestError.message : "Unable to export social media.");
    }
  }

  return (
    <SiteFrame>
      <section className="page-hero compact-hero">
        <div className="page-copy">
          <div className="eyebrow">StepUp Social Media Manager</div>
          <h1>Manage connected accounts, scheduled posts, and engagement from one workspace.</h1>
          <p>Create tenant-scoped content plans and track publishing health across connected social accounts.</p>
          <div className="hero-actions">
            <Link className="button button-primary" href="/workspace/campaigns">Open Campaigns</Link>
            <Link className="button button-secondary" href="/workspace">Workspace hub</Link>
            <button className="button button-secondary" type="button" onClick={() => void handleExport("json")}>
              Export JSON
            </button>
            <button className="button button-secondary" type="button" onClick={() => void handleExport("csv")}>
              Export CSV
            </button>
          </div>
        </div>
      </section>

      <section className="section workspace-grid">
        <article className="panel auth-card">
          <div className="eyebrow">Summary</div>
          <h2>Social snapshot</h2>
          <div className="workspace-metrics">
            <div><strong>Accounts</strong><p>{summary?.totalAccounts ?? 0}</p></div>
            <div><strong>Connected</strong><p>{summary?.connectedAccounts ?? 0}</p></div>
            <div><strong>Followers</strong><p>{summary?.totalFollowers ?? 0}</p></div>
            <div><strong>Posts</strong><p>{summary?.totalPosts ?? 0}</p></div>
          </div>
          <div className="workspace-list">
            <div className="workspace-list-item"><div><strong>Scheduled</strong><p>Queued content</p></div><span>{summary?.scheduledPosts ?? 0}</span></div>
            <div className="workspace-list-item"><div><strong>Published</strong><p>Live content</p></div><span>{summary?.publishedPosts ?? 0}</span></div>
          </div>
          {opsQueue ? (
            <>
              <div className="workspace-metrics">
                <div><strong>Ops items</strong><p>{opsQueue.totals.items}</p></div>
                <div><strong>Critical</strong><p>{opsQueue.totals.critical}</p></div>
                <div><strong>High</strong><p>{opsQueue.totals.high}</p></div>
                <div><strong>Blocked</strong><p>{opsQueue.totals.blockedPosts}</p></div>
                <div><strong>Overdue</strong><p>{opsQueue.totals.overduePosts}</p></div>
              </div>
              <div className="workspace-list">
                {opsQueue.items.length ? opsQueue.items.map((item) => (
                  <button
                    key={item.postId}
                    type="button"
                    className="workspace-list-item workspace-list-button"
                    onClick={() => setActivePostId(item.postId)}
                  >
                    <div>
                      <strong>{item.title}</strong>
                      <p>{item.platform} | {item.handle} | {item.priority.toUpperCase()} priority</p>
                      <p>{item.reasons.map(readinessLabel).join(", ")}</p>
                    </div>
                    <span>{item.status}</span>
                  </button>
                )) : <p className="muted">No publishing ops issues are waiting right now.</p>}
              </div>
            </>
          ) : null}
        </article>

        <article className="panel auth-card">
          <div className="eyebrow">Connect</div>
          <h2>New account</h2>
          <form className="auth-form workspace-form" action={(fd) => void handleCreateAccount(fd)}>
            <label className="field"><span>Platform</span><select name="platform" defaultValue="INSTAGRAM"><option value="INSTAGRAM">INSTAGRAM</option><option value="FACEBOOK">FACEBOOK</option><option value="LINKEDIN">LINKEDIN</option><option value="X">X</option><option value="YOUTUBE">YOUTUBE</option></select></label>
            <label className="field"><span>Account name</span><input name="accountName" placeholder="StepUp India" required /></label>
            <label className="field"><span>Handle</span><input name="handle" placeholder="@stepupindia" required /></label>
            <label className="field"><span>Status</span><select name="status" defaultValue="CONNECTED"><option value="CONNECTED">CONNECTED</option><option value="PAUSED">PAUSED</option><option value="DISCONNECTED">DISCONNECTED</option></select></label>
            <label className="field"><span>Followers</span><input name="followerCount" type="number" min="0" defaultValue={0} /></label>
            <button className="button button-secondary" type="submit">Connect account</button>
          </form>
        </article>

        <article className="panel auth-card">
          <div className="eyebrow">Compose</div>
          <h2>New post</h2>
          <form className="auth-form workspace-form" action={(fd) => void handleCreatePost(fd)}>
            <label className="field"><span>Account</span><select name="accountId" defaultValue="">{accounts.length ? accounts.map((account) => <option key={account.id} value={account.id}>{account.platform} | {account.handle}</option>) : <option value="">No accounts yet</option>}</select></label>
            <label className="field"><span>Title</span><input name="title" placeholder="Feature launch teaser" required /></label>
            <label className="field"><span>Caption</span><textarea name="caption" rows={4} placeholder="Write the post copy here." required /></label>
            <label className="field">
              <span>Status</span>
              <select name="status" defaultValue="DRAFT">
                {socialMediaPostStatuses.map((status) => <option key={status} value={status}>{status}</option>)}
              </select>
            </label>
            <label className="field"><span>Schedule at</span><input name="scheduledAt" type="datetime-local" /></label>
            <label className="field"><span>Media URLs</span><input name="mediaUrls" placeholder="https://... , https://..." /></label>
            <button className="button button-secondary" type="submit">Create post</button>
          </form>
        </article>

        <article className="panel auth-card workspace-wide">
          <div className="eyebrow">Posts</div>
          <h2>{activePost?.title ?? "Choose a post"}</h2>
          <div className="workspace-list">
            {posts.length ? posts.map((post) => (
              <button
                key={post.id}
                type="button"
                className={`workspace-list-item workspace-list-button${activePost?.id === post.id ? " is-active" : ""}`}
                onClick={() => setActivePostId(post.id)}
              >
                <div>
                  <strong>{post.title}</strong>
                  <p>{post.account.platform} | {post.account.handle}</p>
                  <p>{post.status} | likes {post.engagementJson?.likes ?? 0} | comments {post.engagementJson?.comments ?? 0}</p>
                </div>
                <span>{post.publishedAt ? new Date(post.publishedAt).toLocaleString() : post.status}</span>
              </button>
            )) : <p className="muted">{loading ? "Loading posts..." : "No social posts yet."}</p>}
          </div>

          {activePost ? (
            <>
              {readiness ? (
                <div className="workspace-list">
                  <div className="workspace-list-item">
                    <div>
                      <strong>{readiness.isReady ? "Post ready" : "Post blocked"}</strong>
                      <p>{readiness.platform} | {readiness.handle}</p>
                      <p>
                        {readiness.scheduledInHours === null
                          ? "No schedule set"
                          : `${readiness.scheduledInHours.toFixed(1)} hours to schedule window`}
                      </p>
                    </div>
                    <span>{readiness.status}</span>
                  </div>
                  {readiness.blockers.map((blocker) => (
                    <div className="workspace-list-item" key={`social-blocker-${blocker}`}>
                      <div>
                        <strong>Blocker</strong>
                        <p>{readinessLabel(blocker)}</p>
                      </div>
                    </div>
                  ))}
                  {readiness.warnings.map((warning) => (
                    <div className="workspace-list-item" key={`social-warning-${warning}`}>
                      <div>
                        <strong>Warning</strong>
                        <p>{readinessLabel(warning)}</p>
                      </div>
                    </div>
                  ))}
                </div>
              ) : null}
              <form className="auth-form workspace-form" action={(fd) => void handleUpdatePost(fd)}>
                <label className="field"><span>Title</span><input name="title" defaultValue={activePost.title} required /></label>
                <label className="field"><span>Caption</span><textarea name="caption" rows={4} defaultValue={activePost.caption} required /></label>
                <label className="field">
                  <span>Status</span>
                  <select name="status" defaultValue={activePost.status}>
                    {socialMediaPostStatuses.map((status) => <option key={status} value={status}>{status}</option>)}
                  </select>
                </label>
                <label className="field"><span>Schedule at</span><input name="scheduledAt" type="datetime-local" defaultValue={toDatetimeLocalValue(activePost.scheduledAt)} /></label>
                <label className="field"><span>Media URLs</span><input name="mediaUrls" defaultValue={(activePost.mediaUrls ?? []).join(", ")} /></label>
                <button className="button button-primary" type="submit">Save post</button>
              </form>

              <form className="auth-form workspace-form" action={(fd) => void handleUpdateStatus(fd)}>
                <label className="field">
                  <span>Publish status</span>
                  <select name="statusAction" defaultValue={activePost.status}>
                    {socialMediaPostStatuses.map((status) => <option key={status} value={status}>{status}</option>)}
                  </select>
                </label>
                <div className="hero-actions">
                  <button className="button button-secondary" type="submit" name="statusQuickAction" value="SCHEDULED">Schedule</button>
                  <button className="button button-primary" type="submit" name="statusQuickAction" value="PUBLISHED">Publish</button>
                  <button className="button button-secondary" type="submit" name="statusQuickAction" value="ARCHIVED">Archive</button>
                </div>
                <label className="field"><span>Likes</span><input name="likes" type="number" min="0" defaultValue={activePost.engagementJson?.likes ?? 0} /></label>
                <label className="field"><span>Comments</span><input name="comments" type="number" min="0" defaultValue={activePost.engagementJson?.comments ?? 0} /></label>
                <label className="field"><span>Shares</span><input name="shares" type="number" min="0" defaultValue={activePost.engagementJson?.shares ?? 0} /></label>
                <button className="button button-secondary" type="submit">Update publish state</button>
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
