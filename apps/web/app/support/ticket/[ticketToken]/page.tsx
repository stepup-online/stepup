"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { SiteFrame } from "../../../../components/site-frame";
import { apiRequest } from "../../../../lib/auth/api";

type PublicTicketComment = {
  id: string;
  body: string;
  createdAt: string;
  senderLabel: string;
};

type PublicTicketPayload = {
  id: string;
  publicToken: string | null;
  title: string;
  status: string;
  priority: string;
  inbox: string;
  requesterName: string | null;
  requesterEmailMasked: string;
  createdAt: string;
  firstResponseAt: string | null;
  resolvedAt: string | null;
  csatScore: number | null;
  csatFeedback: string | null;
  canSubmitCsat: boolean;
  publicComments: PublicTicketComment[];
  publicTimeline: Array<{
    id: string;
    title: string;
    description: string;
    createdAt: string;
  }>;
  suggestedArticles: Array<{
    id: string;
    title: string;
    slug: string;
    summary: string | null;
    category: string;
    tenantSlug?: string | null;
  }>;
  helpOrigin: {
    articleId: string | null;
    articleTitle: string | null;
    articleSlug: string | null;
    articleCategory: string | null;
    tenantSlug?: string | null;
  } | null;
};

const supportTicketStorageKey = "stepup_support_ticket_email";
const publicReplyChips = [
  "This issue is fixed now. Thank you.",
  "I am still blocked and need another update.",
  "Please call me back or share the next troubleshooting step."
];

function getPublicArticleUrl(slug: string, tenantSlug?: string | null) {
  return `/help/${slug}${tenantSlug ? `?tenant=${encodeURIComponent(tenantSlug)}` : ""}`;
}

export default function SupportTicketPage() {
  const params = useParams<{ ticketToken: string }>();
  const ticketToken = String(params?.ticketToken ?? "");
  const [requesterEmail, setRequesterEmail] = useState("");
  const [ticket, setTicket] = useState<PublicTicketPayload | null>(null);
  const [replyBody, setReplyBody] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function lookupTicket(email: string) {
    if (!ticketToken) {
      return;
    }

    setRequesterEmail(email);
    setLoading(true);
    setError(null);
    setMessage("Checking ticket status...");

    try {
      const result = await apiRequest<PublicTicketPayload>(`/api/v1/desk/public/tickets/${ticketToken}/access`, {
        method: "POST",
        body: JSON.stringify({
          requesterEmail: email
        })
      });
      setTicket(result);
      if (typeof window !== "undefined") {
        window.localStorage.setItem(`${supportTicketStorageKey}:${ticketToken}`, email);
      }
      setMessage("Ticket loaded.");
    } catch (requestError) {
      setTicket(null);
      setError(requestError instanceof Error ? requestError.message : "Unable to load ticket.");
      setMessage(null);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    setTicket(null);
    setMessage(null);
    setError(null);
  }, [ticketToken]);

  useEffect(() => {
    if (typeof window === "undefined" || !ticketToken) {
      return;
    }

    try {
      const raw = window.localStorage.getItem(`${supportTicketStorageKey}:${ticketToken}`);
      if (raw) {
        setRequesterEmail(raw);
        void lookupTicket(raw);
      }
    } catch {
      // Ignore invalid persisted requester state.
    }
  }, [ticketToken]);

  async function handleLookup(formData: FormData) {
    if (!ticketToken) {
      return;
    }

    const email = String(formData.get("requesterEmail") ?? "").trim();
    await lookupTicket(email);
  }

  async function handleReply(formData: FormData) {
    if (!ticketToken || !requesterEmail) {
      return;
    }

    setMessage("Sending your reply...");
    setError(null);

    try {
      await apiRequest(`/api/v1/desk/public/tickets/${ticketToken}/comments`, {
        method: "POST",
        body: JSON.stringify({
          requesterEmail,
          body: String(formData.get("body") ?? "").trim()
        })
      });

      setReplyBody("");
      const refreshed = await apiRequest<PublicTicketPayload>(`/api/v1/desk/public/tickets/${ticketToken}/access`, {
        method: "POST",
        body: JSON.stringify({
          requesterEmail
        })
      });
      setTicket(refreshed);
      setMessage("Reply sent to the support team.");
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Unable to send reply.");
      setMessage(null);
    }
  }

  function handleQuickReply(prompt: string) {
    setReplyBody(prompt);
    setMessage("Loaded a quick reply template.");
  }

  function handleUseSuggestedArticle(article: PublicTicketPayload["suggestedArticles"][number]) {
    setReplyBody(
      `I reviewed the help guide "${article.title}" (${getPublicArticleUrl(article.slug, article.tenantSlug)}), but I still need help with this part: `
    );
    setMessage("Loaded a help-guided reply draft.");
  }

  return (
    <SiteFrame>
      <section className="page-hero compact-hero">
        <div className="page-copy">
          <div className="eyebrow">StepUp Support</div>
          <h1>Track your support ticket and reply in one place.</h1>
          <p>
            Use your requester email to view safe customer-facing updates, add a reply for the
            support team, and leave CSAT once the issue is resolved.
          </p>
          <div className="hero-actions">
            <Link className="button button-primary" href="/help">
              Help Center
            </Link>
            <Link className="button button-secondary" href="/">
              Home
            </Link>
          </div>
        </div>
      </section>

      <section className="section workspace-grid">
        <article className="panel auth-card">
          <div className="eyebrow">Lookup</div>
          <h2>Open your ticket</h2>
          <form className="auth-form workspace-form" action={(formData) => void handleLookup(formData)}>
            <label className="field">
              <span>Requester email</span>
              <input
                name="requesterEmail"
                type="email"
                value={requesterEmail}
                onChange={(event) => setRequesterEmail(event.target.value)}
                placeholder="Enter the same email used on the support request"
                required
              />
            </label>
            {message ? <p className="muted">{message}</p> : null}
            {error ? <p className="form-error">{error}</p> : null}
            <button className="button button-primary" type="submit" disabled={loading}>
              View ticket status
            </button>
          </form>
        </article>

        <article className="panel auth-card workspace-wide">
          <div className="eyebrow">Ticket status</div>
          <h2>{ticket?.title ?? "Verify your email to load ticket updates"}</h2>
          {ticket ? (
            <>
              <div className="workspace-list">
                <div className="workspace-list-item">
                  <div>
                    <strong>Status</strong>
                    <p>{ticket.inbox}</p>
                  </div>
                  <span>{ticket.status}</span>
                </div>
                <div className="workspace-list-item">
                  <div>
                    <strong>Requester</strong>
                    <p>{ticket.requesterName ?? ticket.requesterEmailMasked}</p>
                  </div>
                  <span>{ticket.requesterEmailMasked}</span>
                </div>
                <div className="workspace-list-item">
                  <div>
                    <strong>Timeline</strong>
                    <p>Created {new Date(ticket.createdAt).toLocaleString()}</p>
                  </div>
                  <span>{ticket.resolvedAt ? `Resolved ${new Date(ticket.resolvedAt).toLocaleString()}` : "In progress"}</span>
                </div>
              </div>

              {ticket.helpOrigin ? (
                <div className="workspace-list">
                  <div className="workspace-list-item">
                    <div>
                      <strong>Suggested starting guide</strong>
                      <p>
                        {ticket.helpOrigin.articleTitle ?? "Related help article"}
                        {ticket.helpOrigin.articleCategory ? ` · ${ticket.helpOrigin.articleCategory}` : ""}
                      </p>
                    </div>
                    {ticket.helpOrigin.articleSlug ? (
                      <Link
                        className="button button-secondary"
                        href={`/help/${ticket.helpOrigin.articleSlug}${ticket.helpOrigin.tenantSlug ? `?tenant=${encodeURIComponent(ticket.helpOrigin.tenantSlug)}` : ""}`}
                      >
                        Open guide
                      </Link>
                    ) : (
                      <span>Help linked</span>
                    )}
                  </div>
                </div>
              ) : null}

              <div className="workspace-list">
                {ticket.publicTimeline.map((entry) => (
                  <div className="workspace-list-item" key={entry.id}>
                    <div>
                      <strong>{entry.title}</strong>
                      <p>{entry.description}</p>
                    </div>
                    <span>{new Date(entry.createdAt).toLocaleString()}</span>
                  </div>
                ))}
              </div>

              <div className="workspace-list">
                {ticket.publicComments.length ? (
                  ticket.publicComments.map((comment) => (
                    <div className="workspace-list-item" key={comment.id}>
                      <div>
                        <strong>{comment.senderLabel}</strong>
                        <p>{comment.body}</p>
                      </div>
                      <span>{new Date(comment.createdAt).toLocaleString()}</span>
                    </div>
                  ))
                ) : (
                  <p className="muted">No customer-visible updates yet.</p>
                )}
              </div>

              {ticket.suggestedArticles.length ? (
                <div className="workspace-list">
                  {ticket.suggestedArticles.map((article) => (
                    <div className="workspace-list-item" key={article.id}>
                      <div>
                        <strong>{article.title}</strong>
                        <p>{article.summary ?? article.category}</p>
                      </div>
                      <Link
                        className="button button-secondary"
                        href={getPublicArticleUrl(article.slug, article.tenantSlug)}
                      >
                        Read article
                      </Link>
                      <button
                        className="button button-secondary"
                        type="button"
                        onClick={() => handleUseSuggestedArticle(article)}
                      >
                        Reply with this guide
                      </button>
                    </div>
                  ))}
                </div>
              ) : null}

              <form className="auth-form workspace-form" action={(formData) => void handleReply(formData)}>
                <label className="field">
                  <span>Reply to support</span>
                  <textarea
                    name="body"
                    rows={4}
                    value={replyBody}
                    onChange={(event) => setReplyBody(event.target.value)}
                    placeholder="Add extra context, confirm the issue is fixed, or share a follow-up question."
                    required
                  />
                </label>
                <div className="workspace-inline-actions">
                  {publicReplyChips.map((prompt) => (
                    <button
                      key={prompt}
                      className="button button-secondary"
                      type="button"
                      onClick={() => handleQuickReply(prompt)}
                    >
                      {prompt.replace(/\.$/, "")}
                    </button>
                  ))}
                </div>
                <button className="button button-secondary" type="submit">
                  Send reply
                </button>
              </form>

              {ticket.canSubmitCsat ? (
                <div className="hero-actions">
                  <Link className="button button-primary" href={`/support/feedback/${ticket.id}`}>
                    Leave feedback
                  </Link>
                </div>
              ) : null}
            </>
          ) : (
            <p className="muted">
              After verification, you’ll see your current ticket status, public support replies,
              and the customer reply thread here.
            </p>
          )}
        </article>
      </section>
    </SiteFrame>
  );
}
