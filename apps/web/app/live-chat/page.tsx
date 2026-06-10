"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { SiteFrame } from "../../components/site-frame";
import { apiRequest } from "../../lib/auth/api";


type PublicInbox = {
  id: string;
  name: string;
  channel: string;
  welcomeMessage: string | null;
  awayMessage: string | null;
  isOnline: boolean;
};

type PublicWidgetConfig = {
  tenant: {
    name: string;
    slug: string;
  };
  inboxes: PublicInbox[];
  widget: {
    title: string;
    embedPath: string;
    primaryInboxId: string | null;
  };
};

type PublicConversationResponse = {
  id: string;
  inboxId: string;
  publicToken?: string | null;
  visitorName: string | null;
  visitorEmail: string | null;
  status: string;
  createdAt: string;
};

type PublicConversationMessage = {
  id: string;
  senderType: string;
  body: string;
  createdAt: string;
};

type PublicConversationDetail = {
  id: string;
  inboxId: string;
  publicToken: string | null;
  visitorName: string | null;
  visitorEmail: string | null;
  visitorPhone: string | null;
  status: string;
  createdAt: string;
  updatedAt: string;
  inbox: {
    id: string;
    name: string;
    channel: string;
  };
  messages: PublicConversationMessage[];
};

type SuggestedArticle = {
  id: string;
  title: string;
  slug: string;
  summary: string | null;
  category: string;
  tenantSlug?: string;
};

type PublicEscalationResult = {
  ticketId: string;
  status: string;
  inbox: string;
  publicToken?: string | null;
  statusUrl?: string | null;
};

type PublicRecommendation = {
  nextAction: "SELF_SERVE" | "CONTINUE_CHAT" | "ESCALATE_DESK";
  continueChatSuggested: boolean;
  escalateSuggested: boolean;
  followUpQuestions: string[];
  routing: {
    inbox: string;
    priority: string;
    reasons: string[];
    assignedToHint?: string | null;
  };
  articles: SuggestedArticle[];
};

type PublicArticleContext = {
  title: string;
  slug: string;
  category: string;
  url: string;
};

const visitorStorageKey = "stepup_public_live_chat_visitor";
const quickPromptChips = [
  "I need help with billing or invoice questions.",
  "I am not receiving login or OTP access.",
  "I need setup help for a StepUp workflow."
];

function buildPublicArticleUrl(article: SuggestedArticle, tenant: string) {
  return `/help/${article.slug}?tenant=${encodeURIComponent(article.tenantSlug ?? tenant)}`;
}

function buildContextualDraft(context: PublicArticleContext | null, body: string) {
  const trimmedBody = body.trim();
  if (!context) {
    return trimmedBody;
  }

  const contextLines = [
    `Help article already checked: ${context.title}`,
    context.category ? `Article category: ${context.category}` : null,
    context.url ? `Article URL: ${context.url}` : null
  ].filter(Boolean);

  return [...contextLines, trimmedBody].filter(Boolean).join("\n");
}

export default function PublicLiveChatPage() {
  const [searchParams, setSearchParams] = useState<URLSearchParams | null>(null);
  const tenant = searchParams?.get("tenant")?.trim() ?? "";
  const presetInboxId = searchParams?.get("inbox")?.trim() ?? "";
  const isEmbed = searchParams?.get("embed") === "1";

  const [config, setConfig] = useState<PublicWidgetConfig | null>(null);
  const [selectedInboxId, setSelectedInboxId] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [createdConversation, setCreatedConversation] = useState<PublicConversationResponse | null>(null);
  const [conversationDetail, setConversationDetail] = useState<PublicConversationDetail | null>(null);
  const [visitorName, setVisitorName] = useState("");
  const [visitorEmail, setVisitorEmail] = useState("");
  const [visitorPhone, setVisitorPhone] = useState("");
  const [draftBody, setDraftBody] = useState("");
  const [followUpBody, setFollowUpBody] = useState("");
  const [recommendation, setRecommendation] = useState<PublicRecommendation | null>(null);
  const [ticketResult, setTicketResult] = useState<PublicEscalationResult | null>(null);

  const articleContext = useMemo(() => {
    const title = searchParams?.get("articleTitle")?.trim() ?? "";
    const slug = searchParams?.get("articleSlug")?.trim() ?? "";
    const category = searchParams?.get("articleCategory")?.trim() ?? "";
    const url = searchParams?.get("articleUrl")?.trim() ?? "";

    if (!title && !slug && !category && !url) {
      return null;
    }

    const resolvedUrl =
      url || (tenant && slug ? `${typeof window !== "undefined" ? window.location.origin : ""}/help/${slug}?tenant=${encodeURIComponent(tenant)}` : "");

    return {
      title: title || "Help article",
      slug,
      category,
      url: resolvedUrl
    };
  }, [searchParams, tenant]);

  useEffect(() => {
    if (typeof window === "undefined") {
      return;
    }

    setSearchParams(new URLSearchParams(window.location.search));
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") {
      return;
    }

    try {
      const raw = window.localStorage.getItem(visitorStorageKey);
      if (!raw) {
        return;
      }

      const saved = JSON.parse(raw) as {
        visitorName?: string;
        visitorEmail?: string;
        visitorPhone?: string;
        inboxId?: string;
        conversationId?: string;
        publicToken?: string;
        tenant?: string;
      };

      setVisitorName(saved.visitorName ?? "");
      setVisitorEmail(saved.visitorEmail ?? "");
      setVisitorPhone(saved.visitorPhone ?? "");
      if (!presetInboxId && saved.inboxId) {
        setSelectedInboxId(saved.inboxId);
      }
    } catch {
      // Ignore invalid persisted visitor state.
    }
  }, [presetInboxId]);

  useEffect(() => {
    if (!tenant) {
      setConfig(null);
      setError("A tenant query is required to open public live chat.");
      return;
    }

    setError(null);

    void apiRequest<PublicWidgetConfig>(`/api/v1/live-chat/public/widget?tenant=${encodeURIComponent(tenant)}`)
      .then((result) => {
        setConfig(result);
        setSelectedInboxId(presetInboxId || result.widget.primaryInboxId || result.inboxes[0]?.id || "");
      })
      .catch((requestError) => {
        setConfig(null);
        setError(requestError instanceof Error ? requestError.message : "Unable to load live chat widget.");
      });
  }, [tenant, presetInboxId]);

  useEffect(() => {
    if (!tenant) {
      setRecommendation(null);
      return;
    }

    const activeDraft = draftBody.trim();
    const activeFollowUp = followUpBody.trim();
    const shouldUseConversationRecommendation =
      Boolean(createdConversation?.id) && Boolean(createdConversation?.publicToken);

    if (!shouldUseConversationRecommendation && !activeDraft) {
      setRecommendation(null);
      return;
    }

    const timeout = window.setTimeout(() => {
      const body = shouldUseConversationRecommendation
        ? {
            conversationId: createdConversation!.id,
            token: createdConversation!.publicToken,
            body: activeFollowUp || undefined,
            articleTitle: articleContext?.title || undefined,
            articleSlug: articleContext?.slug || undefined,
            articleCategory: articleContext?.category || undefined,
            articleUrl: articleContext?.url || undefined
          }
        : {
            inboxId: selectedInboxId,
            body: activeDraft,
            sourceUrl: typeof window !== "undefined" ? window.location.href : undefined,
            articleTitle: articleContext?.title || undefined,
            articleSlug: articleContext?.slug || undefined,
            articleCategory: articleContext?.category || undefined,
            articleUrl: articleContext?.url || undefined
          };

      void apiRequest<PublicRecommendation>(
        `/api/v1/live-chat/public/recommendations?tenant=${encodeURIComponent(tenant)}`,
        {
          method: "POST",
          body: JSON.stringify(body)
        }
      )
        .then((result) => setRecommendation(result))
        .catch(() => setRecommendation(null));
    }, 250);

    return () => window.clearTimeout(timeout);
  }, [articleContext, createdConversation, draftBody, followUpBody, selectedInboxId, tenant]);

  const selectedInbox = useMemo(
    () => config?.inboxes.find((inbox) => inbox.id === selectedInboxId) ?? config?.inboxes[0] ?? null,
    [config, selectedInboxId]
  );

  useEffect(() => {
    if (typeof window === "undefined" || !tenant) {
      return;
    }

    try {
      const raw = window.localStorage.getItem(visitorStorageKey);
      if (!raw) {
        return;
      }

      const saved = JSON.parse(raw) as {
        tenant?: string;
        conversationId?: string;
        publicToken?: string;
      };

      if (!saved.conversationId || !saved.publicToken || saved.tenant !== tenant) {
        return;
      }

      void apiRequest<PublicConversationDetail>(
        `/api/v1/live-chat/public/conversations/${saved.conversationId}?tenant=${encodeURIComponent(tenant)}&token=${encodeURIComponent(saved.publicToken)}`
      )
        .then((result) => {
          setCreatedConversation({
            id: result.id,
            inboxId: result.inboxId,
            publicToken: result.publicToken,
            visitorName: result.visitorName,
            visitorEmail: result.visitorEmail,
            status: result.status,
            createdAt: result.createdAt
          });
          setConversationDetail(result);
        })
        .catch(() => {
          setConversationDetail(null);
        });
    } catch {
      // Ignore invalid persisted visitor conversation state.
    }
  }, [tenant]);

  async function handleStartConversation(formData: FormData) {
    if (!tenant || !selectedInboxId) {
      setMessage("Choose an inbox before starting a conversation.");
      return;
    }

    setMessage("Starting live chat...");

    try {
      const created = await apiRequest<PublicConversationResponse>(
        `/api/v1/live-chat/public/conversations?tenant=${encodeURIComponent(tenant)}`,
        {
          method: "POST",
          body: JSON.stringify({
            inboxId: selectedInboxId,
            visitorName: visitorName.trim() || undefined,
            visitorEmail: visitorEmail.trim() || undefined,
            visitorPhone: visitorPhone.trim() || undefined,
            sourceUrl:
              articleContext?.url || (typeof window !== "undefined" ? window.location.href : undefined),
            body: buildContextualDraft(articleContext, draftBody)
          })
        }
      );

      setCreatedConversation(created);
      setConversationDetail(null);
      setTicketResult(null);
      setMessage("Your conversation has been started. A support agent can now follow up.");
      if (typeof window !== "undefined") {
        window.localStorage.setItem(
          visitorStorageKey,
          JSON.stringify({
            visitorName: visitorName.trim(),
            visitorEmail: visitorEmail.trim(),
            visitorPhone: visitorPhone.trim(),
            inboxId: selectedInboxId,
            tenant,
            conversationId: created.id,
            publicToken: created.publicToken ?? null
          })
        );
      }
      setDraftBody("");

      if (created.publicToken) {
        const detail = await apiRequest<PublicConversationDetail>(
          `/api/v1/live-chat/public/conversations/${created.id}?tenant=${encodeURIComponent(tenant)}&token=${encodeURIComponent(created.publicToken)}`
        );
        setConversationDetail(detail);
      }
    } catch (requestError) {
      setMessage(requestError instanceof Error ? requestError.message : "Unable to start live chat.");
    }
  }

  async function handleSendFollowUp(formData: FormData) {
    if (!tenant || !createdConversation?.id || !createdConversation.publicToken) {
      setMessage("Start a conversation first before sending a follow-up.");
      return;
    }

    setMessage("Sending follow-up message...");

    try {
      await apiRequest(
        `/api/v1/live-chat/public/conversations/${createdConversation.id}/messages?tenant=${encodeURIComponent(tenant)}`,
        {
          method: "POST",
          body: JSON.stringify({
            token: createdConversation.publicToken,
            body: String(formData.get("followUpBody") ?? "").trim()
          })
        }
      );

      const detail = await apiRequest<PublicConversationDetail>(
        `/api/v1/live-chat/public/conversations/${createdConversation.id}?tenant=${encodeURIComponent(tenant)}&token=${encodeURIComponent(createdConversation.publicToken)}`
      );
      setConversationDetail(detail);
      setFollowUpBody("");
      setMessage("Follow-up sent. The conversation is still active.");
    } catch (requestError) {
      setMessage(requestError instanceof Error ? requestError.message : "Unable to send follow-up.");
    }
  }

  async function handleEscalateToSupportTicket(noteOverride?: string) {
    if (!tenant || !createdConversation?.id || !createdConversation.publicToken) {
      setMessage("Start a conversation first before escalating to support.");
      return;
    }

    setMessage("Escalating this conversation into StepUp Desk...");

    try {
      const result = await apiRequest<PublicEscalationResult>(
        `/api/v1/live-chat/public/conversations/${createdConversation.id}/escalate?tenant=${encodeURIComponent(tenant)}`,
        {
          method: "POST",
          body: JSON.stringify({
            token: createdConversation.publicToken,
            articleTitle: articleContext?.title || undefined,
            articleSlug: articleContext?.slug || undefined,
            articleCategory: articleContext?.category || undefined,
            articleUrl: articleContext?.url || undefined,
            body: noteOverride ?? (followUpBody.trim() || undefined)
          })
        }
      );

      setTicketResult(result);
      setMessage(
        result.statusUrl
          ? `Escalated into ${result.inbox}. Track the support ticket here: ${result.statusUrl}`
          : `Escalated into ${result.inbox}. Reference: ${result.ticketId}`
      );
    } catch (requestError) {
      setMessage(
        requestError instanceof Error ? requestError.message : "Unable to escalate to support."
      );
    }
  }

  function handleApplyRecommendation() {
    if (!recommendation) {
      return;
    }

    if (recommendation.nextAction === "SELF_SERVE" && recommendation.articles[0]) {
      const article = recommendation.articles[0];
      const articleUrl = buildPublicArticleUrl(article, tenant);
      if (typeof window !== "undefined") {
        window.open(articleUrl, "_blank", "noopener,noreferrer");
      }
      setMessage(`Opened the recommended guide: ${article.title}`);
      return;
    }

    if (recommendation.nextAction === "CONTINUE_CHAT") {
      const followUpQuestion = recommendation.followUpQuestions[0];
      if (followUpQuestion) {
        if (createdConversation) {
          setFollowUpBody((current) => current || followUpQuestion);
        } else {
          setDraftBody((current) => current || followUpQuestion);
        }
        setMessage("Added the recommended follow-up question so the team can route this faster.");
      }
      return;
    }

    void handleEscalateToSupportTicket(
      `Recommended route: ${recommendation.routing.inbox} (${recommendation.routing.priority}). Reasons: ${recommendation.routing.reasons.join(" | ")}`
    );
  }

  function handleQuickPrompt(prompt: string) {
    setDraftBody((current) => current || prompt);
    setMessage(`Loaded a starter message for ${config?.tenant.name ?? "support"}.`);
  }

  const content = (
    <section className={`section workspace-grid public-live-chat-shell${isEmbed ? " compact-page-shell public-live-chat-embed" : ""}`}>
      {!isEmbed ? (
        <article className="panel auth-card workspace-wide">
          <div className="eyebrow">StepUp Live Support</div>
          <h1>{config?.widget.title ?? "Public live chat"}</h1>
          <p>
            Start a support conversation with the business team, share the issue context, and
            move into Desk workflows when deeper help is needed.
          </p>
          <div className="hero-actions">
            <Link className="button button-primary" href={tenant ? `/help?tenant=${encodeURIComponent(tenant)}` : "/help"}>
              Browse help articles
            </Link>
            <Link className="button button-secondary" href="/contact">
              Contact page
            </Link>
          </div>
        </article>
      ) : null}

        <article className={`panel auth-card${isEmbed ? " public-live-chat-widget" : ""}`}>
          {isEmbed ? (
            <div className="public-live-chat-header">
              <div>
                <strong>{config?.tenant.name ?? "StepUp Support"}</strong>
                <p>{selectedInbox?.channel ?? "Website"} support</p>
              </div>
              <span className={`public-live-chat-status${selectedInbox?.isOnline ? " is-online" : ""}`}>
                {selectedInbox?.isOnline ? "Online" : "Offline"}
              </span>
            </div>
          ) : null}
          <div className="eyebrow">{isEmbed ? "Live chat widget" : "Widget"}</div>
          <h2>Support inbox</h2>
          {selectedInbox ? (
            <div className="stack-list">
              <div className="stack-item">
                <strong>{selectedInbox.name}</strong>
                <p>{selectedInbox.channel} {selectedInbox.isOnline ? "| Online" : "| Offline"}</p>
              </div>
              <div className="stack-item">
                <strong>Welcome</strong>
                <p>{selectedInbox.welcomeMessage ?? "Welcome to live support."}</p>
              </div>
              <div className="stack-item">
                <strong>Away message</strong>
                <p>{selectedInbox.awayMessage ?? "We will reply as soon as an agent is free."}</p>
              </div>
            </div>
          ) : (
            <p className="muted">{error ?? "No public inbox is available yet."}</p>
          )}
        </article>

        <article className="panel auth-card workspace-wide">
          <div className="eyebrow">Start chat</div>
          <h2>{isEmbed ? "Send a message" : "Send your first message"}</h2>
          <form className="auth-form workspace-form" action={(formData) => void handleStartConversation(formData)}>
            <label className="field">
              <span>Support inbox</span>
              <select
                name="inboxId"
                value={selectedInboxId}
                onChange={(event) => setSelectedInboxId(event.target.value)}
              >
                {(config?.inboxes ?? []).map((inbox) => (
                  <option key={inbox.id} value={inbox.id}>
                    {inbox.name} ({inbox.channel})
                  </option>
                ))}
              </select>
            </label>
            <label className="field">
              <span>Name</span>
              <input
                name="visitorName"
                placeholder="Asha Verma"
                value={visitorName}
                onChange={(event) => setVisitorName(event.target.value)}
              />
            </label>
            <label className="field">
              <span>Email</span>
              <input
                name="visitorEmail"
                type="email"
                placeholder="you@example.com"
                value={visitorEmail}
                onChange={(event) => setVisitorEmail(event.target.value)}
              />
            </label>
            <label className="field">
              <span>Phone</span>
              <input
                name="visitorPhone"
                placeholder="+91..."
                value={visitorPhone}
                onChange={(event) => setVisitorPhone(event.target.value)}
              />
            </label>
            <label className="field">
              <span>How can we help?</span>
              <textarea
                name="body"
                rows={5}
                placeholder="Describe what is blocked, what page you were on, and what outcome you expected."
                required
                value={draftBody}
                onChange={(event) => setDraftBody(event.target.value)}
              />
            </label>
            <div className="public-live-chat-quick-actions">
              {quickPromptChips.map((prompt) => (
                <button
                  key={prompt}
                  className="button button-secondary"
                  type="button"
                  onClick={() => handleQuickPrompt(prompt)}
                >
                  {prompt.replace(/^I /, "").replace(/\.$/, "")}
                </button>
              ))}
            </div>
            {articleContext ? (
              <div className="stack-item">
                <strong>Context from help</strong>
                <p>{articleContext.title}</p>
                <p>{articleContext.category || "Help article"}</p>
                <div className="workspace-inline-actions">
                  <Link
                    className="button button-secondary"
                    href={articleContext.url || `/help/${articleContext.slug}?tenant=${encodeURIComponent(tenant)}`}
                    target="_blank"
                  >
                    Reopen article
                  </Link>
                  <button
                    className="button button-secondary"
                    type="button"
                    onClick={() =>
                      setDraftBody((current) =>
                        current ||
                        `I already tried the article "${articleContext.title}". Here is what is still blocked: `
                      )
                    }
                  >
                    Use article context
                  </button>
                </div>
              </div>
            ) : null}
            {recommendation ? (
              <div className="stack-item">
                <strong>Recommended next step</strong>
                <p>
                  {recommendation.nextAction === "SELF_SERVE"
                    ? "A public help article looks like the fastest answer."
                    : recommendation.nextAction === "ESCALATE_DESK"
                      ? "This looks like it should move into StepUp Desk."
                      : "Keep the conversation going with one more detail so the team can route it cleanly."}
                </p>
                {recommendation.articles.length ? (
                  <div className="workspace-list">
                    {recommendation.articles.map((article) => (
                      <Link
                        className="workspace-list-item"
                        key={article.id}
                        href={`/help/${article.slug}?tenant=${encodeURIComponent(article.tenantSlug ?? tenant)}`}
                        target="_blank"
                      >
                        <div>
                          <strong>{article.title}</strong>
                          <p>{article.summary ?? article.category}</p>
                        </div>
                        <span>{article.category}</span>
                      </Link>
                    ))}
                  </div>
                ) : null}
                {recommendation.followUpQuestions.length ? (
                  <div className="workspace-inline-actions">
                    {recommendation.followUpQuestions.map((question) => (
                      <button
                        key={question}
                        className="button button-secondary"
                        type="button"
                        onClick={() =>
                          createdConversation
                            ? setFollowUpBody((current) => current || question)
                            : setDraftBody((current) => current || question)
                        }
                      >
                        {question}
                      </button>
                    ))}
                  </div>
                ) : null}
                {recommendation.escalateSuggested ? (
                  <p className="muted">
                    Suggested Desk route: {recommendation.routing.inbox} ({recommendation.routing.priority}) •{" "}
                    {recommendation.routing.reasons.join(" | ")}
                  </p>
                ) : null}
                <div className="workspace-inline-actions">
                  <button className="button button-secondary" type="button" onClick={handleApplyRecommendation}>
                    {recommendation.nextAction === "SELF_SERVE"
                      ? "Open recommended guide"
                      : recommendation.nextAction === "ESCALATE_DESK"
                        ? "Use recommended escalation"
                        : "Use recommended follow-up"}
                  </button>
                </div>
              </div>
            ) : null}
            {message ? <p className="muted">{message}</p> : null}
            <button className="button button-primary" type="submit">
              {isEmbed ? "Send message" : "Start live chat"}
            </button>
          </form>
        </article>

        <article className="panel auth-card workspace-wide">
          <div className="eyebrow">Conversation</div>
          <h2>{createdConversation ? "Conversation active" : "Waiting for your first message"}</h2>
          {createdConversation ? (
            <>
              <div className="build-runtime-grid">
                <div className="workspace-list-item">
                  <div>
                    <strong>Conversation ID</strong>
                    <p>{createdConversation.id}</p>
                  </div>
                  <span>{conversationDetail?.status ?? createdConversation.status}</span>
                </div>
                <div className="workspace-list-item">
                  <div>
                    <strong>Started</strong>
                    <p>{new Date(createdConversation.createdAt).toLocaleString()}</p>
                  </div>
                  <span>{createdConversation.visitorEmail ?? createdConversation.visitorName ?? "Visitor"}</span>
                </div>
                {ticketResult ? (
                  <div className="workspace-list-item">
                    <div>
                      <strong>Desk ticket</strong>
                      <p>{ticketResult.ticketId}</p>
                      <p>{ticketResult.inbox}</p>
                    </div>
                    {ticketResult.statusUrl ? (
                      <Link className="button button-secondary" href={ticketResult.statusUrl} target="_blank">
                        Open status page
                      </Link>
                    ) : (
                      <span>{ticketResult.status}</span>
                    )}
                  </div>
                ) : null}
              </div>

              <div className="workspace-list voice-stack-list">
                {(conversationDetail?.messages ?? []).length ? (
                  conversationDetail!.messages.map((chat) => (
                    <div className="workspace-list-item" key={chat.id}>
                      <div>
                        <strong>{chat.senderType}</strong>
                        <p>{chat.body}</p>
                      </div>
                      <span>{new Date(chat.createdAt).toLocaleTimeString()}</span>
                    </div>
                  ))
                ) : (
                  <p className="muted">The conversation is open. New messages will appear here.</p>
                )}
              </div>

              <form className="auth-form workspace-form" action={(formData) => void handleSendFollowUp(formData)}>
                <label className="field">
                  <span>Send follow-up</span>
                  <textarea
                    name="followUpBody"
                    rows={4}
                    placeholder="Add more detail or reply to the support team here."
                    required
                    value={followUpBody}
                    onChange={(event) => setFollowUpBody(event.target.value)}
                  />
                </label>
                <button className="button button-primary" type="submit">
                  Send follow-up
                </button>
              </form>
              {recommendation ? (
                <div className="stack-item">
                  <strong>Conversation recommendation</strong>
                  <p>
                    {recommendation.nextAction === "SELF_SERVE"
                      ? "Share the matching help guide first, then continue here if anything is still blocked."
                      : recommendation.nextAction === "ESCALATE_DESK"
                        ? "This conversation should move into Desk so the right queue can take over."
                        : "One more message here should help route the issue accurately."}
                  </p>
                  {recommendation.followUpQuestions.length ? (
                    <div className="workspace-inline-actions">
                      {recommendation.followUpQuestions.map((question) => (
                        <button
                          key={question}
                          className="button button-secondary"
                          type="button"
                          onClick={() => setFollowUpBody((current) => current || question)}
                        >
                          {question}
                        </button>
                      ))}
                    </div>
                  ) : null}
                  <div className="workspace-inline-actions">
                    <button className="button button-secondary" type="button" onClick={handleApplyRecommendation}>
                      {recommendation.nextAction === "SELF_SERVE"
                        ? "Open recommended guide"
                        : recommendation.nextAction === "ESCALATE_DESK"
                          ? "Escalate using recommended route"
                          : "Use recommended follow-up"}
                    </button>
                  </div>
                </div>
              ) : null}
              <div className="workspace-inline-actions">
                <button className="button button-secondary" type="button" onClick={() => void handleEscalateToSupportTicket()}>
                  Escalate to support ticket
                </button>
                {ticketResult?.statusUrl ? (
                  <Link className="button button-secondary" href={ticketResult.statusUrl} target="_blank">
                    View public ticket
                  </Link>
                ) : null}
              </div>
            </>
          ) : (
            <p className="muted">
              Once you submit the form, the conversation is created through the public live-chat API
              and becomes available to agents inside the StepUp workspace.
            </p>
          )}
        </article>
      </section>
  );

  if (isEmbed) {
    return content;
  }

  return (
    <SiteFrame>
      <section className="page-hero compact-hero">
        <div className="page-copy">
          <div className="eyebrow">StepUp Live Support</div>
          <h1>{config?.widget.title ?? "Public live chat"}</h1>
          <p>
            Start a support conversation with the business team, share the issue context, and
            move into Desk workflows when deeper help is needed.
          </p>
          <div className="hero-actions">
            <Link className="button button-primary" href={tenant ? `/help?tenant=${encodeURIComponent(tenant)}` : "/help"}>
              Browse help articles
            </Link>
            <Link className="button button-secondary" href="/contact">
              Contact page
            </Link>
          </div>
        </div>
      </section>
      {content}
    </SiteFrame>
  );
}
