"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { SiteFrame } from "../../../components/site-frame";
import { authorizedRequest } from "../../../lib/auth/api";
import { getAuthToken } from "../../../lib/auth/storage";

type LiveChatInbox = {
  id: string;
  name: string;
  channel: string;
  welcomeMessage: string | null;
  awayMessage: string | null;
  widgetTitle?: string | null;
  widgetSubtitle?: string | null;
  widgetPrimaryColor?: string | null;
  widgetAccentColor?: string | null;
  widgetLauncherLabel?: string | null;
  botTone?: string;
  autoRecommendationMode?: string;
  isOnline: boolean;
  createdAt: string;
};

type LiveChatMessage = {
  id: string;
  senderType: string;
  senderId: string | null;
  body: string;
  createdAt: string;
};

type LiveChatConversation = {
  id: string;
  inboxId: string;
  visitorName: string | null;
  visitorEmail: string | null;
  visitorPhone: string | null;
  sourceUrl: string | null;
  status: string;
  assignedTo: string | null;
  transcript: string | null;
  linkedTicketId: string | null;
  createdAt: string;
  updatedAt: string;
  messages: LiveChatMessage[];
};

type LiveChatOverview = {
  inboxes: LiveChatInbox[];
  conversations: LiveChatConversation[];
  meta: {
    totalInboxes: number;
    openConversations: number;
    resolvedConversations: number;
    waitingConversations: number;
    unassignedConversations: number;
    myOpenConversations: number;
  };
};

type LiveChatTimelinePayload = {
  linkedTicket: {
    id: string;
    title: string;
    status: string;
  } | null;
  linkedWorkOrder: {
    id: string;
    workOrderNo: string;
    status: string;
  } | null;
  timeline: Array<{
    id: string;
    type: string;
    source: string;
    createdAt: string;
    title: string;
    description: string;
  }>;
};

type KnowledgeArticle = {
  id: string;
  title: string;
  slug: string;
  tenantSlug?: string;
  summary: string | null;
  body: string;
  category: string;
  tags: string[] | null;
  status: string;
  visibility: string;
};

type KnowledgeResponse = {
  items: KnowledgeArticle[];
};

type PublicWidgetConfig = {
  tenant: { name: string; slug: string };
  inboxes: Array<{
    id: string;
    name: string;
    channel: string;
    isOnline: boolean;
    widgetTitle?: string | null;
    widgetSubtitle?: string | null;
    widgetPrimaryColor?: string | null;
    widgetAccentColor?: string | null;
    widgetLauncherLabel?: string | null;
    botTone?: string;
    autoRecommendationMode?: string;
  }>;
  widget: {
    title: string;
    embedPath: string;
    primaryInboxId: string | null;
    subtitle?: string | null;
    primaryColor?: string;
    accentColor?: string;
    launcherLabel?: string;
  };
};

type LiveChatReplyDraft = {
  conversationId: string;
  mode: "SUMMARY" | "DETAIL" | "HANDOFF";
  confidence: "HIGH" | "MEDIUM" | "LOW";
  escalationSuggested: boolean;
  suggestedArticle: {
    id: string;
    title: string;
    slug: string;
    tenantSlug?: string | null;
    summary: string | null;
    category: string;
    visibility: string;
  } | null;
  followUpQuestions: string[];
  reply: string;
};

type LiveChatDeskRouting = {
  conversationId: string;
  inbox: string;
  priority: "LOW" | "MEDIUM" | "HIGH" | "URGENT";
  escalationSuggested: boolean;
  assignedToHint: string;
  tags: string[];
  reasons: string[];
};

type LiveChatEscalationResult = {
  ticketId: string;
  ticketTitle: string;
  inbox: string;
  priority: string;
  status: string;
  publicToken: string | null;
  statusUrl: string | null;
};

type LiveChatBotAction = {
  action:
    | "REQUEST_ERROR_CONTEXT"
    | "REQUEST_BILLING_DETAILS"
    | "SEND_GUIDE_AND_CHECK"
    | "OFFER_ESCALATION"
    | "CONFIRM_TICKET_TRACKING"
    | "OFFER_CALLBACK";
  title: string;
  description: string;
  recommended: boolean;
  tone: "HIGH" | "MEDIUM" | "LOW";
};

type LiveChatBotActionPayload = {
  conversationId: string;
  actions: LiveChatBotAction[];
  topArticle: {
    id: string;
    title: string;
    slug: string;
    tenantSlug?: string | null;
  } | null;
};

type LiveChatRecommendationExecution = {
  outcome: "SELF_SERVE_ARTICLE" | "ASK_FOLLOW_UP" | "ESCALATE_TO_DESK" | "CONFIRM_TICKET_TRACKING";
  detail: string;
  articleTitle?: string | null;
  ticketId?: string;
  statusUrl?: string | null;
};

type LiveChatExportResponse = {
  format: "json" | "csv";
  generatedAt: string;
  data: string | Record<string, unknown>;
};

type LiveChatReadiness = {
  conversationId: string;
  visitorLabel: string;
  status: string;
  assignedTo: string | null;
  linkedTicketId: string | null;
  linkedTicketStatus: string | null;
  isReady: boolean;
  blockers: string[];
  warnings: string[];
  lastMessageSenderType: string | null;
  lastMessageAt: string;
  updatedHoursAgo: number;
};

type LiveChatOpsQueue = {
  totals: {
    items: number;
    critical: number;
    high: number;
    blockedConversations: number;
    staleConversations: number;
  };
  items: Array<{
    conversationId: string;
    visitorLabel: string;
    inboxName: string;
    status: string;
    assignedTo: string | null;
    messageCount: number;
    blockerCount: number;
    warningCount: number;
    reasons: string[];
    priority: "critical" | "high" | "medium";
    updatedAt: string;
    linkedTicketId: string | null;
  }>;
};

function downloadFile(filename: string, content: string, type: string) {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

function getPublicArticleUrl(slug: string, tenantSlug?: string | null) {
  return `/help/${slug}${tenantSlug ? `?tenant=${encodeURIComponent(tenantSlug)}` : ""}`;
}

function getAbsolutePublicArticleUrl(slug: string, tenantSlug?: string | null) {
  if (typeof window === "undefined") {
    return getPublicArticleUrl(slug, tenantSlug);
  }

  return `${window.location.origin}${getPublicArticleUrl(slug, tenantSlug)}`;
}

function formatLiveChatTimelineEntry(entry: LiveChatTimelinePayload["timeline"][number]) {
  if (entry.title !== "live_chat.conversation.kb_share") {
    return entry;
  }

  try {
    const payload = JSON.parse(entry.description) as {
      articleTitle?: string;
      articleSlug?: string;
      mode?: "HANDOFF" | "SUMMARY" | "DETAIL";
    };

    const title =
      payload.mode === "HANDOFF"
        ? "Public help handoff prepared"
        : payload.mode === "SUMMARY"
          ? "Quick KB reply prepared"
          : "Detailed KB reply prepared";

    return {
      ...entry,
      title,
      description: payload.articleTitle
        ? `${payload.articleTitle}${payload.articleSlug ? ` | ${getPublicArticleUrl(payload.articleSlug)}` : ""}`
        : entry.description
    };
  } catch {
    return entry;
  }
}

function extractLiveChatShareSummary(entry: LiveChatTimelinePayload["timeline"][number]) {
  if (entry.title !== "live_chat.conversation.kb_share") {
    return null;
  }

  try {
    const payload = JSON.parse(entry.description) as {
      articleTitle?: string;
      articleSlug?: string;
      mode?: "HANDOFF" | "SUMMARY" | "DETAIL";
    };

    return {
      title: payload.articleTitle ?? "Knowledge article",
      slug: payload.articleSlug ?? "",
      mode: payload.mode ?? "HANDOFF",
      createdAt: entry.createdAt
    };
  } catch {
    return null;
  }
}

function readinessLabel(reason: string) {
  switch (reason) {
    case "unassigned":
      return "Unassigned";
    case "visitor_waiting_without_owner":
      return "Visitor waiting without owner";
    case "visitor_waiting_on_resolution":
      return "Visitor still waiting on a final reply";
    case "linked_ticket_still_active":
      return "Linked desk ticket is still active";
    case "stale_open_conversation":
      return "Stale open conversation";
    case "stale_waiting_conversation":
      return "Stale waiting conversation";
    case "ticket_linked_but_chat_still_open":
      return "Ticket linked but chat still open";
    default:
      return reason;
  }
}

export default function WorkspaceLiveChatPage() {
  const [overview, setOverview] = useState<LiveChatOverview | null>(null);
  const [activeConversationId, setActiveConversationId] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [escalationMessage, setEscalationMessage] = useState<string | null>(null);
  const [linkedResolutionMessage, setLinkedResolutionMessage] = useState<string | null>(null);
  const [timeline, setTimeline] = useState<LiveChatTimelinePayload | null>(null);
  const [draftReply, setDraftReply] = useState("");
  const [kbQuery, setKbQuery] = useState("");
  const [kbMessage, setKbMessage] = useState<string | null>(null);
  const [kbArticles, setKbArticles] = useState<KnowledgeArticle[]>([]);
  const [replyDraftMeta, setReplyDraftMeta] = useState<LiveChatReplyDraft | null>(null);
  const [deskRouting, setDeskRouting] = useState<LiveChatDeskRouting | null>(null);
  const [deskInboxDraft, setDeskInboxDraft] = useState("Live Chat");
  const [deskPriorityDraft, setDeskPriorityDraft] = useState<"LOW" | "MEDIUM" | "HIGH" | "URGENT">("MEDIUM");
  const [deskAssignedToDraft, setDeskAssignedToDraft] = useState("");
  const [linkedResolutionNote, setLinkedResolutionNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [widgetConfig, setWidgetConfig] = useState<PublicWidgetConfig | null>(null);
  const [botActions, setBotActions] = useState<LiveChatBotAction[]>([]);
  const [queueFilter, setQueueFilter] = useState<"ALL" | "MINE" | "UNASSIGNED" | "WAITING">("ALL");
  const [currentUserId, setCurrentUserId] = useState<string>("");
  const [readiness, setReadiness] = useState<LiveChatReadiness | null>(null);
  const [opsQueue, setOpsQueue] = useState<LiveChatOpsQueue | null>(null);
  const [selectedInboxId, setSelectedInboxId] = useState("");

  const activeConversation = useMemo(
    () => overview?.conversations.find((conversation) => conversation.id === activeConversationId) ?? overview?.conversations[0] ?? null,
    [activeConversationId, overview]
  );
  const selectedInbox = useMemo(
    () => overview?.inboxes.find((inbox) => inbox.id === selectedInboxId) ?? overview?.inboxes[0] ?? null,
    [overview, selectedInboxId]
  );
  const filteredConversations = useMemo(() => {
    const conversations = overview?.conversations ?? [];
    if (queueFilter === "MINE") {
      return conversations.filter((conversation) => conversation.assignedTo === currentUserId);
    }
    if (queueFilter === "UNASSIGNED") {
      return conversations.filter((conversation) => !conversation.assignedTo);
    }
    if (queueFilter === "WAITING") {
      return conversations.filter((conversation) => conversation.status === "WAITING");
    }
    return conversations;
  }, [overview, queueFilter, currentUserId]);
  const latestSharedArticle = useMemo(() => {
    const entries = timeline?.timeline ?? [];
    for (let index = entries.length - 1; index >= 0; index -= 1) {
      const share = extractLiveChatShareSummary(entries[index]);
      if (share) {
        return share;
      }
    }

    return null;
  }, [timeline]);

  async function loadOverview(nextConversationId?: string) {
    const token = getAuthToken();
    if (!token) {
      setError("Sign in first to open StepUp Live Chat.");
      return;
    }

    setError(null);

    try {
      const [result, opsQueueResult] = await Promise.all([
        authorizedRequest<LiveChatOverview>("/api/v1/live-chat/overview", token),
        authorizedRequest<LiveChatOpsQueue>("/api/v1/live-chat/ops-queue?limit=12", token)
      ]);
      setOverview(result);
      setOpsQueue(opsQueueResult);
      setSelectedInboxId((current) => (result.inboxes.some((item) => item.id === current) ? current : result.inboxes[0]?.id ?? ""));
      const currentId = nextConversationId || activeConversationId;
      setActiveConversationId(result.conversations.some((item) => item.id === currentId) ? currentId : result.conversations[0]?.id ?? "");
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Unable to load live chat.");
    }
  }

  useEffect(() => {
    void loadOverview();
  }, []);

  useEffect(() => {
    const token = getAuthToken();
    if (!token) {
      setWidgetConfig(null);
      return;
    }

    void authorizedRequest<{ user: { id: string }; tenant: { slug: string } }>("/api/v1/auth/me", token)
      .then((me) =>
        {
          setCurrentUserId(me.user.id);
          return authorizedRequest<PublicWidgetConfig>(
            `/api/v1/live-chat/public/widget?tenant=${encodeURIComponent(me.tenant.slug)}`,
            token
          );
        }
      )
      .then((config) => setWidgetConfig(config))
      .catch(() => {
        setCurrentUserId("");
        setWidgetConfig(null);
      });
  }, []);

  useEffect(() => {
    const token = getAuthToken();
    if (!token || !activeConversation?.id) {
      setTimeline(null);
      setReadiness(null);
      return;
    }

    void Promise.all([
      authorizedRequest<LiveChatTimelinePayload>(
        `/api/v1/live-chat/conversations/${activeConversation.id}/timeline`,
        token
      ),
      authorizedRequest<LiveChatReadiness>(
        `/api/v1/live-chat/conversations/${activeConversation.id}/readiness`,
        token
      )
    ])
      .then(([timelineResult, readinessResult]) => {
        setTimeline(timelineResult);
        setReadiness(readinessResult);
      })
      .catch(() => {
        setTimeline(null);
        setReadiness(null);
      });
  }, [activeConversation?.id]);

  useEffect(() => {
    const token = getAuthToken();
    if (!token || !activeConversation) {
      setKbArticles([]);
      setReplyDraftMeta(null);
      setDeskRouting(null);
      setBotActions([]);
      return;
    }

    const seededQuery = [
      activeConversation.visitorName ?? "",
      activeConversation.sourceUrl ?? "",
      activeConversation.transcript ?? ""
    ]
      .join(" ")
      .slice(0, 120);

    setKbQuery((current) => current || seededQuery);

    void authorizedRequest<KnowledgeArticle[]>(
      `/api/v1/live-chat/conversations/${activeConversation.id}/suggestions`,
      token
    )
      .then((result) => setKbArticles(result))
      .catch(() => setKbArticles([]));

    void authorizedRequest<LiveChatReplyDraft>(
      `/api/v1/live-chat/conversations/${activeConversation.id}/reply-draft?mode=SUMMARY`,
      token
    )
      .then((result) => setReplyDraftMeta(result))
      .catch(() => setReplyDraftMeta(null));

    void authorizedRequest<LiveChatDeskRouting>(
      `/api/v1/live-chat/conversations/${activeConversation.id}/desk-routing`,
      token
    )
      .then((result) => {
        setDeskRouting(result);
        setDeskInboxDraft(result.inbox);
        setDeskPriorityDraft(result.priority);
        setDeskAssignedToDraft(result.assignedToHint);
      })
      .catch(() => setDeskRouting(null));

    void authorizedRequest<LiveChatBotActionPayload>(
      `/api/v1/live-chat/conversations/${activeConversation.id}/bot-actions`,
      token
    )
      .then((result) => setBotActions(result.actions))
      .catch(() => setBotActions([]));
  }, [activeConversation?.id]);

  async function handleCreateInbox(formData: FormData) {
    const token = getAuthToken();
    if (!token) return;

    setMessage("Creating inbox...");

    try {
      await authorizedRequest("/api/v1/live-chat/inboxes", token, {
        method: "POST",
        body: JSON.stringify({
          name: String(formData.get("name") ?? "").trim(),
          channel: String(formData.get("channel") ?? "WEBSITE"),
          welcomeMessage: String(formData.get("welcomeMessage") ?? "").trim() || undefined,
          awayMessage: String(formData.get("awayMessage") ?? "").trim() || undefined,
          widgetTitle: String(formData.get("widgetTitle") ?? "").trim() || undefined,
          widgetSubtitle: String(formData.get("widgetSubtitle") ?? "").trim() || undefined,
          widgetPrimaryColor: String(formData.get("widgetPrimaryColor") ?? "").trim() || undefined,
          widgetAccentColor: String(formData.get("widgetAccentColor") ?? "").trim() || undefined,
          widgetLauncherLabel: String(formData.get("widgetLauncherLabel") ?? "").trim() || undefined,
          botTone: String(formData.get("botTone") ?? "HELPFUL"),
          autoRecommendationMode: String(formData.get("autoRecommendationMode") ?? "MANUAL")
        })
      });

      setMessage("Inbox created.");
      await loadOverview();
    } catch (requestError) {
      setMessage(requestError instanceof Error ? requestError.message : "Unable to create inbox.");
    }
  }

  async function handleUpdateInbox(formData: FormData) {
    const token = getAuthToken();
    if (!token || !selectedInbox) return;

    setMessage("Updating inbox policy...");

    try {
      await authorizedRequest(`/api/v1/live-chat/inboxes/${selectedInbox.id}`, token, {
        method: "PATCH",
        body: JSON.stringify({
          name: String(formData.get("name") ?? "").trim(),
          channel: String(formData.get("channel") ?? selectedInbox.channel),
          welcomeMessage: String(formData.get("welcomeMessage") ?? "").trim() || null,
          awayMessage: String(formData.get("awayMessage") ?? "").trim() || null,
          widgetTitle: String(formData.get("widgetTitle") ?? "").trim() || null,
          widgetSubtitle: String(formData.get("widgetSubtitle") ?? "").trim() || null,
          widgetPrimaryColor: String(formData.get("widgetPrimaryColor") ?? "").trim() || null,
          widgetAccentColor: String(formData.get("widgetAccentColor") ?? "").trim() || null,
          widgetLauncherLabel: String(formData.get("widgetLauncherLabel") ?? "").trim() || null,
          botTone: String(formData.get("botTone") ?? "HELPFUL"),
          autoRecommendationMode: String(formData.get("autoRecommendationMode") ?? "MANUAL"),
          isOnline: String(formData.get("isOnline") ?? "") === "on"
        })
      });
      setMessage("Inbox policy updated.");
      await loadOverview(activeConversation?.id);
    } catch (requestError) {
      setMessage(requestError instanceof Error ? requestError.message : "Unable to update inbox policy.");
    }
  }

  async function handleExportLiveChat(format: "json" | "csv") {
    const token = getAuthToken();
    if (!token) {
      return;
    }

    setMessage(`Exporting live chat ${format.toUpperCase()}...`);

    try {
      const response = await authorizedRequest<LiveChatExportResponse>(
        `/api/v1/live-chat/export?format=${format}`,
        token
      );
      const content = format === "json" ? JSON.stringify(response.data, null, 2) : String(response.data ?? "");
      downloadFile(
        `live-chat-export-${new Date(response.generatedAt).toISOString().slice(0, 10)}.${format}`,
        content,
        format === "json" ? "application/json;charset=utf-8" : "text/csv;charset=utf-8"
      );
      setMessage(`Live chat ${format.toUpperCase()} exported.`);
    } catch (requestError) {
      setMessage(requestError instanceof Error ? requestError.message : "Unable to export live chat.");
    }
  }

  async function handleCreateConversation(formData: FormData) {
    const token = getAuthToken();
    if (!token) return;

    setMessage("Starting conversation...");

    try {
      const created = await authorizedRequest<LiveChatConversation>("/api/v1/live-chat/conversations", token, {
        method: "POST",
        body: JSON.stringify({
          inboxId: String(formData.get("inboxId") ?? ""),
          visitorName: String(formData.get("visitorName") ?? "").trim() || undefined,
          visitorEmail: String(formData.get("visitorEmail") ?? "").trim() || undefined,
          visitorPhone: String(formData.get("visitorPhone") ?? "").trim() || undefined,
          sourceUrl: String(formData.get("sourceUrl") ?? "").trim() || undefined,
          body: String(formData.get("body") ?? "").trim()
        })
      });

      setMessage("Conversation started.");
      await loadOverview(created.id);
    } catch (requestError) {
      setMessage(requestError instanceof Error ? requestError.message : "Unable to start conversation.");
    }
  }

  async function handleSendMessage(formData: FormData) {
    const token = getAuthToken();
    if (!token || !activeConversation) return;

    setMessage("Sending live chat message...");

    try {
      await authorizedRequest(`/api/v1/live-chat/conversations/${activeConversation.id}/messages`, token, {
        method: "POST",
        body: JSON.stringify({
          senderType: String(formData.get("senderType") ?? "AGENT"),
          body: String(formData.get("body") ?? draftReply).trim()
        })
      });

      setMessage("Message sent.");
      setDraftReply("");
      await loadOverview(activeConversation.id);
    } catch (requestError) {
      setMessage(requestError instanceof Error ? requestError.message : "Unable to send message.");
    }
  }

  async function handleKnowledgeSearch(formData: FormData) {
    const token = getAuthToken();
    if (!token) {
      return;
    }

    const nextQuery = String(formData.get("kbQuery") ?? "").trim();
    setKbQuery(nextQuery);
    setKbMessage("Searching knowledge...");

    try {
      const result = await authorizedRequest<KnowledgeResponse>(
        `/api/v1/knowledge-base/articles?q=${encodeURIComponent(nextQuery)}&status=PUBLISHED&visibility=PUBLIC`,
        token
      );
      setKbArticles(result.items.slice(0, 6));
      setKbMessage(result.items.length ? "Suggested articles loaded." : "No matching published articles.");
    } catch (requestError) {
      setKbMessage(requestError instanceof Error ? requestError.message : "Unable to search knowledge base.");
    }
  }

  async function handleGenerateReplyDraft(mode: "SUMMARY" | "DETAIL" | "HANDOFF") {
    const token = getAuthToken();
    if (!token || !activeConversation) {
      return;
    }

    setKbMessage("Generating AI-style support draft...");

    try {
      const draft = await authorizedRequest<LiveChatReplyDraft>(
        `/api/v1/live-chat/conversations/${activeConversation.id}/reply-draft?mode=${mode}`,
        token
      );
      setReplyDraftMeta(draft);
      setDraftReply(draft.reply);
      setKbMessage(
        draft.suggestedArticle
          ? `Prepared a ${mode.toLowerCase()} draft from ${draft.suggestedArticle.title}.`
          : "Prepared a fallback support draft with follow-up prompts."
      );
    } catch (requestError) {
      setKbMessage(requestError instanceof Error ? requestError.message : "Unable to generate reply draft.");
    }
  }

  async function handleSendReplyDraft(senderType: "AGENT" | "BOT") {
    const token = getAuthToken();
    if (!token || !activeConversation || !replyDraftMeta || !draftReply.trim()) {
      return;
    }

    setMessage(senderType === "BOT" ? "Sending bot draft..." : "Sending agent draft...");

    try {
      if (replyDraftMeta.suggestedArticle) {
        await logArticleShare(replyDraftMeta.suggestedArticle as KnowledgeArticle, replyDraftMeta.mode);
      }

      await authorizedRequest(`/api/v1/live-chat/conversations/${activeConversation.id}/messages`, token, {
        method: "POST",
        body: JSON.stringify({
          senderType,
          body: draftReply.trim()
        })
      });

      setMessage(senderType === "BOT" ? "Bot draft sent." : "Agent draft sent.");
      setDraftReply("");
      await loadOverview(activeConversation.id);
    } catch (requestError) {
      setMessage(
        requestError instanceof Error
          ? requestError.message
          : senderType === "BOT"
            ? "Unable to send bot draft."
            : "Unable to send agent draft."
      );
    }
  }

  async function handleSendDirectMessage(body: string, senderType: "AGENT" | "BOT" = "BOT") {
    const token = getAuthToken();
    if (!token || !activeConversation || !body.trim()) {
      return;
    }

    setMessage(senderType === "BOT" ? "Sending automated reply..." : "Sending guided reply...");

    try {
      await authorizedRequest(`/api/v1/live-chat/conversations/${activeConversation.id}/messages`, token, {
        method: "POST",
        body: JSON.stringify({
          senderType,
          body: body.trim()
        })
      });

      setDraftReply("");
      setMessage(senderType === "BOT" ? "Automated reply sent." : "Guided reply sent.");
      await loadOverview(activeConversation.id);
    } catch (requestError) {
      setMessage(requestError instanceof Error ? requestError.message : "Unable to send guided message.");
    }
  }

  function buildArticleReply(article: KnowledgeArticle, mode: "full" | "summary") {
    const publicLink =
      article.visibility === "PUBLIC"
        ? `Article link: ${getAbsolutePublicArticleUrl(article.slug, article.tenantSlug)}`
        : null;

    if (mode === "summary") {
      return [
        `${article.title}`,
        article.summary ?? article.body.slice(0, 140),
        publicLink
      ]
        .filter(Boolean)
        .join("\n");
    }

    return [
      `Helpful article: ${article.title}`,
      article.summary ?? article.body.slice(0, 220),
      publicLink,
      "Reply here if you want a guided next step and I will walk you through it."
    ]
      .filter(Boolean)
      .join("\n");
  }

  function handleInsertArticle(article: KnowledgeArticle, mode: "full" | "summary") {
    const snippet = buildArticleReply(article, mode);
    setDraftReply((current) => (current ? `${current}\n\n${snippet}` : snippet));
    setKbMessage(
      mode === "summary"
        ? `Inserted a short ${article.title} summary into the chat draft.`
        : `Inserted ${article.title} into the chat draft.`
    );
  }

  async function logArticleShare(article: KnowledgeArticle, mode: "HANDOFF" | "SUMMARY" | "DETAIL") {
    const token = getAuthToken();
    if (!token || !activeConversation) {
      return;
    }

    try {
      await authorizedRequest(`/api/v1/live-chat/conversations/${activeConversation.id}/share-article`, token, {
        method: "POST",
        body: JSON.stringify({
          articleId: article.id,
          articleTitle: article.title,
          articleSlug: article.slug,
          mode
        })
      });
    } catch {
      // Keep the drafting flow non-blocking even if timeline logging fails.
    }
  }

  async function handleCopyArticle(article: KnowledgeArticle) {
    const snippet = buildArticleReply(article, "summary");

    try {
      await navigator.clipboard.writeText(snippet);
      setKbMessage(`Copied ${article.title} summary to clipboard.`);
    } catch {
      setKbMessage("Clipboard access was blocked in this browser.");
    }
  }

  async function handleCopyArticleLink(article: KnowledgeArticle) {
    try {
      await navigator.clipboard.writeText(
        getAbsolutePublicArticleUrl(article.slug, article.tenantSlug)
      );
      setKbMessage(`Copied public article link for ${article.title}.`);
    } catch {
      setKbMessage("Clipboard access was blocked in this browser.");
    }
  }

  function handlePreparePublicHandoff(article: KnowledgeArticle) {
    const snippet = [
      `I found a guide that matches what you're asking about: ${article.title}`,
      `Article link: ${getAbsolutePublicArticleUrl(article.slug, article.tenantSlug)}`,
      "Take a look, and if anything is still blocked I can keep helping here."
    ].join("\n");

    setDraftReply((current) => (current ? `${current}\n\n${snippet}` : snippet));
    setKbMessage(`Prepared a public help handoff for ${article.title}.`);
    void logArticleShare(article, "HANDOFF");
  }

  async function handleSendArticleAsBot(article: KnowledgeArticle, mode: "summary" | "full" | "handoff") {
    const messageBody =
      mode === "handoff"
        ? [
            `I found a guide that matches this issue: ${article.title}`,
            `Article link: ${getAbsolutePublicArticleUrl(article.slug, article.tenantSlug)}`,
            "Review it and reply here if you want the next step translated into a support action."
          ].join("\n")
        : buildArticleReply(article, mode === "summary" ? "summary" : "full");

    await logArticleShare(article, mode === "handoff" ? "HANDOFF" : mode === "summary" ? "SUMMARY" : "DETAIL");
    await handleSendDirectMessage(messageBody, "BOT");
  }

  async function handleSendFollowUpQuestion(question: string) {
    await handleSendDirectMessage(question, "BOT");
  }

  async function handleApplyBotAction(
    action:
      | "REQUEST_ERROR_CONTEXT"
      | "REQUEST_BILLING_DETAILS"
      | "SEND_GUIDE_AND_CHECK"
      | "OFFER_ESCALATION"
      | "CONFIRM_TICKET_TRACKING"
      | "OFFER_CALLBACK"
  ) {
    const token = getAuthToken();
    if (!token || !activeConversation) {
      return;
    }

    setMessage("Running live chat bot action...");

    try {
      const result = await authorizedRequest<{ body: string }>(
        `/api/v1/live-chat/conversations/${activeConversation.id}/bot-actions/apply`,
        token,
        {
          method: "POST",
          body: JSON.stringify({ action })
        }
      );

      setDraftReply(result.body);
      setMessage("Bot action sent into the conversation.");
      await loadOverview(activeConversation.id);
    } catch (requestError) {
      setMessage(requestError instanceof Error ? requestError.message : "Unable to run bot action.");
    }
  }

  async function handleExecuteRecommendedNextStep() {
    const token = getAuthToken();
    if (!token || !activeConversation) {
      return;
    }

    setEscalationMessage("Running the recommended next step...");

    try {
      const result = await authorizedRequest<LiveChatRecommendationExecution>(
        `/api/v1/live-chat/conversations/${activeConversation.id}/execute-recommendation`,
        token,
        {
          method: "POST"
        }
      );

      setEscalationMessage(
        result.statusUrl
          ? `${result.outcome}: ${result.detail} Tracking link: ${result.statusUrl}`
          : `${result.outcome}: ${result.detail}`
      );
      await loadOverview(activeConversation.id);
    } catch (requestError) {
      setEscalationMessage(
        requestError instanceof Error ? requestError.message : "Unable to execute the recommended next step."
      );
    }
  }

  async function handleUpdateConversation(formData: FormData) {
    const token = getAuthToken();
    if (!token || !activeConversation) return;

    setMessage("Updating conversation...");

    try {
      await authorizedRequest(`/api/v1/live-chat/conversations/${activeConversation.id}`, token, {
        method: "PUT",
        body: JSON.stringify({
          status: String(formData.get("status") ?? activeConversation.status),
          assignedTo: String(formData.get("assignedTo") ?? "").trim() || undefined,
          transitionNote: String(formData.get("transitionNote") ?? "").trim() || undefined
        })
      });

      setMessage("Conversation updated.");
      await loadOverview(activeConversation.id);
    } catch (requestError) {
      setMessage(requestError instanceof Error ? requestError.message : "Unable to update conversation.");
    }
  }

  async function handleClaimConversation() {
    const token = getAuthToken();
    if (!token || !activeConversation) {
      return;
    }

    setMessage("Claiming conversation...");

    try {
      await authorizedRequest(`/api/v1/live-chat/conversations/${activeConversation.id}/claim`, token, {
        method: "POST"
      });
      setMessage("Conversation claimed.");
      await loadOverview(activeConversation.id);
    } catch (requestError) {
      setMessage(requestError instanceof Error ? requestError.message : "Unable to claim conversation.");
    }
  }

  async function handleReleaseConversation() {
    const token = getAuthToken();
    if (!token || !activeConversation) {
      return;
    }

    setMessage("Releasing conversation...");

    try {
      await authorizedRequest(`/api/v1/live-chat/conversations/${activeConversation.id}/release`, token, {
        method: "POST"
      });
      setMessage("Conversation released.");
      await loadOverview(activeConversation.id);
    } catch (requestError) {
      setMessage(requestError instanceof Error ? requestError.message : "Unable to release conversation.");
    }
  }

  async function handleResolveLinkedTicket() {
    const token = getAuthToken();
    if (!token || !activeConversation) {
      setLinkedResolutionMessage("Choose a linked conversation first.");
      return;
    }

    if (!activeConversation.linkedTicketId) {
      setLinkedResolutionMessage("This conversation does not have a linked desk ticket.");
      return;
    }

    if (linkedResolutionNote.trim().length < 3) {
      setLinkedResolutionMessage("Add the final answer before resolving the linked support pair.");
      return;
    }

    setLinkedResolutionMessage("Resolving linked conversation and desk ticket...");

    try {
      await authorizedRequest(`/api/v1/live-chat/conversations/${activeConversation.id}/resolve-linked-ticket`, token, {
        method: "POST",
        body: JSON.stringify({
          note: linkedResolutionNote.trim()
        })
      });
      setLinkedResolutionMessage("Linked conversation and desk ticket resolved together.");
      setLinkedResolutionNote("");
      await loadOverview(activeConversation.id);
    } catch (requestError) {
      setLinkedResolutionMessage(
        requestError instanceof Error ? requestError.message : "Unable to resolve linked support pair."
      );
    }
  }

  async function handleEscalateConversation(formData: FormData) {
    const token = getAuthToken();
    if (!token || !activeConversation) return;

    setEscalationMessage("Escalating to StepUp Desk...");

    try {
      const result = await authorizedRequest<LiveChatEscalationResult>(`/api/v1/live-chat/conversations/${activeConversation.id}/escalate`, token, {
        method: "POST",
        body: JSON.stringify({
          inbox: String(formData.get("deskInbox") ?? "Live Chat").trim(),
          priority: String(formData.get("priority") ?? "MEDIUM"),
          assignedTo: String(formData.get("assignedTo") ?? "").trim() || undefined
        })
      });

      setEscalationMessage(
        result.statusUrl
          ? `Conversation escalated to ${result.inbox}. Tracking link added to the chat thread: ${result.statusUrl}`
          : `Conversation escalated to ${result.inbox}.`
      );
      await loadOverview(activeConversation.id);
    } catch (requestError) {
      setEscalationMessage(
        requestError instanceof Error ? requestError.message : "Unable to escalate conversation."
      );
    }
  }

  async function handleEscalateRecommended() {
    const token = getAuthToken();
    if (!token || !activeConversation) return;

    setEscalationMessage("Escalating using the recommended routing...");

    try {
      const result = await authorizedRequest<LiveChatEscalationResult>(`/api/v1/live-chat/conversations/${activeConversation.id}/escalate-recommended`, token, {
        method: "POST"
      });

      setEscalationMessage(
        result.statusUrl
          ? `Conversation escalated with the recommended Desk routing. Tracking link added: ${result.statusUrl}`
          : "Conversation escalated with the recommended Desk routing."
      );
      await loadOverview(activeConversation.id);
    } catch (requestError) {
      setEscalationMessage(
        requestError instanceof Error ? requestError.message : "Unable to use the recommended escalation."
      );
    }
  }

  return (
    <SiteFrame>
      <section className="page-hero compact-hero">
        <div className="page-copy">
          <div className="eyebrow">StepUp Live Chat</div>
          <h1>Run embeddable-style visitor inboxes and convert chats into support workflows.</h1>
          <p>
            This foundation slice gives Developer 3 a real live-support surface: inbox creation,
            visitor conversation intake, agent replies, and conversation assignment/status handling.
          </p>
          <div className="hero-actions">
            <Link className="button button-primary" href="/workspace/desk">
              Open StepUp Desk
            </Link>
            <Link className="button button-secondary" href="/workspace/knowledge-base">
              Open Knowledge Base
            </Link>
          </div>
        </div>
      </section>

      <section className="section workspace-grid">
        <article className="panel auth-card">
          <div className="eyebrow">Overview</div>
          <h2>Live support health</h2>
          <div className="workspace-metrics">
            <div><strong>Inboxes</strong><p>{overview?.meta.totalInboxes ?? 0}</p></div>
            <div><strong>Open chats</strong><p>{overview?.meta.openConversations ?? 0}</p></div>
            <div><strong>Resolved</strong><p>{overview?.meta.resolvedConversations ?? 0}</p></div>
            <div><strong>Waiting</strong><p>{overview?.meta.waitingConversations ?? 0}</p></div>
            <div><strong>Unassigned</strong><p>{overview?.meta.unassignedConversations ?? 0}</p></div>
            <div><strong>Mine</strong><p>{overview?.meta.myOpenConversations ?? 0}</p></div>
            <div><strong>Total chats</strong><p>{overview?.conversations.length ?? 0}</p></div>
          </div>
          <div className="hero-actions">
            <button className="button button-secondary" type="button" onClick={() => void handleExportLiveChat("json")}>
              Export JSON
            </button>
            <button className="button button-secondary" type="button" onClick={() => void handleExportLiveChat("csv")}>
              Export CSV
            </button>
          </div>
          <div className="workspace-list">
            {(overview?.inboxes ?? []).map((inbox) => (
              <div className="workspace-list-item" key={inbox.id}>
                <div>
                  <strong>{inbox.name}</strong>
                  <p>{inbox.channel}</p>
                </div>
                <span>{inbox.isOnline ? "Online" : "Offline"}</span>
              </div>
            ))}
          </div>
          {widgetConfig ? (
            <div className="stack-item">
              <strong>Widget embed</strong>
              <p>{widgetConfig.widget.title}</p>
              {widgetConfig.widget.subtitle ? <p>{widgetConfig.widget.subtitle}</p> : null}
              <p>
                Theme: {widgetConfig.widget.primaryColor ?? "#0F766E"} / {widgetConfig.widget.accentColor ?? "#F59E0B"}
                {" | "}
                Launcher: {widgetConfig.widget.launcherLabel ?? "Chat with us"}
              </p>
              <p>{`<iframe src="${widgetConfig.widget.embedPath}${widgetConfig.widget.primaryInboxId ? `&inbox=${encodeURIComponent(widgetConfig.widget.primaryInboxId)}` : ""}" title="${widgetConfig.widget.title}"></iframe>`}</p>
            </div>
          ) : null}
        </article>

        <article className="panel auth-card">
          <div className="eyebrow">Inbox setup</div>
          <h2>Create inbox</h2>
          <form className="auth-form workspace-form" action={(formData) => void handleCreateInbox(formData)}>
            <label className="field"><span>Name</span><input name="name" placeholder="Website support" required /></label>
            <label className="field"><span>Channel</span><select name="channel" defaultValue="WEBSITE"><option value="WEBSITE">Website</option><option value="WHATSAPP">WhatsApp</option><option value="INSTAGRAM">Instagram</option></select></label>
            <label className="field"><span>Welcome message</span><textarea name="welcomeMessage" rows={2} placeholder="How can we help you today?" /></label>
            <label className="field"><span>Away message</span><textarea name="awayMessage" rows={2} placeholder="We will get back shortly." /></label>
            <label className="field"><span>Widget title</span><input name="widgetTitle" placeholder="StepUp Support" /></label>
            <label className="field"><span>Widget subtitle</span><input name="widgetSubtitle" placeholder="Usually replies in a few minutes" /></label>
            <label className="field"><span>Primary color</span><input name="widgetPrimaryColor" placeholder="#0F766E" /></label>
            <label className="field"><span>Accent color</span><input name="widgetAccentColor" placeholder="#F59E0B" /></label>
            <label className="field"><span>Launcher label</span><input name="widgetLauncherLabel" placeholder="Chat with us" /></label>
            <label className="field"><span>Bot tone</span><select name="botTone" defaultValue="HELPFUL"><option value="HELPFUL">Helpful</option><option value="DIRECT">Direct</option><option value="CONCISE">Concise</option></select></label>
            <label className="field"><span>Automation mode</span><select name="autoRecommendationMode" defaultValue="MANUAL"><option value="MANUAL">Manual</option><option value="AUTO_REPLY">Auto reply</option><option value="AUTO_ESCALATE">Auto escalate</option><option value="AUTO_ASSIST">Auto assist</option></select></label>
            <button className="button button-secondary" type="submit">Create inbox</button>
          </form>
          {selectedInbox ? (
            <form className="auth-form workspace-form" action={(formData) => void handleUpdateInbox(formData)}>
              <label className="field"><span>Edit inbox</span><select value={selectedInboxId} onChange={(event) => setSelectedInboxId(event.target.value)}>{(overview?.inboxes ?? []).map((inbox) => <option key={inbox.id} value={inbox.id}>{inbox.name}</option>)}</select></label>
              <label className="field"><span>Name</span><input name="name" defaultValue={selectedInbox.name} required /></label>
              <label className="field"><span>Channel</span><select name="channel" defaultValue={selectedInbox.channel}><option value="WEBSITE">Website</option><option value="WHATSAPP">WhatsApp</option><option value="INSTAGRAM">Instagram</option></select></label>
              <label className="field"><span>Welcome message</span><textarea name="welcomeMessage" rows={2} defaultValue={selectedInbox.welcomeMessage ?? ""} /></label>
              <label className="field"><span>Away message</span><textarea name="awayMessage" rows={2} defaultValue={selectedInbox.awayMessage ?? ""} /></label>
              <label className="field"><span>Widget title</span><input name="widgetTitle" defaultValue={selectedInbox.widgetTitle ?? ""} /></label>
              <label className="field"><span>Widget subtitle</span><input name="widgetSubtitle" defaultValue={selectedInbox.widgetSubtitle ?? ""} /></label>
              <label className="field"><span>Primary color</span><input name="widgetPrimaryColor" defaultValue={selectedInbox.widgetPrimaryColor ?? ""} /></label>
              <label className="field"><span>Accent color</span><input name="widgetAccentColor" defaultValue={selectedInbox.widgetAccentColor ?? ""} /></label>
              <label className="field"><span>Launcher label</span><input name="widgetLauncherLabel" defaultValue={selectedInbox.widgetLauncherLabel ?? ""} /></label>
              <label className="field"><span>Bot tone</span><select name="botTone" defaultValue={selectedInbox.botTone ?? "HELPFUL"}><option value="HELPFUL">Helpful</option><option value="DIRECT">Direct</option><option value="CONCISE">Concise</option></select></label>
              <label className="field"><span>Automation mode</span><select name="autoRecommendationMode" defaultValue={selectedInbox.autoRecommendationMode ?? "MANUAL"}><option value="MANUAL">Manual</option><option value="AUTO_REPLY">Auto reply</option><option value="AUTO_ESCALATE">Auto escalate</option><option value="AUTO_ASSIST">Auto assist</option></select></label>
              <label className="checkbox-row"><input name="isOnline" type="checkbox" defaultChecked={selectedInbox.isOnline} /><span>Inbox online</span></label>
              <button className="button button-secondary" type="submit">Update inbox policy</button>
            </form>
          ) : null}
        </article>

        <article className="panel auth-card workspace-wide">
          <div className="eyebrow">Visitor intake</div>
          <h2>Start conversation</h2>
          <form className="auth-form workspace-form" action={(formData) => void handleCreateConversation(formData)}>
            <label className="field"><span>Inbox</span><select name="inboxId" defaultValue={overview?.inboxes[0]?.id ?? ""}>{(overview?.inboxes ?? []).map((inbox) => <option key={inbox.id} value={inbox.id}>{inbox.name}</option>)}</select></label>
            <label className="field"><span>Visitor name</span><input name="visitorName" placeholder="Asha Verma" /></label>
            <label className="field"><span>Visitor email</span><input name="visitorEmail" type="email" placeholder="visitor@example.com" /></label>
            <label className="field"><span>Visitor phone</span><input name="visitorPhone" placeholder="+91 9xxxx xxxxx" /></label>
            <label className="field"><span>Source URL</span><input name="sourceUrl" placeholder="https://stepup-online.net/pricing" /></label>
            <label className="field"><span>Opening message</span><textarea name="body" rows={3} placeholder="I need help choosing the right plan." required /></label>
            {message ? <p className="muted">{message}</p> : null}
            <button className="button button-secondary" type="submit">Start conversation</button>
          </form>
        </article>

        <article className="panel auth-card">
          <div className="eyebrow">Conversations</div>
          <h2>Recent chats</h2>
          {opsQueue ? (
            <>
              <div className="workspace-metrics">
                <div><strong>Ops items</strong><p>{opsQueue.totals.items}</p></div>
                <div><strong>Critical</strong><p>{opsQueue.totals.critical}</p></div>
                <div><strong>High</strong><p>{opsQueue.totals.high}</p></div>
                <div><strong>Blocked</strong><p>{opsQueue.totals.blockedConversations}</p></div>
                <div><strong>Stale</strong><p>{opsQueue.totals.staleConversations}</p></div>
              </div>
              <div className="workspace-list">
                {opsQueue.items.length ? opsQueue.items.map((item) => (
                  <button
                    key={item.conversationId}
                    type="button"
                    className="workspace-list-item workspace-list-button"
                    onClick={() => setActiveConversationId(item.conversationId)}
                  >
                    <div>
                      <strong>{item.visitorLabel}</strong>
                      <p>{item.inboxName} | {item.priority.toUpperCase()} priority</p>
                      <p>{item.reasons.map(readinessLabel).join(", ")}</p>
                    </div>
                    <span>{item.status}</span>
                  </button>
                )) : <p className="muted">No live chat ops issues are waiting right now.</p>}
              </div>
            </>
          ) : null}
          <div className="workspace-inline-actions">
            <button className="button button-secondary" type="button" onClick={() => setQueueFilter("ALL")}>All</button>
            <button className="button button-secondary" type="button" onClick={() => setQueueFilter("MINE")}>Mine</button>
            <button className="button button-secondary" type="button" onClick={() => setQueueFilter("UNASSIGNED")}>Unassigned</button>
            <button className="button button-secondary" type="button" onClick={() => setQueueFilter("WAITING")}>Waiting</button>
          </div>
          <div className="workspace-list">
            {filteredConversations.length ? filteredConversations.map((conversation) => (
              <button
                key={conversation.id}
                type="button"
                className={`workspace-list-item workspace-list-button${activeConversation?.id === conversation.id ? " is-active" : ""}`}
                onClick={() => setActiveConversationId(conversation.id)}
              >
                <div>
                  <strong>{conversation.visitorName ?? conversation.visitorEmail ?? "Visitor"}</strong>
                  <p>{conversation.sourceUrl ?? "Direct chat"} | {conversation.messages.length} messages</p>
                  <p>{conversation.assignedTo ?? "Unassigned"}</p>
                </div>
                <span>{conversation.status}</span>
              </button>
            )) : <p className="muted">No conversations in this queue right now.</p>}
          </div>
        </article>

        <article className="panel auth-card workspace-wide">
          <div className="eyebrow">Conversation detail</div>
          <h2>{activeConversation?.visitorName ?? activeConversation?.visitorEmail ?? "Choose a conversation"}</h2>
          {activeConversation ? (
            <>
              {readiness ? (
                <div className="workspace-list">
                  <div className="workspace-list-item">
                    <div>
                      <strong>{readiness.isReady ? "Conversation ready" : "Conversation blocked"}</strong>
                      <p>{readiness.visitorLabel}</p>
                      <p>
                        Last sender: {readiness.lastMessageSenderType ?? "Unknown"} | Updated {readiness.updatedHoursAgo.toFixed(1)}h ago
                      </p>
                      <p>Linked ticket: {readiness.linkedTicketStatus ?? "Not linked"}</p>
                    </div>
                    <span>{readiness.status}</span>
                  </div>
                  {readiness.blockers.map((blocker) => (
                    <div className="workspace-list-item" key={`livechat-blocker-${blocker}`}>
                      <div>
                        <strong>Blocker</strong>
                        <p>{readinessLabel(blocker)}</p>
                      </div>
                    </div>
                  ))}
                  {readiness.warnings.map((warning) => (
                    <div className="workspace-list-item" key={`livechat-warning-${warning}`}>
                      <div>
                        <strong>Warning</strong>
                        <p>{readinessLabel(warning)}</p>
                      </div>
                    </div>
                  ))}
                </div>
              ) : null}
              <div className="build-runtime-grid">
                <div className="workspace-list-item">
                  <div>
                    <strong>Status</strong>
                    <p>{activeConversation.status}</p>
                  </div>
                  <div className="workspace-inline-actions">
                    <span>{activeConversation.assignedTo ?? "Unassigned"}</span>
                    {activeConversation.assignedTo === currentUserId ? (
                      <button className="button button-secondary" type="button" onClick={() => void handleReleaseConversation()}>
                        Release
                      </button>
                    ) : (
                      <button className="button button-secondary" type="button" onClick={() => void handleClaimConversation()}>
                        Claim
                      </button>
                    )}
                  </div>
                </div>
                <div className="workspace-list-item">
                  <div>
                    <strong>Source</strong>
                    <p>{activeConversation.sourceUrl ?? "Direct / unknown"}</p>
                  </div>
                  <span>{new Date(activeConversation.updatedAt).toLocaleString()}</span>
                </div>
                <div className="workspace-list-item">
                  <div>
                    <strong>Visitor</strong>
                    <p>{activeConversation.visitorEmail ?? activeConversation.visitorPhone ?? "Anonymous"}</p>
                  </div>
                  <span>{activeConversation.messages.length} msgs</span>
                </div>
              </div>

              <div className="build-runtime-grid">
                {latestSharedArticle ? (
                  <div className="workspace-list-item">
                    <div>
                      <strong>Latest KB handoff</strong>
                      <p>{latestSharedArticle.title}</p>
                      <p>
                        {latestSharedArticle.mode === "HANDOFF"
                          ? "Prepared as a public article handoff"
                          : latestSharedArticle.mode === "SUMMARY"
                            ? "Prepared as a quick KB reply"
                            : "Prepared as a detailed KB reply"}
                      </p>
                    </div>
                    {latestSharedArticle.slug ? (
                      <Link className="button button-secondary" href={getPublicArticleUrl(latestSharedArticle.slug)} target="_blank">
                        Open shared article
                      </Link>
                    ) : (
                      <span>{new Date(latestSharedArticle.createdAt).toLocaleString()}</span>
                    )}
                  </div>
                ) : null}
                <div className="workspace-list-item">
                  <div>
                    <strong>Linked desk ticket</strong>
                    <p>{timeline?.linkedTicket?.title ?? "No desk ticket yet"}</p>
                  </div>
                  <span>{timeline?.linkedTicket?.status ?? "Not linked"}</span>
                </div>
                {activeConversation.linkedTicketId ? (
                  <div className="workspace-list-item">
                    <div style={{ flex: 1 }}>
                      <strong>Resolve linked support pair</strong>
                      <p>Send one final answer and resolve both the live chat and linked desk ticket together.</p>
                      <textarea
                        rows={3}
                        value={linkedResolutionNote}
                        onChange={(event) => setLinkedResolutionNote(event.target.value)}
                        placeholder="Final answer, workaround, or closure note."
                      />
                      {linkedResolutionMessage ? <p className="muted">{linkedResolutionMessage}</p> : null}
                    </div>
                    <div className="workspace-inline-actions">
                      <button className="button button-primary" type="button" onClick={() => void handleResolveLinkedTicket()}>
                        Resolve both
                      </button>
                    </div>
                  </div>
                ) : null}
                <div className="workspace-list-item">
                  <div>
                    <strong>Linked work order</strong>
                    <p>{timeline?.linkedWorkOrder?.workOrderNo ?? "No field work order"}</p>
                  </div>
                  <span>{timeline?.linkedWorkOrder?.status ?? "Not linked"}</span>
                </div>
                <div className="workspace-list-item">
                  <div>
                    <strong>Support chain</strong>
                    <p>{timeline?.timeline.length ?? 0} events</p>
                  </div>
                  <span>Timeline</span>
                </div>
              </div>

              <form className="auth-form workspace-form" action={(formData) => void handleUpdateConversation(formData)}>
                <label className="field"><span>Status</span><select name="status" defaultValue={activeConversation.status}><option value="OPEN">Open</option><option value="WAITING">Waiting</option><option value="RESOLVED">Resolved</option></select></label>
                <label className="field"><span>Assigned to</span><input name="assignedTo" defaultValue={activeConversation.assignedTo ?? ""} placeholder="agent id or owner label" /></label>
                <label className="field">
                  <span>Transition note</span>
                  <textarea
                    name="transitionNote"
                    rows={3}
                    placeholder="Required when resolving. Capture the final answer, handoff result, or closure reason."
                  />
                </label>
                <button className="button button-secondary" type="submit">Update conversation</button>
              </form>

              {deskRouting ? (
                <div className="workspace-list-item">
                  <div>
                    <strong>Desk routing recommendation</strong>
                    <p>
                      Inbox: {deskRouting.inbox} | Priority: {deskRouting.priority} |{" "}
                      {deskRouting.escalationSuggested ? "Escalation suggested" : "Escalation optional"}
                    </p>
                    <p>{deskRouting.reasons.join(" | ")}</p>
                    <p>Tags: {deskRouting.tags.join(", ")}</p>
                  </div>
                  <div className="workspace-inline-actions">
                    <span>{deskRouting.assignedToHint}</span>
                    <button
                      className="button button-primary"
                      type="button"
                      onClick={() => void handleExecuteRecommendedNextStep()}
                    >
                      Run recommended next step
                    </button>
                    <button
                      className="button button-secondary"
                      type="button"
                      onClick={() => void handleEscalateRecommended()}
                    >
                      Escalate with recommendation
                    </button>
                  </div>
                </div>
              ) : null}

              {botActions.length ? (
                <div className="workspace-list">
                  {botActions.map((action) => (
                    <div className="workspace-list-item" key={action.action}>
                      <div>
                        <strong>{action.title}</strong>
                        <p>{action.description}</p>
                      </div>
                      <div className="workspace-inline-actions">
                        <span>{action.recommended ? `Recommended ${action.tone}` : action.tone}</span>
                        <button
                          className="button button-secondary"
                          type="button"
                          onClick={() => void handleApplyBotAction(action.action)}
                        >
                          Run bot action
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              ) : null}

              <form className="auth-form workspace-form" action={(formData) => void handleEscalateConversation(formData)}>
                <label className="field"><span>Desk inbox</span><input name="deskInbox" value={deskInboxDraft} onChange={(event) => setDeskInboxDraft(event.target.value)} /></label>
                <label className="field"><span>Escalation priority</span><select name="priority" value={deskPriorityDraft} onChange={(event) => setDeskPriorityDraft(event.target.value as "LOW" | "MEDIUM" | "HIGH" | "URGENT")}><option value="LOW">Low</option><option value="MEDIUM">Medium</option><option value="HIGH">High</option><option value="URGENT">Urgent</option></select></label>
                <label className="field"><span>Desk assignee</span><input name="assignedTo" value={deskAssignedToDraft} onChange={(event) => setDeskAssignedToDraft(event.target.value)} placeholder="Support lead or queue owner" /></label>
                {escalationMessage ? <p className="muted">{escalationMessage}</p> : null}
                <button className="button button-secondary" type="submit">Escalate to StepUp Desk</button>
              </form>

              <div className="workspace-list voice-stack-list">
                {activeConversation.messages.map((chat) => (
                  <div className="workspace-list-item" key={chat.id}>
                    <div>
                      <strong>{chat.senderType}</strong>
                      <p>{chat.body}</p>
                    </div>
                    <span>{new Date(chat.createdAt).toLocaleTimeString()}</span>
                  </div>
                ))}
              </div>

              <div className="workspace-list">
                {(timeline?.timeline ?? []).length ? (
                  timeline!.timeline.map((entry) => (
                    <div className="workspace-list-item" key={entry.id}>
                      <div>
                        <strong>{formatLiveChatTimelineEntry(entry).title}</strong>
                        <p>{formatLiveChatTimelineEntry(entry).description}</p>
                      </div>
                      <span>{new Date(entry.createdAt).toLocaleString()}</span>
                    </div>
                  ))
                ) : (
                  <p className="muted">No cross-app timeline events yet.</p>
                )}
              </div>

              <form className="auth-form workspace-form" action={(formData) => void handleKnowledgeSearch(formData)}>
                <label className="field"><span>Knowledge assist</span><input name="kbQuery" value={kbQuery} onChange={(event) => setKbQuery(event.target.value)} placeholder="Search published help articles" /></label>
                {kbMessage ? <p className="muted">{kbMessage}</p> : null}
                <button className="button button-secondary" type="submit">Search knowledge</button>
              </form>

              {replyDraftMeta ? (
                <div className="workspace-list-item">
                  <div>
                    <strong>Reply draft</strong>
                    <p>
                      Confidence: {replyDraftMeta.confidence} | Escalation{" "}
                      {replyDraftMeta.escalationSuggested ? "recommended" : "not required yet"}
                    </p>
                    <p>
                      {replyDraftMeta.suggestedArticle
                        ? `${replyDraftMeta.suggestedArticle.title} | ${replyDraftMeta.suggestedArticle.category}`
                        : "No article match yet"}
                    </p>
                    {replyDraftMeta.followUpQuestions.length ? (
                      <p>{replyDraftMeta.followUpQuestions.join(" | ")}</p>
                    ) : null}
                  </div>
                  <div className="workspace-inline-actions">
                    {replyDraftMeta.followUpQuestions.map((question) => (
                      <button
                        key={question}
                        className="button button-secondary"
                        type="button"
                        onClick={() => void handleSendFollowUpQuestion(question)}
                      >
                        Ask: {question.slice(0, 28)}{question.length > 28 ? "..." : ""}
                      </button>
                    ))}
                    <button
                      className="button button-secondary"
                      type="button"
                      onClick={() => void handleGenerateReplyDraft("SUMMARY")}
                    >
                      Summary draft
                    </button>
                    <button
                      className="button button-secondary"
                      type="button"
                      onClick={() => void handleGenerateReplyDraft("DETAIL")}
                    >
                      Detailed draft
                    </button>
                    <button
                      className="button button-secondary"
                      type="button"
                      onClick={() => void handleGenerateReplyDraft("HANDOFF")}
                    >
                      Handoff draft
                    </button>
                    <button
                      className="button button-primary"
                      type="button"
                      onClick={() => void handleSendReplyDraft("AGENT")}
                    >
                      Send as agent
                    </button>
                    <button
                      className="button button-primary"
                      type="button"
                      onClick={() => void handleSendReplyDraft("BOT")}
                    >
                      Send as bot
                    </button>
                  </div>
                </div>
              ) : null}

              <div className="workspace-list">
                {kbArticles.length ? (
                  kbArticles.map((article) => (
                    <div className="workspace-list-item" key={article.id}>
                      <div>
                        <strong>{article.title}</strong>
                        <p>{article.summary ?? article.body.slice(0, 140)}</p>
                        <p>{article.category} | {article.visibility}</p>
                      </div>
                      <div className="workspace-inline-actions">
                        <button
                          className="button button-secondary"
                          type="button"
                          onClick={() => handlePreparePublicHandoff(article)}
                        >
                          Handoff
                        </button>
                        <button
                          className="button button-secondary"
                          type="button"
                          onClick={() => void handleSendArticleAsBot(article, "handoff")}
                        >
                          Send handoff
                        </button>
                        <Link
                          className="button button-secondary"
                          href={getPublicArticleUrl(article.slug, article.tenantSlug)}
                          target="_blank"
                        >
                          Open article
                        </Link>
                        <button
                          className="button button-secondary"
                          type="button"
                          onClick={() => {
                            void logArticleShare(article, "SUMMARY");
                            handleInsertArticle(article, "summary");
                          }}
                        >
                          Quick reply
                        </button>
                        <button
                          className="button button-secondary"
                          type="button"
                          onClick={() => void handleSendArticleAsBot(article, "summary")}
                        >
                          Send quick bot
                        </button>
                        <button
                          className="button button-secondary"
                          type="button"
                          onClick={() => {
                            void logArticleShare(article, "DETAIL");
                            handleInsertArticle(article, "full");
                          }}
                        >
                          Detailed reply
                        </button>
                        <button
                          className="button button-secondary"
                          type="button"
                          onClick={() => void handleSendArticleAsBot(article, "full")}
                        >
                          Send detailed bot
                        </button>
                        <button
                          className="button button-secondary"
                          type="button"
                          onClick={() => void handleCopyArticle(article)}
                        >
                          Copy
                        </button>
                        <button
                          className="button button-secondary"
                          type="button"
                          onClick={() => void handleCopyArticleLink(article)}
                        >
                          Copy link
                        </button>
                      </div>
                    </div>
                  ))
                ) : (
                  <p className="muted">No inline knowledge suggestions yet.</p>
                )}
              </div>

              <form className="auth-form workspace-form" action={(formData) => void handleSendMessage(formData)}>
                <label className="field"><span>Sender type</span><select name="senderType" defaultValue="AGENT"><option value="AGENT">Agent</option><option value="BOT">Bot</option><option value="VISITOR">Visitor</option></select></label>
                <label className="field"><span>Message</span><textarea name="body" rows={5} value={draftReply} onChange={(event) => setDraftReply(event.target.value)} placeholder="Thanks for reaching out. We can help with that." required /></label>
                <button className="button button-primary" type="submit">Send message</button>
              </form>
            </>
          ) : (
            <p className="muted">Choose a conversation to reply or assign.</p>
          )}
          {error ? <p className="form-error">{error}</p> : null}
        </article>
      </section>
    </SiteFrame>
  );
}
