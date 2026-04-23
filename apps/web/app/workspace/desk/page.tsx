"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { SiteFrame } from "../../../components/site-frame";
import { authorizedRequest } from "../../../lib/auth/api";
import { getAuthToken } from "../../../lib/auth/storage";

type DeskTicket = {
  id: string;
  publicToken: string | null;
  title: string;
  description: string;
  channel: string;
  status: string;
  priority: string;
  requesterEmail: string;
  requesterName: string | null;
  assignedTo: string | null;
  inbox: string;
  sourceLabel: string | null;
  slaPolicy: string | null;
  slaDueAt: string | null;
  firstResponseAt: string | null;
  csatScore: number | null;
  csatFeedback: string | null;
  kbSuggestions: string[] | null;
  automationState: {
    triage?: string;
    csat?: string;
    reminders?: string[];
    lastUpdate?: string;
    lastCustomerUpdateSentAt?: string;
    lastCustomerUpdateMode?: "EMAIL" | "PREVIEW" | "LIVE_CHAT" | "MAIL_DRAFT" | "MAIL_THREAD";
    lastCustomerUpdateBody?: string;
    lastOriginMailReplyMessageId?: string;
    lastOriginMailReplyThreadId?: string;
    origin?: {
      type?: string;
      articleId?: string;
      articleTitle?: string;
      articleSlug?: string;
      articleCategory?: string;
      articleUrl?: string;
      threadId?: string;
      accountId?: string;
      accountEmail?: string;
      threadSubject?: string;
    };
    lastKnowledgeDraft?: {
      articleId?: string;
      articleTitle?: string;
      articleSlug?: string;
      articleCategory?: string;
      articleStatus?: string;
      createdAt?: string;
    };
  } | null;
  aiSummary: string | null;
  linkedConversationId: string | null;
  linkedWorkOrderId: string | null;
  comments: Array<{
    id: string;
    body: string;
    isInternal: boolean;
    createdAt: string;
  }>;
  createdAt: string;
};

type DeskTimelinePayload = {
  linkedConversation: {
    id: string;
    visitorName: string | null;
    visitorEmail: string | null;
    status: string;
    updatedAt: string;
    messages: Array<{ id: string }>;
  } | null;
  linkedWorkOrder: {
    id: string;
    workOrderNo: string;
    status: string;
    assignedTo: string | null;
    scheduledFor: string | null;
    updatedAt: string;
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

type DeskAnalytics = {
  total: number;
  open: number;
  inProgress: number;
  waiting: number;
  resolved: number;
  breached: number;
  awaitingCsat: number;
  averageCsat: number;
  byInbox: Array<{
    inbox: string;
    count: number;
  }>;
  byChannel: Array<{
    channel: string;
    count: number;
  }>;
  byLastCustomerUpdateMode: Array<{
    mode: string;
    count: number;
  }>;
  originMix: Array<{
    label: string;
    count: number;
  }>;
  ownership: {
    unassignedOpen: number;
    firstResponsePending: number;
    staleActive: number;
    customerWaiting: number;
  };
  closure: {
    readyToResolve: number;
    blockedFromResolve: number;
    resolvedWithoutCsat: number;
    customerFollowUpCoverage: number;
  };
  routing: {
    autoRouted: number;
    byContext: Array<{
      context: string;
      count: number;
    }>;
    policy: {
      rules: DeskRoutingPolicyRule[];
      settings: DeskRoutingPolicySettings;
    };
  };
  automation: {
    policy: DeskAutomationPolicy;
    latestRunAt: string | null;
    latestRunSummary: {
      assignmentSucceeded: number;
      assignmentTotal: number;
      followUpSucceeded: number;
      followUpTotal: number;
    } | null;
  };
};

type DeskRoutingPolicySettings = {
  autoApplyOnManualCreate: boolean;
  autoApplyOnMailEscalation: boolean;
  autoApplyOnLiveChatEscalation: boolean;
  autoApplyOnPublicEscalation: boolean;
};

type DeskExportResponse = {
  format: "json" | "csv";
  generatedAt: string;
  data: string | Record<string, unknown>;
};

type DeskReplyDraft = {
  ticketId: string;
  mode: "SUMMARY" | "DETAIL" | "PORTAL";
  confidence: "HIGH" | "MEDIUM" | "LOW";
  suggestedArticle: {
    id: string;
    title: string;
    slug: string;
    category: string;
    visibility: string;
    tenantSlug?: string | null;
  } | null;
  reply: string;
};

type DeskKnowledgeDraftResponse = {
  ticketId: string;
  article: {
    id: string;
    title: string;
    slug: string;
    category: string;
    status: string;
    visibility: string;
  };
  basedOnArticle: {
    id: string;
    title: string;
    slug: string;
  } | null;
};

type DeskOriginMailReplyResult = {
  ticketId: string;
  threadId: string;
  messageId: string;
  mode: "MAIL_DRAFT" | "MAIL_THREAD";
  sendStatus: "DRAFT" | "SENT";
  recipient: string;
  accountEmail: string;
};

type DeskCustomerUpdateChannel = "AUTO" | "EMAIL" | "LIVE_CHAT" | "ORIGIN_MAIL_DRAFT" | "ORIGIN_MAIL_SEND";

type DeskCustomerUpdateResult = {
  sent: boolean;
  mode: "EMAIL" | "PREVIEW" | "LIVE_CHAT" | "MAIL_DRAFT" | "MAIL_THREAD";
  recipient: string;
};

type DeskAutomationAction = {
  id: string;
  title: string;
  description: string;
  action:
    | "SUMMARY_DRAFT"
    | "DETAIL_DRAFT"
    | "ORIGIN_REPLY"
    | "SEND_STATUS_UPDATE"
    | "COPY_FEEDBACK_LINK"
    | "COPY_STATUS_LINK"
    | "PREPARE_FIELD_DISPATCH";
  tone: "HIGH" | "MEDIUM" | "LOW";
};

type DeskRoutingRecommendation = {
  ticketId: string;
  currentInbox: string;
  currentPriority: string;
  inbox: string;
  priority: "LOW" | "MEDIUM" | "HIGH" | "URGENT";
  assignedToHint: string;
  assigneePool: string[];
  maxOpenTicketsPerAssignee?: number;
  recommendedAssignee?: string | null;
  recommendedAssigneePool?: string[];
  recommendedAssigneeLoadCap?: number | null;
  tags: string[];
  reasons: string[];
  slaPolicy?: string;
};

type DeskMacroKey =
  | "FIRST_RESPONSE"
  | "REQUEST_LOGS"
  | "BILLING_ESCALATION"
  | "RESOLVE_WITH_GUIDE"
  | "FIELD_VISIT_READY"
  | "CLOSE_AFTER_CONFIRMATION";

type DeskMacroDefinition = {
  key: DeskMacroKey;
  title: string;
  description: string;
};

type DeskMacroResult = {
  ticketId: string;
  macro: DeskMacroKey;
  status: string;
  inbox: string;
  priority: string;
  commentCreated: boolean;
  commentBody: string | null;
  article: {
    id: string;
    title: string;
    slug: string;
    visibility: string;
  } | null;
};

type DeskRoutingPolicyRule = {
  id: string;
  title: string;
  matchAny: string[];
  inbox: string;
  priority: "LOW" | "MEDIUM" | "HIGH" | "URGENT";
  assignedToHint?: string;
  assigneePool: string[];
  maxOpenTicketsPerAssignee?: number;
  slaPolicy?: string;
  tags: string[];
};

type DeskSlaQueueItem = {
  id: string;
  title: string;
  status: string;
  priority: string;
  inbox: string;
  assignedTo: string | null;
  requesterEmail: string;
  slaDueAt: string | null;
  firstResponseAt: string | null;
  state: string;
  minutesToBreach: number | null;
  recommendedAction: string;
};

type DeskAssignmentQueueItem = {
  id: string;
  title: string;
  status: string;
  priority: string;
  inbox: string;
  assignedTo: string | null;
  firstResponseAt: string | null;
  slaDueAt: string | null;
  recommendedInbox: string;
  recommendedPriority: "LOW" | "MEDIUM" | "HIGH" | "URGENT";
  recommendedAssignee: string | null;
  recommendedAssigneePool: string[];
  recommendedAssigneeLoadCap: number | null;
  recommendedAssigneeLoad: number | null;
  recommendedSlaPolicy: string | null;
  reasons: string[];
  state: "UNASSIGNED" | "REASSIGN_RECOMMENDED";
  isSelectable: boolean;
};

type DeskAssignmentQueueResponse = {
  items: DeskAssignmentQueueItem[];
  summary: {
    total: number;
    unassigned: number;
    reassignmentRecommended: number;
    selectable: number;
  };
};

type DeskAssignmentBatchResult = {
  total: number;
  succeeded: number;
  failed: number;
  results: Array<{
    ticketId: string;
    assignedTo?: string | null;
    inbox?: string;
    priority?: string;
    state?: string;
    error?: string;
  }>;
};

type DeskAutomationSweepResult = {
  assignment: DeskAssignmentBatchResult;
  followUp: DeskFollowUpBatchResult;
  summary: {
    totalActions: number;
    succeeded: number;
    failed: number;
  };
};

type DeskAutomationSweepPreview = {
  assignment: DeskAssignmentQueueResponse;
  followUp: DeskFollowUpQueueResponse;
  summary: {
    totalActions: number;
    assignmentSelectable: number;
    followUpSelectable: number;
  };
};

type DeskAutomationSweepHistoryItem = {
  id: string;
  createdAt: string;
  assignment: {
    total: number;
    succeeded: number;
    failed: number;
    state: string;
    forceReassign: boolean;
  };
  followUp: {
    total: number;
    succeeded: number;
    failed: number;
    state: string;
    execute: boolean;
  };
  input: DeskAutomationPolicy;
};

type DeskAutomationPolicy = {
  status: "ACTIVE" | "PAUSED";
  assignmentState: "UNASSIGNED" | "REASSIGN_RECOMMENDED";
  assignmentLimit: number;
  forceReassign: boolean;
  followUpState: "ACTIONABLE" | "PREPARED" | "EXECUTED";
  followUpType?: DeskFollowUpQueueItem["type"];
  followUpChannel?: DeskFollowUpQueueItem["recommendedChannel"];
  followUpAssigned: "ALL" | "ASSIGNED" | "UNASSIGNED";
  followUpLimit: number;
  claimIfUnassigned: boolean;
  executeFollowUps: boolean;
  updatedAt?: string;
  updatedBy?: string;
  lastPromotedFromHistoryId?: string;
};

type DeskAutomationPolicyHistoryItem = {
  id: string;
  createdAt: string;
  actorId: string | null;
  source: "PROMOTED_HISTORY" | "MANUAL_UPDATE" | "UNKNOWN";
  policy: DeskAutomationPolicy;
  changes: string[];
};

type DeskAutomationPolicyHistoryPreview = {
  historyId: string;
  policy: DeskAutomationPolicy;
  preview: DeskAutomationSweepPreview;
};

type DeskFollowUpQueueItem = {
  id: string;
  title: string;
  status: string;
  priority: string;
  inbox: string;
  assignedTo: string | null;
  requesterEmail: string;
  linkedConversationId: string | null;
  lastCustomerUpdateMode: string | null;
  lastPreparedFollowUpAt: string | null;
  lastExecutedFollowUpAt: string | null;
  lastCustomerTouchAt: string | null;
  type: "FIRST_RESPONSE_PENDING" | "CUSTOMER_WAITING" | "STALE_ACTIVE" | "RESOLVED_WITHOUT_CSAT" | "MISSING_CUSTOMER_FOLLOW_UP";
  followUpState: "ACTIONABLE" | "PREPARED" | "EXECUTED";
  isSelectable: boolean;
  reason: string;
  reasons: string[];
  recommendedAction: string;
  recommendedChannel: "EMAIL" | "LIVE_CHAT" | "ORIGIN_MAIL_SEND";
};

type DeskPreparedFollowUpAction = {
  ticketId: string;
  assignedTo: string | null;
  recommendedAction: string;
  recommendedChannel: "EMAIL" | "LIVE_CHAT" | "ORIGIN_MAIL_SEND";
  reasons: string[];
  body: string;
  statusUrl: string | null;
  feedbackUrl: string | null;
};

type DeskExecutedFollowUpAction = {
  ticketId: string;
  recommendedAction: string;
  recommendedChannel: "EMAIL" | "LIVE_CHAT" | "ORIGIN_MAIL_SEND";
  reasons: string[];
  body: string;
  sent: boolean;
  mode: "EMAIL" | "PREVIEW" | "LIVE_CHAT" | "MAIL_DRAFT" | "MAIL_THREAD";
  recipient: string;
};

type DeskFollowUpBatchResult = {
  total: number;
  succeeded: number;
  failed: number;
  results: Array<{
    ticketId: string;
    mode?: string;
    recipient?: string;
    error?: string;
  }>;
};

type DeskFollowUpQueueResponse = {
  items: DeskFollowUpQueueItem[];
  summary: {
    total: number;
    actionable: number;
    selectedEligible: number;
    prepared: number;
    executed: number;
    byType: Record<DeskFollowUpQueueItem["type"], number>;
  };
};

type DeskTicketReadinessLevel = {
  ready: boolean;
  blockers: string[];
  warnings: string[];
};

type DeskTicketReadiness = {
  ticketId: string;
  status: string;
  summary: {
    assignedTo: string | null;
    firstResponseAt: string | null;
    hasCustomerFollowUp: boolean;
    customerWaiting: boolean;
    linkedConversationStatus: string | null;
    linkedWorkOrderId: string | null;
    lastCustomerReplyAt: string | null;
    lastCustomerTouchAt: string | null;
  };
  inProgress: DeskTicketReadinessLevel;
  resolved: DeskTicketReadinessLevel;
  closed: DeskTicketReadinessLevel;
};

const deskHero = "/assets/generated/Omnichannel_customer_support_command_center_with_t_5fba297706.jpeg";
const statusOptions = ["OPEN", "IN_PROGRESS", "WAITING", "RESOLVED", "CLOSED"] as const;
const priorityOptions = ["LOW", "MEDIUM", "HIGH", "URGENT"] as const;
const channelOptions = ["ALL", "WEB", "EMAIL", "CHAT", "WHATSAPP", "PHONE", "SOCIAL"] as const;
const followUpTypeOptions = [
  "ALL",
  "FIRST_RESPONSE_PENDING",
  "CUSTOMER_WAITING",
  "STALE_ACTIVE",
  "RESOLVED_WITHOUT_CSAT",
  "MISSING_CUSTOMER_FOLLOW_UP"
] as const;
const followUpStateOptions = ["ALL", "ACTIONABLE", "PREPARED", "EXECUTED"] as const;
const followUpAssignedOptions = ["ALL", "ASSIGNED", "UNASSIGNED"] as const;
const assignmentStateOptions = ["ALL", "UNASSIGNED", "REASSIGN_RECOMMENDED"] as const;
const defaultRoutingPolicySettings: DeskRoutingPolicySettings = {
  autoApplyOnManualCreate: false,
  autoApplyOnMailEscalation: true,
  autoApplyOnLiveChatEscalation: true,
  autoApplyOnPublicEscalation: true
};
const deskMacroDefinitions: DeskMacroDefinition[] = [
  {
    key: "FIRST_RESPONSE",
    title: "First response",
    description: "Send a quick guided first reply and move the ticket into an active waiting state."
  },
  {
    key: "REQUEST_LOGS",
    title: "Request details",
    description: "Ask for screenshots, timestamps, and exact reproduction details in one step."
  },
  {
    key: "BILLING_ESCALATION",
    title: "Billing escalation",
    description: "Route the ticket to Billing with stronger priority and an internal escalation note."
  },
  {
    key: "RESOLVE_WITH_GUIDE",
    title: "Resolve with guide",
    description: "Send the best public help article and mark the case as resolved."
  },
  {
    key: "FIELD_VISIT_READY",
    title: "Prepare field handoff",
    description: "Mark the ticket ready for onsite dispatch and add the internal handoff note."
  },
  {
    key: "CLOSE_AFTER_CONFIRMATION",
    title: "Close politely",
    description: "Send the closing note and move the ticket to closed with a reopen path."
  }
];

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

function getSupportFeedbackUrl(ticketId: string) {
  return `/support/feedback/${ticketId}`;
}

function getAbsoluteSupportUrl(path: string) {
  if (typeof window === "undefined") {
    return path;
  }

  return `${window.location.origin}${path}`;
}

function formatDeskUpdateModeLabel(mode: string) {
  if (mode === "EMAIL") return "Email";
  if (mode === "PREVIEW") return "Preview only";
  if (mode === "LIVE_CHAT") return "Linked live chat";
  if (mode === "MAIL_DRAFT") return "Origin mail draft";
  if (mode === "MAIL_THREAD") return "Origin mail send";
  return "No customer update yet";
}

function formatDeskRecommendedChannel(channel: DeskFollowUpQueueItem["recommendedChannel"]) {
  if (channel === "LIVE_CHAT") return "Linked live chat";
  if (channel === "ORIGIN_MAIL_SEND") return "Origin mail thread";
  return "Email";
}

function mapFollowUpChannelToDeliveryChannel(
  channel: DeskFollowUpQueueItem["recommendedChannel"]
): DeskCustomerUpdateChannel {
  if (channel === "LIVE_CHAT") return "LIVE_CHAT";
  if (channel === "ORIGIN_MAIL_SEND") return "ORIGIN_MAIL_SEND";
  return "EMAIL";
}

function formatFollowUpTypeLabel(type: DeskFollowUpQueueItem["type"] | "ALL") {
  if (type === "FIRST_RESPONSE_PENDING") return "First response";
  if (type === "CUSTOMER_WAITING") return "Customer waiting";
  if (type === "STALE_ACTIVE") return "Stale active";
  if (type === "RESOLVED_WITHOUT_CSAT") return "Resolved without CSAT";
  if (type === "MISSING_CUSTOMER_FOLLOW_UP") return "Missing follow-up";
  return "All follow-up types";
}

function formatFollowUpStateLabel(state: DeskFollowUpQueueItem["followUpState"] | "ALL") {
  if (state === "ACTIONABLE") return "Actionable";
  if (state === "PREPARED") return "Prepared";
  if (state === "EXECUTED") return "Executed";
  return "All queue states";
}

function formatAssignmentStateLabel(state: DeskAssignmentQueueItem["state"] | "ALL") {
  if (state === "UNASSIGNED") return "Unassigned";
  if (state === "REASSIGN_RECOMMENDED") return "Reassign recommended";
  return "All assignment states";
}

function formatDeskRoutingContextLabel(context: string) {
  if (context === "MAIL") return "Mail escalation";
  if (context === "LIVE_CHAT") return "Live chat escalation";
  if (context === "PUBLIC_LIVE_CHAT") return "Public live chat escalation";
  if (context === "MANUAL") return "Manual desk intake";
  if (context === "SYSTEM") return "System ticket";
  return context;
}

function toggleFollowUpSelection(current: string[], id: string) {
  return current.includes(id) ? current.filter((item) => item !== id) : [...current, id];
}

function getSupportTicketUrl(ticketToken: string) {
  return `/support/ticket/${ticketToken}`;
}

function formatDeskTimelineEntry(entry: DeskTimelinePayload["timeline"][number]) {
  if (entry.title === "desk.ticket.kb_share") {
    try {
      const payload = JSON.parse(entry.description) as {
        articleTitle?: string;
        articleSlug?: string;
        audience?: "CUSTOMER" | "INTERNAL";
      };

      return {
        ...entry,
        title: payload.audience === "INTERNAL" ? "Internal KB note prepared" : "Customer KB follow-up prepared",
        description: payload.articleTitle
          ? `${payload.articleTitle}${payload.articleSlug ? ` | ${getPublicArticleUrl(payload.articleSlug)}` : ""}`
          : entry.description
      };
    } catch {
      return entry;
    }
  }

  if (entry.title === "desk.ticket.send_update") {
    try {
      const payload = JSON.parse(entry.description) as {
        mode?: "EMAIL" | "PREVIEW" | "LIVE_CHAT" | "MAIL_DRAFT" | "MAIL_THREAD";
        requesterEmail?: string;
        includeFeedbackLink?: boolean;
        accountEmail?: string;
      };

      const title =
        payload.mode === "PREVIEW"
          ? "Customer update prepared"
          : payload.mode === "LIVE_CHAT"
            ? "Customer update sent through live chat"
            : payload.mode === "MAIL_DRAFT"
              ? "Origin mail reply drafted"
              : payload.mode === "MAIL_THREAD"
                ? "Origin mail reply sent"
                : "Customer update emailed";
      const destination =
        payload.mode === "MAIL_DRAFT" || payload.mode === "MAIL_THREAD"
          ? payload.accountEmail ?? payload.requesterEmail
          : payload.requesterEmail;

      return {
        ...entry,
        title,
        description: destination
          ? `${destination}${payload.includeFeedbackLink ? " | includes feedback link" : ""}`
          : entry.description
      };
    } catch {
      return entry;
    }
  }

  return entry;
}

function extractDeskShareSummary(entry: DeskTimelinePayload["timeline"][number]) {
  if (entry.title !== "desk.ticket.kb_share") {
    return null;
  }

  try {
    const payload = JSON.parse(entry.description) as {
      articleTitle?: string;
      articleSlug?: string;
      audience?: "CUSTOMER" | "INTERNAL";
    };

    return {
      title: payload.articleTitle ?? "Knowledge article",
      slug: payload.articleSlug ?? "",
      audience: payload.audience ?? "CUSTOMER",
      createdAt: entry.createdAt
    };
  } catch {
    return null;
  }
}

export default function WorkspaceDeskPage() {
  const [tickets, setTickets] = useState<DeskTicket[]>([]);
  const [analytics, setAnalytics] = useState<DeskAnalytics | null>(null);
  const [ticketMessage, setTicketMessage] = useState<string | null>(null);
  const [commentMessage, setCommentMessage] = useState<string | null>(null);
  const [updateMessage, setUpdateMessage] = useState<string | null>(null);
  const [dispatchMessage, setDispatchMessage] = useState<string | null>(null);
  const [deliveryMessage, setDeliveryMessage] = useState<string | null>(null);
  const [linkedResolutionMessage, setLinkedResolutionMessage] = useState<string | null>(null);
  const [macroMessage, setMacroMessage] = useState<string | null>(null);
  const [routingPolicy, setRoutingPolicy] = useState<DeskRoutingPolicyRule[]>([]);
  const [routingPolicySettings, setRoutingPolicySettings] = useState<DeskRoutingPolicySettings>(defaultRoutingPolicySettings);
  const [automationPolicy, setAutomationPolicy] = useState<DeskAutomationPolicy | null>(null);
  const [automationPolicyHistory, setAutomationPolicyHistory] = useState<DeskAutomationPolicyHistoryItem[]>([]);
  const [savedPolicyPreview, setSavedPolicyPreview] = useState<DeskAutomationSweepPreview | null>(null);
  const [selectedPolicyHistoryPreview, setSelectedPolicyHistoryPreview] = useState<DeskAutomationPolicyHistoryPreview | null>(null);
  const [slaQueue, setSlaQueue] = useState<DeskSlaQueueItem[]>([]);
  const [assignmentQueue, setAssignmentQueue] = useState<DeskAssignmentQueueItem[]>([]);
  const [followUpQueue, setFollowUpQueue] = useState<DeskFollowUpQueueItem[]>([]);
  const [readiness, setReadiness] = useState<DeskTicketReadiness | null>(null);
  const [routingPolicyMessage, setRoutingPolicyMessage] = useState<string | null>(null);
  const [automationPolicyMessage, setAutomationPolicyMessage] = useState<string | null>(null);
  const [timeline, setTimeline] = useState<DeskTimelinePayload | null>(null);
  const [commentDraft, setCommentDraft] = useState("");
  const [commentInternal, setCommentInternal] = useState(false);
  const [linkedResolutionNote, setLinkedResolutionNote] = useState("");
  const [kbQuery, setKbQuery] = useState("");
  const [kbArticles, setKbArticles] = useState<KnowledgeArticle[]>([]);
  const [kbMessage, setKbMessage] = useState<string | null>(null);
  const [replyDraft, setReplyDraft] = useState<DeskReplyDraft | null>(null);
  const [draftedKnowledgeArticle, setDraftedKnowledgeArticle] = useState<DeskKnowledgeDraftResponse["article"] | null>(null);
  const [routingRecommendation, setRoutingRecommendation] = useState<DeskRoutingRecommendation | null>(null);
  const [automationSweepPreview, setAutomationSweepPreview] = useState<DeskAutomationSweepPreview | null>(null);
  const [automationSweepHistory, setAutomationSweepHistory] = useState<DeskAutomationSweepHistoryItem[]>([]);
  const [activeTicketId, setActiveTicketId] = useState<string>("");
  const [deliveryChannel, setDeliveryChannel] = useState<DeskCustomerUpdateChannel>("AUTO");
  const [statusFilter, setStatusFilter] = useState("");
  const [inboxFilter, setInboxFilter] = useState("");
  const [channelFilter, setChannelFilter] = useState("ALL");
  const [followUpTypeFilter, setFollowUpTypeFilter] = useState<(typeof followUpTypeOptions)[number]>("ALL");
  const [followUpChannelFilter, setFollowUpChannelFilter] = useState<"ALL" | DeskFollowUpQueueItem["recommendedChannel"]>("ALL");
  const [followUpStateFilter, setFollowUpStateFilter] = useState<(typeof followUpStateOptions)[number]>("ALL");
  const [followUpAssignedFilter, setFollowUpAssignedFilter] = useState<(typeof followUpAssignedOptions)[number]>("ALL");
  const [assignmentStateFilter, setAssignmentStateFilter] = useState<(typeof assignmentStateOptions)[number]>("ALL");
  const [selectedAssignmentIds, setSelectedAssignmentIds] = useState<string[]>([]);
  const [assignmentSummary, setAssignmentSummary] = useState<DeskAssignmentQueueResponse["summary"] | null>(null);
  const [selectedFollowUpIds, setSelectedFollowUpIds] = useState<string[]>([]);
  const [followUpSummary, setFollowUpSummary] = useState<DeskFollowUpQueueResponse["summary"] | null>(null);
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const activeTicket = useMemo(
    () => tickets.find((ticket) => ticket.id === activeTicketId) ?? tickets[0] ?? null,
    [activeTicketId, tickets]
  );
  const helpOriginSlug = activeTicket?.automationState?.origin?.articleSlug ?? null;
  const latestKnowledgeDraft = draftedKnowledgeArticle
    ? {
        articleId: draftedKnowledgeArticle.id,
        articleTitle: draftedKnowledgeArticle.title,
        articleSlug: draftedKnowledgeArticle.slug,
        articleCategory: draftedKnowledgeArticle.category,
        articleStatus: draftedKnowledgeArticle.status
      }
    : activeTicket?.automationState?.lastKnowledgeDraft ?? null;
  const latestSharedArticle = useMemo(() => {
    const entries = timeline?.timeline ?? [];
    for (let index = entries.length - 1; index >= 0; index -= 1) {
      const share = extractDeskShareSummary(entries[index]);
      if (share) {
        return share;
      }
    }

    return null;
  }, [timeline]);
  const automationActions = useMemo<DeskAutomationAction[]>(() => {
    if (!activeTicket) {
      return [];
    }

    const actions: DeskAutomationAction[] = [];
    const normalizedContext = `${activeTicket.title} ${activeTicket.description}`.toLowerCase();
    const statusPathOpen =
      activeTicket.status === "OPEN" || activeTicket.status === "IN_PROGRESS" || activeTicket.status === "WAITING";

    if (!activeTicket.firstResponseAt && statusPathOpen) {
      actions.push({
        id: "first-response",
        title: "Send a first response",
        description: "Generate a quick ATMA-backed first reply so the SLA clock moves from intake to active handling.",
        action: "SUMMARY_DRAFT",
        tone: "HIGH"
      });
    }

    if (activeTicket.automationState?.origin?.articleSlug) {
      actions.push({
        id: "origin-follow-up",
        title: "Follow up with the viewed help guide",
        description: "Reuse the public help article that led to this ticket before escalating further.",
        action: "ORIGIN_REPLY",
        tone: "HIGH"
      });
    }

    if (!activeTicket.automationState?.lastCustomerUpdateSentAt && activeTicket.publicToken) {
      actions.push({
        id: "status-update",
        title: "Send a customer status update",
        description: "Push the public status link and latest context back to the requester so the ticket does not go dark.",
        action: "SEND_STATUS_UPDATE",
        tone: "MEDIUM"
      });
    }

    if ((activeTicket.status === "RESOLVED" || activeTicket.status === "CLOSED") && !activeTicket.csatScore) {
      actions.push({
        id: "request-csat",
        title: "Request CSAT feedback",
        description: "Copy the customer feedback page and close the loop while the resolution is still fresh.",
        action: "COPY_FEEDBACK_LINK",
        tone: "MEDIUM"
      });
    }

    if (activeTicket.publicToken) {
      actions.push({
        id: "copy-status",
        title: "Share the status portal",
        description: "Copy the public support portal link for proactive updates on WhatsApp, email, or live chat.",
        action: "COPY_STATUS_LINK",
        tone: "LOW"
      });
    }

    if (
      !activeTicket.linkedWorkOrderId &&
      (activeTicket.priority === "HIGH" || activeTicket.priority === "URGENT") &&
      /\b(site|visit|onsite|hardware|device|install|installation|repair|technician|field)\b/.test(normalizedContext)
    ) {
      actions.push({
        id: "dispatch-field",
        title: "Prepare field dispatch",
        description: "This issue reads like an onsite or technician task. Fill the dispatch form with location and schedule next.",
        action: "PREPARE_FIELD_DISPATCH",
        tone: "HIGH"
      });
    }

    if (!actions.some((item) => item.action === "DETAIL_DRAFT") && statusPathOpen) {
      actions.push({
        id: "detailed-reply",
        title: "Draft a deeper reply",
        description: "Build a fuller troubleshooting response with knowledge content and next-step guidance.",
        action: "DETAIL_DRAFT",
        tone: "LOW"
      });
    }

    return actions;
  }, [activeTicket]);

  async function loadDesk(nextTicketId?: string) {
    const token = getAuthToken();

    if (!token) {
      setError("Sign in first to open StepUp Desk.");
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const params = new URLSearchParams();
      if (statusFilter) params.set("status", statusFilter);
      if (inboxFilter) params.set("inbox", inboxFilter);
      if (channelFilter && channelFilter !== "ALL") params.set("channel", channelFilter);
      if (query.trim()) params.set("q", query.trim());
      const querySuffix = params.toString() ? `?${params.toString()}` : "";
      const followUpParams = new URLSearchParams();
      if (followUpTypeFilter !== "ALL") followUpParams.set("type", followUpTypeFilter);
      if (followUpChannelFilter !== "ALL") followUpParams.set("channel", followUpChannelFilter);
      if (followUpStateFilter !== "ALL") followUpParams.set("state", followUpStateFilter);
      if (followUpAssignedFilter !== "ALL") followUpParams.set("assigned", followUpAssignedFilter);
      const followUpQuerySuffix = followUpParams.toString() ? `?${followUpParams.toString()}` : "";
      const assignmentParams = new URLSearchParams();
      if (assignmentStateFilter !== "ALL") assignmentParams.set("state", assignmentStateFilter);
      const assignmentQuerySuffix = assignmentParams.toString() ? `?${assignmentParams.toString()}` : "";
      const sweepPreviewParams = new URLSearchParams();
      sweepPreviewParams.set("assignmentState", assignmentStateFilter === "ALL" ? "UNASSIGNED" : assignmentStateFilter);
      sweepPreviewParams.set("assignmentLimit", String(Math.min(assignmentQueue.length || 5, 5)));
      sweepPreviewParams.set("followUpState", followUpStateFilter);
      if (followUpTypeFilter !== "ALL") sweepPreviewParams.set("followUpType", followUpTypeFilter);
      if (followUpChannelFilter !== "ALL") sweepPreviewParams.set("followUpChannel", followUpChannelFilter);
      sweepPreviewParams.set("followUpAssigned", followUpAssignedFilter);
      sweepPreviewParams.set("followUpLimit", String(Math.min(followUpQueue.length || 5, 5)));

      const [ticketResult, analyticsResult, slaQueueResult, assignmentQueueResult, followUpQueueResult, sweepPreviewResult, savedPolicyPreviewResult, sweepHistoryResult] = await Promise.all([
        authorizedRequest<DeskTicket[]>(`/api/v1/desk/tickets${querySuffix}`, token),
        authorizedRequest<DeskAnalytics>("/api/v1/desk/analytics", token),
        authorizedRequest<DeskSlaQueueItem[]>("/api/v1/desk/sla-queue", token),
        authorizedRequest<DeskAssignmentQueueResponse>(`/api/v1/desk/assignment-queue${assignmentQuerySuffix}`, token),
        authorizedRequest<DeskFollowUpQueueResponse>(`/api/v1/desk/follow-up-queue${followUpQuerySuffix}`, token),
        authorizedRequest<DeskAutomationSweepPreview>(`/api/v1/desk/automation-sweep/preview?${sweepPreviewParams.toString()}`, token),
        authorizedRequest<DeskAutomationSweepPreview>("/api/v1/desk/automation-sweep/preview-policy", token),
        authorizedRequest<DeskAutomationSweepHistoryItem[]>("/api/v1/desk/automation-sweep/history", token)
      ]);

      setTickets(ticketResult);
      setAnalytics(analyticsResult);
      setSlaQueue(slaQueueResult);
      setAssignmentQueue(assignmentQueueResult.items);
      setAssignmentSummary(assignmentQueueResult.summary);
      setFollowUpQueue(followUpQueueResult.items);
      setFollowUpSummary(followUpQueueResult.summary);
      setAutomationSweepPreview(sweepPreviewResult);
      setSavedPolicyPreview(savedPolicyPreviewResult);
      setAutomationSweepHistory(sweepHistoryResult);
      const selected = nextTicketId || activeTicketId;
      setActiveTicketId(ticketResult.some((ticket) => ticket.id === selected) ? selected : ticketResult[0]?.id ?? "");
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Unable to load desk.");
    } finally {
      setLoading(false);
    }
  }

  async function loadRoutingPolicy() {
    const token = getAuthToken();
    if (!token) {
      setRoutingPolicy([]);
      setRoutingPolicySettings(defaultRoutingPolicySettings);
      setAutomationPolicy(null);
      setAutomationPolicyHistory([]);
      return;
    }

    try {
      const [routingResult, automationResult, automationHistoryResult] = await Promise.all([
        authorizedRequest<{ rules: DeskRoutingPolicyRule[]; settings: DeskRoutingPolicySettings }>("/api/v1/desk/routing-policy", token),
        authorizedRequest<{ policy: DeskAutomationPolicy }>("/api/v1/desk/automation-policy", token),
        authorizedRequest<DeskAutomationPolicyHistoryItem[]>("/api/v1/desk/automation-policy/history", token)
      ]);
      setRoutingPolicy(routingResult.rules);
      setRoutingPolicySettings(routingResult.settings);
      setAutomationPolicy(automationResult.policy);
      setAutomationPolicyHistory(automationHistoryResult);
    } catch {
      setRoutingPolicy([]);
      setRoutingPolicySettings(defaultRoutingPolicySettings);
      setAutomationPolicy(null);
      setAutomationPolicyHistory([]);
    }
  }

  useEffect(() => {
    void loadDesk();
    void loadRoutingPolicy();
  }, []);

  useEffect(() => {
    const token = getAuthToken();

    if (!token || !activeTicket?.id) {
      setTimeline(null);
      setReadiness(null);
      return;
    }

    void Promise.all([
      authorizedRequest<DeskTimelinePayload>(`/api/v1/desk/tickets/${activeTicket.id}/timeline`, token),
      authorizedRequest<DeskTicketReadiness>(`/api/v1/desk/tickets/${activeTicket.id}/readiness`, token)
    ])
      .then(([timelineResult, readinessResult]) => {
        setTimeline(timelineResult);
        setReadiness(readinessResult);
      })
      .catch(() => {
        setTimeline(null);
        setReadiness(null);
      });
  }, [activeTicket?.id]);

  useEffect(() => {
    const token = getAuthToken();

    if (!token || !activeTicket) {
      setKbArticles([]);
      setKbQuery("");
      setReplyDraft(null);
      setDraftedKnowledgeArticle(null);
      setRoutingRecommendation(null);
      return;
    }

    const suggestedQuery = [
      activeTicket.title,
      activeTicket.channel,
      activeTicket.inbox,
      activeTicket.kbSuggestions?.[0] ?? ""
    ]
      .filter(Boolean)
      .join(" ")
      .slice(0, 140);

    setKbQuery((current) => current || suggestedQuery);

    void authorizedRequest<KnowledgeResponse>(
      `/api/v1/knowledge-base/articles?q=${encodeURIComponent(suggestedQuery)}&status=PUBLISHED`,
      token
    )
      .then((result) => setKbArticles(result.items.slice(0, 5)))
      .catch(() => setKbArticles([]));

    void authorizedRequest<DeskReplyDraft>(`/api/v1/desk/tickets/${activeTicket.id}/reply-draft?mode=SUMMARY`, token)
      .then((result) => setReplyDraft(result))
      .catch(() => setReplyDraft(null));

    void authorizedRequest<DeskRoutingRecommendation>(
      `/api/v1/desk/tickets/${activeTicket.id}/routing-recommendation`,
      token
    )
      .then((result) => setRoutingRecommendation(result))
      .catch(() => setRoutingRecommendation(null));
  }, [activeTicket?.id]);

  useEffect(() => {
    if (!activeTicket) {
      setDeliveryChannel("AUTO");
      return;
    }

    if (activeTicket.linkedConversationId) {
      setDeliveryChannel("LIVE_CHAT");
      return;
    }

    if (activeTicket.automationState?.origin?.type === "MAIL_THREAD") {
      setDeliveryChannel("ORIGIN_MAIL_SEND");
      return;
    }

    setDeliveryChannel("EMAIL");
  }, [activeTicket]);

  useEffect(() => {
    setSelectedAssignmentIds((current) =>
      current.filter((id) => assignmentQueue.some((item) => item.id === id && item.isSelectable))
    );
  }, [assignmentQueue]);

  useEffect(() => {
    setSelectedFollowUpIds((current) =>
      current.filter((id) => followUpQueue.some((item) => item.id === id && item.isSelectable))
    );
  }, [followUpQueue]);

  async function handleCreateTicket(formData: FormData) {
    const token = getAuthToken();

    if (!token) {
      setTicketMessage("Sign in again to create tickets.");
      return;
    }

    setTicketMessage("Creating ticket...");

    try {
      await authorizedRequest("/api/v1/desk/tickets", token, {
        method: "POST",
        body: JSON.stringify({
          title: String(formData.get("title") ?? "").trim(),
          description: String(formData.get("description") ?? "").trim(),
          channel: String(formData.get("channel") ?? "WEB"),
          priority: String(formData.get("priority") ?? "MEDIUM"),
          requesterEmail: String(formData.get("requesterEmail") ?? "").trim(),
          requesterName: String(formData.get("requesterName") ?? "").trim() || undefined,
          inbox: String(formData.get("inbox") ?? "Support").trim(),
          sourceLabel: String(formData.get("sourceLabel") ?? "").trim() || undefined,
          slaPolicy: String(formData.get("slaPolicy") ?? "").trim() || undefined,
          tags: String(formData.get("tags") ?? "")
            .split(",")
            .map((value) => value.trim())
            .filter(Boolean)
        })
      });

      setTicketMessage("Ticket created.");
      await loadDesk();
    } catch (requestError) {
      setTicketMessage(requestError instanceof Error ? requestError.message : "Unable to create ticket.");
    }
  }

  async function handleExportDesk(format: "json" | "csv") {
    const token = getAuthToken();
    if (!token) {
      setUpdateMessage("Sign in again to export desk data.");
      return;
    }

    setUpdateMessage(`Exporting desk ${format.toUpperCase()}...`);

    try {
      const response = await authorizedRequest<DeskExportResponse>(`/api/v1/desk/export?format=${format}`, token);
      const content = format === "json" ? JSON.stringify(response.data, null, 2) : String(response.data ?? "");
      downloadFile(
        `desk-export-${new Date(response.generatedAt).toISOString().slice(0, 10)}.${format}`,
        content,
        format === "json" ? "application/json;charset=utf-8" : "text/csv;charset=utf-8"
      );
      setUpdateMessage(`Desk ${format.toUpperCase()} exported.`);
    } catch (requestError) {
      setUpdateMessage(requestError instanceof Error ? requestError.message : "Unable to export desk.");
    }
  }

  async function handleUpdateTicket(formData: FormData) {
    const token = getAuthToken();

    if (!token || !activeTicket) {
      setUpdateMessage("Choose a ticket first.");
      return;
    }

    setUpdateMessage("Updating ticket...");

    try {
      await authorizedRequest(`/api/v1/desk/tickets/${activeTicket.id}`, token, {
        method: "PUT",
        body: JSON.stringify({
          status: String(formData.get("status") ?? activeTicket.status),
          priority: String(formData.get("priority") ?? activeTicket.priority),
          assignedTo: String(formData.get("assignedTo") ?? "").trim() || undefined,
          inbox: String(formData.get("inbox") ?? activeTicket.inbox).trim(),
          sourceLabel: String(formData.get("sourceLabel") ?? activeTicket.sourceLabel ?? "").trim() || undefined,
          slaPolicy: String(formData.get("slaPolicy") ?? activeTicket.slaPolicy ?? "").trim() || undefined,
          aiSummary: String(formData.get("aiSummary") ?? activeTicket.aiSummary ?? "").trim() || undefined,
          csatScore: formData.get("csatScore") ? Number(formData.get("csatScore")) : undefined,
          csatFeedback: String(formData.get("csatFeedback") ?? "").trim() || undefined,
          resolutionNote: String(formData.get("resolutionNote") ?? "").trim() || undefined
        })
      });

      setUpdateMessage("Ticket updated.");
      await loadDesk(activeTicket.id);
    } catch (requestError) {
      setUpdateMessage(requestError instanceof Error ? requestError.message : "Unable to update ticket.");
    }
  }

  async function handleClaimTicket(ticketId: string) {
    const token = getAuthToken();

    if (!token) {
      setUpdateMessage("Sign in again to claim tickets.");
      return;
    }

    setUpdateMessage("Claiming ticket...");

    try {
      await authorizedRequest(`/api/v1/desk/tickets/${ticketId}/claim`, token, {
        method: "POST"
      });
      setUpdateMessage("Ticket claimed.");
      await loadDesk(ticketId);
    } catch (requestError) {
      setUpdateMessage(requestError instanceof Error ? requestError.message : "Unable to claim ticket.");
    }
  }

  async function handleEscalateSla(ticketId: string) {
    const token = getAuthToken();

    if (!token) {
      setUpdateMessage("Sign in again to escalate SLA.");
      return;
    }

    setUpdateMessage("Escalating ticket SLA...");

    try {
      await authorizedRequest(`/api/v1/desk/tickets/${ticketId}/escalate-sla`, token, {
        method: "POST"
      });
      setUpdateMessage("Ticket escalated.");
      await loadDesk(ticketId);
    } catch (requestError) {
      setUpdateMessage(requestError instanceof Error ? requestError.message : "Unable to escalate SLA.");
    }
  }

  async function handleApplySelectedAssignments(forceReassign: boolean) {
    const token = getAuthToken();

    if (!token) {
      setUpdateMessage("Sign in again to apply assignment actions.");
      return;
    }

    if (!selectedAssignmentIds.length) {
      setUpdateMessage("Select at least one assignment item first.");
      return;
    }

    setUpdateMessage("Applying assignment recommendations...");

    try {
      const result = await authorizedRequest<DeskAssignmentBatchResult>(
        "/api/v1/desk/assignment-actions/apply-batch",
        token,
        {
          method: "POST",
          body: JSON.stringify({
            state: assignmentStateFilter,
            limit: Math.min(selectedAssignmentIds.length, 20),
            ids: selectedAssignmentIds,
            forceReassign
          })
        }
      );

      setUpdateMessage(
        `Applied ${result.succeeded}/${result.total} assignment actions${result.failed ? `, ${result.failed} failed` : ""}.`
      );
      setSelectedAssignmentIds([]);
      await loadDesk(activeTicketId || undefined);
    } catch (requestError) {
      setUpdateMessage(
        requestError instanceof Error ? requestError.message : "Unable to apply assignment recommendations."
      );
    }
  }

  async function handleRunAutomationSweep(executeFollowUps: boolean) {
    const token = getAuthToken();

    if (!token) {
      setUpdateMessage("Sign in again to run the desk automation sweep.");
      return;
    }

    setUpdateMessage(executeFollowUps ? "Running assignment and follow-up automation..." : "Preparing assignment and follow-up automation...");

    try {
      const result = await authorizedRequest<DeskAutomationSweepResult>("/api/v1/desk/automation-sweep", token, {
        method: "POST",
        body: JSON.stringify({
          assignmentState: assignmentStateFilter === "ALL" ? "UNASSIGNED" : assignmentStateFilter,
          assignmentLimit: Math.min(assignmentQueue.filter((item) => item.isSelectable).length || 0, 5),
          forceReassign: assignmentStateFilter === "REASSIGN_RECOMMENDED",
          followUpState: followUpStateFilter,
          followUpType: followUpTypeFilter === "ALL" ? undefined : followUpTypeFilter,
          followUpChannel: followUpChannelFilter === "ALL" ? undefined : followUpChannelFilter,
          followUpAssigned: followUpAssignedFilter,
          followUpLimit: Math.min(followUpQueue.filter((item) => item.isSelectable).length || 0, 5),
          claimIfUnassigned: true,
          executeFollowUps
        })
      });

      setUpdateMessage(
        `${executeFollowUps ? "Ran" : "Prepared"} ${result.summary.succeeded}/${result.summary.totalActions} automation actions${result.summary.failed ? `, ${result.summary.failed} failed` : ""}.`
      );
      setSelectedAssignmentIds([]);
      setSelectedFollowUpIds([]);
      await loadDesk(activeTicketId || undefined);
    } catch (requestError) {
      setUpdateMessage(
        requestError instanceof Error ? requestError.message : "Unable to run desk automation sweep."
      );
    }
  }

  async function handleRunSavedAutomationPolicy() {
    const token = getAuthToken();

    if (!token) {
      setUpdateMessage("Sign in again to run the saved desk automation policy.");
      return;
    }

    setUpdateMessage("Running saved desk automation policy...");

    try {
      const result = await authorizedRequest<DeskAutomationSweepResult>("/api/v1/desk/automation-sweep/run-policy", token, {
        method: "POST"
      });

      setUpdateMessage(
        `Ran ${result.summary.succeeded}/${result.summary.totalActions} saved-policy automation actions${result.summary.failed ? `, ${result.summary.failed} failed` : ""}.`
      );
      setSelectedAssignmentIds([]);
      setSelectedFollowUpIds([]);
      await loadDesk(activeTicketId || undefined);
    } catch (requestError) {
      setUpdateMessage(
        requestError instanceof Error ? requestError.message : "Unable to run the saved desk automation policy."
      );
    }
  }

  async function handleRerunAutomationSweepHistory(historyId: string) {
    const token = getAuthToken();

    if (!token) {
      setUpdateMessage("Sign in again to rerun automation sweep history.");
      return;
    }

    setUpdateMessage("Rerunning recorded automation sweep...");

    try {
      const result = await authorizedRequest<DeskAutomationSweepResult>(
        `/api/v1/desk/automation-sweep/history/${historyId}/rerun`,
        token,
        {
          method: "POST"
        }
      );

      setUpdateMessage(
        `Reran ${result.summary.succeeded}/${result.summary.totalActions} automation actions${result.summary.failed ? `, ${result.summary.failed} failed` : ""}.`
      );
      setSelectedAssignmentIds([]);
      setSelectedFollowUpIds([]);
      await loadDesk(activeTicketId || undefined);
    } catch (requestError) {
      setUpdateMessage(
        requestError instanceof Error ? requestError.message : "Unable to rerun automation sweep history."
      );
    }
  }

  function handleExportAutomationSweepHistory(format: "json" | "csv") {
    const token = getAuthToken();

    if (!token) {
      setUpdateMessage("Sign in again to export automation sweep history.");
      return;
    }

    setUpdateMessage(`Exporting automation sweep history ${format.toUpperCase()}...`);

    void authorizedRequest<DeskExportResponse>(`/api/v1/desk/automation-sweep/history/export?format=${format}`, token)
      .then((response) => {
        downloadFile(
          `desk-automation-sweep-history-${new Date(response.generatedAt).toISOString().slice(0, 10)}.${format}`,
          typeof response.data === "string" ? response.data : JSON.stringify(response.data, null, 2),
          format === "csv" ? "text/csv;charset=utf-8" : "application/json;charset=utf-8"
        );
        setUpdateMessage(`Automation sweep history ${format.toUpperCase()} exported.`);
      })
      .catch((requestError) => {
        setUpdateMessage(
          requestError instanceof Error ? requestError.message : "Unable to export automation sweep history."
        );
      });
  }

  async function handlePrepareFollowUpQueueAction(queueItem: DeskFollowUpQueueItem) {
    const token = getAuthToken();

    if (!token) {
      setUpdateMessage("Sign in again to prepare follow-up actions.");
      return;
    }

    setUpdateMessage("Preparing follow-up action...");

    try {
      const prepared = await authorizedRequest<DeskPreparedFollowUpAction>(
        `/api/v1/desk/tickets/${queueItem.id}/follow-up-actions/prepare`,
        token,
        {
          method: "POST",
          body: JSON.stringify({
            claimIfUnassigned: true
          })
        }
      );

      setActiveTicketId(queueItem.id);
      setDeliveryChannel(mapFollowUpChannelToDeliveryChannel(prepared.recommendedChannel));
      setCommentInternal(false);
      setCommentDraft(prepared.body);
      setDeliveryMessage(
        `${prepared.recommendedAction} prepared for ${formatDeskRecommendedChannel(prepared.recommendedChannel)}.`
      );
      setUpdateMessage("Follow-up action prepared.");
      await loadDesk(queueItem.id);
    } catch (requestError) {
      setUpdateMessage(
        requestError instanceof Error ? requestError.message : "Unable to prepare follow-up action."
      );
    }
  }

  async function handleExecuteFollowUpQueueAction(queueItem: DeskFollowUpQueueItem) {
    const token = getAuthToken();

    if (!token) {
      setUpdateMessage("Sign in again to run follow-up actions.");
      return;
    }

    setUpdateMessage("Executing follow-up action...");

    try {
      const executed = await authorizedRequest<DeskExecutedFollowUpAction>(
        `/api/v1/desk/tickets/${queueItem.id}/follow-up-actions/execute`,
        token,
        {
          method: "POST",
          body: JSON.stringify({
            claimIfUnassigned: true
          })
        }
      );

      setActiveTicketId(queueItem.id);
      setDeliveryChannel(mapFollowUpChannelToDeliveryChannel(executed.recommendedChannel));
      setCommentInternal(false);
      setCommentDraft(executed.body);
      setDeliveryMessage(
        executed.mode === "PREVIEW"
          ? `${executed.recommendedAction} recorded as a preview for ${executed.recipient}.`
          : `${executed.recommendedAction} sent via ${formatDeskRecommendedChannel(executed.recommendedChannel)} for ${executed.recipient}.`
      );
      setUpdateMessage("Follow-up action executed.");
      await loadDesk(queueItem.id);
    } catch (requestError) {
      setUpdateMessage(
        requestError instanceof Error ? requestError.message : "Unable to execute follow-up action."
      );
    }
  }

  async function handleExecuteVisibleFollowUpQueue() {
    const token = getAuthToken();
    const visibleTargets = followUpQueue.filter((item) => item.isSelectable).slice(0, 5);

    if (!token) {
      setUpdateMessage("Sign in again to run follow-up batch actions.");
      return;
    }

    if (!visibleTargets.length) {
      setUpdateMessage("No actionable or prepared follow-up items are visible.");
      return;
    }

    setUpdateMessage("Executing visible follow-up queue...");

    try {
      const result = await authorizedRequest<DeskFollowUpBatchResult>(
        "/api/v1/desk/follow-up-actions/execute-batch",
        token,
        {
          method: "POST",
          body: JSON.stringify({
            claimIfUnassigned: true,
            type: followUpTypeFilter === "ALL" ? undefined : followUpTypeFilter,
            channel: followUpChannelFilter === "ALL" ? undefined : followUpChannelFilter,
            state: followUpStateFilter,
            assigned: followUpAssignedFilter,
            limit: visibleTargets.length,
            ids: visibleTargets.map((item) => item.id)
          })
        }
      );

      setUpdateMessage(
        `Executed ${result.succeeded}/${result.total} visible follow-up actions${result.failed ? `, ${result.failed} failed` : ""}.`
      );
      await loadDesk(activeTicketId || undefined);
    } catch (requestError) {
      setUpdateMessage(
        requestError instanceof Error ? requestError.message : "Unable to execute visible follow-up queue."
      );
    }
  }

  async function handleExecuteSelectedFollowUpQueue() {
    const token = getAuthToken();

    if (!token) {
      setUpdateMessage("Sign in again to run selected follow-up actions.");
      return;
    }

    if (!selectedFollowUpIds.length) {
      setUpdateMessage("Select at least one follow-up item first.");
      return;
    }

    setUpdateMessage("Executing selected follow-up actions...");

    try {
      const result = await authorizedRequest<DeskFollowUpBatchResult>(
        "/api/v1/desk/follow-up-actions/execute-batch",
        token,
        {
          method: "POST",
          body: JSON.stringify({
            claimIfUnassigned: true,
            type: followUpTypeFilter === "ALL" ? undefined : followUpTypeFilter,
            channel: followUpChannelFilter === "ALL" ? undefined : followUpChannelFilter,
            state: followUpStateFilter,
            assigned: followUpAssignedFilter,
            limit: Math.min(selectedFollowUpIds.length, 20),
            ids: selectedFollowUpIds
          })
        }
      );

      setUpdateMessage(
        `Executed ${result.succeeded}/${result.total} selected follow-up actions${result.failed ? `, ${result.failed} failed` : ""}.`
      );
      setSelectedFollowUpIds([]);
      await loadDesk(activeTicketId || undefined);
    } catch (requestError) {
      setUpdateMessage(
        requestError instanceof Error ? requestError.message : "Unable to execute selected follow-up actions."
      );
    }
  }

  async function handlePrepareSelectedFollowUpQueue() {
    const token = getAuthToken();

    if (!token) {
      setUpdateMessage("Sign in again to prepare selected follow-up actions.");
      return;
    }

    if (!selectedFollowUpIds.length) {
      setUpdateMessage("Select at least one follow-up item first.");
      return;
    }

    setUpdateMessage("Preparing selected follow-up actions...");

    try {
      const result = await authorizedRequest<DeskFollowUpBatchResult>(
        "/api/v1/desk/follow-up-actions/prepare-batch",
        token,
        {
          method: "POST",
          body: JSON.stringify({
            claimIfUnassigned: true,
            type: followUpTypeFilter === "ALL" ? undefined : followUpTypeFilter,
            channel: followUpChannelFilter === "ALL" ? undefined : followUpChannelFilter,
            state: followUpStateFilter,
            assigned: followUpAssignedFilter,
            limit: Math.min(selectedFollowUpIds.length, 20),
            ids: selectedFollowUpIds
          })
        }
      );

      setUpdateMessage(
        `Prepared ${result.succeeded}/${result.total} selected follow-up actions${result.failed ? `, ${result.failed} failed` : ""}.`
      );
      await loadDesk(activeTicketId || undefined);
    } catch (requestError) {
      setUpdateMessage(
        requestError instanceof Error ? requestError.message : "Unable to prepare selected follow-up actions."
      );
    }
  }

  function handleExportFollowUpQueue(format: "json" | "csv") {
    const token = getAuthToken();

    if (!token) {
      setUpdateMessage("Sign in again to export the follow-up queue.");
      return;
    }

    setUpdateMessage(`Exporting follow-up queue ${format.toUpperCase()}...`);
    const params = new URLSearchParams();
    params.set("format", format);
    if (followUpTypeFilter !== "ALL") params.set("type", followUpTypeFilter);
    if (followUpChannelFilter !== "ALL") params.set("channel", followUpChannelFilter);
    if (followUpStateFilter !== "ALL") params.set("state", followUpStateFilter);
    if (followUpAssignedFilter !== "ALL") params.set("assigned", followUpAssignedFilter);

    void authorizedRequest<DeskExportResponse>(`/api/v1/desk/follow-up-queue/export?${params.toString()}`, token)
      .then((response) => {
        const content = format === "json" ? JSON.stringify(response.data, null, 2) : String(response.data ?? "");
        downloadFile(
          `desk-follow-up-queue-${new Date(response.generatedAt).toISOString().slice(0, 10)}.${format}`,
          content,
          format === "json" ? "application/json;charset=utf-8" : "text/csv;charset=utf-8"
        );
        setUpdateMessage(`Follow-up queue ${format.toUpperCase()} exported.`);
      })
      .catch((requestError) => {
        setUpdateMessage(
          requestError instanceof Error ? requestError.message : "Unable to export follow-up queue."
        );
      });
  }

  async function handleResolveLinkedSupport() {
    const token = getAuthToken();

    if (!token || !activeTicket) {
      setLinkedResolutionMessage("Choose a linked ticket first.");
      return;
    }

    if (!activeTicket.linkedConversationId) {
      setLinkedResolutionMessage("This ticket does not have a linked live chat conversation.");
      return;
    }

    if (linkedResolutionNote.trim().length < 3) {
      setLinkedResolutionMessage("Add a final customer-facing note before resolving the linked support pair.");
      return;
    }

    setLinkedResolutionMessage("Resolving linked support pair...");

    try {
      await authorizedRequest(`/api/v1/desk/tickets/${activeTicket.id}/resolve-linked-support`, token, {
        method: "POST",
        body: JSON.stringify({
          note: linkedResolutionNote.trim()
        })
      });
      setLinkedResolutionMessage("Linked live chat and desk ticket resolved together.");
      setLinkedResolutionNote("");
      await loadDesk(activeTicket.id);
    } catch (requestError) {
      setLinkedResolutionMessage(
        requestError instanceof Error ? requestError.message : "Unable to resolve linked support pair."
      );
    }
  }

  async function handleComment(formData: FormData) {
    const token = getAuthToken();

    if (!token || !activeTicket) {
      setCommentMessage("Choose a ticket first.");
      return;
    }

    setCommentMessage("Adding note...");

    try {
      await authorizedRequest(`/api/v1/desk/tickets/${activeTicket.id}/comments`, token, {
        method: "POST",
        body: JSON.stringify({
          body: String(formData.get("body") ?? commentDraft).trim(),
          isInternal: commentInternal
        })
      });

      setCommentMessage("Comment added.");
      setCommentDraft("");
      setCommentInternal(false);
      await loadDesk(activeTicket.id);
    } catch (requestError) {
      setCommentMessage(requestError instanceof Error ? requestError.message : "Unable to add comment.");
    }
  }

  async function handleKnowledgeSearch(formData: FormData) {
    const token = getAuthToken();

    if (!token) {
      setKbMessage("Sign in again to search the knowledge base.");
      return;
    }

    const nextQuery = String(formData.get("kbQuery") ?? "").trim();
    setKbQuery(nextQuery);
    setKbMessage("Searching articles...");

    try {
      const result = await authorizedRequest<KnowledgeResponse>(
        `/api/v1/knowledge-base/articles?q=${encodeURIComponent(nextQuery)}&status=PUBLISHED`,
        token
      );
      setKbArticles(result.items.slice(0, 8));
      setKbMessage(result.items.length ? "Article suggestions loaded." : "No published article matches yet.");
    } catch (requestError) {
      setKbMessage(
        requestError instanceof Error ? requestError.message : "Unable to search the knowledge base."
      );
    }
  }

  function buildArticleSnippet(article: KnowledgeArticle, mode: "reply" | "internal") {
    if (mode === "reply") {
      const publicLink =
        article.visibility === "PUBLIC"
          ? `Article link: ${getAbsolutePublicArticleUrl(article.slug, article.tenantSlug)}`
          : null;

      return [
        `Recommended help: ${article.title}`,
        article.summary ?? article.body.slice(0, 220),
        publicLink,
        "If you want, I can also walk you through the next steps directly here."
      ]
        .filter(Boolean)
        .join("\n");
    }

    return [
      `KB reference: ${article.title}`,
      `Category: ${article.category} | Visibility: ${article.visibility}`,
      article.summary ?? article.body.slice(0, 220),
      `Knowledge Base slug: ${article.slug}`
    ].join("\n");
  }

  function handleInsertArticle(article: KnowledgeArticle, mode: "reply" | "internal") {
    const snippet = buildArticleSnippet(article, mode);
    setCommentInternal(mode === "internal");
    setCommentDraft((current) => (current ? `${current}\n\n${snippet}` : snippet));
    setKbMessage(
      mode === "internal"
        ? `Inserted ${article.title} as an internal KB reference.`
        : `Inserted ${article.title} as a customer-ready reply.`
    );
  }

  async function logArticleShare(article: KnowledgeArticle, audience: "CUSTOMER" | "INTERNAL") {
    const token = getAuthToken();

    if (!token || !activeTicket) {
      return;
    }

    try {
      await authorizedRequest(`/api/v1/desk/tickets/${activeTicket.id}/share-article`, token, {
        method: "POST",
        body: JSON.stringify({
          articleId: article.id,
          articleTitle: article.title,
          articleSlug: article.slug,
          audience
        })
      });
    } catch {
      // Keep the drafting flow non-blocking even if the timeline event fails.
    }
  }

  function handlePrepareOriginReply() {
    if (!helpOriginSlug) {
      return;
    }

    const originArticle = kbArticles.find((article) => article.slug === helpOriginSlug);

    if (originArticle) {
      void logArticleShare(originArticle, "CUSTOMER");
      handleInsertArticle(originArticle, "reply");
      return;
    }

    const snippet = [
      `Recommended help: ${activeTicket?.automationState?.origin?.articleTitle ?? "Help article"}`,
      `Article link: ${getAbsolutePublicArticleUrl(helpOriginSlug)}`,
      "If you're still blocked after trying this guide, reply here and I can help with the next step."
    ].join("\n");

    setCommentInternal(false);
    setCommentDraft((current) => (current ? `${current}\n\n${snippet}` : snippet));
    setKbMessage("Prepared a follow-up reply using the original public help article.");
  }

  async function handleCopyArticleLink(article: KnowledgeArticle) {
    try {
      await navigator.clipboard.writeText(
        `${window.location.origin}${getPublicArticleUrl(article.slug, article.tenantSlug)}`
      );
      setKbMessage(`Copied public article link for ${article.title}.`);
    } catch {
      setKbMessage("Clipboard access was blocked in this browser.");
    }
  }

  async function handleCopySupportLink(path: string, label: string) {
    try {
      await navigator.clipboard.writeText(getAbsoluteSupportUrl(path));
      setUpdateMessage(`${label} copied to clipboard.`);
    } catch {
      setUpdateMessage("Clipboard access was blocked in this browser.");
    }
  }

  async function handleApplyRoutingRecommendation() {
    const token = getAuthToken();

    if (!token || !activeTicket || !routingRecommendation) {
      return;
    }

    setUpdateMessage("Applying routing recommendation...");

    try {
      await authorizedRequest(`/api/v1/desk/tickets/${activeTicket.id}`, token, {
        method: "PUT",
        body: JSON.stringify({
          status: activeTicket.status,
          priority: routingRecommendation.priority,
          assignedTo: routingRecommendation.assignedToHint || activeTicket.assignedTo || undefined,
          inbox: routingRecommendation.inbox,
          sourceLabel: activeTicket.sourceLabel ?? undefined,
          slaPolicy: routingRecommendation.slaPolicy ?? activeTicket.slaPolicy ?? undefined,
          aiSummary: activeTicket.aiSummary ?? undefined
        })
      });

      setUpdateMessage("Routing recommendation applied.");
      await loadDesk(activeTicket.id);
    } catch (requestError) {
      setUpdateMessage(
        requestError instanceof Error ? requestError.message : "Unable to apply routing recommendation."
      );
    }
  }

  function handlePrepareCustomerPortalReply() {
    if (!activeTicket) {
      return;
    }

    const links = [
      activeTicket.publicToken
        ? `Track your ticket here: ${getAbsoluteSupportUrl(getSupportTicketUrl(activeTicket.publicToken))}`
        : null,
      activeTicket.status === "RESOLVED" || activeTicket.status === "CLOSED"
        ? `Leave feedback here: ${getAbsoluteSupportUrl(getSupportFeedbackUrl(activeTicket.id))}`
        : null
    ].filter(Boolean);

    const snippet = [
      "You can continue this conversation through the customer support portal below:",
      ...links
    ].join("\n");

    setCommentInternal(false);
    setCommentDraft((current) => (current ? `${current}\n\n${snippet}` : snippet));
    setCommentMessage("Prepared a customer portal handoff reply.");
  }

  async function handleDispatch(formData: FormData) {
    const token = getAuthToken();

    if (!token || !activeTicket) {
      setDispatchMessage("Choose a ticket first.");
      return;
    }

    setDispatchMessage("Creating field work order...");

    try {
      await authorizedRequest(`/api/v1/desk/tickets/${activeTicket.id}/work-orders`, token, {
        method: "POST",
        body: JSON.stringify({
          siteAddress: String(formData.get("siteAddress") ?? "").trim(),
          assignedTo: String(formData.get("assignedTo") ?? activeTicket.assignedTo ?? "").trim() || undefined,
          scheduledFor: String(formData.get("scheduledFor") ?? "").trim() || undefined,
          priority: String(formData.get("priority") ?? activeTicket.priority),
          notes: String(formData.get("notes") ?? "").trim() || undefined
        })
      });

      setDispatchMessage("Field work order created.");
      await loadDesk(activeTicket.id);
    } catch (requestError) {
      setDispatchMessage(
        requestError instanceof Error ? requestError.message : "Unable to create field work order."
      );
    }
  }

  async function handleGenerateDeskReplyDraft(mode: "SUMMARY" | "DETAIL" | "PORTAL") {
    const token = getAuthToken();

    if (!token || !activeTicket) {
      return;
    }

    setKbMessage("Generating support reply draft...");

    try {
      const draft = await authorizedRequest<DeskReplyDraft>(
        `/api/v1/desk/tickets/${activeTicket.id}/reply-draft?mode=${mode}`,
        token
      );
      setReplyDraft(draft);
      setCommentInternal(false);
      setCommentDraft(draft.reply);
      setKbMessage(
        draft.suggestedArticle
          ? `Prepared a ${mode.toLowerCase()} support reply from ${draft.suggestedArticle.title}.`
          : "Prepared a fallback support reply."
      );
    } catch (requestError) {
      setKbMessage(requestError instanceof Error ? requestError.message : "Unable to generate support reply.");
    }
  }

  async function handleCreateKnowledgeDraftFromTicket() {
    const token = getAuthToken();

    if (!token || !activeTicket) {
      setKbMessage("Choose a ticket first.");
      return;
    }

    setKbMessage("Creating knowledge draft from ticket...");

    try {
      const result = await authorizedRequest<DeskKnowledgeDraftResponse>(
        `/api/v1/desk/tickets/${activeTicket.id}/create-knowledge-draft`,
        token,
        {
          method: "POST"
        }
      );

      setDraftedKnowledgeArticle(result.article);
      setKbMessage(
        result.basedOnArticle
          ? `Created KB draft ${result.article.title} using ${result.basedOnArticle.title} as the closest existing guide.`
          : `Created KB draft ${result.article.title} from this ticket.`
      );
      await loadDesk(activeTicket.id);
    } catch (requestError) {
      setKbMessage(
        requestError instanceof Error ? requestError.message : "Unable to create knowledge draft from ticket."
      );
    }
  }

  async function handleSendDraftAsCustomerReply() {
    const token = getAuthToken();

    if (!token || !activeTicket || !commentDraft.trim()) {
      return;
    }

    setCommentMessage("Sending customer reply...");

    try {
      if (replyDraft?.suggestedArticle) {
        await logArticleShare(replyDraft.suggestedArticle as KnowledgeArticle, "CUSTOMER");
      }

      await authorizedRequest(`/api/v1/desk/tickets/${activeTicket.id}/comments`, token, {
        method: "POST",
        body: JSON.stringify({
          body: commentDraft.trim(),
          isInternal: false
        })
      });

      setCommentDraft("");
      setCommentInternal(false);
      setCommentMessage("Customer reply sent.");
      await loadDesk(activeTicket.id);
    } catch (requestError) {
      setCommentMessage(requestError instanceof Error ? requestError.message : "Unable to send customer reply.");
    }
  }

  async function handleSendCustomerUpdate() {
    const token = getAuthToken();

    if (!token || !activeTicket) {
      setDeliveryMessage("Choose a ticket first.");
      return;
    }

    setDeliveryMessage("Sending customer update...");

    try {
      const result = await authorizedRequest<DeskCustomerUpdateResult>(`/api/v1/desk/tickets/${activeTicket.id}/send-update`, token, {
        method: "POST",
        body: JSON.stringify({
          body: commentDraft.trim() || undefined,
          includeFeedbackLink: activeTicket.status === "RESOLVED" || activeTicket.status === "CLOSED",
          channel: deliveryChannel
        })
      });

      setDeliveryMessage(
        result.mode === "EMAIL"
          ? `Customer update emailed to ${result.recipient}.`
          : result.mode === "PREVIEW"
            ? `SMTP is not configured, so a customer update preview was recorded for ${result.recipient}.`
            : result.mode === "LIVE_CHAT"
              ? `Customer update sent through the linked live chat for ${result.recipient}.`
              : result.mode === "MAIL_THREAD"
                ? `Customer update sent into the origin mail thread for ${result.recipient}.`
                : `Customer update draft saved into the origin mail thread for ${result.recipient}.`
      );
      await loadDesk(activeTicket.id);
    } catch (requestError) {
      setDeliveryMessage(requestError instanceof Error ? requestError.message : "Unable to send customer update.");
    }
  }

  async function handleReplyToOriginMail(sendNow: boolean) {
    const token = getAuthToken();

    if (!token || !activeTicket) {
      setDeliveryMessage("Choose a ticket first.");
      return;
    }

    setDeliveryMessage(sendNow ? "Sending reply into origin mail thread..." : "Saving origin mail thread reply draft...");

    try {
      const result = await authorizedRequest<DeskOriginMailReplyResult>(
        `/api/v1/desk/tickets/${activeTicket.id}/reply-origin-mail`,
        token,
        {
          method: "POST",
          body: JSON.stringify({
            body: commentDraft.trim() || undefined,
            includeFeedbackLink: activeTicket.status === "RESOLVED" || activeTicket.status === "CLOSED",
            sendNow
          })
        }
      );

      setDeliveryMessage(
        result.mode === "MAIL_THREAD"
          ? `Reply sent into ${result.accountEmail} thread for ${result.recipient}.`
          : `Reply draft saved into ${result.accountEmail} thread for ${result.recipient}.`
      );
      await loadDesk(activeTicket.id);
    } catch (requestError) {
      setDeliveryMessage(requestError instanceof Error ? requestError.message : "Unable to reply into origin mail thread.");
    }
  }

  async function handleRunAutomationAction(action: DeskAutomationAction) {
    if (!activeTicket) {
      return;
    }

    if (action.action === "SUMMARY_DRAFT") {
      await handleGenerateDeskReplyDraft("SUMMARY");
      return;
    }

    if (action.action === "DETAIL_DRAFT") {
      await handleGenerateDeskReplyDraft("DETAIL");
      return;
    }

    if (action.action === "ORIGIN_REPLY") {
      handlePrepareOriginReply();
      return;
    }

    if (action.action === "SEND_STATUS_UPDATE") {
      await handleSendCustomerUpdate();
      return;
    }

    if (action.action === "COPY_FEEDBACK_LINK") {
      await handleCopySupportLink(getSupportFeedbackUrl(activeTicket.id), "Feedback link");
      return;
    }

    if (action.action === "COPY_STATUS_LINK" && activeTicket.publicToken) {
      await handleCopySupportLink(getSupportTicketUrl(activeTicket.publicToken), "Public status link");
      return;
    }

    if (action.action === "PREPARE_FIELD_DISPATCH") {
      setDispatchMessage("Automation hint: this ticket looks field-service ready. Add the site address and technician details below.");
      if (typeof document !== "undefined") {
        document.getElementById("desk-dispatch-form")?.scrollIntoView({ behavior: "smooth", block: "start" });
      }
    }
  }

  async function handleApplyDeskMacro(macro: DeskMacroKey) {
    const token = getAuthToken();

    if (!token || !activeTicket) {
      setMacroMessage("Choose a ticket first.");
      return;
    }

    setMacroMessage("Applying desk macro...");

    try {
      const result = await authorizedRequest<DeskMacroResult>(`/api/v1/desk/tickets/${activeTicket.id}/macros/apply`, token, {
        method: "POST",
        body: JSON.stringify({ macro })
      });

      if (result.commentBody) {
        setCommentDraft(result.commentBody);
        setCommentInternal(macro === "BILLING_ESCALATION" || macro === "FIELD_VISIT_READY");
      }

      setMacroMessage(
        `${result.macro.replaceAll("_", " ")} applied. Ticket is now ${result.status} in ${result.inbox}.`
      );
      await loadDesk(activeTicket.id);
    } catch (requestError) {
      setMacroMessage(requestError instanceof Error ? requestError.message : "Unable to apply desk macro.");
    }
  }

  async function saveRoutingPolicy(
    nextRules: DeskRoutingPolicyRule[],
    nextSettings: DeskRoutingPolicySettings = routingPolicySettings
  ) {
    const token = getAuthToken();
    if (!token) {
      setRoutingPolicyMessage("Sign in again to update routing policy.");
      return;
    }

    setRoutingPolicyMessage("Saving routing policy...");

    try {
      const result = await authorizedRequest<{ rules: DeskRoutingPolicyRule[]; settings: DeskRoutingPolicySettings }>("/api/v1/desk/routing-policy", token, {
        method: "PUT",
        body: JSON.stringify({ rules: nextRules, settings: nextSettings })
      });

      setRoutingPolicy(result.rules);
      setRoutingPolicySettings(result.settings);
      setRoutingPolicyMessage("Routing policy updated.");
      await loadDesk(activeTicketId || undefined);
    } catch (requestError) {
      setRoutingPolicyMessage(
        requestError instanceof Error ? requestError.message : "Unable to update routing policy."
      );
    }
  }

  async function handleCreateRoutingRule(formData: FormData) {
    const nextRule: DeskRoutingPolicyRule = {
      id:
        typeof crypto !== "undefined" && "randomUUID" in crypto
          ? crypto.randomUUID()
          : `rule-${Date.now()}`,
      title: String(formData.get("title") ?? "").trim(),
      matchAny: String(formData.get("matchAny") ?? "")
        .split(",")
        .map((value) => value.trim())
        .filter(Boolean),
      inbox: String(formData.get("inbox") ?? "").trim(),
      priority: String(formData.get("priority") ?? "MEDIUM") as DeskRoutingPolicyRule["priority"],
      assignedToHint: String(formData.get("assignedToHint") ?? "").trim() || undefined,
      assigneePool: String(formData.get("assigneePool") ?? "")
        .split(",")
        .map((value) => value.trim())
        .filter(Boolean),
      maxOpenTicketsPerAssignee: Number(formData.get("maxOpenTicketsPerAssignee") ?? 0) || undefined,
      slaPolicy: String(formData.get("slaPolicy") ?? "").trim() || undefined,
      tags: String(formData.get("tags") ?? "")
        .split(",")
        .map((value) => value.trim())
        .filter(Boolean)
    };

    if (!nextRule.title || !nextRule.inbox || !nextRule.matchAny.length) {
      setRoutingPolicyMessage("Add a title, at least one match keyword, and a target inbox.");
      return;
    }

    await saveRoutingPolicy([...routingPolicy, nextRule]);
  }

  async function handleDeleteRoutingRule(ruleId: string) {
    await saveRoutingPolicy(routingPolicy.filter((rule) => rule.id !== ruleId));
  }

  async function handleSaveRoutingPolicySettings(formData: FormData) {
    await saveRoutingPolicy(routingPolicy, {
      autoApplyOnManualCreate: String(formData.get("autoApplyOnManualCreate") ?? "") === "on",
      autoApplyOnMailEscalation: String(formData.get("autoApplyOnMailEscalation") ?? "") === "on",
      autoApplyOnLiveChatEscalation: String(formData.get("autoApplyOnLiveChatEscalation") ?? "") === "on",
      autoApplyOnPublicEscalation: String(formData.get("autoApplyOnPublicEscalation") ?? "") === "on"
    });
  }

  async function handleSaveAutomationPolicy(formData: FormData) {
    const token = getAuthToken();

    if (!token) {
      setAutomationPolicyMessage("Sign in again to update desk automation policy.");
      return;
    }

    setAutomationPolicyMessage("Saving automation policy...");

    try {
      const result = await authorizedRequest<{ policy: DeskAutomationPolicy }>("/api/v1/desk/automation-policy", token, {
        method: "PUT",
        body: JSON.stringify({
          status: String(formData.get("status") ?? "ACTIVE"),
          assignmentState: String(formData.get("assignmentState") ?? "UNASSIGNED"),
          assignmentLimit: Number(formData.get("assignmentLimit") ?? 5),
          forceReassign: String(formData.get("forceReassign") ?? "") === "on",
          followUpState: String(formData.get("followUpState") ?? "ACTIONABLE"),
          followUpType: String(formData.get("followUpType") ?? "").trim() || undefined,
          followUpChannel: String(formData.get("followUpChannel") ?? "").trim() || undefined,
          followUpAssigned: String(formData.get("followUpAssigned") ?? "ALL"),
          followUpLimit: Number(formData.get("followUpLimit") ?? 5),
          claimIfUnassigned: String(formData.get("claimIfUnassigned") ?? "") === "on",
          executeFollowUps: String(formData.get("executeFollowUps") ?? "") === "on"
        })
      });

      setAutomationPolicy(result.policy);
      setAutomationPolicyMessage("Automation policy updated.");
    } catch (requestError) {
      setAutomationPolicyMessage(
        requestError instanceof Error ? requestError.message : "Unable to update desk automation policy."
      );
    }
  }

  async function handlePromoteAutomationHistoryToPolicy(historyId: string) {
    const token = getAuthToken();

    if (!token) {
      setAutomationPolicyMessage("Sign in again to promote automation history.");
      return;
    }

    setAutomationPolicyMessage("Promoting automation history into saved policy...");

    try {
      const result = await authorizedRequest<{ policy: DeskAutomationPolicy }>(
        `/api/v1/desk/automation-policy/promote-history/${historyId}`,
        token,
        {
          method: "POST"
        }
      );

      setAutomationPolicy(result.policy);
      setAutomationPolicyMessage("Automation history promoted into saved policy.");
      await loadDesk(activeTicketId || undefined);
    } catch (requestError) {
      setAutomationPolicyMessage(
        requestError instanceof Error ? requestError.message : "Unable to promote automation history into saved policy."
      );
    }
  }

  async function handleResetAutomationPolicy() {
    const token = getAuthToken();

    if (!token) {
      setAutomationPolicyMessage("Sign in again to reset desk automation policy.");
      return;
    }

    setAutomationPolicyMessage("Resetting automation policy to safe defaults...");

    try {
      const result = await authorizedRequest<{ policy: DeskAutomationPolicy }>(
        "/api/v1/desk/automation-policy/reset",
        token,
        {
          method: "POST"
        }
      );

      setAutomationPolicy(result.policy);
      setAutomationPolicyMessage("Automation policy reset to safe defaults.");
      await loadDesk(activeTicketId || undefined);
    } catch (requestError) {
      setAutomationPolicyMessage(
        requestError instanceof Error ? requestError.message : "Unable to reset desk automation policy."
      );
    }
  }

  async function handleRestoreAutomationPolicyHistory(historyId: string) {
    const token = getAuthToken();

    if (!token) {
      setAutomationPolicyMessage("Sign in again to restore automation policy history.");
      return;
    }

    setAutomationPolicyMessage("Restoring saved automation policy version...");

    try {
      const result = await authorizedRequest<{ policy: DeskAutomationPolicy }>(
        `/api/v1/desk/automation-policy/history/${historyId}/restore`,
        token,
        {
          method: "POST"
        }
      );

      setAutomationPolicy(result.policy);
      setAutomationPolicyMessage("Automation policy version restored.");
      await loadDesk(activeTicketId || undefined);
    } catch (requestError) {
      setAutomationPolicyMessage(
        requestError instanceof Error ? requestError.message : "Unable to restore automation policy history."
      );
    }
  }

  async function handlePreviewAutomationPolicyHistory(historyId: string) {
    const token = getAuthToken();

    if (!token) {
      setAutomationPolicyMessage("Sign in again to preview automation policy history.");
      return;
    }

    setAutomationPolicyMessage("Previewing saved automation policy version...");

    try {
      const result = await authorizedRequest<DeskAutomationPolicyHistoryPreview>(
        `/api/v1/desk/automation-policy/history/${historyId}/preview`,
        token
      );

      setSelectedPolicyHistoryPreview(result);
      setAutomationPolicyMessage("Automation policy history preview loaded.");
    } catch (requestError) {
      setAutomationPolicyMessage(
        requestError instanceof Error ? requestError.message : "Unable to preview automation policy history."
      );
    }
  }

  function handleExportAutomationPolicyHistory(format: "json" | "csv") {
    const token = getAuthToken();

    if (!token) {
      setAutomationPolicyMessage("Sign in again to export automation policy history.");
      return;
    }

    setAutomationPolicyMessage(`Exporting automation policy history ${format.toUpperCase()}...`);

    void authorizedRequest<DeskExportResponse>(`/api/v1/desk/automation-policy/history/export?format=${format}`, token)
      .then((response) => {
        downloadFile(
          `desk-automation-policy-history-${new Date(response.generatedAt).toISOString().slice(0, 10)}.${format}`,
          typeof response.data === "string" ? response.data : JSON.stringify(response.data, null, 2),
          format === "csv" ? "text/csv;charset=utf-8" : "application/json;charset=utf-8"
        );
        setAutomationPolicyMessage(`Automation policy history ${format.toUpperCase()} exported.`);
      })
      .catch((requestError) => {
        setAutomationPolicyMessage(
          requestError instanceof Error ? requestError.message : "Unable to export automation policy history."
        );
      });
  }

  return (
    <SiteFrame>
      <section className="page-hero compact-hero">
        <div className="page-copy">
          <div className="eyebrow">StepUp Desk</div>
          <h1>Run SLA-aware support queues with triage, KB suggestion shells, and CSAT follow-through.</h1>
          <p>
            This Desk slice now goes beyond simple intake. It supports ticket triage updates, SLA visibility,
            omnichannel filtering, lightweight automation state, and customer satisfaction capture.
          </p>
            <div className="hero-actions">
              <Link className="button button-primary" href="/workspace">
                Workspace
              </Link>
              <Link className="button button-secondary" href="/workspace/space">
                Open StepUp Space
              </Link>
              <button className="button button-secondary" type="button" onClick={() => void handleExportDesk("json")}>
                Export JSON
              </button>
              <button className="button button-secondary" type="button" onClick={() => void handleExportDesk("csv")}>
                Export CSV
              </button>
            </div>
        </div>
        <div className="page-visual page-image-card">
          <Image src={deskHero} alt="StepUp Desk support dashboard" width={960} height={720} />
        </div>
      </section>

      <section className="section workspace-grid">
        <article className="panel auth-card">
          <div className="eyebrow">Analytics</div>
          <h2>Queue health</h2>
          <div className="workspace-metrics">
            <div><strong>Total</strong><p>{analytics?.total ?? 0}</p></div>
            <div><strong>Open</strong><p>{analytics?.open ?? 0}</p></div>
            <div><strong>Breached</strong><p>{analytics?.breached ?? 0}</p></div>
            <div><strong>Awaiting CSAT</strong><p>{analytics?.awaitingCsat ?? 0}</p></div>
            <div><strong>Ready to resolve</strong><p>{analytics?.closure.readyToResolve ?? 0}</p></div>
            <div><strong>Blocked from resolve</strong><p>{analytics?.closure.blockedFromResolve ?? 0}</p></div>
            <div><strong>Stale active</strong><p>{analytics?.ownership.staleActive ?? 0}</p></div>
            <div><strong>Follow-up coverage</strong><p>{analytics?.closure.customerFollowUpCoverage ?? 0}%</p></div>
            <div><strong>Auto-routed</strong><p>{analytics?.routing.autoRouted ?? 0}</p></div>
            <div><strong>Saved assignment</strong><p>{analytics?.automation.policy.assignmentState ?? "UNASSIGNED"}</p></div>
            <div><strong>Saved follow-up</strong><p>{analytics?.automation.policy.followUpState ?? "ACTIONABLE"}</p></div>
          </div>
          <div className="workspace-list">
            {(analytics?.byChannel ?? []).map((entry) => (
              <div className="workspace-list-item" key={entry.channel}>
                <div>
                  <strong>{entry.channel}</strong>
                  <p>Omnichannel volume</p>
                </div>
                <span>{entry.count}</span>
              </div>
            ))}
          </div>
          <div className="workspace-list">
            {(analytics?.byLastCustomerUpdateMode ?? []).map((entry) => (
              <div className="workspace-list-item" key={entry.mode}>
                <div>
                  <strong>{formatDeskUpdateModeLabel(entry.mode)}</strong>
                  <p>Latest outbound customer-update mode</p>
                </div>
                <span>{entry.count}</span>
              </div>
            ))}
          </div>
          <div className="workspace-list">
            <div className="workspace-list-item">
              <div>
                <strong>Ownership pressure</strong>
                <p>Unassigned open: {analytics?.ownership.unassignedOpen ?? 0} | First response pending: {analytics?.ownership.firstResponsePending ?? 0}</p>
              </div>
              <span>Assign</span>
            </div>
            <div className="workspace-list-item">
              <div>
                <strong>Customer waiting</strong>
                <p>{analytics?.ownership.customerWaiting ?? 0} tickets still have the latest public reply waiting on support.</p>
              </div>
              <span>Respond</span>
            </div>
            <div className="workspace-list-item">
              <div>
                <strong>Resolved without CSAT</strong>
                <p>{analytics?.closure.resolvedWithoutCsat ?? 0} resolved tickets still have no customer feedback recorded.</p>
              </div>
              <span>Close loop</span>
            </div>
          </div>
          <div className="workspace-list">
            {(analytics?.originMix ?? []).map((entry) => (
              <div className="workspace-list-item" key={entry.label}>
                <div>
                  <strong>{entry.label}</strong>
                  <p>Cross-app support posture</p>
                </div>
                <span>{entry.count}</span>
              </div>
            ))}
          </div>
          <div className="workspace-list">
            {(analytics?.routing.byContext ?? []).map((entry) => (
              <div className="workspace-list-item" key={entry.context}>
                <div>
                  <strong>{formatDeskRoutingContextLabel(entry.context)}</strong>
                  <p>Auto-routing applied by source context</p>
                </div>
                <span>{entry.count}</span>
              </div>
            ))}
          </div>
          <div className="workspace-list">
            <div className="workspace-list-item">
              <div>
                  <strong>Latest automation run</strong>
                <p>
                  {analytics?.automation.latestRunAt
                    ? new Date(analytics.automation.latestRunAt).toLocaleString()
                    : "No saved-policy run yet"}
                </p>
                  <p>
                    Assignment: {analytics?.automation.latestRunSummary?.assignmentSucceeded ?? 0}/
                    {analytics?.automation.latestRunSummary?.assignmentTotal ?? 0}
                    {" | "}
                    Follow-up: {analytics?.automation.latestRunSummary?.followUpSucceeded ?? 0}/
                    {analytics?.automation.latestRunSummary?.followUpTotal ?? 0}
                  </p>
                </div>
              <span>{analytics?.automation.policy.status}</span>
            </div>
          </div>
          <div className="workspace-inline-actions">
            <button className="button button-secondary" type="button" onClick={() => void handleRunAutomationSweep(false)}>
              Prepare automation sweep
            </button>
            <button className="button button-primary" type="button" onClick={() => void handleRunAutomationSweep(true)}>
              Run automation sweep
            </button>
            <button className="button button-primary" type="button" onClick={() => void handleRunSavedAutomationPolicy()}>
              Run saved policy
            </button>
            <button className="button button-secondary" type="button" onClick={() => handleExportAutomationSweepHistory("json")}>
              Export history JSON
            </button>
            <button className="button button-secondary" type="button" onClick={() => handleExportAutomationSweepHistory("csv")}>
              Export history CSV
            </button>
          </div>
          <div className="workspace-metrics">
            <div><strong>Sweep total</strong><p>{automationSweepPreview?.summary.totalActions ?? 0}</p></div>
            <div><strong>Assignment scope</strong><p>{automationSweepPreview?.summary.assignmentSelectable ?? 0}</p></div>
            <div><strong>Follow-up scope</strong><p>{automationSweepPreview?.summary.followUpSelectable ?? 0}</p></div>
            <div><strong>Saved total</strong><p>{savedPolicyPreview?.summary.totalActions ?? 0}</p></div>
          </div>
          <div className="workspace-list">
            <div className="workspace-list-item">
              <div>
                <strong>Assignment preview</strong>
                <p>
                  Unassigned: {automationSweepPreview?.assignment.summary.unassigned ?? 0}
                  {" | "}
                  Reassign: {automationSweepPreview?.assignment.summary.reassignmentRecommended ?? 0}
                </p>
              </div>
              <span>{automationSweepPreview?.assignment.summary.selectable ?? 0}</span>
            </div>
            <div className="workspace-list-item">
              <div>
                <strong>Follow-up preview</strong>
                <p>
                  Actionable: {automationSweepPreview?.followUp.summary.actionable ?? 0}
                  {" | "}
                  Selectable: {automationSweepPreview?.followUp.summary.selectedEligible ?? 0}
                </p>
              </div>
              <span>{automationSweepPreview?.followUp.summary.total ?? 0}</span>
            </div>
            <div className="workspace-list-item">
              <div>
                <strong>Saved policy preview</strong>
                <p>
                  Assignment: {savedPolicyPreview?.summary.assignmentSelectable ?? 0}
                  {" | "}
                  Follow-up: {savedPolicyPreview?.summary.followUpSelectable ?? 0}
                </p>
                <p>
                  Saved mode: {automationPolicy?.executeFollowUps ? "Execute follow-ups" : "Prepare follow-ups"}
                </p>
                <p>
                  Last updated: {automationPolicy?.updatedAt ? new Date(automationPolicy.updatedAt).toLocaleString() : "Never"}
                  {" | "}
                  {automationPolicy?.updatedBy ?? "No owner recorded"}
                </p>
              </div>
              <span>{automationPolicy?.assignmentState ?? "UNASSIGNED"}</span>
            </div>
            <div className="workspace-list-item">
              <div>
                <strong>Historical policy preview</strong>
                <p>
                  Assignment: {selectedPolicyHistoryPreview?.preview.summary.assignmentSelectable ?? 0}
                  {" | "}
                  Follow-up: {selectedPolicyHistoryPreview?.preview.summary.followUpSelectable ?? 0}
                </p>
                <p>
                  {selectedPolicyHistoryPreview
                    ? `${selectedPolicyHistoryPreview.policy.status} | ${selectedPolicyHistoryPreview.policy.assignmentState} | ${selectedPolicyHistoryPreview.policy.followUpState}`
                    : "Select a saved policy version to preview it against the live queue."}
                </p>
              </div>
              <span>{selectedPolicyHistoryPreview?.historyId ?? "No version selected"}</span>
            </div>
          </div>
          <div className="workspace-list">
            {automationSweepHistory.length ? automationSweepHistory.map((entry) => (
              <div className="workspace-list-item" key={entry.id}>
                <div>
                  <strong>{new Date(entry.createdAt).toLocaleString()}</strong>
                  <p>
                    Assignment: {entry.assignment.succeeded}/{entry.assignment.total}
                    {entry.assignment.failed ? `, ${entry.assignment.failed} failed` : ""}
                    {" | "}
                    {entry.assignment.state}
                  </p>
                  <p>
                    Follow-up: {entry.followUp.succeeded}/{entry.followUp.total}
                    {entry.followUp.failed ? `, ${entry.followUp.failed} failed` : ""}
                    {" | "}
                    {entry.followUp.execute ? "Executed" : "Prepared"} {entry.followUp.state}
                  </p>
                  <p>
                    Input: {entry.input.assignmentState} / {entry.input.followUpState}
                    {" | "}
                    {entry.input.executeFollowUps ? "Execute mode" : "Prepare mode"}
                  </p>
                </div>
                <div className="workspace-inline-actions">
                  <span>{entry.assignment.forceReassign ? "Forced" : "Safe"}</span>
                  <button
                    className="button button-secondary"
                    type="button"
                    onClick={() => void handlePromoteAutomationHistoryToPolicy(entry.id)}
                  >
                    Promote to policy
                  </button>
                  <button className="button button-secondary" type="button" onClick={() => void handleRerunAutomationSweepHistory(entry.id)}>
                    Rerun exact
                  </button>
                </div>
              </div>
            )) : <p className="muted">No automation sweep history yet.</p>}
          </div>
        </article>

        <article className="panel auth-card">
          <div className="eyebrow">Automation policy</div>
          <h2>Saved sweep defaults</h2>
          <form className="auth-form workspace-form" action={(formData) => void handleSaveAutomationPolicy(formData)}>
            <label className="field">
              <span>Policy status</span>
              <select name="status" defaultValue={automationPolicy?.status ?? "ACTIVE"}>
                <option value="ACTIVE">Active</option>
                <option value="PAUSED">Paused</option>
              </select>
            </label>
            <label className="field">
              <span>Assignment state</span>
              <select name="assignmentState" defaultValue={automationPolicy?.assignmentState ?? "UNASSIGNED"}>
                <option value="UNASSIGNED">Unassigned</option>
                <option value="REASSIGN_RECOMMENDED">Reassign recommended</option>
              </select>
            </label>
            <label className="field">
              <span>Assignment limit</span>
              <input name="assignmentLimit" type="number" min={0} max={20} defaultValue={automationPolicy?.assignmentLimit ?? 5} />
            </label>
            <label className="field checkbox-row">
              <input name="forceReassign" type="checkbox" defaultChecked={automationPolicy?.forceReassign ?? false} />
              <span>Force reassignment when policy targets reassignment candidates</span>
            </label>
            <label className="field">
              <span>Follow-up state</span>
              <select name="followUpState" defaultValue={automationPolicy?.followUpState ?? "ACTIONABLE"}>
                <option value="ACTIONABLE">Actionable</option>
                <option value="PREPARED">Prepared</option>
                <option value="EXECUTED">Executed</option>
              </select>
            </label>
            <label className="field">
              <span>Follow-up type</span>
              <select name="followUpType" defaultValue={automationPolicy?.followUpType ?? ""}>
                <option value="">All follow-up types</option>
                {followUpTypeOptions.filter((option) => option !== "ALL").map((option) => (
                  <option key={option} value={option}>{formatFollowUpTypeLabel(option)}</option>
                ))}
              </select>
            </label>
            <label className="field">
              <span>Follow-up channel</span>
              <select name="followUpChannel" defaultValue={automationPolicy?.followUpChannel ?? ""}>
                <option value="">All channels</option>
                <option value="EMAIL">Email</option>
                <option value="LIVE_CHAT">Linked live chat</option>
                <option value="ORIGIN_MAIL_SEND">Origin mail thread</option>
              </select>
            </label>
            <label className="field">
              <span>Follow-up assignment</span>
              <select name="followUpAssigned" defaultValue={automationPolicy?.followUpAssigned ?? "ALL"}>
                {followUpAssignedOptions.map((option) => (
                  <option key={option} value={option}>{option}</option>
                ))}
              </select>
            </label>
            <label className="field">
              <span>Follow-up limit</span>
              <input name="followUpLimit" type="number" min={0} max={20} defaultValue={automationPolicy?.followUpLimit ?? 5} />
            </label>
            <label className="field checkbox-row">
              <input name="claimIfUnassigned" type="checkbox" defaultChecked={automationPolicy?.claimIfUnassigned ?? true} />
              <span>Claim unassigned follow-up tickets during automation</span>
            </label>
            <label className="field checkbox-row">
              <input name="executeFollowUps" type="checkbox" defaultChecked={automationPolicy?.executeFollowUps ?? false} />
              <span>Execute follow-ups instead of only preparing them</span>
            </label>
            <div className="workspace-list">
              <div className="workspace-list-item">
                <div>
                  <strong>Policy metadata</strong>
                  <p>{automationPolicy?.updatedBy ?? "No owner recorded"}</p>
                  <p>{automationPolicy?.updatedAt ? new Date(automationPolicy.updatedAt).toLocaleString() : "Never updated"}</p>
                </div>
                <span>{automationPolicy?.lastPromotedFromHistoryId ?? "Manual policy"}</span>
              </div>
            </div>
            <div className="workspace-list">
              {automationPolicyHistory.length ? automationPolicyHistory.map((entry) => (
                <div className="workspace-list-item" key={entry.id}>
                <div>
                  <strong>{new Date(entry.createdAt).toLocaleString()}</strong>
                  <p>{entry.source === "PROMOTED_HISTORY" ? "Promoted from sweep history" : "Manual automation policy update"}</p>
                  <p>
                    {entry.policy.status} | {entry.policy.assignmentState} | {entry.policy.followUpState}
                    {" | "}
                    {entry.policy.executeFollowUps ? "Execute mode" : "Prepare mode"}
                  </p>
                  <p>{entry.changes.join(" | ")}</p>
                </div>
                  <div className="workspace-inline-actions">
                    <span>{entry.policy.updatedBy ?? entry.actorId ?? "Unknown actor"}</span>
                    <button
                      className="button button-secondary"
                      type="button"
                      onClick={() => void handlePreviewAutomationPolicyHistory(entry.id)}
                    >
                      Preview version
                    </button>
                    <button
                      className="button button-secondary"
                      type="button"
                      onClick={() => void handleRestoreAutomationPolicyHistory(entry.id)}
                    >
                      Restore version
                    </button>
                  </div>
                </div>
              )) : <p className="muted">No automation policy history yet.</p>}
            </div>
            {automationPolicyMessage ? <p className="muted">{automationPolicyMessage}</p> : null}
            <div className="workspace-inline-actions">
              <button className="button button-secondary" type="submit">Save automation policy</button>
              <button className="button button-secondary" type="button" onClick={() => void handleResetAutomationPolicy()}>
                Reset policy
              </button>
              <button className="button button-secondary" type="button" onClick={() => handleExportAutomationPolicyHistory("json")}>
                Export policy JSON
              </button>
              <button className="button button-secondary" type="button" onClick={() => handleExportAutomationPolicyHistory("csv")}>
                Export policy CSV
              </button>
            </div>
          </form>
        </article>

        <article className="panel auth-card">
          <div className="eyebrow">SLA Queue</div>
          <h2>At-risk tickets</h2>
          <div className="workspace-list">
            {slaQueue.length ? slaQueue.map((ticket) => (
              <div className="workspace-list-item" key={ticket.id}>
                <div>
                  <strong>{ticket.title}</strong>
                  <p>{ticket.inbox} | {ticket.priority} | {ticket.status}</p>
                  <p>
                    {ticket.minutesToBreach === null
                      ? ticket.state
                      : ticket.minutesToBreach < 0
                        ? `${Math.abs(ticket.minutesToBreach)} min breached`
                        : `${ticket.minutesToBreach} min to breach`}
                  </p>
                </div>
                <div className="workspace-inline-actions">
                  <button className="button button-secondary" type="button" onClick={() => setActiveTicketId(ticket.id)}>
                    Open
                  </button>
                  <button className="button button-secondary" type="button" onClick={() => void handleClaimTicket(ticket.id)}>
                    Claim
                  </button>
                  <button className="button button-secondary" type="button" onClick={() => void handleEscalateSla(ticket.id)}>
                    Escalate
                  </button>
                </div>
              </div>
            )) : <p className="muted">No active SLA risks right now.</p>}
          </div>
        </article>

        <article className="panel auth-card">
          <div className="eyebrow">Assignment Queue</div>
          <h2>Ownership actions</h2>
          <div className="workspace-metrics">
            <div><strong>Visible</strong><p>{assignmentSummary?.total ?? assignmentQueue.length}</p></div>
            <div><strong>Unassigned</strong><p>{assignmentSummary?.unassigned ?? 0}</p></div>
            <div><strong>Reassign</strong><p>{assignmentSummary?.reassignmentRecommended ?? 0}</p></div>
            <div><strong>Selectable</strong><p>{assignmentSummary?.selectable ?? 0}</p></div>
          </div>
          <form className="auth-form workspace-form" action={(formData) => {
            setAssignmentStateFilter(
              String(formData.get("assignmentState") ?? "ALL") as (typeof assignmentStateOptions)[number]
            );
            void loadDesk(activeTicketId || undefined);
          }}>
            <label className="field">
              <span>Queue state</span>
              <select name="assignmentState" defaultValue={assignmentStateFilter}>
                {assignmentStateOptions.map((option) => (
                  <option key={option} value={option}>{formatAssignmentStateLabel(option)}</option>
                ))}
              </select>
            </label>
            <div className="workspace-inline-actions">
              <button className="button button-secondary" type="submit">Apply assignment filter</button>
              <button
                className="button button-secondary"
                type="button"
                onClick={() => setSelectedAssignmentIds(assignmentQueue.filter((item) => item.isSelectable).map((item) => item.id))}
              >
                Select visible
              </button>
              <button className="button button-secondary" type="button" onClick={() => setSelectedAssignmentIds([])}>
                Clear selection
              </button>
              <button className="button button-secondary" type="button" onClick={() => void handleApplySelectedAssignments(false)}>
                Apply selected
              </button>
              <button className="button button-primary" type="button" onClick={() => void handleApplySelectedAssignments(true)}>
                Force reassign selected
              </button>
            </div>
          </form>
          <div className="workspace-list">
            {assignmentQueue.length ? assignmentQueue.map((ticket) => (
              <div className="workspace-list-item" key={ticket.id}>
                <div>
                  <label className="checkbox-row">
                    <input
                      type="checkbox"
                      checked={selectedAssignmentIds.includes(ticket.id)}
                      disabled={!ticket.isSelectable}
                      onChange={() => setSelectedAssignmentIds((current) => toggleFollowUpSelection(current, ticket.id))}
                    />
                    <span>{ticket.isSelectable ? "Select" : "Locked"}</span>
                  </label>
                  <strong>{ticket.title}</strong>
                  <p>{ticket.inbox} | {ticket.priority} | {ticket.status}</p>
                  <p>{formatAssignmentStateLabel(ticket.state)}</p>
                  <p>
                    Suggested: {ticket.recommendedInbox} | {ticket.recommendedPriority}
                    {ticket.recommendedAssignee ? ` | ${ticket.recommendedAssignee}` : ""}
                    {ticket.recommendedAssigneeLoad !== null ? ` (${ticket.recommendedAssigneeLoad} active)` : ""}
                    {ticket.recommendedAssigneeLoadCap ? ` / ${ticket.recommendedAssigneeLoadCap} cap` : ""}
                    {ticket.recommendedSlaPolicy ? ` | ${ticket.recommendedSlaPolicy}` : ""}
                  </p>
                  {ticket.recommendedAssigneePool.length ? (
                    <p>Pool: {ticket.recommendedAssigneePool.join(", ")}</p>
                  ) : null}
                  <p>{ticket.reasons.join(" | ")}</p>
                </div>
                <div className="workspace-inline-actions">
                  <button className="button button-secondary" type="button" onClick={() => setActiveTicketId(ticket.id)}>
                    Open
                  </button>
                  {!ticket.assignedTo ? (
                    <button className="button button-secondary" type="button" onClick={() => void handleClaimTicket(ticket.id)}>
                      Claim
                    </button>
                  ) : null}
                </div>
              </div>
            )) : <p className="muted">No ownership actions are currently queued.</p>}
          </div>
        </article>

        <article className="panel auth-card">
          <div className="eyebrow">Follow-Up Queue</div>
          <h2>Customer closure actions</h2>
          <div className="workspace-metrics">
            <div><strong>Visible</strong><p>{followUpSummary?.total ?? followUpQueue.length}</p></div>
            <div><strong>Actionable</strong><p>{followUpSummary?.actionable ?? 0}</p></div>
            <div><strong>Prepared</strong><p>{followUpSummary?.prepared ?? 0}</p></div>
            <div><strong>Executed</strong><p>{followUpSummary?.executed ?? 0}</p></div>
            <div><strong>Selectable</strong><p>{followUpSummary?.selectedEligible ?? 0}</p></div>
            {followUpTypeOptions
              .filter((option) => option !== "ALL")
              .map((option) => (
                <div key={option}>
                  <strong>{formatFollowUpTypeLabel(option)}</strong>
                  <p>{followUpSummary?.byType?.[option] ?? 0}</p>
                </div>
              ))}
          </div>
          <form className="auth-form workspace-form" action={(formData) => {
            setFollowUpTypeFilter(String(formData.get("followUpType") ?? "ALL") as (typeof followUpTypeOptions)[number]);
            setFollowUpChannelFilter(
              String(formData.get("followUpChannel") ?? "ALL") as "ALL" | DeskFollowUpQueueItem["recommendedChannel"]
            );
            setFollowUpStateFilter(
              String(formData.get("followUpState") ?? "ALL") as (typeof followUpStateOptions)[number]
            );
            setFollowUpAssignedFilter(
              String(formData.get("followUpAssigned") ?? "ALL") as (typeof followUpAssignedOptions)[number]
            );
            void loadDesk(activeTicketId || undefined);
          }}>
            <label className="field">
              <span>Type</span>
              <select name="followUpType" defaultValue={followUpTypeFilter}>
                {followUpTypeOptions.map((option) => (
                  <option key={option} value={option}>{formatFollowUpTypeLabel(option)}</option>
                ))}
              </select>
            </label>
            <label className="field">
              <span>Channel</span>
              <select name="followUpChannel" defaultValue={followUpChannelFilter}>
                <option value="ALL">All channels</option>
                <option value="EMAIL">Email</option>
                <option value="LIVE_CHAT">Linked live chat</option>
                <option value="ORIGIN_MAIL_SEND">Origin mail thread</option>
              </select>
            </label>
            <label className="field">
              <span>State</span>
              <select name="followUpState" defaultValue={followUpStateFilter}>
                {followUpStateOptions.map((option) => (
                  <option key={option} value={option}>{option}</option>
                ))}
              </select>
            </label>
            <label className="field">
              <span>Assignment</span>
              <select name="followUpAssigned" defaultValue={followUpAssignedFilter}>
                {followUpAssignedOptions.map((option) => (
                  <option key={option} value={option}>{option}</option>
                ))}
              </select>
            </label>
            <div className="workspace-inline-actions">
              <button className="button button-secondary" type="submit">Apply queue filters</button>
              <button
                className="button button-secondary"
                type="button"
                onClick={() => setSelectedFollowUpIds(followUpQueue.filter((item) => item.isSelectable).map((item) => item.id))}
              >
                Select visible
              </button>
              <button
                className="button button-secondary"
                type="button"
                onClick={() =>
                  setSelectedFollowUpIds(
                    followUpQueue
                      .filter((item) => item.isSelectable)
                      .map((item) => item.id)
                  )
                }
              >
                Select eligible
              </button>
              <button className="button button-secondary" type="button" onClick={() => setSelectedFollowUpIds([])}>
                Clear selection
              </button>
              <button className="button button-secondary" type="button" onClick={() => handleExportFollowUpQueue("json")}>
                Export queue JSON
              </button>
              <button className="button button-secondary" type="button" onClick={() => handleExportFollowUpQueue("csv")}>
                Export queue CSV
              </button>
              <button className="button button-secondary" type="button" onClick={() => void handlePrepareSelectedFollowUpQueue()}>
                Prepare selected
              </button>
              <button className="button button-primary" type="button" onClick={() => void handleExecuteSelectedFollowUpQueue()}>
                Send selected
              </button>
              <button className="button button-primary" type="button" onClick={() => void handleExecuteVisibleFollowUpQueue()}>
                Send visible
              </button>
            </div>
          </form>
          <div className="workspace-list">
            {followUpQueue.length ? followUpQueue.map((ticket) => (
              <div className="workspace-list-item" key={ticket.id}>
                <div>
                  <label className="checkbox-row">
                    <input
                      type="checkbox"
                      checked={selectedFollowUpIds.includes(ticket.id)}
                      disabled={!ticket.isSelectable}
                      onChange={() => setSelectedFollowUpIds((current) => toggleFollowUpSelection(current, ticket.id))}
                    />
                    <span>{ticket.isSelectable ? "Select" : "Locked"}</span>
                  </label>
                  <strong>{ticket.title}</strong>
                  <p>{ticket.inbox} | {ticket.priority} | {ticket.status}</p>
                  <p>{formatFollowUpTypeLabel(ticket.type)}</p>
                  <p>Queue state: {formatFollowUpStateLabel(ticket.followUpState)}</p>
                  <p>{ticket.reason}</p>
                  <p>Next: {ticket.recommendedAction} via {formatDeskRecommendedChannel(ticket.recommendedChannel)}</p>
                  <p>
                    Last update mode: {formatDeskUpdateModeLabel(ticket.lastCustomerUpdateMode ?? "NONE")}
                    {" | "}
                    Last touch: {ticket.lastCustomerTouchAt ? new Date(ticket.lastCustomerTouchAt).toLocaleString() : "No customer touch yet"}
                  </p>
                  <p>
                    Prepared: {ticket.lastPreparedFollowUpAt ? new Date(ticket.lastPreparedFollowUpAt).toLocaleString() : "Never"}
                    {" | "}
                    Executed: {ticket.lastExecutedFollowUpAt ? new Date(ticket.lastExecutedFollowUpAt).toLocaleString() : "Never"}
                  </p>
                </div>
                <div className="workspace-inline-actions">
                  <button className="button button-secondary" type="button" onClick={() => setActiveTicketId(ticket.id)}>
                    Open
                  </button>
                  <button
                    className="button button-secondary"
                    type="button"
                    disabled={!ticket.isSelectable}
                    onClick={() => void handlePrepareFollowUpQueueAction(ticket)}
                  >
                    Prepare
                  </button>
                  <button
                    className="button button-primary"
                    type="button"
                    disabled={!ticket.isSelectable}
                    onClick={() => void handleExecuteFollowUpQueueAction(ticket)}
                  >
                    Send now
                  </button>
                  {!ticket.assignedTo ? (
                    <button className="button button-secondary" type="button" onClick={() => void handleClaimTicket(ticket.id)}>
                      Claim
                    </button>
                  ) : null}
                </div>
              </div>
            )) : <p className="muted">No customer follow-up actions are currently queued.</p>}
          </div>
        </article>

        <article className="panel auth-card">
          <div className="eyebrow">Routing policy</div>
          <h2>Tenant-owned rules</h2>
          <form
            key={JSON.stringify(routingPolicySettings)}
            className="auth-form workspace-form"
            action={(formData) => void handleSaveRoutingPolicySettings(formData)}
          >
            <label className="checkbox-row">
              <input name="autoApplyOnManualCreate" type="checkbox" defaultChecked={routingPolicySettings.autoApplyOnManualCreate} />
              <span>Auto-apply routing on manual Desk ticket create</span>
            </label>
            <label className="checkbox-row">
              <input name="autoApplyOnMailEscalation" type="checkbox" defaultChecked={routingPolicySettings.autoApplyOnMailEscalation} />
              <span>Auto-apply routing on Mail escalations</span>
            </label>
            <label className="checkbox-row">
              <input name="autoApplyOnLiveChatEscalation" type="checkbox" defaultChecked={routingPolicySettings.autoApplyOnLiveChatEscalation} />
              <span>Auto-apply routing on linked Live Chat escalations</span>
            </label>
            <label className="checkbox-row">
              <input name="autoApplyOnPublicEscalation" type="checkbox" defaultChecked={routingPolicySettings.autoApplyOnPublicEscalation} />
              <span>Auto-apply routing on public live-chat escalations</span>
            </label>
            <button className="button button-secondary" type="submit">Save routing settings</button>
          </form>
          <form className="auth-form workspace-form" action={(formData) => void handleCreateRoutingRule(formData)}>
            <label className="field"><span>Rule title</span><input name="title" placeholder="Billing or refund traffic" required /></label>
            <label className="field"><span>Match keywords</span><input name="matchAny" placeholder="refund, invoice, gst, payment failed" required /></label>
            <label className="field"><span>Target inbox</span><input name="inbox" placeholder="Billing" required /></label>
            <label className="field"><span>Priority</span><select name="priority" defaultValue="MEDIUM">{priorityOptions.map((priority) => <option key={priority} value={priority}>{priority}</option>)}</select></label>
            <label className="field"><span>Assigned-to hint</span><input name="assignedToHint" placeholder="Finance queue owner" /></label>
            <label className="field"><span>Assignee pool</span><input name="assigneePool" placeholder="Asha, Ravi, Mina" /></label>
            <label className="field"><span>Max open tickets per assignee</span><input name="maxOpenTicketsPerAssignee" type="number" min={1} max={100} placeholder="3" /></label>
            <label className="field"><span>SLA policy</span><input name="slaPolicy" placeholder="same-day" /></label>
            <label className="field"><span>Tags</span><input name="tags" placeholder="billing, payments" /></label>
            {routingPolicyMessage ? <p className="muted">{routingPolicyMessage}</p> : null}
            <button className="button button-secondary" type="submit">Add routing rule</button>
          </form>
          <div className="workspace-list">
            {routingPolicy.length ? routingPolicy.map((rule) => (
              <div className="workspace-list-item" key={rule.id}>
                <div>
                  <strong>{rule.title}</strong>
                  <p>{rule.matchAny.join(", ")}</p>
                  <p>{rule.inbox} | {rule.priority}{rule.slaPolicy ? ` | ${rule.slaPolicy}` : ""}</p>
                  {rule.assigneePool.length ? (
                    <p>
                      Pool: {rule.assigneePool.join(", ")}
                      {rule.maxOpenTicketsPerAssignee ? ` | cap ${rule.maxOpenTicketsPerAssignee}` : ""}
                    </p>
                  ) : rule.maxOpenTicketsPerAssignee ? (
                    <p>Load cap: {rule.maxOpenTicketsPerAssignee}</p>
                  ) : null}
                </div>
                <div className="workspace-inline-actions">
                  <span>{rule.assignedToHint ?? "No owner hint"}</span>
                  <button className="button button-secondary" type="button" onClick={() => void handleDeleteRoutingRule(rule.id)}>
                    Delete
                  </button>
                </div>
              </div>
            )) : <p className="muted">No tenant routing rules yet. Desk will use fallback heuristics until you add one.</p>}
          </div>
        </article>

        <article className="panel auth-card">
          <div className="eyebrow">Ticket intake</div>
          <h2>Create support ticket</h2>
          <form className="auth-form workspace-form" action={(formData) => void handleCreateTicket(formData)}>
            <label className="field"><span>Title</span><input name="title" placeholder="Payment page is failing for customer" required /></label>
            <label className="field"><span>Description</span><textarea name="description" rows={4} placeholder="Describe the issue, impact, and customer context." required /></label>
            <label className="field"><span>Requester email</span><input name="requesterEmail" type="email" placeholder="customer@company.com" required /></label>
            <label className="field"><span>Requester name</span><input name="requesterName" placeholder="Ramesh Kumar" /></label>
            <label className="field"><span>Channel</span><select name="channel" defaultValue="WEB"><option value="WEB">Web</option><option value="EMAIL">Email</option><option value="CHAT">Chat</option><option value="WHATSAPP">WhatsApp</option><option value="PHONE">Phone</option><option value="SOCIAL">Social</option></select></label>
            <label className="field"><span>Priority</span><select name="priority" defaultValue="MEDIUM"><option value="LOW">Low</option><option value="MEDIUM">Medium</option><option value="HIGH">High</option><option value="URGENT">Urgent</option></select></label>
            <label className="field"><span>Inbox</span><input name="inbox" defaultValue="Support" /></label>
            <label className="field"><span>Source label</span><input name="sourceLabel" placeholder="Help widget, WhatsApp bot, founder inbox" /></label>
            <label className="field"><span>SLA policy</span><input name="slaPolicy" placeholder="24h-first-response" /></label>
            <label className="field"><span>Tags</span><input name="tags" placeholder="billing, checkout" /></label>
            {ticketMessage ? <p className="muted">{ticketMessage}</p> : null}
            <button className="button button-secondary" type="submit">Create ticket</button>
          </form>
        </article>

        <article className="panel auth-card workspace-wide">
          <div className="eyebrow">Queue filters</div>
          <h2>Omnichannel routing</h2>
          <form className="auth-form workspace-form" action={(formData) => {
            setQuery(String(formData.get("query") ?? "").trim());
            void loadDesk();
          }}>
            <label className="field"><span>Status</span><select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}><option value="">All</option>{statusOptions.map((status) => <option key={status} value={status}>{status}</option>)}</select></label>
            <label className="field"><span>Inbox</span><input value={inboxFilter} onChange={(event) => setInboxFilter(event.target.value)} placeholder="Support, Escalations, Billing" /></label>
            <label className="field"><span>Channel</span><select value={channelFilter} onChange={(event) => setChannelFilter(event.target.value)}>{channelOptions.map((channel) => <option key={channel} value={channel}>{channel}</option>)}</select></label>
            <label className="field"><span>Search</span><input name="query" defaultValue={query} placeholder="Search title, requester, or description" /></label>
            <button className="button button-secondary" type="submit">Apply filters</button>
          </form>
        </article>

        <article className="panel auth-card">
          <div className="eyebrow">Queue</div>
          <h2>Recent tickets</h2>
          <div className="workspace-list">
            {tickets.length ? tickets.map((ticket) => (
              <button
                key={ticket.id}
                type="button"
                className={`workspace-list-item workspace-list-button${activeTicket?.id === ticket.id ? " is-active" : ""}`}
                onClick={() => setActiveTicketId(ticket.id)}
              >
                <div>
                  <strong>{ticket.title}</strong>
                  <p>{ticket.requesterEmail} | {ticket.inbox}</p>
                  <p>{ticket.channel} | {ticket.priority}</p>
                </div>
                <span>{ticket.status}</span>
              </button>
            )) : <p className="muted">{loading ? "Loading tickets..." : "No tickets yet."}</p>}
          </div>
        </article>

        <article className="panel auth-card workspace-wide">
          <div className="eyebrow">Ticket detail</div>
          <h2>{activeTicket?.title ?? "Choose a ticket"}</h2>
          <p className="muted">{activeTicket?.aiSummary ?? activeTicket?.description ?? "Select a ticket to review details."}</p>
          {activeTicket ? (
            <>
              <div className="build-runtime-grid">
                <div className="workspace-list-item">
                  <div>
                    <strong>SLA</strong>
                    <p>{activeTicket.slaPolicy ?? "No SLA policy"}</p>
                  </div>
                  <span>{activeTicket.slaDueAt ? new Date(activeTicket.slaDueAt).toLocaleString() : "No due date"}</span>
                </div>
                <div className="workspace-list-item">
                  <div>
                    <strong>First response</strong>
                    <p>{activeTicket.firstResponseAt ? new Date(activeTicket.firstResponseAt).toLocaleString() : "Pending"}</p>
                  </div>
                  <span>{activeTicket.sourceLabel ?? activeTicket.channel}</span>
                </div>
                <div className="workspace-list-item">
                  <div>
                    <strong>CSAT</strong>
                    <p>{activeTicket.csatScore ? `${activeTicket.csatScore}/5` : "Pending"}</p>
                  </div>
                  <div className="workspace-inline-actions">
                    {activeTicket.publicToken ? (
                      <>
                        <Link className="button button-secondary" href={getSupportTicketUrl(activeTicket.publicToken)} target="_blank">
                          Open public status
                        </Link>
                        <button
                          className="button button-secondary"
                          type="button"
                          onClick={() => void handleCopySupportLink(getSupportTicketUrl(activeTicket.publicToken!), "Public status link")}
                        >
                          Copy status link
                        </button>
                      </>
                    ) : null}
                    {(activeTicket.status === "RESOLVED" || activeTicket.status === "CLOSED") ? (
                      <>
                        <Link className="button button-secondary" href={getSupportFeedbackUrl(activeTicket.id)} target="_blank">
                          Open feedback page
                        </Link>
                        <button
                          className="button button-secondary"
                          type="button"
                          onClick={() => void handleCopySupportLink(getSupportFeedbackUrl(activeTicket.id), "Feedback link")}
                        >
                          Copy feedback link
                        </button>
                      </>
                    ) : (
                      <span>{activeTicket.assignedTo ?? "Unassigned"}</span>
                    )}
                  </div>
                </div>
              </div>

              <div className="build-runtime-grid">
                <div className="workspace-list-item">
                  <div>
                    <strong>SLA state</strong>
                    <p>
                      {!activeTicket.slaDueAt
                        ? "No SLA due time"
                        : new Date(activeTicket.slaDueAt).getTime() < Date.now() && activeTicket.status !== "RESOLVED" && activeTicket.status !== "CLOSED"
                          ? "Breached"
                          : activeTicket.firstResponseAt
                            ? "Responded"
                            : "Pending first response"}
                    </p>
                    <p>{activeTicket.slaDueAt ? new Date(activeTicket.slaDueAt).toLocaleString() : "No target set"}</p>
                  </div>
                  <div className="workspace-inline-actions">
                    <button className="button button-secondary" type="button" onClick={() => void handleClaimTicket(activeTicket.id)}>
                      Claim ticket
                    </button>
                    <button className="button button-secondary" type="button" onClick={() => void handleEscalateSla(activeTicket.id)}>
                      Escalate SLA
                    </button>
                  </div>
                </div>
                {readiness ? (
                  <div className="workspace-list-item">
                    <div>
                      <strong>Closure readiness</strong>
                      <p>
                        Resolve: {readiness.resolved.ready ? "Ready" : "Blocked"} | Close: {readiness.closed.ready ? "Ready" : "Blocked"}
                      </p>
                      <p>
                        Customer follow-up: {readiness.summary.hasCustomerFollowUp ? "Done" : "Missing"} | Customer waiting: {readiness.summary.customerWaiting ? "Yes" : "No"}
                      </p>
                      <p>
                        Linked chat: {readiness.summary.linkedConversationStatus ?? "Not linked"} | Field handoff: {readiness.summary.linkedWorkOrderId ? "Created" : "Not created"}
                      </p>
                    </div>
                    <span>{readiness.summary.assignedTo ?? "Unassigned"}</span>
                  </div>
                ) : null}
                {readiness?.resolved.blockers.length
                  ? readiness.resolved.blockers.map((blocker) => (
                      <div className="workspace-list-item" key={blocker}>
                        <div>
                          <strong>Resolve blocker</strong>
                          <p>{blocker}</p>
                        </div>
                        <span>Blocked</span>
                      </div>
                    ))
                  : null}
                {readiness?.closed.warnings.length
                  ? readiness.closed.warnings.map((warning) => (
                      <div className="workspace-list-item" key={warning}>
                        <div>
                          <strong>Closure warning</strong>
                          <p>{warning}</p>
                        </div>
                        <span>Review</span>
                      </div>
                    ))
                  : null}
                {activeTicket.automationState?.lastCustomerUpdateSentAt ? (
                  <div className="workspace-list-item">
                    <div>
                      <strong>Last customer update</strong>
                      <p>{new Date(activeTicket.automationState.lastCustomerUpdateSentAt).toLocaleString()}</p>
                      <p>
                        {activeTicket.automationState.lastCustomerUpdateMode === "PREVIEW"
                          ? "Preview-only because SMTP is not configured"
                          : activeTicket.automationState.lastCustomerUpdateMode === "LIVE_CHAT"
                            ? "Delivered through linked live chat"
                            : activeTicket.automationState.lastCustomerUpdateMode === "MAIL_DRAFT"
                              ? "Drafted into the origin mail thread"
                              : activeTicket.automationState.lastCustomerUpdateMode === "MAIL_THREAD"
                                ? "Sent into the origin mail thread"
                                : "Delivered by email"}
                      </p>
                    </div>
                    <span>{activeTicket.requesterEmail}</span>
                  </div>
                ) : null}
                {latestSharedArticle ? (
                  <div className="workspace-list-item">
                    <div>
                      <strong>Latest KB handoff</strong>
                      <p>{latestSharedArticle.title}</p>
                      <p>
                        {latestSharedArticle.audience === "INTERNAL"
                          ? "Prepared as an internal note"
                          : "Prepared as a customer follow-up"}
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
                {activeTicket.automationState?.origin?.type === "PUBLIC_HELP" ||
                activeTicket.automationState?.origin?.type === "PUBLIC_HELP_LIVE_CHAT" ? (
                  <div className="workspace-list-item">
                    <div>
                      <strong>Help article origin</strong>
                      <p>{activeTicket.automationState.origin.articleTitle ?? "Public help article"}</p>
                      <p>{activeTicket.automationState.origin.articleCategory ?? "Help Center"}</p>
                    </div>
                    <div className="workspace-inline-actions">
                      <Link
                        className="button button-secondary"
                        href={
                          activeTicket.automationState.origin.articleUrl ??
                          getPublicArticleUrl(activeTicket.automationState.origin.articleSlug ?? "")
                        }
                        target="_blank"
                      >
                        Open article
                      </Link>
                      <button className="button button-secondary" type="button" onClick={handlePrepareOriginReply}>
                        Prepare follow-up
                      </button>
                    </div>
                  </div>
                ) : null}
                {activeTicket.automationState?.origin?.type === "MAIL_THREAD" ? (
                  <div className="workspace-list-item">
                    <div>
                      <strong>Origin mail thread</strong>
                      <p>{activeTicket.automationState.origin.threadSubject ?? activeTicket.title}</p>
                      <p>{activeTicket.automationState.origin.accountEmail ?? "Mailbox unavailable"}</p>
                    </div>
                    <div className="workspace-inline-actions">
                      <Link className="button button-secondary" href="/workspace/mail">
                        Open Mail
                      </Link>
                      <button className="button button-secondary" type="button" onClick={() => void handleReplyToOriginMail(false)}>
                        Draft thread reply
                      </button>
                      <button className="button button-primary" type="button" onClick={() => void handleReplyToOriginMail(true)}>
                        Send thread reply
                      </button>
                    </div>
                  </div>
                ) : null}
                {routingRecommendation ? (
                  <div className="workspace-list-item">
                    <div>
                      <strong>Routing recommendation</strong>
                      <p>
                        Inbox: {routingRecommendation.inbox} | Priority: {routingRecommendation.priority}
                      </p>
                      <p>{routingRecommendation.reasons.join(" | ")}</p>
                      <p>Tags: {routingRecommendation.tags.join(", ")}</p>
                    </div>
                    <div className="workspace-inline-actions">
                      <span>{routingRecommendation.assignedToHint}</span>
                      <button
                        className="button button-secondary"
                        type="button"
                        onClick={() => void handleApplyRoutingRecommendation()}
                      >
                        Apply routing
                      </button>
                    </div>
                  </div>
                ) : null}
                <div className="workspace-list-item">
                  <div>
                    <strong>Linked chat</strong>
                    <p>
                      {timeline?.linkedConversation
                        ? timeline.linkedConversation.visitorName ??
                          timeline.linkedConversation.visitorEmail ??
                          timeline.linkedConversation.id
                        : "No linked conversation"}
                    </p>
                  </div>
                  <span>{timeline?.linkedConversation?.status ?? "Not linked"}</span>
                </div>
                {activeTicket.linkedConversationId ? (
                  <div className="workspace-list-item">
                    <div style={{ flex: 1 }}>
                      <strong>Resolve linked support pair</strong>
                      <p>Resolve the linked live chat and this ticket together, with the same final note.</p>
                      <textarea
                        rows={3}
                        value={linkedResolutionNote}
                        onChange={(event) => setLinkedResolutionNote(event.target.value)}
                        placeholder="Final answer, workaround, or closure note sent back through the linked chat."
                      />
                      {linkedResolutionMessage ? <p className="muted">{linkedResolutionMessage}</p> : null}
                    </div>
                    <div className="workspace-inline-actions">
                      <button className="button button-primary" type="button" onClick={() => void handleResolveLinkedSupport()}>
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

              <form className="auth-form workspace-form" action={(formData) => void handleUpdateTicket(formData)}>
                <label className="field"><span>Status</span><select name="status" defaultValue={activeTicket.status}>{statusOptions.map((status) => <option key={status} value={status}>{status}</option>)}</select></label>
                <label className="field"><span>Priority</span><select name="priority" defaultValue={activeTicket.priority}>{priorityOptions.map((priority) => <option key={priority} value={priority}>{priority}</option>)}</select></label>
                <label className="field"><span>Assigned to</span><input name="assignedTo" defaultValue={activeTicket.assignedTo ?? ""} placeholder="user id or agent label" /></label>
                <label className="field"><span>Inbox</span><input name="inbox" defaultValue={activeTicket.inbox} /></label>
                <label className="field"><span>Source label</span><input name="sourceLabel" defaultValue={activeTicket.sourceLabel ?? ""} /></label>
                <label className="field"><span>SLA policy</span><input name="slaPolicy" defaultValue={activeTicket.slaPolicy ?? ""} /></label>
                <label className="field"><span>AI summary</span><textarea name="aiSummary" rows={3} defaultValue={activeTicket.aiSummary ?? ""} /></label>
                <label className="field">
                  <span>Resolution note</span>
                  <textarea
                    name="resolutionNote"
                    rows={3}
                    placeholder="Required when resolving or closing. Capture the fix, workaround, or closure reason."
                  />
                </label>
                <label className="field"><span>CSAT score</span><input name="csatScore" type="number" min={1} max={5} defaultValue={activeTicket.csatScore ?? undefined} /></label>
                <label className="field"><span>CSAT feedback</span><textarea name="csatFeedback" rows={2} defaultValue={activeTicket.csatFeedback ?? ""} /></label>
                {updateMessage ? <p className="muted">{updateMessage}</p> : null}
                <button className="button button-secondary" type="submit">Update ticket</button>
              </form>

              <form className="auth-form workspace-form" id="desk-dispatch-form" action={(formData) => void handleDispatch(formData)}>
                <label className="field"><span>Field site address</span><textarea name="siteAddress" rows={3} placeholder="Customer location for onsite work order" required /></label>
                <label className="field"><span>Field assignee</span><input name="assignedTo" defaultValue={activeTicket.assignedTo ?? ""} placeholder="Technician id or label" /></label>
                <label className="field"><span>Scheduled visit</span><input name="scheduledFor" type="datetime-local" /></label>
                <label className="field"><span>Priority</span><select name="priority" defaultValue={activeTicket.priority}>{priorityOptions.map((priority) => <option key={priority} value={priority}>{priority}</option>)}</select></label>
                <label className="field"><span>Dispatch notes</span><textarea name="notes" rows={3} placeholder="Access details, tools, or spare parts to carry." /></label>
                {dispatchMessage ? <p className="muted">{dispatchMessage}</p> : null}
                <button className="button button-primary" type="submit">Create Field Work Order</button>
              </form>

              <div className="workspace-list">
                {deskMacroDefinitions.map((macro) => (
                  <div className="workspace-list-item" key={macro.key}>
                    <div>
                      <strong>{macro.title}</strong>
                      <p>{macro.description}</p>
                    </div>
                    <button
                      className="button button-secondary"
                      type="button"
                      onClick={() => void handleApplyDeskMacro(macro.key)}
                    >
                      Apply macro
                    </button>
                  </div>
                ))}
                {macroMessage ? <p className="muted">{macroMessage}</p> : null}
                {automationActions.length ? (
                  automationActions.map((action) => (
                    <div className="workspace-list-item" key={action.id}>
                      <div>
                        <strong>{action.title}</strong>
                        <p>{action.description}</p>
                      </div>
                      <div className="workspace-inline-actions">
                        <span>{action.tone}</span>
                        <button
                          className="button button-secondary"
                          type="button"
                          onClick={() => void handleRunAutomationAction(action)}
                        >
                          Run action
                        </button>
                      </div>
                    </div>
                  ))
                ) : null}
                {(activeTicket.kbSuggestions ?? []).length ? activeTicket.kbSuggestions!.map((suggestion) => (
                  <div className="workspace-list-item" key={suggestion}>
                    <div>
                      <strong>Suggested KB article</strong>
                      <p>{suggestion}</p>
                    </div>
                    <span>Knowledge shell</span>
                  </div>
                )) : <p className="muted">No KB suggestions yet.</p>}
              </div>

              <form className="auth-form workspace-form" action={(formData) => void handleKnowledgeSearch(formData)}>
                <label className="field">
                  <span>Knowledge lookup</span>
                  <input
                    name="kbQuery"
                    value={kbQuery}
                    onChange={(event) => setKbQuery(event.target.value)}
                    placeholder="Search published help articles for this ticket"
                  />
                </label>
                {kbMessage ? <p className="muted">{kbMessage}</p> : null}
                <div className="workspace-inline-actions">
                  <button className="button button-secondary" type="submit">Search knowledge</button>
                  <button
                    className="button button-primary"
                    type="button"
                    onClick={() => void handleCreateKnowledgeDraftFromTicket()}
                  >
                    Create KB draft
                  </button>
                </div>
              </form>

              {replyDraft ? (
                <div className="workspace-list-item">
                  <div>
                    <strong>Reply draft</strong>
                    <p>
                      Confidence: {replyDraft.confidence} |{" "}
                      {replyDraft.suggestedArticle
                        ? `${replyDraft.suggestedArticle.title} | ${replyDraft.suggestedArticle.category}`
                        : "No article match yet"}
                    </p>
                  </div>
                  <div className="workspace-inline-actions">
                    <button
                      className="button button-secondary"
                      type="button"
                      onClick={() => void handleGenerateDeskReplyDraft("SUMMARY")}
                    >
                      Summary draft
                    </button>
                    <button
                      className="button button-secondary"
                      type="button"
                      onClick={() => void handleGenerateDeskReplyDraft("DETAIL")}
                    >
                      Detailed draft
                    </button>
                    <button
                      className="button button-secondary"
                      type="button"
                      onClick={() => void handleGenerateDeskReplyDraft("PORTAL")}
                    >
                      Portal draft
                    </button>
                    <button
                      className="button button-primary"
                      type="button"
                      onClick={() => void handleSendDraftAsCustomerReply()}
                    >
                      Send as customer reply
                    </button>
                    <button
                      className="button button-secondary"
                      type="button"
                      onClick={() => void handleSendCustomerUpdate()}
                    >
                      Send to customer
                    </button>
                    {activeTicket.automationState?.origin?.type === "MAIL_THREAD" ? (
                      <>
                        <button
                          className="button button-secondary"
                          type="button"
                          onClick={() => void handleReplyToOriginMail(false)}
                        >
                          Save mail draft
                        </button>
                        <button
                          className="button button-secondary"
                          type="button"
                          onClick={() => void handleReplyToOriginMail(true)}
                        >
                          Send via Mail
                        </button>
                      </>
                    ) : null}
                  </div>
                </div>
              ) : null}

              {latestKnowledgeDraft ? (
                <div className="workspace-list-item">
                  <div>
                    <strong>Knowledge draft</strong>
                    <p>
                      {latestKnowledgeDraft.articleTitle} | {latestKnowledgeDraft.articleCategory ?? "General"} |{" "}
                      {latestKnowledgeDraft.articleStatus ?? "DRAFT"}
                    </p>
                  </div>
                  <div className="workspace-inline-actions">
                    <Link className="button button-secondary" href="/workspace/knowledge-base">
                      Open Knowledge Base
                    </Link>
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
                        {article.visibility === "PUBLIC" ? (
                          <Link className="button button-secondary" href={getPublicArticleUrl(article.slug, article.tenantSlug)} target="_blank">
                            Open article
                          </Link>
                        ) : null}
                        <button
                          className="button button-secondary"
                          type="button"
                          onClick={() => {
                            void logArticleShare(article, "CUSTOMER");
                            handleInsertArticle(article, "reply");
                          }}
                        >
                          Use in reply
                        </button>
                        <button
                          className="button button-secondary"
                          type="button"
                          onClick={() => {
                            void logArticleShare(article, "INTERNAL");
                            handleInsertArticle(article, "internal");
                          }}
                        >
                          Use in note
                        </button>
                        {article.visibility === "PUBLIC" ? (
                          <button
                            className="button button-secondary"
                            type="button"
                            onClick={() => void handleCopyArticleLink(article)}
                          >
                            Copy link
                          </button>
                        ) : null}
                      </div>
                    </div>
                  ))
                ) : (
                  <p className="muted">No article matches loaded yet.</p>
                )}
              </div>

              <div className="workspace-list">
                <div className="workspace-list-item">
                  <div>
                    <strong>Automation state</strong>
                    <p>Triage: {activeTicket.automationState?.triage ?? "PENDING"}</p>
                    <p>CSAT: {activeTicket.automationState?.csat ?? "PENDING"}</p>
                  </div>
                  <span>{activeTicket.automationState?.lastUpdate ? new Date(activeTicket.automationState.lastUpdate).toLocaleString() : "No updates"}</span>
                </div>
              </div>

              <div className="workspace-list">
                {(timeline?.timeline ?? []).length ? (
                  timeline!.timeline.map((entry) => (
                    <div className="workspace-list-item" key={entry.id}>
                      <div>
                        <strong>{formatDeskTimelineEntry(entry).title}</strong>
                        <p>{formatDeskTimelineEntry(entry).description}</p>
                      </div>
                      <span>{new Date(entry.createdAt).toLocaleString()}</span>
                    </div>
                  ))
                ) : (
                  <p className="muted">No cross-app timeline events yet.</p>
                )}
              </div>

              <div className="workspace-list">
                {activeTicket.comments.length ? activeTicket.comments.map((comment) => (
                  <div className="workspace-list-item" key={comment.id}>
                    <div>
                      <strong>{comment.isInternal ? "Internal note" : "Reply"}</strong>
                      <p>{comment.body}</p>
                    </div>
                    <span>{new Date(comment.createdAt).toLocaleString()}</span>
                  </div>
                )) : <p className="muted">No comments yet.</p>}
              </div>

              <form className="auth-form workspace-form" action={(formData) => void handleComment(formData)}>
                <label className="field"><span>Add note</span><textarea name="body" rows={5} value={commentDraft} onChange={(event) => setCommentDraft(event.target.value)} placeholder="Add internal note or customer reply." required /></label>
                <div className="workspace-inline-actions">
                  <button className="button button-secondary" type="button" onClick={handlePrepareCustomerPortalReply}>
                    Insert customer portal links
                  </button>
                  <label className="field" style={{ minWidth: 220 }}>
                    <span>Delivery channel</span>
                    <select value={deliveryChannel} onChange={(event) => setDeliveryChannel(event.target.value as DeskCustomerUpdateChannel)}>
                      <option value="AUTO">Auto-select best channel</option>
                      <option value="EMAIL">Email</option>
                      {activeTicket.linkedConversationId ? <option value="LIVE_CHAT">Linked live chat</option> : null}
                      {activeTicket.automationState?.origin?.type === "MAIL_THREAD" ? (
                        <>
                          <option value="ORIGIN_MAIL_DRAFT">Origin mail draft</option>
                          <option value="ORIGIN_MAIL_SEND">Origin mail send</option>
                        </>
                      ) : null}
                    </select>
                  </label>
                  <button className="button button-secondary" type="button" onClick={() => void handleSendCustomerUpdate()}>
                    Send customer update
                  </button>
                  {activeTicket.automationState?.origin?.type === "MAIL_THREAD" ? (
                    <>
                      <button className="button button-secondary" type="button" onClick={() => void handleReplyToOriginMail(false)}>
                        Save mail draft
                      </button>
                      <button className="button button-secondary" type="button" onClick={() => void handleReplyToOriginMail(true)}>
                        Send via Mail
                      </button>
                    </>
                  ) : null}
                </div>
                <label className="checkbox-row"><input name="isInternal" type="checkbox" checked={commentInternal} onChange={(event) => setCommentInternal(event.target.checked)} /><span>Internal note only</span></label>
                {commentMessage ? <p className="muted">{commentMessage}</p> : null}
                {deliveryMessage ? <p className="muted">{deliveryMessage}</p> : null}
                <button className="button button-primary" type="submit">Add comment</button>
              </form>
            </>
          ) : null}
          {error ? <p className="form-error">{error}</p> : null}
        </article>
      </section>
    </SiteFrame>
  );
}
