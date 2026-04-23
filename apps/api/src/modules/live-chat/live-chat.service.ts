import { randomBytes } from "node:crypto";
import { DeskChannel, type DeskPriority } from "@prisma/client";
import { prisma } from "../../lib/prisma";
import { atmaIngestService } from "../atma/atma-ingest.service";
import { deskService } from "../desk/desk.service";
import { knowledgeBaseService } from "../knowledge-base/knowledge-base.service";
import type { RequestSession } from "../../types/fastify";
import type {
  ApplyLiveChatBotActionInput,
  CreateConversationInput,
  CreateInboxInput,
  EscalateConversationInput,
  ExportLiveChatQueryInput,
  LiveChatOpsQueueQueryInput,
  PublicConversationAccessInput,
  PublicEscalateConversationInput,
  PublicRecommendationInput,
  ResolveLinkedSupportInput,
  SendLiveChatMessageInput,
  SendPublicLiveChatMessageInput,
  ShareArticleFromConversationInput,
  UpdateInboxInput,
  UpdateConversationInput
} from "./live-chat.schema";

const db = prisma;

type ReplyDraftMode = "SUMMARY" | "DETAIL" | "HANDOFF";
type LiveChatBotActionKey =
  | "REQUEST_ERROR_CONTEXT"
  | "REQUEST_BILLING_DETAILS"
  | "SEND_GUIDE_AND_CHECK"
  | "OFFER_ESCALATION"
  | "CONFIRM_TICKET_TRACKING"
  | "OFFER_CALLBACK";

function stringifyExportValue(value: unknown) {
  if (value === null || value === undefined) return "";
  if (typeof value === "string") return value;
  if (typeof value === "number" || typeof value === "boolean") return String(value);
  return JSON.stringify(value);
}

function toCsv(rows: Array<Record<string, unknown>>) {
  if (!rows.length) return "";
  const headers = Array.from(
    rows.reduce((set, row) => {
      Object.keys(row).forEach((key) => set.add(key));
      return set;
    }, new Set<string>())
  );
  const escape = (value: unknown) => `"${stringifyExportValue(value).replace(/"/g, "\"\"")}"`;
  return [headers.join(","), ...rows.map((row) => headers.map((header) => escape(row[header])).join(","))].join("\n");
}

function hoursSince(value: string | Date | null | undefined) {
  if (!value) {
    return 0;
  }

  return Math.max(0, (Date.now() - new Date(value).getTime()) / (1000 * 60 * 60));
}

function getConversationReadinessState(conversation: any) {
  const messages = Array.isArray(conversation.messages) ? conversation.messages : [];
  const lastMessage = messages[messages.length - 1] ?? null;
  const blockers: string[] = [];
  const warnings: string[] = [];

  if (!conversation.assignedTo && conversation.status !== "RESOLVED") {
    blockers.push("unassigned");
  }

  if (conversation.status === "WAITING" && lastMessage?.senderType === "VISITOR" && !conversation.linkedTicketId) {
    blockers.push("visitor_waiting_without_owner");
  }

  if (conversation.status === "OPEN" && hoursSince(conversation.updatedAt) > 4) {
    warnings.push("stale_open_conversation");
  }

  if (conversation.status === "WAITING" && hoursSince(conversation.updatedAt) > 8) {
    warnings.push("stale_waiting_conversation");
  }

  if (conversation.linkedTicketId && conversation.status === "OPEN") {
    warnings.push("ticket_linked_but_chat_still_open");
  }

  if (conversation.status === "RESOLVED" && lastMessage?.senderType === "VISITOR") {
    blockers.push("visitor_waiting_on_resolution");
  }

  if (
    conversation.status === "RESOLVED" &&
    conversation.linkedTicket?.status &&
    !["RESOLVED", "CLOSED"].includes(String(conversation.linkedTicket.status).toUpperCase())
  ) {
    blockers.push("linked_ticket_still_active");
  }

  return {
    isReady: blockers.length === 0,
    blockers,
    warnings,
    lastMessageSenderType: lastMessage?.senderType ?? null,
    lastMessageAt: lastMessage?.createdAt ?? conversation.updatedAt
  };
}

type LiveChatOpsQueueItem = {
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
  updatedAt: string | Date;
  linkedTicketId: string | null;
};

function detectRoutingSignals(input: string) {
  const normalized = input.toLowerCase();

  return {
    billing: /\b(price|pricing|bill|billing|invoice|gst|payment|refund|subscription|plan)\b/.test(normalized),
    technical: /\b(error|bug|broken|crash|issue|problem|fail|failed|not working|stuck)\b/.test(normalized),
    onboarding: /\b(setup|configure|configuration|integration|connect|onboard|getting started)\b/.test(normalized),
    urgent: /\b(urgent|asap|immediately|critical|production down|blocked)\b/.test(normalized),
    vip: /\b(enterprise|owner|admin|ceo|director|key account)\b/.test(normalized)
  };
}

export function normalizeLiveChatColor(value: string | null | undefined, fallback: string) {
  const normalized = String(value ?? "").trim();
  if (/^#[0-9a-f]{6}$/i.test(normalized)) {
    return normalized.toUpperCase();
  }
  return fallback;
}

export function normalizeInboxAutomationMode(value: string | null | undefined) {
  const normalized = String(value ?? "").trim().toUpperCase();
  if (normalized === "AUTO_REPLY" || normalized === "AUTO_ESCALATE" || normalized === "AUTO_ASSIST") {
    return normalized;
  }
  return "MANUAL";
}

function buildBotTonePrefix(tone: string | null | undefined) {
  const normalized = String(tone ?? "HELPFUL").toUpperCase();
  if (normalized === "DIRECT") {
    return "Direct answer:";
  }
  if (normalized === "CONCISE") {
    return "Quick update:";
  }
  return "Helpful next step:";
}

function normalizeConversationText(value: string | null | undefined) {
  return String(value ?? "").trim();
}

function inferConversationTopics(input: string) {
  const normalized = input.toLowerCase();
  const matches: string[] = [];

  const topicMatchers: Array<[string, RegExp]> = [
    ["billing", /\b(price|pricing|bill|billing|invoice|payment|plan|subscription)\b/],
    ["account", /\b(login|sign[\s-]?in|password|otp|access|account|email)\b/],
    ["product", /\b(feature|workflow|setup|integration|automation|how to|guide)\b/],
    ["support", /\b(error|issue|problem|bug|help|support|blocked|stuck)\b/]
  ];

  for (const [label, pattern] of topicMatchers) {
    if (pattern.test(normalized)) {
      matches.push(label);
    }
  }

  return matches;
}

function buildSuggestedFollowUps(topics: string[]) {
  const suggestions: string[] = [];

  if (topics.includes("billing")) {
    suggestions.push("Can you share the invoice number, plan name, or payment date involved?");
  }

  if (topics.includes("account")) {
    suggestions.push("Are you blocked at sign-in, OTP delivery, or access inside a specific StepUp app?");
  }

  if (topics.includes("product")) {
    suggestions.push("Which StepUp module are you trying to configure right now?");
  }

  if (topics.includes("support")) {
    suggestions.push("What exact error message or screen are you seeing?");
  }

  if (!suggestions.length) {
    suggestions.push("What were you trying to do right before this issue came up?");
    suggestions.push("Is this affecting one user, one workspace, or everyone?");
  }

  return suggestions.slice(0, 3);
}

function buildAutomatedBotReply(input: {
  article: { title: string; slug: string; tenantSlug?: string | null } | null;
  topics: string[];
  tone: string | null | undefined;
}) {
  const prefix = buildBotTonePrefix(input.tone);
  if (input.article) {
    return [
      prefix,
      `The closest guide for this is ${input.article.title}.`,
      `Guide: /help/${input.article.slug}${input.article.tenantSlug ? `?tenant=${encodeURIComponent(input.article.tenantSlug)}` : ""}`,
      "Reply here if you still get blocked after that step."
    ].join("\n");
  }

  const followUps = buildSuggestedFollowUps(input.topics);
  return [prefix, ...followUps].join("\n");
}

async function findTopKnowledgeArticleForTenant(tenantId: string, query: string) {
  const articles = await db.knowledgeBaseArticle.findMany({
    where: {
      tenantId,
      status: { not: "ARCHIVED" }
    },
    orderBy: [{ helpfulCount: "desc" }, { updatedAt: "desc" }],
    take: 30
  });

  return (
    articles
      .map((article: any) => ({
        article,
        score: buildRecommendationScore(article, query)
      }))
      .filter((item: any) => item.score > 0)
      .sort((left: any, right: any) => right.score - left.score)
      .map((item: any) => item.article)[0] ?? null
  );
}

async function maybeAutoHandleConversation(input: {
  tenantId: string;
  tenantName: string;
  tenantSlug?: string | null;
  inbox: any;
  conversation: any;
  actorId?: string | null;
  source: "PUBLIC_CREATE" | "PUBLIC_REPLY" | "INTERNAL_VISITOR";
}) {
  const mode = normalizeInboxAutomationMode(input.inbox.autoRecommendationMode);
  if (mode === "MANUAL") {
    return null;
  }

  const transcript = [
    input.conversation.sourceUrl ?? "",
    input.conversation.transcript ?? "",
    ...(Array.isArray(input.conversation.messages) ? input.conversation.messages.map((message: any) => message.body ?? "") : [])
  ]
    .filter(Boolean)
    .join(" ")
    .trim();
  const routing = buildDeskRoutingRecommendationFromConversation({
    transcript,
    inboxChannel: input.inbox.channel ?? null,
    conversationId: input.conversation.id
  });

  if (mode === "AUTO_ESCALATE" || (mode === "AUTO_ASSIST" && routing.escalationSuggested)) {
    if (input.conversation.linkedTicketId) {
      return { outcome: "linked_ticket_exists" as const };
    }

    const requesterLabel =
      input.conversation.visitorName ?? input.conversation.visitorEmail ?? input.conversation.visitorPhone ?? "Visitor";
    const fallbackEmail = `chat+${input.conversation.id}@stepup.local`;
    const ticket = await deskService.createSystemTicket({
      tenantId: input.tenantId,
      tenantName: input.tenantName,
      title: `Live chat escalation: ${requesterLabel}`,
      description: [
        input.conversation.sourceUrl ? `Source: ${input.conversation.sourceUrl}` : null,
        routing.reasons.length ? `Routing reasons: ${routing.reasons.join(" | ")}` : null,
        `Transcript:\n${input.conversation.transcript ?? ""}`.trim()
      ]
        .filter(Boolean)
        .join("\n\n"),
      channel: DeskChannel.CHAT,
      priority: routing.priority,
      requesterEmail: input.conversation.visitorEmail ?? fallbackEmail,
      requesterName: input.conversation.visitorName ?? undefined,
      inbox: routing.inbox,
      sourceLabel: input.inbox.name ?? "live-chat",
      tags: routing.tags,
      automationState: {
        routingReasons: routing.reasons,
        origin: {
          type: input.source,
          conversationId: input.conversation.id,
          inboxId: input.conversation.inboxId
        }
      },
      routingContext: "LIVE_CHAT"
    });

    await db.liveChatConversation.update({
      where: { id: input.conversation.id },
      data: {
        linkedTicketId: ticket.id,
        status: "WAITING"
      }
    });

    return { outcome: "escalated" as const, ticketId: ticket.id };
  }

  const article = await findTopKnowledgeArticleForTenant(input.tenantId, transcript);
  const topics = inferConversationTopics(transcript);
  const body = buildAutomatedBotReply({
    article: article
      ? {
          title: article.title,
          slug: article.slug,
          tenantSlug: input.tenantSlug ?? null
        }
      : null,
    topics,
    tone: input.inbox.botTone
  });

  const created = await db.liveChatMessage.create({
    data: {
      conversationId: input.conversation.id,
      senderType: "BOT",
      body
    }
  });

  await db.liveChatConversation.update({
    where: { id: input.conversation.id },
    data: {
      status: "WAITING",
      transcript: `${input.conversation.transcript ?? ""}\nBOT: ${body}`.trim()
    }
  });

  await prisma.auditLog.create({
    data: {
      tenantId: input.tenantId,
      actorId: input.actorId ?? null,
      action: "live_chat.automation.auto_reply",
      entityType: "live_chat_conversation",
      entityId: input.conversation.id,
      payload: JSON.stringify({
        source: input.source,
        messageId: created.id,
        articleId: article?.id ?? null,
        mode
      })
    }
  });

  return { outcome: "auto_replied" as const, messageId: created.id };
}

function normalizeArticleContext(input: {
  articleTitle?: string | null;
  articleSlug?: string | null;
  articleCategory?: string | null;
  articleUrl?: string | null;
}) {
  const articleTitle = String(input.articleTitle ?? "").trim();
  const articleSlug = String(input.articleSlug ?? "").trim();
  const articleCategory = String(input.articleCategory ?? "").trim();
  const articleUrl = String(input.articleUrl ?? "").trim();

  if (!articleTitle && !articleSlug && !articleCategory && !articleUrl) {
    return null;
  }

  return {
    articleTitle: articleTitle || null,
    articleSlug: articleSlug || null,
    articleCategory: articleCategory || null,
    articleUrl: articleUrl || null
  };
}

function buildArticleContextLines(context: ReturnType<typeof normalizeArticleContext>) {
  if (!context) {
    return [];
  }

  return [
    context.articleTitle ? `Help article already viewed: ${context.articleTitle}` : null,
    context.articleCategory ? `Help article category: ${context.articleCategory}` : null,
    context.articleSlug ? `Help article slug: ${context.articleSlug}` : null,
    context.articleUrl ? `Help article URL: ${context.articleUrl}` : null
  ].filter(Boolean) as string[];
}

function buildRecommendationScore(article: {
  title?: string | null;
  summary?: string | null;
  body?: string | null;
  category?: string | null;
  tags?: unknown;
  helpfulCount?: number | null;
}, query: string) {
  const queryTokens = query
    .toLowerCase()
    .split(/\s+/)
    .map((token) => token.trim())
    .filter((token) => token.length > 2)
    .slice(0, 16);

  if (!queryTokens.length) {
    return 0;
  }

  const scoreText = (value: string) =>
    queryTokens.reduce((score, token) => score + (value.toLowerCase().includes(token) ? 1 : 0), 0);

  const tags = Array.isArray(article.tags) ? article.tags.join(" ") : "";

  return (
    scoreText(article.title ?? "") * 5 +
    scoreText(article.summary ?? "") * 4 +
    scoreText(article.category ?? "") * 3 +
    scoreText(tags) * 3 +
    scoreText(article.body ?? "") * 2 +
    Math.min(Number(article.helpfulCount ?? 0), 10)
  );
}

function buildArticleReplyDraft(input: {
  article: {
    title: string;
    slug: string;
    tenantSlug?: string | null;
    summary?: string | null;
    body?: string | null;
  };
  mode: ReplyDraftMode;
}) {
  const publicUrl = `/help/${input.article.slug}${input.article.tenantSlug ? `?tenant=${encodeURIComponent(input.article.tenantSlug)}` : ""}`;
  const summary = normalizeConversationText(input.article.summary) || normalizeConversationText(input.article.body).slice(0, 220);

  if (input.mode === "HANDOFF") {
    return [
      `I found the best matching guide for this: ${input.article.title}.`,
      `Open this article: ${publicUrl}`,
      "Review it, and if anything is still blocked I can keep helping here and escalate to our support team if needed."
    ].join("\n");
  }

  if (input.mode === "DETAIL") {
    return [
      `Here is the closest matching help article: ${input.article.title}.`,
      summary,
      `Public guide: ${publicUrl}`,
      "If you want, reply with what step you are on and I will translate the guide into the next exact action for you."
    ].join("\n");
  }

  return [
    `${input.article.title}`,
    summary,
    `Guide: ${publicUrl}`
  ].join("\n");
}

function buildEscalationConfirmation(ticket: {
  title: string;
  inbox: string;
  status: string;
  publicToken: string | null;
}) {
  const statusUrl = ticket.publicToken ? `/support/ticket/${ticket.publicToken}` : null;

  return {
    statusUrl,
    body: [
      `I've escalated this conversation to our ${ticket.inbox} desk queue.`,
      `Ticket: ${ticket.title}`,
      `Current status: ${ticket.status}`,
      statusUrl ? `Track your support ticket here: ${statusUrl}` : null,
      "You can keep replying in this conversation while the support team reviews the case."
    ]
      .filter(Boolean)
      .join("\n")
  };
}

function buildLiveChatBotActionCatalog(input: {
  transcript: string;
  hasSuggestedArticle: boolean;
  hasLinkedTicket: boolean;
}) {
  const signals = detectRoutingSignals(input.transcript);
  const topics = inferConversationTopics(input.transcript);

  return [
    {
      action: "REQUEST_ERROR_CONTEXT" as LiveChatBotActionKey,
      title: "Request exact issue details",
      description: "Ask for screenshot, error text, affected page, and impact scope.",
      recommended: signals.technical || topics.includes("support"),
      tone: "HIGH" as const
    },
    {
      action: "REQUEST_BILLING_DETAILS" as LiveChatBotActionKey,
      title: "Request billing details",
      description: "Collect invoice, plan, payment date, and refund or GST context.",
      recommended: signals.billing || topics.includes("billing"),
      tone: "HIGH" as const
    },
    {
      action: "SEND_GUIDE_AND_CHECK" as LiveChatBotActionKey,
      title: "Send guide and keep chat open",
      description: "Share the best matching help guide and ask the visitor to confirm the exact blocked step.",
      recommended: input.hasSuggestedArticle,
      tone: "MEDIUM" as const
    },
    {
      action: "OFFER_ESCALATION" as LiveChatBotActionKey,
      title: "Offer Desk escalation",
      description: "Tell the visitor you can route the case into the StepUp support queue immediately.",
      recommended: signals.urgent || (!input.hasSuggestedArticle && topics.includes("support")),
      tone: "HIGH" as const
    },
    {
      action: "CONFIRM_TICKET_TRACKING" as LiveChatBotActionKey,
      title: "Repeat ticket tracking link",
      description: "Re-send the support tracking link after a Desk escalation.",
      recommended: input.hasLinkedTicket,
      tone: "MEDIUM" as const
    },
    {
      action: "OFFER_CALLBACK" as LiveChatBotActionKey,
      title: "Offer callback / scheduled follow-up",
      description: "Offer a scheduled follow-up when the issue needs longer handling.",
      recommended: signals.vip || signals.urgent,
      tone: "LOW" as const
    }
  ];
}

async function resolvePublicInbox(tenantSlug: string | undefined, inboxId: string) {
  const tenant = await prisma.tenant.findUnique({
    where: { slug: String(tenantSlug ?? "").trim().toLowerCase() },
    select: { id: true, slug: true, name: true }
  });

  if (!tenant) {
    throw new Error("Tenant not found.");
  }

  const inbox = await db.liveChatInbox.findFirst({
    where: {
      id: inboxId,
      tenantId: tenant.id
    }
  });

  if (!inbox) {
    throw new Error("Inbox not found.");
  }

  return { tenant, inbox };
}

async function resolvePublicConversation(
  tenantSlug: string | undefined,
  conversationId: string,
  access: PublicConversationAccessInput
) {
  const tenant = await prisma.tenant.findUnique({
    where: { slug: String(tenantSlug ?? "").trim().toLowerCase() },
    select: { id: true, slug: true, name: true }
  });

  if (!tenant) {
    throw new Error("Tenant not found.");
  }

  const conversation = await db.liveChatConversation.findFirst({
    where: {
      id: conversationId,
      tenantId: tenant.id,
      publicToken: access.token
    },
    include: {
      inbox: true,
      messages: { orderBy: { createdAt: "asc" } }
    }
  });

  if (!conversation) {
    throw new Error("Conversation not found.");
  }

  return { tenant, conversation };
}

function createPublicConversationToken() {
  return randomBytes(18).toString("hex");
}

function buildDeskRoutingRecommendationFromConversation(input: {
  transcript: string;
  inboxChannel?: string | null;
  conversationId: string;
}) {
  const signals = detectRoutingSignals(input.transcript);

  let inbox = "Live Chat";
  if (signals.billing) {
    inbox = "Billing";
  } else if (signals.technical) {
    inbox = "Technical Support";
  } else if (signals.onboarding) {
    inbox = "Onboarding";
  }

  let priority: DeskPriority = "MEDIUM";
  if (signals.urgent) {
    priority = "URGENT";
  } else if (signals.technical || signals.billing || signals.vip) {
    priority = "HIGH";
  }

  const reasons = [
    signals.billing ? "billing-related language detected" : null,
    signals.technical ? "technical issue language detected" : null,
    signals.onboarding ? "setup or onboarding language detected" : null,
    signals.urgent ? "urgent or blocked wording detected" : null,
    signals.vip ? "high-value requester wording detected" : null
  ].filter(Boolean) as string[];

  return {
    conversationId: input.conversationId,
    inbox,
    priority,
    escalationSuggested: signals.urgent || signals.technical || signals.billing,
    assignedToHint:
      inbox === "Billing"
        ? "Finance queue owner"
        : inbox === "Technical Support"
          ? "Support lead"
          : inbox === "Onboarding"
            ? "Customer success"
            : "Live chat queue owner",
    tags: [
      "live-chat",
      input.inboxChannel?.toLowerCase?.() ?? "website",
      ...(signals.billing ? ["billing"] : []),
      ...(signals.technical ? ["technical"] : []),
      ...(signals.onboarding ? ["onboarding"] : []),
      ...(signals.urgent ? ["urgent"] : [])
    ],
    reasons: reasons.length ? reasons : ["default live chat routing applied"]
  };
}

export const liveChatService = {
  async exportData(session: RequestSession, query: ExportLiveChatQueryInput) {
    const overview = await this.listOverview(session);

    if (query.format === "json") {
      return {
        format: "json",
        generatedAt: new Date().toISOString(),
        data: overview
      };
    }

    const rows = overview.conversations.map((conversation: any) => ({
      conversationId: conversation.id,
      inboxId: conversation.inboxId,
      visitorName: conversation.visitorName ?? "",
      visitorEmail: conversation.visitorEmail ?? "",
      visitorPhone: conversation.visitorPhone ?? "",
      sourceUrl: conversation.sourceUrl ?? "",
      status: conversation.status,
      assignedTo: conversation.assignedTo ?? "",
      linkedTicketId: conversation.linkedTicketId ?? "",
      messageCount: conversation.messages?.length ?? 0,
      updatedAt: new Date(conversation.updatedAt).toISOString()
    }));

    return {
      format: "csv",
      generatedAt: new Date().toISOString(),
      data: toCsv(rows)
    };
  },

  async listOverview(session: RequestSession) {
    const [inboxes, conversations] = await Promise.all([
      db.liveChatInbox.findMany({
        where: { tenantId: session.tenant.id },
        orderBy: [{ updatedAt: "desc" }]
      }),
      db.liveChatConversation.findMany({
        where: { tenantId: session.tenant.id },
        include: {
          messages: { orderBy: { createdAt: "asc" } }
        },
        orderBy: [{ updatedAt: "desc" }]
      })
    ]);

    return {
      inboxes,
      conversations,
      meta: {
        totalInboxes: inboxes.length,
        openConversations: conversations.filter((item: any) => item.status === "OPEN").length,
        resolvedConversations: conversations.filter((item: any) => item.status === "RESOLVED").length,
        waitingConversations: conversations.filter((item: any) => item.status === "WAITING").length,
        unassignedConversations: conversations.filter((item: any) => !item.assignedTo).length,
        myOpenConversations: conversations.filter((item: any) => item.assignedTo === session.user.id).length
      }
    };
  },

  async getOpsQueue(session: RequestSession, input: LiveChatOpsQueueQueryInput) {
    const conversations = await db.liveChatConversation.findMany({
      where: { tenantId: session.tenant.id },
      include: {
        inbox: true,
        messages: { orderBy: { createdAt: "asc" } }
      },
      orderBy: [{ updatedAt: "desc" }]
    });

    const items = conversations
      .map((conversation: any) => {
        const readiness = getConversationReadinessState(conversation);
        const reasons = [...readiness.blockers, ...readiness.warnings];

        if (!reasons.length) {
          return null;
        }

        const priorityScore =
          readiness.blockers.length * 30 +
          (reasons.includes("stale_open_conversation") ? 16 : 0) +
          (reasons.includes("stale_waiting_conversation") ? 18 : 0) +
          (conversation.linkedTicketId ? 6 : 0);

        return {
          conversationId: conversation.id,
          visitorLabel: conversation.visitorName ?? conversation.visitorEmail ?? conversation.visitorPhone ?? "Visitor",
          inboxName: conversation.inbox?.name ?? "Inbox",
          status: conversation.status,
          assignedTo: conversation.assignedTo,
          messageCount: Array.isArray(conversation.messages) ? conversation.messages.length : 0,
          blockerCount: readiness.blockers.length,
          warningCount: readiness.warnings.length,
          reasons,
          priority: (priorityScore >= 40 ? "critical" : priorityScore >= 20 ? "high" : "medium") as
            | "critical"
            | "high"
            | "medium",
          updatedAt: conversation.updatedAt,
          linkedTicketId: conversation.linkedTicketId
        };
      })
      .filter((item: LiveChatOpsQueueItem | null): item is LiveChatOpsQueueItem => Boolean(item))
      .slice(0, input.limit);

    return {
      totals: {
        items: items.length,
        critical: items.filter((item: LiveChatOpsQueueItem) => item.priority === "critical").length,
        high: items.filter((item: LiveChatOpsQueueItem) => item.priority === "high").length,
        blockedConversations: items.filter((item: LiveChatOpsQueueItem) => item.blockerCount > 0).length,
        staleConversations: items.filter((item: LiveChatOpsQueueItem) =>
          item.reasons.includes("stale_open_conversation") || item.reasons.includes("stale_waiting_conversation")
        ).length
      },
      items
    };
  },

  async createInbox(session: RequestSession, input: CreateInboxInput) {
    const created = await db.liveChatInbox.create({
      data: {
        tenantId: session.tenant.id,
        name: input.name,
        channel: input.channel,
        welcomeMessage: input.welcomeMessage,
        awayMessage: input.awayMessage,
        widgetTitle: input.widgetTitle ?? null,
        widgetSubtitle: input.widgetSubtitle ?? null,
        widgetPrimaryColor: normalizeLiveChatColor(input.widgetPrimaryColor, "#0F766E"),
        widgetAccentColor: normalizeLiveChatColor(input.widgetAccentColor, "#F59E0B"),
        widgetLauncherLabel: input.widgetLauncherLabel ?? null,
        botTone: input.botTone ?? "HELPFUL",
        autoRecommendationMode: normalizeInboxAutomationMode(input.autoRecommendationMode),
        createdBy: session.user.id
      }
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "live_chat.inbox.create",
        entityType: "live_chat_inbox",
        entityId: created.id
      }
    });

    return created;
  },
  async updateInbox(session: RequestSession, inboxId: string, input: UpdateInboxInput) {
    const existing = await db.liveChatInbox.findFirst({
      where: { id: inboxId, tenantId: session.tenant.id }
    });

    if (!existing) {
      throw new Error("Inbox not found.");
    }

    const updated = await db.liveChatInbox.update({
      where: { id: existing.id },
      data: {
        name: input.name,
        channel: input.channel,
        welcomeMessage: input.welcomeMessage === undefined ? undefined : input.welcomeMessage ?? null,
        awayMessage: input.awayMessage === undefined ? undefined : input.awayMessage ?? null,
        widgetTitle: input.widgetTitle === undefined ? undefined : input.widgetTitle ?? null,
        widgetSubtitle: input.widgetSubtitle === undefined ? undefined : input.widgetSubtitle ?? null,
        widgetPrimaryColor:
          input.widgetPrimaryColor === undefined
            ? undefined
            : normalizeLiveChatColor(input.widgetPrimaryColor, "#0F766E"),
        widgetAccentColor:
          input.widgetAccentColor === undefined
            ? undefined
            : normalizeLiveChatColor(input.widgetAccentColor, "#F59E0B"),
        widgetLauncherLabel: input.widgetLauncherLabel === undefined ? undefined : input.widgetLauncherLabel ?? null,
        botTone: input.botTone === undefined ? undefined : input.botTone,
        autoRecommendationMode:
          input.autoRecommendationMode === undefined
            ? undefined
            : normalizeInboxAutomationMode(input.autoRecommendationMode),
        isOnline: input.isOnline
      }
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "live_chat.inbox.update",
        entityType: "live_chat_inbox",
        entityId: updated.id,
        payload: JSON.stringify(input)
      }
    });

    return updated;
  },

  async createConversation(session: RequestSession, input: CreateConversationInput) {
    const inbox = await db.liveChatInbox.findFirst({
      where: { id: input.inboxId, tenantId: session.tenant.id }
    });

    if (!inbox) {
      throw new Error("Inbox not found.");
    }

    const created = await db.liveChatConversation.create({
      data: {
        tenantId: session.tenant.id,
        inboxId: inbox.id,
        visitorName: input.visitorName,
        visitorEmail: input.visitorEmail,
        visitorPhone: input.visitorPhone,
        sourceUrl: input.sourceUrl,
        transcript: input.body,
        messages: {
          create: {
            senderType: "VISITOR",
            body: input.body
          }
        }
      },
      include: { messages: true }
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "live_chat.conversation.create",
        entityType: "live_chat_conversation",
        entityId: created.id
      }
    });

    await atmaIngestService.addCompanyKnowledge(session, {
      sourceModule: "live-chat",
      sourceRef: created.id,
      title: `Live chat: ${created.visitorEmail ?? created.visitorName ?? "visitor"}`,
      content: input.body,
      tags: ["live-chat", inbox.channel.toLowerCase()]
    });

    return created;
  },

  async getPublicWidgetConfig(tenantSlug: string | undefined) {
    const tenant = await prisma.tenant.findUnique({
      where: { slug: String(tenantSlug ?? "").trim().toLowerCase() },
      select: { id: true, slug: true, name: true }
    });

    if (!tenant) {
      throw new Error("Tenant not found.");
    }

    const inboxes = await db.liveChatInbox.findMany({
      where: { tenantId: tenant.id, isOnline: true },
      orderBy: [{ updatedAt: "desc" }]
    });

    return {
      tenant: {
        name: tenant.name,
        slug: tenant.slug
      },
      inboxes: inboxes.map((inbox) => ({
        id: inbox.id,
        name: inbox.name,
        channel: inbox.channel,
        welcomeMessage: inbox.welcomeMessage,
        awayMessage: inbox.awayMessage,
        isOnline: inbox.isOnline,
        widgetTitle: inbox.widgetTitle,
        widgetSubtitle: inbox.widgetSubtitle,
        widgetPrimaryColor: inbox.widgetPrimaryColor,
        widgetAccentColor: inbox.widgetAccentColor,
        widgetLauncherLabel: inbox.widgetLauncherLabel,
        botTone: inbox.botTone,
        autoRecommendationMode: inbox.autoRecommendationMode
      })),
      widget: {
        title: inboxes[0]?.widgetTitle ?? `${tenant.name} Support`,
        embedPath: `/live-chat?tenant=${encodeURIComponent(tenant.slug)}&embed=1`,
        primaryInboxId: inboxes[0]?.id ?? null,
        subtitle: inboxes[0]?.widgetSubtitle ?? null,
        primaryColor: normalizeLiveChatColor(inboxes[0]?.widgetPrimaryColor, "#0F766E"),
        accentColor: normalizeLiveChatColor(inboxes[0]?.widgetAccentColor, "#F59E0B"),
        launcherLabel: inboxes[0]?.widgetLauncherLabel ?? "Chat with us"
      }
    };
  },

  async createPublicConversation(
    tenantSlug: string | undefined,
    input: CreateConversationInput
  ) {
    const { tenant, inbox } = await resolvePublicInbox(tenantSlug, input.inboxId);
    const publicToken = createPublicConversationToken();

    const created = await db.liveChatConversation.create({
      data: {
        tenantId: tenant.id,
        inboxId: inbox.id,
        publicToken,
        visitorName: input.visitorName,
        visitorEmail: input.visitorEmail,
        visitorPhone: input.visitorPhone,
        sourceUrl: input.sourceUrl,
        transcript: input.body,
        messages: {
          create: {
            senderType: "VISITOR",
            body: input.body
          }
        }
      },
      include: { inbox: true, messages: true }
    });

    await prisma.auditLog.create({
      data: {
        tenantId: tenant.id,
        actorId: null,
        action: "live_chat.public_conversation.create",
        entityType: "live_chat_conversation",
        entityId: created.id,
        payload: JSON.stringify({
          inboxId: inbox.id,
          visitorEmail: created.visitorEmail,
          sourceUrl: created.sourceUrl
        })
      }
    });

    await maybeAutoHandleConversation({
      tenantId: tenant.id,
      tenantName: tenant.name,
      tenantSlug: tenant.slug,
      inbox: created.inbox,
      conversation: created,
      actorId: null,
      source: "PUBLIC_CREATE"
    });

    return created;
  },

  async getPublicConversation(
    tenantSlug: string | undefined,
    conversationId: string,
    access: PublicConversationAccessInput
  ) {
    const { conversation } = await resolvePublicConversation(tenantSlug, conversationId, access);

    return {
      id: conversation.id,
      inboxId: conversation.inboxId,
      publicToken: conversation.publicToken,
      visitorName: conversation.visitorName,
      visitorEmail: conversation.visitorEmail,
      visitorPhone: conversation.visitorPhone,
      status: conversation.status,
      createdAt: conversation.createdAt,
      updatedAt: conversation.updatedAt,
      inbox: {
        id: conversation.inbox.id,
        name: conversation.inbox.name,
        channel: conversation.inbox.channel
      },
      messages: conversation.messages
    };
  },

  async sendPublicMessage(
    tenantSlug: string | undefined,
    conversationId: string,
    input: SendPublicLiveChatMessageInput
  ) {
    const { tenant, conversation } = await resolvePublicConversation(tenantSlug, conversationId, {
      token: input.token
    });

    const created = await db.liveChatMessage.create({
      data: {
        conversationId: conversation.id,
        senderType: "VISITOR",
        body: input.body
      }
    });

    await db.liveChatConversation.update({
      where: { id: conversation.id },
      data: {
        status: "OPEN",
        transcript: `${conversation.transcript ?? ""}\nVISITOR: ${input.body}`.trim()
      }
    });

    if (conversation.linkedTicketId) {
      const linkedTicket = await prisma.deskTicket.findFirst({
        where: {
          id: conversation.linkedTicketId,
          tenantId: tenant.id
        },
        select: {
          id: true,
          automationState: true
        }
      });

      if (linkedTicket) {
        await prisma.deskTicket.update({
          where: { id: linkedTicket.id },
          data: {
            status: "IN_PROGRESS",
            automationState: {
              ...(typeof linkedTicket.automationState === "object" &&
              linkedTicket.automationState &&
              !Array.isArray(linkedTicket.automationState)
                ? (linkedTicket.automationState as Record<string, unknown>)
                : {}),
              lastCustomerReplyAt: new Date().toISOString()
            }
          }
        });
      }
    }

    await prisma.auditLog.create({
      data: {
        tenantId: tenant.id,
        actorId: null,
        action: "live_chat.public_message.create",
        entityType: "live_chat_message",
        entityId: created.id,
        payload: JSON.stringify({ conversationId: conversation.id })
      }
    });

    const refreshedConversation = await db.liveChatConversation.findFirst({
      where: { id: conversation.id },
      include: {
        inbox: true,
        messages: { orderBy: { createdAt: "asc" } }
      }
    });

    if (refreshedConversation) {
      await maybeAutoHandleConversation({
        tenantId: tenant.id,
        tenantName: tenant.name,
        tenantSlug: tenant.slug,
        inbox: refreshedConversation.inbox,
        conversation: refreshedConversation,
        actorId: null,
        source: "PUBLIC_REPLY"
      });
    }

    return created;
  },

  async getPublicRecommendations(
    tenantSlug: string | undefined,
    input: PublicRecommendationInput
  ) {
    let tenant: { id: string; slug: string; name: string };
    let inbox: { id: string; name: string; channel: string };
    let conversationId: string | null = null;
    let linkedTicketId: string | null = null;
    let transcript = "";

    const articleContext = normalizeArticleContext(input);

    if (input.conversationId) {
      const resolved = await resolvePublicConversation(tenantSlug, input.conversationId, {
        token: String(input.token ?? "")
      });

      tenant = resolved.tenant;
      inbox = {
        id: resolved.conversation.inbox.id,
        name: resolved.conversation.inbox.name,
        channel: resolved.conversation.inbox.channel
      };
      conversationId = resolved.conversation.id;
      linkedTicketId = resolved.conversation.linkedTicketId ?? null;
      transcript = [
        resolved.conversation.sourceUrl ?? "",
        resolved.conversation.transcript ?? "",
        ...(resolved.conversation.messages ?? []).map((message: any) => message.body ?? ""),
        ...buildArticleContextLines(articleContext),
        input.body?.trim() ?? ""
      ]
        .filter(Boolean)
        .join(" ")
        .trim();
    } else {
      const resolved = await resolvePublicInbox(tenantSlug, String(input.inboxId ?? ""));

      tenant = resolved.tenant;
      inbox = {
        id: resolved.inbox.id,
        name: resolved.inbox.name,
        channel: resolved.inbox.channel
      };
      transcript = [input.sourceUrl ?? "", input.body?.trim() ?? ""].filter(Boolean).join(" ").trim();
      if (articleContext) {
        transcript = [transcript, ...buildArticleContextLines(articleContext)].filter(Boolean).join(" ").trim();
      }
    }

    const trimmedTranscript = transcript.slice(0, 2000);
    const publicArticles = await knowledgeBaseService.listPublicArticles(
      tenant.slug,
      trimmedTranscript,
      6
    );
    const rankedArticles = [...publicArticles.items]
      .map((article: any) => ({
        ...article,
        suggestionScore: buildRecommendationScore(article, trimmedTranscript)
      }))
      .sort((left: any, right: any) => {
        const scoreDifference = right.suggestionScore - left.suggestionScore;
        if (scoreDifference !== 0) {
          return scoreDifference;
        }

        return new Date(right.updatedAt).getTime() - new Date(left.updatedAt).getTime();
      })
      .slice(0, 6);

    const displayArticles = articleContext?.articleSlug
      ? rankedArticles.filter((article: any) => article.slug !== articleContext.articleSlug).slice(0, 3)
      : rankedArticles.slice(0, 3);

    const topics = inferConversationTopics(trimmedTranscript);
    const followUpQuestions = buildSuggestedFollowUps(topics);
    if (articleContext?.articleTitle) {
      followUpQuestions.unshift(`What step in "${articleContext.articleTitle}" did not work as expected?`);
    }
    const routing = buildDeskRoutingRecommendationFromConversation({
      transcript: trimmedTranscript,
      inboxChannel: inbox.channel,
      conversationId: conversationId ?? "draft"
    });
    const topArticle = displayArticles[0] ?? rankedArticles[0] ?? null;
    const topScore = Number(topArticle?.suggestionScore ?? 0);

    let nextAction: "SELF_SERVE" | "CONTINUE_CHAT" | "ESCALATE_DESK" = "CONTINUE_CHAT";
    if (routing.escalationSuggested && topScore < 9) {
      nextAction = "ESCALATE_DESK";
    } else if (topScore >= 10) {
      nextAction = "SELF_SERVE";
    }

    if (
      nextAction === "SELF_SERVE" &&
      articleContext?.articleSlug &&
      rankedArticles[0]?.slug === articleContext.articleSlug
    ) {
      nextAction = routing.escalationSuggested ? "ESCALATE_DESK" : "CONTINUE_CHAT";
    }

    return {
      tenant: {
        id: tenant.id,
        slug: tenant.slug,
        name: tenant.name
      },
      inbox: {
        id: inbox.id,
        name: inbox.name,
        channel: inbox.channel
      },
      conversationId,
      linkedTicketId,
      nextAction,
      continueChatSuggested: nextAction !== "SELF_SERVE" || !rankedArticles.length,
      escalateSuggested: nextAction === "ESCALATE_DESK" || routing.escalationSuggested,
      followUpQuestions,
      routing: {
        inbox: routing.inbox,
        priority: routing.priority,
        reasons: routing.reasons,
        assignedToHint: routing.assignedToHint
      },
      articles: (displayArticles.length ? displayArticles : rankedArticles.slice(0, 3)).map((article: any) => ({
        id: article.id,
        title: article.title,
        slug: article.slug,
        summary: article.summary ?? null,
        category: article.category,
        tenantSlug: article.tenantSlug ?? tenant.slug,
        score: article.suggestionScore
      }))
    };
  },

  async getSuggestedArticles(session: RequestSession, conversationId: string) {
    const conversation = await db.liveChatConversation.findFirst({
      where: { id: conversationId, tenantId: session.tenant.id },
      include: {
        messages: { orderBy: { createdAt: "desc" }, take: 8 }
      }
    });

    if (!conversation) {
      throw new Error("Conversation not found.");
    }

    const query = [
      conversation.visitorName ?? "",
      conversation.visitorEmail ?? "",
      conversation.sourceUrl ?? "",
      conversation.transcript ?? "",
      ...(conversation.messages ?? []).map((message: any) => message.body ?? "")
    ]
      .join(" ")
      .trim()
      .slice(0, 2000);

    const articles = await db.knowledgeBaseArticle.findMany({
      where: {
        tenantId: session.tenant.id,
        status: "PUBLISHED",
        OR: query
          ? [
              { title: { contains: query } },
              { summary: { contains: query } },
              { body: { contains: query } },
              { category: { contains: query } }
            ]
          : undefined
      },
      orderBy: [{ helpfulCount: "desc" }, { updatedAt: "desc" }],
      take: 12
    });

    const queryTokens = query
      .toLowerCase()
      .split(/\s+/)
      .map((token) => token.trim())
      .filter((token) => token.length > 2)
      .slice(0, 16);

    const scoreText = (value: string) =>
      queryTokens.reduce((score, token) => score + (value.toLowerCase().includes(token) ? 1 : 0), 0);

    return articles
      .map((article: any) => {
        const tags = Array.isArray(article.tags) ? article.tags.join(" ") : "";
        const score =
          scoreText(article.title ?? "") * 5 +
          scoreText(article.summary ?? "") * 4 +
          scoreText(article.category ?? "") * 3 +
          scoreText(tags) * 3 +
          scoreText(article.body ?? "") * 2 +
          Math.min(Number(article.helpfulCount ?? 0), 10);

        return {
          ...article,
          tenantSlug: session.tenant.slug,
          suggestionScore: score
        };
      })
      .sort((left: any, right: any) => {
        const scoreDifference = right.suggestionScore - left.suggestionScore;
        if (scoreDifference !== 0) {
          return scoreDifference;
        }

        return new Date(right.updatedAt).getTime() - new Date(left.updatedAt).getTime();
      })
      .slice(0, 6);
  },

  async buildReplyDraft(
    session: RequestSession,
    conversationId: string,
    mode: ReplyDraftMode = "SUMMARY"
  ) {
    const conversation = await db.liveChatConversation.findFirst({
      where: { id: conversationId, tenantId: session.tenant.id },
      include: {
        messages: { orderBy: { createdAt: "desc" }, take: 8 }
      }
    });

    if (!conversation) {
      throw new Error("Conversation not found.");
    }

    const suggestions = await this.getSuggestedArticles(session, conversationId);
    const topArticle = suggestions[0] ?? null;
    const conversationText = [
      conversation.visitorName ?? "",
      conversation.visitorEmail ?? "",
      conversation.sourceUrl ?? "",
      conversation.transcript ?? "",
      ...(conversation.messages ?? []).map((message: any) => message.body ?? "")
    ]
      .join(" ")
      .trim();
    const topics = inferConversationTopics(conversationText);
    const followUpQuestions = buildSuggestedFollowUps(topics);

    if (!topArticle) {
      return {
        conversationId,
        mode,
        confidence: "LOW",
        escalationSuggested: true,
        suggestedArticle: null,
        followUpQuestions,
        reply: [
          "Thanks for reaching out. I could not match this to a published help article yet.",
          "Please reply with one more detail about the exact step, screen, or error involved so I can guide you better.",
          "If this is urgent, I can escalate this conversation to the StepUp support queue."
        ].join("\n")
      };
    }

    const confidence =
      topArticle.suggestionScore >= 12 ? "HIGH" : topArticle.suggestionScore >= 6 ? "MEDIUM" : "LOW";

    return {
      conversationId,
      mode,
      confidence,
      escalationSuggested: confidence === "LOW" || topics.includes("support"),
      suggestedArticle: {
        id: topArticle.id,
        title: topArticle.title,
        slug: topArticle.slug,
        tenantSlug: topArticle.tenantSlug ?? session.tenant.slug,
        summary: topArticle.summary ?? null,
        category: topArticle.category,
        visibility: topArticle.visibility
      },
      followUpQuestions,
      reply: buildArticleReplyDraft({
        article: {
          title: topArticle.title,
          slug: topArticle.slug,
          tenantSlug: topArticle.tenantSlug ?? session.tenant.slug,
          summary: topArticle.summary ?? topArticle.body?.slice?.(0, 220) ?? ""
        },
        mode
      })
    };
  },

  async getDeskRoutingRecommendation(session: RequestSession, conversationId: string) {
    const conversation = await db.liveChatConversation.findFirst({
      where: { id: conversationId, tenantId: session.tenant.id },
      include: {
        inbox: true,
        messages: { orderBy: { createdAt: "desc" }, take: 8 }
      }
    });

    if (!conversation) {
      throw new Error("Conversation not found.");
    }

    const transcript = [
      conversation.sourceUrl ?? "",
      conversation.transcript ?? "",
      ...(conversation.messages ?? []).map((message: any) => message.body ?? "")
    ]
      .join(" ")
      .trim();

    return buildDeskRoutingRecommendationFromConversation({
      transcript,
      inboxChannel: conversation.inbox?.channel ?? null,
      conversationId: conversation.id
    });
  },

  async getBotActions(session: RequestSession, conversationId: string) {
    const conversation = await db.liveChatConversation.findFirst({
      where: { id: conversationId, tenantId: session.tenant.id },
      include: {
        inbox: true,
        messages: { orderBy: { createdAt: "desc" }, take: 8 }
      }
    });

    if (!conversation) {
      throw new Error("Conversation not found.");
    }

    const transcript = [
      conversation.sourceUrl ?? "",
      conversation.transcript ?? "",
      ...(conversation.messages ?? []).map((message: any) => message.body ?? "")
    ]
      .filter(Boolean)
      .join(" ")
      .trim();

    const suggestions = await this.getSuggestedArticles(session, conversationId);
    const actions = buildLiveChatBotActionCatalog({
      transcript,
      hasSuggestedArticle: Boolean(suggestions[0]),
      hasLinkedTicket: Boolean(conversation.linkedTicketId)
    });

    return {
      conversationId: conversation.id,
      actions,
      topArticle: suggestions[0]
        ? {
            id: suggestions[0].id,
            title: suggestions[0].title,
            slug: suggestions[0].slug,
            tenantSlug: suggestions[0].tenantSlug ?? session.tenant.slug
          }
        : null
    };
  },

  async applyBotAction(
    session: RequestSession,
    conversationId: string,
    input: ApplyLiveChatBotActionInput
  ) {
    const conversation = await db.liveChatConversation.findFirst({
      where: { id: conversationId, tenantId: session.tenant.id },
      include: {
        inbox: true,
        messages: { orderBy: { createdAt: "desc" }, take: 8 }
      }
    });

    if (!conversation) {
      throw new Error("Conversation not found.");
    }

    const action = input.action as ApplyLiveChatBotActionInput["action"];
    const transcript = [
      conversation.sourceUrl ?? "",
      conversation.transcript ?? "",
      ...(conversation.messages ?? []).map((message: any) => message.body ?? "")
    ]
      .filter(Boolean)
      .join(" ")
      .trim();
    const topArticle = (await this.getSuggestedArticles(session, conversationId))[0] ?? null;
    const routing = buildDeskRoutingRecommendationFromConversation({
      transcript,
      inboxChannel: conversation.inbox?.channel ?? null,
      conversationId: conversation.id
    });
    const linkedTicket = conversation.linkedTicketId
      ? await db.deskTicket.findFirst({
          where: { id: conversation.linkedTicketId, tenantId: session.tenant.id }
        })
      : null;

    let body = "";

    if (action === "REQUEST_ERROR_CONTEXT") {
      body = [
        "I can help, and the fastest next step is a bit more context.",
        "Please share the exact page or workflow, the full error message or screenshot, and whether this affects one user or the whole workspace."
      ].join("\n");
    }

    if (action === "REQUEST_BILLING_DETAILS") {
      body = [
        "I’m checking the billing side of this now.",
        "Please reply with the invoice number or plan name, payment date, and whether this is about billing, refund, GST, or payment confirmation."
      ].join("\n");
    }

    if (action === "SEND_GUIDE_AND_CHECK") {
      body = topArticle
        ? [
            `I found the closest help guide for this: ${topArticle.title}`,
            `Guide: /help/${topArticle.slug}${topArticle.tenantSlug ? `?tenant=${encodeURIComponent(topArticle.tenantSlug)}` : ""}`,
            "Please check the guide and reply with the exact step where you are still blocked so I can continue from there."
          ].join("\n")
        : [
            "I could not match this to a published guide yet.",
            "Reply with the exact step or screenshot and I will keep helping here or escalate it to the Desk queue."
          ].join("\n");
    }

    if (action === "OFFER_ESCALATION") {
      body = [
        `If you want, I can escalate this directly to our ${routing.inbox} support queue now.`,
        `It would be treated as ${routing.priority.toLowerCase()} priority based on the conversation so far.`,
        "Reply here if you want me to continue in chat first, or I can route it into Desk."
      ].join("\n");
    }

    if (action === "CONFIRM_TICKET_TRACKING") {
      body = linkedTicket?.publicToken
        ? [
            "Your support ticket is already open.",
            `Track the latest status here: /support/ticket/${linkedTicket.publicToken}`,
            "You can keep replying in this chat as well."
          ].join("\n")
        : "There is no linked support ticket yet, so escalate this conversation first if you want a tracked Desk case.";
    }

    if (action === "OFFER_CALLBACK") {
      body = [
        "This may need a slightly longer follow-up than chat alone.",
        "If helpful, we can continue here with a scheduled callback or a more detailed support handoff."
      ].join("\n");
    }

    const created = await db.liveChatMessage.create({
      data: {
        conversationId: conversation.id,
        senderType: "BOT",
        body
      }
    });

    await db.liveChatConversation.update({
      where: { id: conversation.id },
      data: {
        status: action === "CONFIRM_TICKET_TRACKING" && linkedTicket ? conversation.status : "WAITING",
        transcript: `${conversation.transcript ?? ""}\nBOT: ${body}`.trim()
      }
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "live_chat.bot_action.apply",
        entityType: "live_chat_conversation",
        entityId: conversation.id,
        payload: JSON.stringify({
          action,
          linkedTicketId: linkedTicket?.id ?? null,
          usedArticleId: topArticle?.id ?? null
        })
      }
    });

    if (topArticle && action === "SEND_GUIDE_AND_CHECK") {
      await prisma.auditLog.create({
        data: {
          tenantId: session.tenant.id,
          actorId: session.user.id,
          action: "live_chat.conversation.kb_share",
          entityType: "live_chat_conversation",
          entityId: conversation.id,
          payload: JSON.stringify({
            articleId: topArticle.id,
            articleTitle: topArticle.title,
            articleSlug: topArticle.slug,
            mode: "HANDOFF"
          })
        }
      });
    }

    return {
      conversationId: conversation.id,
      action,
      status: action === "CONFIRM_TICKET_TRACKING" && linkedTicket ? conversation.status : "WAITING",
      body,
      messageId: created.id,
      linkedArticle: topArticle
        ? {
            id: topArticle.id,
            title: topArticle.title,
            slug: topArticle.slug
          }
        : null
    };
  },

  async executeRecommendedNextStep(session: RequestSession, conversationId: string) {
    const conversation = await db.liveChatConversation.findFirst({
      where: { id: conversationId, tenantId: session.tenant.id }
    });

    if (!conversation) {
      throw new Error("Conversation not found.");
    }

    if (conversation.linkedTicketId) {
      const ticket = await db.deskTicket.findFirst({
        where: { id: conversation.linkedTicketId, tenantId: session.tenant.id }
      });

      if (ticket?.publicToken) {
        const result = await this.applyBotAction(session, conversationId, {
          action: "CONFIRM_TICKET_TRACKING"
        });

        return {
          outcome: "CONFIRM_TICKET_TRACKING",
          detail: result.body,
          statusUrl: `/support/ticket/${ticket.publicToken}`
        };
      }
    }

    const draft = await this.buildReplyDraft(session, conversationId, "SUMMARY");
    const routing = await this.getDeskRoutingRecommendation(session, conversationId);

    if (draft.suggestedArticle && draft.confidence === "HIGH" && !draft.escalationSuggested) {
      const result = await this.applyBotAction(session, conversationId, {
        action: "SEND_GUIDE_AND_CHECK"
      });

      return {
        outcome: "SELF_SERVE_ARTICLE",
        detail: result.body,
        articleTitle: result.linkedArticle?.title ?? null
      };
    }

    if (draft.followUpQuestions.length && !routing.escalationSuggested) {
      const questionBody = draft.followUpQuestions.slice(0, 2).join("\n");
      const created = await db.liveChatMessage.create({
        data: {
          conversationId,
          senderType: "BOT",
          body: questionBody
        }
      });

      await db.liveChatConversation.update({
        where: { id: conversationId },
        data: {
          status: "WAITING",
          transcript: `${conversation.transcript ?? ""}\nBOT: ${questionBody}`.trim()
        }
      });

      await prisma.auditLog.create({
        data: {
          tenantId: session.tenant.id,
          actorId: session.user.id,
          action: "live_chat.recommendation.execute",
          entityType: "live_chat_conversation",
          entityId: conversationId,
          payload: JSON.stringify({
            outcome: "ASK_FOLLOW_UP",
            messageId: created.id
          })
        }
      });

      return {
        outcome: "ASK_FOLLOW_UP",
        detail: questionBody
      };
    }

    const escalation = await this.escalateConversationUsingRecommendation(session, conversationId);

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "live_chat.recommendation.execute",
        entityType: "live_chat_conversation",
        entityId: conversationId,
        payload: JSON.stringify({
          outcome: "ESCALATE_TO_DESK",
          ticketId: escalation.ticketId
        })
      }
    });

    return {
      outcome: "ESCALATE_TO_DESK",
      detail: `Escalated to ${escalation.inbox} at ${escalation.priority} priority.`,
      ticketId: escalation.ticketId,
      statusUrl: escalation.statusUrl
    };
  },

  async escalateConversationUsingRecommendation(session: RequestSession, conversationId: string) {
    const recommendation = await this.getDeskRoutingRecommendation(session, conversationId);

    return this.escalateConversationToTicket(session, conversationId, {
      inbox: recommendation.inbox,
      priority: recommendation.priority,
      tags: recommendation.tags,
      routingReasons: recommendation.reasons,
      slaPolicy: recommendation.priority === "URGENT" ? "Rapid response" : undefined
    });
  },

  async escalatePublicConversationUsingRecommendation(
    tenantSlug: string | undefined,
    conversationId: string,
    input: PublicEscalateConversationInput
  ) {
    const { tenant, conversation } = await resolvePublicConversation(tenantSlug, conversationId, {
      token: input.token
    });

    if (conversation.linkedTicketId) {
      const existingTicket = await prisma.deskTicket.findFirst({
        where: {
          id: conversation.linkedTicketId,
          tenantId: tenant.id
        }
      });

      if (existingTicket) {
        return {
          ticketId: existingTicket.id,
          status: existingTicket.status,
          inbox: existingTicket.inbox,
          publicToken: existingTicket.publicToken,
          statusUrl: existingTicket.publicToken ? `/support/ticket/${existingTicket.publicToken}` : null
        };
      }
    }

    const articleContext = normalizeArticleContext(input);
    const transcript = [
      conversation.sourceUrl ?? "",
      conversation.transcript ?? "",
      ...(conversation.messages ?? []).map((message: any) => message.body ?? ""),
      ...buildArticleContextLines(articleContext),
      input.body?.trim() ?? ""
    ]
      .filter(Boolean)
      .join(" ")
      .trim();
    const recommendation = buildDeskRoutingRecommendationFromConversation({
      transcript,
      inboxChannel: conversation.inbox?.channel ?? null,
      conversationId: conversation.id
    });
    const requesterLabel =
      conversation.visitorName ?? conversation.visitorEmail ?? conversation.visitorPhone ?? "Visitor";
    const fallbackEmail = `chat+${conversation.id}@stepup.local`;

    const ticket = await deskService.createSystemTicket({
      tenantId: tenant.id,
      tenantName: tenant.name,
      title: `Live chat escalation: ${requesterLabel}`,
      description: [
        conversation.sourceUrl ? `Source: ${conversation.sourceUrl}` : null,
        ...buildArticleContextLines(articleContext),
        recommendation.reasons.length ? `Routing reasons: ${recommendation.reasons.join(" | ")}` : null,
        input.body?.trim() ? `Escalation note: ${input.body.trim()}` : null,
        `Transcript:\n${conversation.transcript ?? ""}`.trim()
      ]
        .filter(Boolean)
        .join("\n\n"),
      channel: DeskChannel.CHAT,
      priority: recommendation.priority,
      requesterEmail: conversation.visitorEmail ?? fallbackEmail,
      requesterName: conversation.visitorName ?? undefined,
      inbox: recommendation.inbox,
      sourceLabel: conversation.inbox?.name ?? "live-chat",
      tags: recommendation.tags,
      automationState: {
        routingReasons: recommendation.reasons,
        origin: {
          type: articleContext ? "PUBLIC_HELP_LIVE_CHAT" : "PUBLIC_LIVE_CHAT",
          conversationId: conversation.id,
          inboxId: conversation.inboxId,
          articleTitle: articleContext?.articleTitle ?? null,
          articleSlug: articleContext?.articleSlug ?? null,
          articleCategory: articleContext?.articleCategory ?? null,
          articleUrl: articleContext?.articleUrl ?? null
        }
      },
      kbSuggestions: [
        articleContext?.articleTitle ?? "",
        articleContext?.articleSlug ?? "",
        articleContext?.articleCategory ?? ""
      ].filter(Boolean),
      routingContext: "PUBLIC_LIVE_CHAT"
    });

    await db.liveChatConversation.update({
      where: { id: conversation.id },
      data: {
        status: "WAITING",
        assignedTo: ticket.assignedTo ?? conversation.assignedTo,
        linkedTicketId: ticket.id,
        transcript: `${conversation.transcript ?? ""}\nESCALATED_TO_DESK:${ticket.id}`.trim()
      }
    });

    await prisma.deskTicket.update({
      where: { id: ticket.id },
      data: {
        linkedConversationId: conversation.id
      }
    });

    await prisma.auditLog.create({
      data: {
        tenantId: tenant.id,
        actorId: null,
        action: "live_chat.public_conversation.escalate",
        entityType: "live_chat_conversation",
        entityId: conversation.id,
        payload: JSON.stringify({
          ticketId: ticket.id,
          inbox: ticket.inbox,
          priority: ticket.priority
        })
      }
    });

    return {
      ticketId: ticket.id,
      status: ticket.status,
      inbox: ticket.inbox,
      publicToken: ticket.publicToken,
      statusUrl: ticket.publicToken ? `/support/ticket/${ticket.publicToken}` : null
    };
  },

  async sendMessage(
    session: RequestSession,
    conversationId: string,
    input: SendLiveChatMessageInput
  ) {
    const conversation = await db.liveChatConversation.findFirst({
      where: { id: conversationId, tenantId: session.tenant.id }
    });

    if (!conversation) {
      throw new Error("Conversation not found.");
    }

    const created = await db.liveChatMessage.create({
      data: {
        conversationId: conversation.id,
        senderType: input.senderType,
        senderId: input.senderType === "AGENT" ? session.user.id : null,
        body: input.body
      }
    });

    await db.liveChatConversation.update({
      where: { id: conversation.id },
      data: {
        status: input.senderType === "VISITOR" ? "OPEN" : "WAITING",
        transcript: `${conversation.transcript ?? ""}\n${input.senderType}: ${input.body}`.trim()
      }
    });

    if (input.senderType === "VISITOR" && conversation.linkedTicketId) {
      const linkedTicket = await prisma.deskTicket.findFirst({
        where: {
          id: conversation.linkedTicketId,
          tenantId: session.tenant.id
        },
        select: {
          id: true,
          automationState: true
        }
      });

      if (linkedTicket) {
        await prisma.deskTicket.update({
          where: { id: linkedTicket.id },
          data: {
            status: "IN_PROGRESS",
            automationState: {
              ...(typeof linkedTicket.automationState === "object" &&
              linkedTicket.automationState &&
              !Array.isArray(linkedTicket.automationState)
                ? (linkedTicket.automationState as Record<string, unknown>)
                : {}),
              lastCustomerReplyAt: new Date().toISOString()
            }
          }
        });
      }
    }

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "live_chat.message.create",
        entityType: "live_chat_message",
        entityId: created.id
      }
    });

    return created;
  },

  async updateConversation(
    session: RequestSession,
    conversationId: string,
    input: UpdateConversationInput
  ) {
    const conversation = await db.liveChatConversation.findFirst({
      where: { id: conversationId, tenantId: session.tenant.id },
      include: {
        messages: { orderBy: { createdAt: "asc" } }
      }
    });

    if (!conversation) {
      throw new Error("Conversation not found.");
    }

    const linkedTicket = conversation.linkedTicketId
      ? await prisma.deskTicket.findFirst({
          where: {
            id: conversation.linkedTicketId,
            tenantId: session.tenant.id
          },
          select: {
            status: true
          }
        })
      : null;

    const nextStatus = input.status ?? conversation.status;
    const nextAssignedTo =
      typeof input.assignedTo === "string" ? input.assignedTo.trim() || null : conversation.assignedTo;
    const transitionNote = input.transitionNote?.trim();
    const readiness = getConversationReadinessState({
      ...conversation,
      status: nextStatus,
      assignedTo: nextAssignedTo,
      linkedTicket
    });

    if (nextStatus === "RESOLVED") {
      if (!transitionNote) {
        throw new Error("Add a closure note before resolving this live chat conversation.");
      }

      if (!readiness.isReady) {
        const firstBlocker = readiness.blockers[0];
        if (firstBlocker === "visitor_waiting_on_resolution") {
          throw new Error("The visitor is still waiting for a response before this conversation can be resolved.");
        }
        if (firstBlocker === "linked_ticket_still_active") {
          throw new Error("Resolve or close the linked desk ticket before resolving this conversation.");
        }
        if (firstBlocker === "unassigned") {
          throw new Error("Assign an owner before resolving this conversation.");
        }
      }
    }

    const nextTranscript = transitionNote
      ? `${conversation.transcript ?? ""}\nSYSTEM: ${transitionNote}`.trim()
      : conversation.transcript;

    const updated = await db.liveChatConversation.update({
      where: { id: conversation.id },
      data: {
        status: input.status,
        assignedTo: nextAssignedTo,
        transcript: nextTranscript
      }
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "live_chat.conversation.update",
        entityType: "live_chat_conversation",
        entityId: updated.id,
        payload: JSON.stringify({
          ...input,
          assignedTo: nextAssignedTo,
          transitionNote: transitionNote ?? null
        })
      }
    });

    return updated;
  },

  async claimConversation(session: RequestSession, conversationId: string) {
    const conversation = await db.liveChatConversation.findFirst({
      where: { id: conversationId, tenantId: session.tenant.id }
    });

    if (!conversation) {
      throw new Error("Conversation not found.");
    }

    const updated = await db.liveChatConversation.update({
      where: { id: conversation.id },
      data: {
        assignedTo: session.user.id,
        status: conversation.status === "RESOLVED" ? "OPEN" : conversation.status
      }
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "live_chat.conversation.claim",
        entityType: "live_chat_conversation",
        entityId: updated.id
      }
    });

    return updated;
  },

  async releaseConversation(session: RequestSession, conversationId: string) {
    const conversation = await db.liveChatConversation.findFirst({
      where: { id: conversationId, tenantId: session.tenant.id }
    });

    if (!conversation) {
      throw new Error("Conversation not found.");
    }

    const updated = await db.liveChatConversation.update({
      where: { id: conversation.id },
      data: {
        assignedTo: null
      }
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "live_chat.conversation.release",
        entityType: "live_chat_conversation",
        entityId: updated.id
      }
    });

    return updated;
  },

  async resolveLinkedSupportPair(
    session: RequestSession,
    conversationId: string,
    input: ResolveLinkedSupportInput
  ) {
    return deskService.resolveLinkedSupportPairFromConversation(session, conversationId, input);
  },

  async escalateConversationToTicket(
    session: RequestSession,
    conversationId: string,
    input: EscalateConversationInput & {
      tags?: string[];
      routingReasons?: string[];
      slaPolicy?: string;
    }
  ) {
    const conversation = await db.liveChatConversation.findFirst({
      where: { id: conversationId, tenantId: session.tenant.id },
      include: { inbox: true, messages: { orderBy: { createdAt: "asc" } } }
    });

    if (!conversation) {
      throw new Error("Conversation not found.");
    }

    const fallbackEmail = `chat+${conversation.id}@stepup.local`;
    const requesterLabel =
      conversation.visitorName ?? conversation.visitorEmail ?? conversation.visitorPhone ?? "Visitor";

    const createdTicket = await deskService.createTicket(session, {
      title: `Live chat escalation: ${requesterLabel}`,
      description: [
        conversation.sourceUrl ? `Source: ${conversation.sourceUrl}` : null,
        input.routingReasons?.length ? `Routing reasons: ${input.routingReasons.join(" | ")}` : null,
        `Transcript:\n${conversation.transcript ?? ""}`.trim()
      ]
        .filter(Boolean)
        .join("\n\n"),
      channel: "CHAT",
      priority: input.priority,
      requesterEmail: conversation.visitorEmail ?? fallbackEmail,
      requesterName: conversation.visitorName ?? undefined,
      inbox: input.inbox,
      sourceLabel: conversation.inbox?.name ?? "live-chat",
      slaPolicy: input.slaPolicy,
      tags: [
        "live-chat",
        conversation.inbox?.channel?.toLowerCase?.() ?? "website",
        ...(input.tags ?? [])
      ].filter((value, index, array) => array.indexOf(value) === index)
    }, {
      routingContext: "LIVE_CHAT",
      assignedTo: input.assignedTo ?? conversation.assignedTo ?? null
    });

    await db.liveChatConversation.update({
      where: { id: conversation.id },
      data: {
        status: "WAITING",
        assignedTo: createdTicket.assignedTo ?? input.assignedTo ?? conversation.assignedTo,
        linkedTicketId: createdTicket.id,
        transcript: `${conversation.transcript ?? ""}\nESCALATED_TO_DESK:${createdTicket.id}`.trim()
      }
    });

    const linkedTicketUpdate = await db.deskTicket.updateMany({
      where: {
        id: createdTicket.id,
        tenantId: session.tenant.id
      },
      data: {
        linkedConversationId: conversation.id,
        assignedTo: createdTicket.assignedTo ?? input.assignedTo ?? null
      }
    });

    if (linkedTicketUpdate.count !== 1) {
      throw new Error("Unable to link escalated ticket.");
    }

    const confirmation = buildEscalationConfirmation({
      title: createdTicket.title,
      inbox: createdTicket.inbox,
      status: createdTicket.status,
      publicToken: createdTicket.publicToken
    });

    await db.liveChatMessage.create({
      data: {
        conversationId: conversation.id,
        senderType: "BOT",
        body: confirmation.body
      }
    });

    await db.liveChatConversation.update({
      where: { id: conversation.id },
      data: {
        transcript: `${conversation.transcript ?? ""}\nBOT: ${confirmation.body}`.trim()
      }
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "live_chat.conversation.escalate",
        entityType: "live_chat_conversation",
        entityId: conversation.id,
        payload: JSON.stringify({
          ticketId: createdTicket.id,
          inbox: createdTicket.inbox,
          priority: createdTicket.priority,
          assignedTo: createdTicket.assignedTo
        })
      }
    });

    return {
      ticketId: createdTicket.id,
      ticketTitle: createdTicket.title,
      inbox: createdTicket.inbox,
      priority: createdTicket.priority,
      status: createdTicket.status,
      publicToken: createdTicket.publicToken,
      statusUrl: confirmation.statusUrl
    };
  },

  async getConversationTimeline(session: RequestSession, conversationId: string) {
    const conversation = await db.liveChatConversation.findFirst({
      where: { id: conversationId, tenantId: session.tenant.id },
      include: {
        messages: { orderBy: { createdAt: "asc" } }
      }
    });

    if (!conversation) {
      throw new Error("Conversation not found.");
    }

    const linkedTicket = conversation.linkedTicketId
      ? await db.deskTicket.findFirst({
          where: { id: conversation.linkedTicketId, tenantId: session.tenant.id }
        })
      : null;

    const linkedWorkOrder = linkedTicket?.linkedWorkOrderId
      ? await db.fieldServiceWorkOrder.findFirst({
          where: { id: linkedTicket.linkedWorkOrderId, tenantId: session.tenant.id }
        })
      : null;

    const auditLogs = await prisma.auditLog.findMany({
      where: {
        tenantId: session.tenant.id,
        OR: [
          { entityType: "live_chat_conversation", entityId: conversation.id },
          ...(linkedTicket ? [{ entityType: "desk_ticket", entityId: linkedTicket.id }] : []),
          ...(linkedWorkOrder ? [{ entityType: "field_service_work_order", entityId: linkedWorkOrder.id }] : [])
        ]
      },
      orderBy: [{ createdAt: "asc" }]
    });

    const messageEvents = conversation.messages.map((message: any) => ({
      id: `message-${message.id}`,
      type: "message",
      source: "live-chat",
      createdAt: message.createdAt,
      title: `${message.senderType} message`,
      description: message.body
    }));

    const auditEvents = auditLogs.map((entry) => ({
      id: `audit-${entry.id}`,
      type: "audit",
      source: entry.entityType,
      createdAt: entry.createdAt,
      title: entry.action,
      description: entry.payload ?? `${entry.entityType}:${entry.entityId}`
    }));

    return {
      conversation,
      linkedTicket: linkedTicket
        ? {
            id: linkedTicket.id,
            title: linkedTicket.title,
            status: linkedTicket.status
          }
        : null,
      linkedWorkOrder: linkedWorkOrder
        ? {
            id: linkedWorkOrder.id,
            workOrderNo: linkedWorkOrder.workOrderNo,
            status: linkedWorkOrder.status
          }
        : null,
      timeline: [...messageEvents, ...auditEvents].sort(
        (left, right) => new Date(left.createdAt).getTime() - new Date(right.createdAt).getTime()
      )
    };
  },

  async getConversationReadiness(session: RequestSession, conversationId: string) {
    const conversation = await db.liveChatConversation.findFirst({
      where: { id: conversationId, tenantId: session.tenant.id },
      include: {
        inbox: true,
        messages: { orderBy: { createdAt: "asc" } }
      }
    });

    if (!conversation) {
      throw new Error("Conversation not found.");
    }

    const linkedTicket = conversation.linkedTicketId
      ? await db.deskTicket.findFirst({
          where: { id: conversation.linkedTicketId, tenantId: session.tenant.id },
          select: { status: true }
        })
      : null;
    const readiness = getConversationReadinessState({
      ...conversation,
      linkedTicket
    });

    return {
      conversationId: conversation.id,
      visitorLabel: conversation.visitorName ?? conversation.visitorEmail ?? conversation.visitorPhone ?? "Visitor",
      status: conversation.status,
      assignedTo: conversation.assignedTo,
      linkedTicketId: conversation.linkedTicketId,
      linkedTicketStatus: linkedTicket?.status ?? null,
      isReady: readiness.isReady,
      blockers: readiness.blockers,
      warnings: readiness.warnings,
      lastMessageSenderType: readiness.lastMessageSenderType,
      lastMessageAt: readiness.lastMessageAt,
      updatedHoursAgo: Number(hoursSince(conversation.updatedAt).toFixed(2))
    };
  },

  async logArticleShare(
    session: RequestSession,
    conversationId: string,
    input: ShareArticleFromConversationInput
  ) {
    const conversation = await db.liveChatConversation.findFirst({
      where: { id: conversationId, tenantId: session.tenant.id }
    });

    if (!conversation) {
      throw new Error("Conversation not found.");
    }

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "live_chat.conversation.kb_share",
        entityType: "live_chat_conversation",
        entityId: conversation.id,
        payload: JSON.stringify(input)
      }
    });

    await atmaIngestService.addPersonalMemory(session, {
      source: "CHAT",
      title: `KB shared in live chat`,
      content: `${input.articleTitle} shared in ${input.mode.toLowerCase()} mode.`,
      tags: ["live-chat", "knowledge-base", input.mode.toLowerCase()]
    });

    return { ok: true };
  }
};
