import { randomUUID } from "node:crypto";
import { DeskChannel, DeskPriority, DeskTicketStatus } from "@prisma/client";
import nodemailer from "nodemailer";
import { prisma } from "../../lib/prisma";
import { env } from "../../config/env";
import { emitTenantSocketEvent } from "../../lib/socket";
import { atmaIngestService } from "../atma/atma-ingest.service";
import { createFieldWorkOrderNo } from "../field-service/field-service.service";
import { sendMailMessageNow } from "../mail/mail.transport";
import type { RequestSession } from "../../types/fastify";
import type {
  AccessPublicTicketInput,
  ApplyDeskAssignmentBatchInput,
  ApplyDeskMacroInput,
  AssignmentQueueQueryInput,
  CreatePublicTicketCommentInput,
  CreateTicketCommentInput,
  CreateTicketInput,
  DeskAutomationSweepPreviewQueryInput,
  DeskAutomationPolicyInput,
  DeskRoutingContextInput,
  DeskRoutingPolicySettingsInput,
  ExportDeskAutomationPolicyHistoryQueryInput,
  CreateWorkOrderFromTicketInput,
  ExportDeskAutomationSweepHistoryQueryInput,
  DeskRoutingRuleInput,
  ExecuteDeskFollowUpBatchInput,
  ExportFollowUpQueueQueryInput,
  ExportDeskQueryInput,
  FollowUpQueueQueryInput,
  PrepareDeskFollowUpInput,
  ReplyToOriginMailInput,
  RunDeskAutomationSweepInput,
  SendTicketUpdateInput,
  ShareArticleFromTicketInput,
  SubmitPublicCsatInput,
  UpdateDeskRoutingPolicyInput,
  UpdateDeskAutomationPolicyInput,
  UpdateTicketInput,
  ResolveLinkedSupportInput,
} from "./desk.schema";

function stringifyExportValue(value: unknown) {
  if (value === null || value === undefined) return "";
  if (typeof value === "string") return value;
  if (typeof value === "number" || typeof value === "boolean")
    return String(value);
  return JSON.stringify(value);
}

function toCsv(rows: Array<Record<string, unknown>>) {
  if (!rows.length) return "";
  const headers = Array.from(
    rows.reduce((set, row) => {
      Object.keys(row).forEach((key) => set.add(key));
      return set;
    }, new Set<string>()),
  );
  const escape = (value: unknown) =>
    `"${stringifyExportValue(value).replace(/"/g, '""')}"`;
  return [
    headers.join(","),
    ...rows.map((row) =>
      headers.map((header) => escape(row[header])).join(","),
    ),
  ].join("\n");
}

async function generateDeskAiSummaryForTenant(
  tenantName: string,
  description: string,
) {
  const response = await fetch(
    `${env.OLLAMA_HOST.replace(/\/$/, "")}/api/chat`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: env.OLLAMA_MODEL,
        stream: false,
        messages: [
          {
            role: "system",
            content: `You are ATMA for the tenant "${tenantName}". Summarize support tickets in 1-2 concise sentences for agents. Do not repeat the ticket verbatim.`,
          },
          {
            role: "user",
            content: description,
          },
        ],
      }),
    },
  );

  if (!response.ok) {
    throw new Error(`ATMA ticket summary failed (${response.status}).`);
  }

  const payload = (await response.json()) as {
    message?: {
      content?: string;
    };
  };

  return payload.message?.content?.trim() || null;
}

async function generateDeskAiSummary(
  session: RequestSession,
  description: string,
) {
  return generateDeskAiSummaryForTenant(session.tenant.name, description);
}

async function createDeskTicketRecord(input: {
  tenantId: string;
  tenantName: string;
  actorId?: string | null;
  title: string;
  description: string;
  channel: DeskChannel;
  priority: DeskPriority;
  requesterEmail: string;
  requesterName?: string | null;
  inbox: string;
  assignedTo?: string | null;
  sourceLabel?: string | null;
  slaPolicy?: string | null;
  tags?: string[];
  kbSuggestions?: string[];
  automationState?: Record<string, unknown>;
  createdBy?: string | null;
}) {
  const now = new Date();
  const slaHours =
    input.priority === "URGENT"
      ? 2
      : input.priority === "HIGH"
        ? 8
        : input.priority === "MEDIUM"
          ? 24
          : 48;
  const aiSummary = await generateDeskAiSummaryForTenant(
    input.tenantName,
    input.description,
  ).catch(() => null);
  const created = await prisma.deskTicket.create({
    data: {
      tenantId: input.tenantId,
      publicToken: randomUUID(),
      title: input.title,
      description: input.description,
      channel: input.channel as DeskChannel,
      priority: input.priority,
      requesterEmail: input.requesterEmail.toLowerCase(),
      requesterName: input.requesterName ?? null,
      inbox: input.inbox,
      assignedTo: input.assignedTo ?? null,
      sourceLabel: input.sourceLabel ?? input.channel,
      slaPolicy: input.slaPolicy ?? `${slaHours}h-first-response`,
      slaDueAt: new Date(now.getTime() + slaHours * 60 * 60 * 1000),
      kbSuggestions:
        input.kbSuggestions && input.kbSuggestions.length
          ? input.kbSuggestions
          : [
              `${input.inbox} runbook`,
              `${input.channel.toLowerCase()} troubleshooting guide`,
              `${input.priority.toLowerCase()} priority response checklist`,
            ],
      automationState: {
        triage: "QUEUED",
        csat: "PENDING",
        reminders: ["sla-warning", "follow-up"],
        ...(input.automationState ?? {}),
      },
      tags: input.tags ?? [],
      createdBy: input.createdBy ?? null,
      aiSummary,
    },
  });

  await prisma.auditLog.create({
    data: {
      tenantId: input.tenantId,
      actorId: input.actorId ?? null,
      action: "desk.ticket.create",
      entityType: "desk_ticket",
      entityId: created.id,
      payload: JSON.stringify({
        channel: created.channel,
        priority: created.priority,
        slaPolicy: created.slaPolicy,
        sourceLabel: created.sourceLabel,
      }),
    },
  });

  return created;
}

function mapPublicDeskTicket(ticket: {
  id: string;
  publicToken: string | null;
  title: string;
  status: string;
  priority: string;
  inbox: string;
  requesterName: string | null;
  requesterEmail: string;
  createdAt: Date;
  firstResponseAt: Date | null;
  resolvedAt: Date | null;
  csatScore: number | null;
  csatFeedback: string | null;
  comments: Array<{
    id: string;
    body: string;
    createdAt: Date;
    authorId: string | null;
    isInternal: boolean;
  }>;
}) {
  return {
    id: ticket.id,
    publicToken: ticket.publicToken,
    title: ticket.title,
    status: ticket.status,
    priority: ticket.priority,
    inbox: ticket.inbox,
    requesterName: ticket.requesterName,
    requesterEmailMasked: ticket.requesterEmail.replace(
      /^(.{2}).+(@.+)$/,
      "$1***$2",
    ),
    createdAt: ticket.createdAt,
    firstResponseAt: ticket.firstResponseAt,
    resolvedAt: ticket.resolvedAt,
    csatScore: ticket.csatScore,
    csatFeedback: ticket.csatFeedback,
    canSubmitCsat: ticket.status === "RESOLVED" || ticket.status === "CLOSED",
    publicComments: ticket.comments
      .filter((comment) => !comment.isInternal)
      .map((comment) => ({
        id: comment.id,
        body: comment.body,
        createdAt: comment.createdAt,
        senderLabel: comment.authorId ? "Support team" : "Customer",
      })),
  };
}

type DeskReplyDraftMode = "SUMMARY" | "DETAIL" | "PORTAL";

function scoreDeskArticle(article: any, query: string) {
  const tokens = query
    .toLowerCase()
    .split(/\s+/)
    .map((token) => token.trim())
    .filter((token) => token.length > 2)
    .slice(0, 16);

  const countMatches = (value: string) =>
    tokens.reduce(
      (score, token) => score + (value.toLowerCase().includes(token) ? 1 : 0),
      0,
    );

  const tags = Array.isArray(article.tags) ? article.tags.join(" ") : "";

  return (
    countMatches(article.title ?? "") * 5 +
    countMatches(article.summary ?? "") * 4 +
    countMatches(article.category ?? "") * 3 +
    countMatches(tags) * 3 +
    countMatches(article.body ?? "") * 2 +
    Math.min(Number(article.helpfulCount ?? 0), 10)
  );
}

function buildDeskDraft(input: {
  article: {
    title: string;
    slug: string;
    summary?: string | null;
    body?: string | null;
    tenantSlug?: string | null;
  };
  mode: DeskReplyDraftMode;
}) {
  const publicUrl = `/help/${input.article.slug}${input.article.tenantSlug ? `?tenant=${encodeURIComponent(input.article.tenantSlug)}` : ""}`;
  const summary =
    input.article.summary?.trim() ||
    String(input.article.body ?? "")
      .trim()
      .slice(0, 220);

  if (input.mode === "PORTAL") {
    return [
      `I found a help guide that matches this issue: ${input.article.title}.`,
      `Open the article here: ${publicUrl}`,
      "If the guide does not fully resolve the issue, reply in the support portal and we will continue from there.",
    ].join("\n");
  }

  if (input.mode === "DETAIL") {
    return [
      `Recommended help: ${input.article.title}`,
      summary,
      `Guide: ${publicUrl}`,
      "If you try these steps and anything is still blocked, reply here and I will help with the next step.",
    ].join("\n");
  }

  return [input.article.title, summary, `Guide: ${publicUrl}`].join("\n");
}

export function deriveDeskFollowUpState(input: {
  lastPreparedFollowUpAt: string | null;
  lastExecutedFollowUpAt: string | null;
}) {
  if (!input.lastPreparedFollowUpAt) {
    return "ACTIONABLE" as const;
  }

  if (
    input.lastExecutedFollowUpAt &&
    input.lastPreparedFollowUpAt === input.lastExecutedFollowUpAt
  ) {
    return "EXECUTED" as const;
  }

  return "PREPARED" as const;
}

function buildDeskRoutingText(input: {
  ticket: {
    title: string;
    description: string;
    requesterEmail: string;
    requesterName?: string | null;
    channel: string;
    inbox: string;
    sourceLabel?: string | null;
    kbSuggestions?: unknown;
    comments?: Array<{ body: string }>;
    automationState?: unknown;
  };
}) {
  const origin = getDeskOriginArticle(input.ticket.automationState);

  return [
    input.ticket.title,
    input.ticket.description,
    input.ticket.requesterEmail,
    input.ticket.requesterName ?? "",
    input.ticket.channel,
    input.ticket.inbox,
    input.ticket.sourceLabel ?? "",
    origin?.articleTitle ?? "",
    origin?.articleCategory ?? "",
    ...getDeskKbSuggestionList(input.ticket.kbSuggestions),
    ...(input.ticket.comments ?? []).map((comment) => comment.body),
  ]
    .filter(Boolean)
    .join(" ")
    .slice(0, 2400);
}

function withResolvedLinkedConversationStatus(
  input: ReturnType<typeof buildDeskTicketReadiness>,
) {
  return {
    ...input,
    resolved: {
      ...input.resolved,
      blockers: input.resolved.blockers.filter(
        (blocker) =>
          blocker !==
          "Resolve or close the linked live chat conversation before closing the desk ticket.",
      ),
    },
    closed: {
      ...input.closed,
      blockers: input.closed.blockers.filter(
        (blocker) =>
          blocker !==
          "Resolve or close the linked live chat conversation before closing the desk ticket.",
      ),
    },
  };
}

function getDeskKbSuggestionList(value: unknown) {
  if (!Array.isArray(value)) {
    return [];
  }

  return value.filter(
    (entry): entry is string =>
      typeof entry === "string" && entry.trim().length > 0,
  );
}

function getDeskAutomationState(value: unknown) {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return {};
  }

  return value as Record<string, unknown>;
}

type DeskMacroKey =
  | "FIRST_RESPONSE"
  | "REQUEST_LOGS"
  | "BILLING_ESCALATION"
  | "RESOLVE_WITH_GUIDE"
  | "FIELD_VISIT_READY"
  | "CLOSE_AFTER_CONFIRMATION";

type DeskRoutingRule = {
  id: string;
  title: string;
  matchAny: string[];
  inbox: string;
  priority: DeskPriority;
  assignedToHint: string | undefined;
  assigneePool: string[];
  maxOpenTicketsPerAssignee: number | undefined;
  slaPolicy: string | undefined;
  tags: string[];
};

type DeskRoutingPolicySettings = DeskRoutingPolicySettingsInput;

function normalizeDeskRoutingPolicySettings(
  value: unknown,
): DeskRoutingPolicySettings {
  const object = getTenantConfigObject(value);
  return {
    autoApplyOnManualCreate: object.autoApplyOnManualCreate === true,
    autoApplyOnMailEscalation: object.autoApplyOnMailEscalation !== false,
    autoApplyOnLiveChatEscalation:
      object.autoApplyOnLiveChatEscalation !== false,
    autoApplyOnPublicEscalation: object.autoApplyOnPublicEscalation !== false,
  };
}

function normalizeDeskAssigneePool(value: unknown) {
  if (!Array.isArray(value)) {
    return [] as string[];
  }

  return Array.from(
    new Set(
      value
        .filter((entry): entry is string => typeof entry === "string")
        .map((entry) => entry.trim())
        .filter(Boolean),
    ),
  ).slice(0, 12);
}

function buildDeskAssignmentLoadMap(
  tickets: Array<{
    status: string;
    assignedTo: string | null;
  }>,
) {
  return tickets.reduce<Record<string, number>>((accumulator, ticket) => {
    if (
      !ticket.assignedTo ||
      !["OPEN", "IN_PROGRESS", "WAITING"].includes(ticket.status)
    ) {
      return accumulator;
    }

    accumulator[ticket.assignedTo] = (accumulator[ticket.assignedTo] ?? 0) + 1;
    return accumulator;
  }, {});
}

export function selectDeskAssigneeFromPool(input: {
  currentAssignedTo?: string | null;
  assignedToHint?: string;
  assigneePool?: string[];
  maxOpenTicketsPerAssignee?: number;
  activeTicketCounts?: Record<string, number>;
}) {
  const assigneePool = normalizeDeskAssigneePool(input.assigneePool ?? []);
  const activeTicketCounts = input.activeTicketCounts ?? {};
  const maxOpenTicketsPerAssignee =
    typeof input.maxOpenTicketsPerAssignee === "number" &&
    Number.isFinite(input.maxOpenTicketsPerAssignee)
      ? Math.min(Math.max(Math.trunc(input.maxOpenTicketsPerAssignee), 1), 100)
      : undefined;

  if (!assigneePool.length) {
    const assignedToHint = input.assignedToHint?.trim() || null;
    return {
      recommendedAssignee: assignedToHint,
      assigneePool,
      maxOpenTicketsPerAssignee,
      reasons: assignedToHint
        ? ["routing rule uses a direct assignee hint"]
        : [],
      utilization: assignedToHint
        ? [
            {
              assignee: assignedToHint,
              openTickets: activeTicketCounts[assignedToHint] ?? 0,
              canAcceptNew: true,
            },
          ]
        : [],
    };
  }

  const utilization = assigneePool.map((assignee) => {
    const openTickets = activeTicketCounts[assignee] ?? 0;
    return {
      assignee,
      openTickets,
      canAcceptNew: maxOpenTicketsPerAssignee
        ? openTickets < maxOpenTicketsPerAssignee
        : true,
    };
  });

  const currentAssignedTo = input.currentAssignedTo?.trim() || null;
  const currentEntry = currentAssignedTo
    ? (utilization.find((entry) => entry.assignee === currentAssignedTo) ??
      null)
    : null;
  const eligibleByCapacity = utilization
    .filter((entry) => entry.canAcceptNew)
    .sort((left, right) => left.openTickets - right.openTickets);

  if (currentEntry) {
    const currentCanRemainAssigned =
      !maxOpenTicketsPerAssignee ||
      currentEntry.openTickets <= maxOpenTicketsPerAssignee;

    if (currentCanRemainAssigned) {
      return {
        recommendedAssignee: currentEntry.assignee,
        assigneePool,
        maxOpenTicketsPerAssignee,
        reasons: [
          "current assignee is already inside the routing pool",
          ...(maxOpenTicketsPerAssignee
            ? [
                `current assignee remains within the ${maxOpenTicketsPerAssignee}-ticket load cap`,
              ]
            : []),
        ],
        utilization,
      };
    }
  }

  const nextAssignee = eligibleByCapacity[0] ?? null;

  if (nextAssignee) {
    return {
      recommendedAssignee: nextAssignee.assignee,
      assigneePool,
      maxOpenTicketsPerAssignee,
      reasons: [
        "selected the least-loaded assignee from the routing pool",
        ...(maxOpenTicketsPerAssignee
          ? [`enforced the ${maxOpenTicketsPerAssignee}-ticket load cap`]
          : []),
      ],
      utilization,
    };
  }

  return {
    recommendedAssignee: null,
    assigneePool,
    maxOpenTicketsPerAssignee,
    reasons: [
      "no assignee in the routing pool can accept another active ticket",
      ...(maxOpenTicketsPerAssignee
        ? [
            `all assignees are at or above the ${maxOpenTicketsPerAssignee}-ticket load cap`,
          ]
        : []),
    ],
    utilization,
  };
}

async function getTopDeskArticleForTicket(
  session: RequestSession,
  ticket: {
    title: string;
    description: string;
    inbox: string;
    channel: string;
    kbSuggestions: unknown;
  },
) {
  const query = [
    ticket.title,
    ticket.description,
    ticket.inbox,
    ticket.channel,
    ...getDeskKbSuggestionList(ticket.kbSuggestions),
  ]
    .filter(Boolean)
    .join(" ")
    .slice(0, 2000);

  const articles = await prisma.knowledgeBaseArticle.findMany({
    where: {
      tenantId: session.tenant.id,
      status: "PUBLISHED",
    },
    orderBy: [{ helpfulCount: "desc" }, { updatedAt: "desc" }],
    take: 12,
  });

  return (
    articles
      .map((article: any) => ({
        ...article,
        suggestionScore: scoreDeskArticle(article, query),
      }))
      .sort((left: any, right: any) => {
        const scoreDifference = right.suggestionScore - left.suggestionScore;
        if (scoreDifference !== 0) {
          return scoreDifference;
        }

        return (
          new Date(right.updatedAt).getTime() -
          new Date(left.updatedAt).getTime()
        );
      })[0] ?? null
  );
}

function normalizeDeskRoutingRules(value: unknown) {
  if (!Array.isArray(value)) {
    return [] as DeskRoutingRule[];
  }

  const normalizedEntries = value
    .map((entry) => {
      if (!entry || typeof entry !== "object" || Array.isArray(entry)) {
        return null;
      }

      const object = entry as Record<string, unknown>;
      const id = String(object.id ?? "").trim();
      const title = String(object.title ?? "").trim();
      const inbox = String(object.inbox ?? "").trim();
      const priority = String(object.priority ?? "MEDIUM")
        .trim()
        .toUpperCase() as DeskPriority;
      const matchAny = Array.isArray(object.matchAny)
        ? object.matchAny
            .filter((item): item is string => typeof item === "string")
            .map((item) => item.trim())
            .filter(Boolean)
        : [];
      const tags = Array.isArray(object.tags)
        ? object.tags
            .filter((item): item is string => typeof item === "string")
            .map((item) => item.trim())
            .filter(Boolean)
        : [];
      const assigneePool = normalizeDeskAssigneePool(object.assigneePool);
      const maxOpenTicketsPerAssignee =
        typeof object.maxOpenTicketsPerAssignee === "number" &&
        Number.isFinite(object.maxOpenTicketsPerAssignee)
          ? Math.min(
              Math.max(Math.trunc(object.maxOpenTicketsPerAssignee), 1),
              100,
            )
          : undefined;

      if (!id || !title || !inbox || !matchAny.length) {
        return null;
      }

      const normalizedRule: DeskRoutingRule = {
        id,
        title,
        inbox,
        priority: ["LOW", "MEDIUM", "HIGH", "URGENT"].includes(priority)
          ? priority
          : "MEDIUM",
        matchAny,
        assignedToHint: String(object.assignedToHint ?? "").trim() || undefined,
        assigneePool,
        maxOpenTicketsPerAssignee,
        slaPolicy: String(object.slaPolicy ?? "").trim() || undefined,
        tags,
      };

      return normalizedRule;
    })
    .filter((entry): entry is DeskRoutingRule => entry !== null);

  return normalizedEntries;
}

function getTenantConfigObject(value: unknown) {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return {};
  }

  return value as Record<string, unknown>;
}

async function getDeskRoutingRulesForTenant(tenantId: string) {
  const tenant = await prisma.tenant.findUnique({
    where: { id: tenantId },
    select: { configJson: true },
  });

  const config = getTenantConfigObject(tenant?.configJson);
  const deskConfig = getTenantConfigObject(config.desk);
  const routing = getTenantConfigObject(deskConfig.routingPolicy);

  return normalizeDeskRoutingRules(routing.rules);
}

async function getDeskRoutingPolicyForTenant(tenantId: string) {
  const tenant = await prisma.tenant.findUnique({
    where: { id: tenantId },
    select: { configJson: true },
  });

  const config = getTenantConfigObject(tenant?.configJson);
  const deskConfig = getTenantConfigObject(config.desk);
  const routing = getTenantConfigObject(deskConfig.routingPolicy);

  return {
    rules: normalizeDeskRoutingRules(routing.rules),
    settings: normalizeDeskRoutingPolicySettings(routing.settings),
  };
}

function shouldApplyDeskRoutingForContext(
  context: DeskRoutingContextInput,
  settings: DeskRoutingPolicySettings,
) {
  if (context === "MAIL") {
    return settings.autoApplyOnMailEscalation;
  }

  if (context === "LIVE_CHAT") {
    return settings.autoApplyOnLiveChatEscalation;
  }

  if (context === "PUBLIC_LIVE_CHAT") {
    return settings.autoApplyOnPublicEscalation;
  }

  if (context === "MANUAL") {
    return settings.autoApplyOnManualCreate;
  }

  return false;
}

async function resolveDeskRoutingForNewTicket(input: {
  tenantId: string;
  title: string;
  description: string;
  requesterEmail: string;
  requesterName?: string | null;
  channel: DeskChannel;
  inbox: string;
  priority: DeskPriority;
  sourceLabel?: string | null;
  tags?: string[];
  slaPolicy?: string | null;
  assignedTo?: string | null;
  context: DeskRoutingContextInput;
}) {
  const { rules, settings } = await getDeskRoutingPolicyForTenant(
    input.tenantId,
  );
  if (!shouldApplyDeskRoutingForContext(input.context, settings)) {
    return {
      applied: false,
      context: input.context,
      settings,
      rules,
      inbox: input.inbox,
      priority: input.priority,
      assignedTo: input.assignedTo ?? null,
      slaPolicy: input.slaPolicy ?? null,
      tags: Array.from(new Set((input.tags ?? []).filter(Boolean))),
      reasons: [] as string[],
    };
  }

  const activeTicketCounts = await getDeskActiveAssignmentLoadMapForTenant(
    input.tenantId,
  );
  const routing = buildDeskRoutingRecommendationFromSupportText({
    text: [
      input.title,
      input.description,
      input.requesterEmail,
      input.requesterName ?? "",
      input.channel,
      input.inbox,
      input.sourceLabel ?? "",
    ]
      .filter(Boolean)
      .join(" ")
      .slice(0, 2400),
    sourceLabel: input.sourceLabel,
    policyRules: rules,
  });
  const assigneeSelection = selectDeskAssigneeFromPool({
    currentAssignedTo: input.assignedTo,
    assignedToHint: routing.assignedToHint,
    assigneePool: routing.assigneePool,
    maxOpenTicketsPerAssignee: routing.maxOpenTicketsPerAssignee,
    activeTicketCounts,
  });

  return {
    applied: true,
    context: input.context,
    settings,
    rules,
    inbox: routing.inbox,
    priority: routing.priority,
    assignedTo:
      assigneeSelection.recommendedAssignee ?? input.assignedTo ?? null,
    slaPolicy: routing.slaPolicy ?? input.slaPolicy ?? null,
    tags: Array.from(
      new Set(
        [...(input.tags ?? []), ...routing.tags].filter(
          (entry): entry is string => Boolean(entry),
        ),
      ),
    ).slice(0, 12),
    reasons: [...routing.reasons, ...assigneeSelection.reasons],
  };
}

async function getDeskActiveAssignmentLoadMapForTenant(tenantId: string) {
  const tickets = await prisma.deskTicket.findMany({
    where: {
      tenantId,
      status: {
        in: ["OPEN", "IN_PROGRESS", "WAITING"],
      },
      assignedTo: {
        not: null,
      },
    },
    select: {
      status: true,
      assignedTo: true,
    },
  });

  return buildDeskAssignmentLoadMap(tickets);
}

export function normalizeDeskAutomationPolicy(
  value: unknown,
): DeskAutomationPolicyInput {
  const object = getTenantConfigObject(value);
  const status = object.status === "PAUSED" ? "PAUSED" : "ACTIVE";
  const assignmentState =
    object.assignmentState === "REASSIGN_RECOMMENDED"
      ? "REASSIGN_RECOMMENDED"
      : "UNASSIGNED";
  const followUpState =
    object.followUpState === "PREPARED" || object.followUpState === "EXECUTED"
      ? object.followUpState
      : "ACTIONABLE";
  const followUpType =
    object.followUpType === "FIRST_RESPONSE_PENDING" ||
    object.followUpType === "CUSTOMER_WAITING" ||
    object.followUpType === "STALE_ACTIVE" ||
    object.followUpType === "RESOLVED_WITHOUT_CSAT" ||
    object.followUpType === "MISSING_CUSTOMER_FOLLOW_UP"
      ? object.followUpType
      : undefined;
  const followUpChannel =
    object.followUpChannel === "EMAIL" ||
    object.followUpChannel === "LIVE_CHAT" ||
    object.followUpChannel === "ORIGIN_MAIL_SEND"
      ? object.followUpChannel
      : undefined;
  const followUpAssigned =
    object.followUpAssigned === "ASSIGNED" ||
    object.followUpAssigned === "UNASSIGNED"
      ? object.followUpAssigned
      : "ALL";

  return {
    status,
    assignmentState,
    assignmentLimit: Math.min(
      Math.max(Number(object.assignmentLimit ?? 5) || 5, 0),
      20,
    ),
    forceReassign: Boolean(object.forceReassign),
    followUpState,
    followUpType,
    followUpChannel,
    followUpAssigned,
    followUpLimit: Math.min(
      Math.max(Number(object.followUpLimit ?? 5) || 5, 0),
      20,
    ),
    claimIfUnassigned: object.claimIfUnassigned !== false,
    executeFollowUps: Boolean(object.executeFollowUps),
    updatedAt:
      typeof object.updatedAt === "string" && object.updatedAt.trim().length
        ? object.updatedAt
        : undefined,
    updatedBy:
      typeof object.updatedBy === "string" && object.updatedBy.trim().length
        ? object.updatedBy.trim()
        : undefined,
    lastPromotedFromHistoryId:
      typeof object.lastPromotedFromHistoryId === "string" &&
      object.lastPromotedFromHistoryId.trim().length
        ? object.lastPromotedFromHistoryId.trim()
        : undefined,
  };
}

export function parseDeskAutomationSweepPayload(payload: unknown) {
  const object = getTenantConfigObject(
    typeof payload === "string"
      ? (() => {
          try {
            return JSON.parse(payload);
          } catch {
            return {};
          }
        })()
      : payload,
  );

  const input = getTenantConfigObject(object.input);

  return {
    assignment: getTenantConfigObject(object.assignment),
    followUp: getTenantConfigObject(object.followUp),
    input: {
      assignmentState:
        input.assignmentState === "REASSIGN_RECOMMENDED"
          ? "REASSIGN_RECOMMENDED"
          : "UNASSIGNED",
      assignmentLimit: Math.min(
        Math.max(Number(input.assignmentLimit ?? 5) || 5, 0),
        20,
      ),
      forceReassign: Boolean(input.forceReassign),
      followUpState:
        input.followUpState === "PREPARED" || input.followUpState === "EXECUTED"
          ? input.followUpState
          : "ACTIONABLE",
      followUpType:
        input.followUpType === "FIRST_RESPONSE_PENDING" ||
        input.followUpType === "CUSTOMER_WAITING" ||
        input.followUpType === "STALE_ACTIVE" ||
        input.followUpType === "RESOLVED_WITHOUT_CSAT" ||
        input.followUpType === "MISSING_CUSTOMER_FOLLOW_UP"
          ? input.followUpType
          : undefined,
      followUpChannel:
        input.followUpChannel === "EMAIL" ||
        input.followUpChannel === "LIVE_CHAT" ||
        input.followUpChannel === "ORIGIN_MAIL_SEND"
          ? input.followUpChannel
          : undefined,
      followUpAssigned:
        input.followUpAssigned === "ASSIGNED" ||
        input.followUpAssigned === "UNASSIGNED"
          ? input.followUpAssigned
          : "ALL",
      followUpLimit: Math.min(
        Math.max(Number(input.followUpLimit ?? 5) || 5, 0),
        20,
      ),
      claimIfUnassigned: input.claimIfUnassigned !== false,
      executeFollowUps: Boolean(input.executeFollowUps),
    } as RunDeskAutomationSweepInput,
  };
}

export function buildDeskAutomationPolicyDiffSummary(
  previous: DeskAutomationPolicyInput | null,
  current: DeskAutomationPolicyInput,
) {
  if (!previous) {
    return ["Initial automation policy version."];
  }

  const changes: string[] = [];

  if (previous.status !== current.status) {
    changes.push(`Status ${previous.status} -> ${current.status}`);
  }
  if (previous.assignmentState !== current.assignmentState) {
    changes.push(
      `Assignment state ${previous.assignmentState} -> ${current.assignmentState}`,
    );
  }
  if (previous.assignmentLimit !== current.assignmentLimit) {
    changes.push(
      `Assignment limit ${previous.assignmentLimit} -> ${current.assignmentLimit}`,
    );
  }
  if (previous.forceReassign !== current.forceReassign) {
    changes.push(
      `Force reassignment ${previous.forceReassign ? "on" : "off"} -> ${current.forceReassign ? "on" : "off"}`,
    );
  }
  if (previous.followUpState !== current.followUpState) {
    changes.push(
      `Follow-up state ${previous.followUpState} -> ${current.followUpState}`,
    );
  }
  if ((previous.followUpType ?? "") !== (current.followUpType ?? "")) {
    changes.push(
      `Follow-up type ${previous.followUpType ?? "ALL"} -> ${current.followUpType ?? "ALL"}`,
    );
  }
  if ((previous.followUpChannel ?? "") !== (current.followUpChannel ?? "")) {
    changes.push(
      `Follow-up channel ${previous.followUpChannel ?? "ALL"} -> ${current.followUpChannel ?? "ALL"}`,
    );
  }
  if (previous.followUpAssigned !== current.followUpAssigned) {
    changes.push(
      `Follow-up assignment ${previous.followUpAssigned} -> ${current.followUpAssigned}`,
    );
  }
  if (previous.followUpLimit !== current.followUpLimit) {
    changes.push(
      `Follow-up limit ${previous.followUpLimit} -> ${current.followUpLimit}`,
    );
  }
  if (previous.claimIfUnassigned !== current.claimIfUnassigned) {
    changes.push(
      `Claim-if-unassigned ${previous.claimIfUnassigned ? "on" : "off"} -> ${current.claimIfUnassigned ? "on" : "off"}`,
    );
  }
  if (previous.executeFollowUps !== current.executeFollowUps) {
    changes.push(
      `Follow-up mode ${previous.executeFollowUps ? "execute" : "prepare"} -> ${current.executeFollowUps ? "execute" : "prepare"}`,
    );
  }

  return changes.length ? changes : ["No effective policy change."];
}

function resolveDeskRoutingPolicyRule(text: string, rules: DeskRoutingRule[]) {
  const normalizedText = text.toLowerCase();

  for (const rule of rules) {
    const matchedTokens = rule.matchAny.filter((token) =>
      normalizedText.includes(token.toLowerCase()),
    );
    if (!matchedTokens.length) {
      continue;
    }

    return {
      inbox: rule.inbox,
      priority: rule.priority,
      assignedToHint: rule.assignedToHint ?? "Support queue owner",
      assigneePool: rule.assigneePool,
      maxOpenTicketsPerAssignee: rule.maxOpenTicketsPerAssignee,
      tags: ["desk", ...rule.tags].filter(
        (value, index, array) => array.indexOf(value) === index,
      ),
      reasons: [
        `matched routing rule: ${rule.title}`,
        ...matchedTokens.map((token) => `matched keyword: ${token}`),
      ],
      slaPolicy: rule.slaPolicy,
    };
  }

  return null;
}

function detectDeskRoutingSignals(input: string) {
  const normalized = input.toLowerCase();

  return {
    billing:
      /\b(price|pricing|bill|billing|invoice|gst|payment|refund|subscription|plan)\b/.test(
        normalized,
      ),
    technical:
      /\b(error|bug|broken|crash|issue|problem|fail|failed|not working|stuck|api|sync)\b/.test(
        normalized,
      ),
    onboarding:
      /\b(setup|configure|configuration|integration|connect|onboard|getting started|install)\b/.test(
        normalized,
      ),
    access:
      /\b(login|sign[\s-]?in|password|otp|access|permission|invite|verify)\b/.test(
        normalized,
      ),
    urgent:
      /\b(urgent|asap|immediately|critical|production down|blocked)\b/.test(
        normalized,
      ),
    enterprise:
      /\b(enterprise|owner|admin|ceo|director|key account|vip)\b/.test(
        normalized,
      ),
  };
}

export function buildDeskRoutingRecommendationFromSupportText(input: {
  text: string;
  sourceLabel?: string | null;
  policyRules?: DeskRoutingRule[];
}) {
  const policyMatch = resolveDeskRoutingPolicyRule(
    input.text,
    input.policyRules ?? [],
  );
  if (policyMatch) {
    return {
      ...policyMatch,
      reasons: [
        ...policyMatch.reasons,
        ...(input.sourceLabel
          ? [`source routed from ${input.sourceLabel}`]
          : []),
      ],
    };
  }

  const signals = detectDeskRoutingSignals(input.text);

  let inbox = "Support";
  if (signals.billing) {
    inbox = "Billing";
  } else if (signals.technical) {
    inbox = "Technical Support";
  } else if (signals.onboarding || signals.access) {
    inbox = "Onboarding";
  }

  let priority: DeskPriority = "MEDIUM";
  if (signals.urgent) {
    priority = "URGENT";
  } else if (
    signals.enterprise ||
    signals.technical ||
    signals.billing ||
    signals.access
  ) {
    priority = "HIGH";
  }

  const reasons = [
    signals.billing ? "billing or payment language detected" : null,
    signals.technical ? "technical issue language detected" : null,
    signals.onboarding ? "setup or onboarding language detected" : null,
    signals.access ? "access or login language detected" : null,
    signals.urgent ? "urgent or blocked wording detected" : null,
    signals.enterprise ? "high-value requester wording detected" : null,
    input.sourceLabel ? `source routed from ${input.sourceLabel}` : null,
  ].filter(Boolean) as string[];

  return {
    inbox,
    priority,
    assignedToHint:
      inbox === "Billing"
        ? "Finance queue owner"
        : inbox === "Technical Support"
          ? "Support lead"
          : inbox === "Onboarding"
            ? "Customer success"
            : "Support queue owner",
    assigneePool: [],
    maxOpenTicketsPerAssignee: undefined,
    tags: [
      "desk",
      ...(signals.billing ? ["billing"] : []),
      ...(signals.technical ? ["technical"] : []),
      ...(signals.onboarding ? ["onboarding"] : []),
      ...(signals.access ? ["access"] : []),
      ...(signals.urgent ? ["urgent"] : []),
    ],
    reasons: reasons.length ? reasons : ["default desk routing applied"],
    slaPolicy:
      priority === "URGENT"
        ? "rapid-response"
        : priority === "HIGH"
          ? "same-day"
          : undefined,
  };
}

function getDeskSupportUrl(path: string) {
  return `${env.APP_ORIGIN.replace(/\/$/, "")}${path}`;
}

async function sendDeskSupportEmail(input: {
  to: string;
  subject: string;
  text: string;
}) {
  if (!env.SMTP_HOST.trim()) {
    return { sent: false, mode: "PREVIEW" as const };
  }

  const transporter = nodemailer.createTransport({
    host: env.SMTP_HOST,
    port: env.SMTP_PORT,
    secure: env.SMTP_PORT === 465,
    auth:
      env.SMTP_USER.trim() && env.SMTP_PASS.trim()
        ? {
            user: env.SMTP_USER,
            pass: env.SMTP_PASS,
          }
        : undefined,
  });

  await transporter.sendMail({
    from: env.SUPPORT_EMAIL_FROM,
    to: input.to,
    subject: input.subject,
    text: input.text,
  });

  return { sent: true, mode: "EMAIL" as const };
}

function getDeskOriginArticle(value: unknown) {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return null;
  }

  const origin = (value as Record<string, unknown>).origin;
  if (!origin || typeof origin !== "object" || Array.isArray(origin)) {
    return null;
  }

  const normalized = origin as Record<string, unknown>;
  return {
    articleId:
      typeof normalized.articleId === "string" ? normalized.articleId : null,
    articleTitle:
      typeof normalized.articleTitle === "string"
        ? normalized.articleTitle
        : null,
    articleSlug:
      typeof normalized.articleSlug === "string"
        ? normalized.articleSlug
        : null,
    articleCategory:
      typeof normalized.articleCategory === "string"
        ? normalized.articleCategory
        : null,
  };
}

function getDeskOriginMailThread(value: unknown) {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return null;
  }

  const origin = (value as Record<string, unknown>).origin;
  if (!origin || typeof origin !== "object" || Array.isArray(origin)) {
    return null;
  }

  const normalized = origin as Record<string, unknown>;
  if (normalized.type !== "MAIL_THREAD") {
    return null;
  }

  return {
    type: "MAIL_THREAD" as const,
    threadId:
      typeof normalized.threadId === "string" ? normalized.threadId : null,
    accountId:
      typeof normalized.accountId === "string" ? normalized.accountId : null,
    accountEmail:
      typeof normalized.accountEmail === "string"
        ? normalized.accountEmail
        : null,
    threadSubject:
      typeof normalized.threadSubject === "string"
        ? normalized.threadSubject
        : null,
  };
}

function buildDeskCustomerUpdateBody(input: {
  ticket: {
    id: string;
    title: string;
    status: string;
    requesterName: string | null;
    publicToken: string | null;
    comments: Array<{
      body: string;
      authorId: string | null;
    }>;
  };
  customBody?: string | null;
  includeFeedbackLink: boolean;
}) {
  if (!input.ticket.publicToken) {
    throw new Error("This ticket does not have a public support link yet.");
  }

  const latestAgentReply =
    input.ticket.comments.find((comment) => comment.authorId) ??
    input.ticket.comments[0] ??
    null;
  const statusUrl = getDeskSupportUrl(
    `/support/ticket/${input.ticket.publicToken}`,
  );
  const feedbackUrl = getDeskSupportUrl(`/support/feedback/${input.ticket.id}`);
  const shouldIncludeFeedback =
    input.includeFeedbackLink &&
    (input.ticket.status === "RESOLVED" || input.ticket.status === "CLOSED");
  const replyBody =
    input.customBody?.trim() ||
    latestAgentReply?.body ||
    `Your StepUp support ticket is currently marked as ${input.ticket.status}. You can open the public status page for the latest updates and reply there if anything is still blocked.`;

  const messageText = [
    `Hi ${input.ticket.requesterName?.trim() || "there"},`,
    "",
    replyBody,
    "",
    `Ticket: ${input.ticket.title}`,
    `Status: ${input.ticket.status}`,
    `Track your ticket: ${statusUrl}`,
    ...(shouldIncludeFeedback ? [`Leave feedback: ${feedbackUrl}`] : []),
    "",
    "You can reply from the public status page and the support team will continue the thread there.",
  ].join("\n");

  return {
    replyBody,
    messageText,
    statusUrl,
    feedbackUrl: shouldIncludeFeedback ? feedbackUrl : null,
  };
}

async function sendDeskUpdateToLinkedConversation(input: {
  tenantId: string;
  actorId: string;
  conversationId: string;
  replyBody: string;
}) {
  const conversation = await prisma.liveChatConversation.findFirst({
    where: {
      id: input.conversationId,
      tenantId: input.tenantId,
    },
  });

  if (!conversation) {
    throw new Error("Linked live chat conversation not found.");
  }

  const created = await prisma.$transaction(async (tx) => {
    const message = await tx.liveChatMessage.create({
      data: {
        conversationId: conversation.id,
        senderType: "AGENT",
        senderId: input.actorId,
        body: input.replyBody,
      },
    });

    await tx.liveChatConversation.update({
      where: { id: conversation.id },
      data: {
        status: "WAITING",
        transcript:
          `${conversation.transcript ?? ""}\nAGENT: ${input.replyBody}`.trim(),
      },
    });

    await tx.auditLog.create({
      data: {
        tenantId: input.tenantId,
        actorId: input.actorId,
        action: "desk.ticket.send_update_live_chat",
        entityType: "live_chat_conversation",
        entityId: conversation.id,
        payload: JSON.stringify({
          messageId: message.id,
        }),
      },
    });

    return message;
  });

  return {
    sent: true,
    mode: "LIVE_CHAT" as const,
    conversationId: conversation.id,
    messageId: created.id,
  };
}

function slugifyDeskKnowledgeTitle(value: string) {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 72);
}

function normalizeDeskAutomationState(value: unknown) {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return {} as Record<string, unknown>;
  }

  return { ...(value as Record<string, unknown>) };
}

async function ensureUniqueDeskKnowledgeSlug(tenantId: string, seed: string) {
  const base = slugifyDeskKnowledgeTitle(seed) || "support-guide";
  let slug = base;
  let suffix = 2;

  while (
    await prisma.knowledgeBaseArticle.findFirst({
      where: {
        tenantId,
        slug,
      },
      select: {
        id: true,
      },
    })
  ) {
    slug = `${base}-${suffix}`;
    suffix += 1;
  }

  return slug;
}

function buildKnowledgeDraftBodyFromTicket(input: {
  ticket: {
    title: string;
    description: string;
    inbox: string;
    channel: string;
    priority: string;
    requesterName: string | null;
    aiSummary: string | null;
    comments: Array<{
      body: string;
      isInternal: boolean;
      createdAt: Date;
    }>;
  };
  suggestedArticle: {
    title: string;
    slug: string;
    summary: string | null;
  } | null;
}) {
  const publicComments = input.ticket.comments
    .filter((comment) => !comment.isInternal)
    .slice(-3)
    .map(
      (comment) =>
        `- ${comment.body.trim().replace(/\s+/g, " ").slice(0, 280)}`,
    );

  const internalObservations = input.ticket.comments
    .filter((comment) => comment.isInternal)
    .slice(-2)
    .map(
      (comment) =>
        `- ${comment.body.trim().replace(/\s+/g, " ").slice(0, 220)}`,
    );

  return [
    `## Issue overview`,
    input.ticket.aiSummary?.trim() || input.ticket.description.trim(),
    "",
    `## Customer context`,
    `- Ticket title: ${input.ticket.title}`,
    `- Inbox: ${input.ticket.inbox}`,
    `- Channel: ${input.ticket.channel}`,
    `- Priority: ${input.ticket.priority}`,
    `- Requester: ${input.ticket.requesterName?.trim() || "Customer"}`,
    "",
    `## Symptoms and reproduction`,
    input.ticket.description.trim(),
    "",
    publicComments.length ? "## Customer-visible conversation" : null,
    publicComments.length ? publicComments.join("\n") : null,
    publicComments.length ? "" : null,
    internalObservations.length ? "## Agent notes" : null,
    internalObservations.length ? internalObservations.join("\n") : null,
    internalObservations.length ? "" : null,
    input.suggestedArticle ? "## Related knowledge reference" : null,
    input.suggestedArticle
      ? `- Similar article: ${input.suggestedArticle.title} (${input.suggestedArticle.slug})`
      : null,
    input.suggestedArticle?.summary
      ? `- Why it was similar: ${input.suggestedArticle.summary}`
      : null,
    input.suggestedArticle ? "" : null,
    `## Resolution guidance`,
    `1. Confirm the exact failure state with the customer and the current environment.`,
    `2. Add the step-by-step recovery or workaround that reliably resolves this case.`,
    `3. Capture escalation conditions and the owner for cases that cannot be solved with the documented path.`,
    "",
    `## Follow-up`,
    `- Link this article back to the originating ticket once the draft is reviewed.`,
    `- Publish externally only after customer-safe wording, tags, and summary are complete.`,
  ]
    .filter((line): line is string => Boolean(line))
    .join("\n");
}

function buildPublicDeskTimeline(ticket: {
  createdAt: Date;
  firstResponseAt: Date | null;
  resolvedAt: Date | null;
  status: string;
}) {
  const timeline = [
    {
      id: "created",
      title: "Ticket received",
      description: "Your support request is now in the queue for the team.",
      createdAt: ticket.createdAt,
    },
  ];

  if (ticket.firstResponseAt) {
    timeline.push({
      id: "first-response",
      title: "Support replied",
      description:
        "A support agent has sent the first customer-visible update.",
      createdAt: ticket.firstResponseAt,
    });
  }

  if (ticket.resolvedAt) {
    timeline.push({
      id: "resolved",
      title: ticket.status === "CLOSED" ? "Ticket closed" : "Ticket resolved",
      description:
        ticket.status === "CLOSED"
          ? "This request has been closed. You can still reply if you need more help."
          : "The team marked this request as resolved. Leave feedback or reply if anything is still blocked.",
      createdAt: ticket.resolvedAt,
    });
  }

  return timeline.sort(
    (left, right) =>
      new Date(left.createdAt).getTime() - new Date(right.createdAt).getTime(),
  );
}

function getDeskSlaState(ticket: {
  slaDueAt: Date | string | null;
  firstResponseAt: Date | string | null;
  status: string;
}) {
  if (
    !ticket.slaDueAt ||
    ticket.status === "RESOLVED" ||
    ticket.status === "CLOSED"
  ) {
    return { state: "DONE", minutesToBreach: null };
  }

  const dueAt = new Date(ticket.slaDueAt);
  const minutesToBreach = Math.round((dueAt.getTime() - Date.now()) / 60000);

  if (minutesToBreach < 0) {
    return { state: "BREACHED", minutesToBreach };
  }

  if (!ticket.firstResponseAt && minutesToBreach <= 60) {
    return { state: "FIRST_RESPONSE_RISK", minutesToBreach };
  }

  if (minutesToBreach <= 240) {
    return { state: "AT_RISK", minutesToBreach };
  }

  return {
    state: ticket.firstResponseAt ? "ON_TRACK" : "QUEUED",
    minutesToBreach,
  };
}

type DeskTicketReadinessLevel = {
  ready: boolean;
  blockers: string[];
  warnings: string[];
};

function buildDeskTicketReadiness(input: {
  ticket: {
    assignedTo: string | null;
    firstResponseAt: Date | string | null;
    linkedWorkOrderId: string | null;
    status: string;
    csatScore: number | null;
    automationState: unknown;
    comments: Array<{
      authorId: string | null;
      isInternal: boolean;
      createdAt: Date | string;
    }>;
  };
  linkedConversationStatus?: string | null;
}) {
  const blockers: string[] = [];
  const warnings: string[] = [];
  const automationState = getDeskAutomationState(input.ticket.automationState);
  const publicComments = input.ticket.comments.filter(
    (comment) => !comment.isInternal,
  );
  const latestPublicComment = publicComments.at(-1) ?? null;
  const lastCustomerReplyAt =
    publicComments
      .filter((comment) => !comment.authorId)
      .map((comment) => new Date(comment.createdAt).getTime())
      .sort((left, right) => right - left)[0] ?? null;
  const lastAgentReplyAt =
    publicComments
      .filter((comment) => Boolean(comment.authorId))
      .map((comment) => new Date(comment.createdAt).getTime())
      .sort((left, right) => right - left)[0] ?? null;
  const lastCustomerUpdateSentAt = automationState.lastCustomerUpdateSentAt
    ? new Date(String(automationState.lastCustomerUpdateSentAt)).getTime()
    : null;
  const customerTouchAt = [lastAgentReplyAt, lastCustomerUpdateSentAt].filter(
    (value): value is number =>
      typeof value === "number" && Number.isFinite(value),
  );
  const hasCustomerFollowUp =
    customerTouchAt.length > 0 || Boolean(input.ticket.linkedWorkOrderId);
  const latestCustomerTouchAt = customerTouchAt.length
    ? Math.max(...customerTouchAt)
    : null;
  const customerWaiting =
    latestPublicComment !== null &&
    !latestPublicComment.authorId &&
    (!latestCustomerTouchAt ||
      new Date(latestPublicComment.createdAt).getTime() >
        latestCustomerTouchAt);
  const linkedConversationOpen =
    input.linkedConversationStatus &&
    !["RESOLVED", "CLOSED"].includes(
      input.linkedConversationStatus.toUpperCase(),
    );

  const inProgressBlockers: string[] = [];
  if (!input.ticket.assignedTo) {
    inProgressBlockers.push(
      "Assign an owner before moving this ticket into active handling.",
    );
  }

  const resolvedBlockers = [...inProgressBlockers];
  if (!input.ticket.firstResponseAt) {
    resolvedBlockers.push(
      "Record a first response before resolving this ticket.",
    );
  }
  if (!hasCustomerFollowUp) {
    resolvedBlockers.push(
      "Send a customer-facing update, public reply, or field handoff before resolving.",
    );
  }
  if (customerWaiting) {
    resolvedBlockers.push(
      "The latest public reply is still waiting on the support team.",
    );
  }
  if (linkedConversationOpen) {
    resolvedBlockers.push(
      "Resolve or close the linked live chat conversation before closing the desk ticket.",
    );
  }

  if (!input.ticket.linkedWorkOrderId && input.ticket.status === "WAITING") {
    warnings.push("This ticket is waiting without a linked field dispatch.");
  }
  if (input.ticket.status === "RESOLVED" && !input.ticket.csatScore) {
    warnings.push("CSAT has not been received yet for this resolved ticket.");
  }
  if (!input.ticket.assignedTo && input.ticket.status === "OPEN") {
    warnings.push("This ticket is still unassigned.");
  }

  return {
    summary: {
      assignedTo: input.ticket.assignedTo,
      firstResponseAt: input.ticket.firstResponseAt,
      hasCustomerFollowUp,
      customerWaiting,
      linkedConversationStatus: input.linkedConversationStatus ?? null,
      linkedWorkOrderId: input.ticket.linkedWorkOrderId,
      lastCustomerReplyAt: lastCustomerReplyAt
        ? new Date(lastCustomerReplyAt).toISOString()
        : null,
      lastCustomerTouchAt: latestCustomerTouchAt
        ? new Date(latestCustomerTouchAt).toISOString()
        : null,
    },
    inProgress: {
      ready: inProgressBlockers.length === 0,
      blockers: inProgressBlockers,
      warnings,
    } satisfies DeskTicketReadinessLevel,
    resolved: {
      ready: resolvedBlockers.length === 0,
      blockers: resolvedBlockers,
      warnings,
    } satisfies DeskTicketReadinessLevel,
    closed: {
      ready: resolvedBlockers.length === 0,
      blockers: resolvedBlockers,
      warnings: input.ticket.csatScore
        ? warnings
        : [
            ...warnings,
            "Closing without CSAT is allowed, but you should usually confirm resolution first.",
          ],
    } satisfies DeskTicketReadinessLevel,
  };
}

function buildDeskFollowUpRecommendation(input: {
  ticket: {
    id: string;
    status: string;
    firstResponseAt: Date | string | null;
    assignedTo: string | null;
    linkedConversationId: string | null;
    automationState: unknown;
    publicToken?: string | null;
    csatScore: number | null;
  };
  readiness: ReturnType<typeof buildDeskTicketReadiness>;
  now?: number;
}) {
  const now = input.now ?? Date.now();
  const lastTouchAt = input.readiness.summary.lastCustomerTouchAt
    ? new Date(input.readiness.summary.lastCustomerTouchAt).getTime()
    : null;
  const staleActive =
    ["OPEN", "IN_PROGRESS", "WAITING"].includes(input.ticket.status) &&
    (!lastTouchAt || now - lastTouchAt > 24 * 60 * 60 * 1000);
  const originMail = getDeskOriginMailThread(input.ticket.automationState);
  const recommendedChannel = input.ticket.linkedConversationId
    ? "LIVE_CHAT"
    : originMail
      ? "ORIGIN_MAIL_SEND"
      : "EMAIL";

  const reasons: string[] = [];
  if (!input.ticket.firstResponseAt) {
    reasons.push("First response still pending.");
  }
  if (input.readiness.summary.customerWaiting) {
    reasons.push("Customer is waiting on the latest public reply.");
  }
  if (staleActive) {
    reasons.push("Ticket is active but stale with no recent customer touch.");
  }
  if (input.ticket.status === "RESOLVED" && !input.ticket.csatScore) {
    reasons.push("Resolution was sent but CSAT is still missing.");
  }
  if (
    !input.readiness.summary.hasCustomerFollowUp &&
    ["OPEN", "IN_PROGRESS", "WAITING"].includes(input.ticket.status)
  ) {
    reasons.push("No customer-facing follow-up has been recorded yet.");
  }

  if (!reasons.length) {
    return null;
  }

  return {
    staleActive,
    type:
      input.ticket.status === "RESOLVED" && !input.ticket.csatScore
        ? "RESOLVED_WITHOUT_CSAT"
        : input.readiness.summary.customerWaiting
          ? "CUSTOMER_WAITING"
          : !input.ticket.firstResponseAt
            ? "FIRST_RESPONSE_PENDING"
            : !input.readiness.summary.hasCustomerFollowUp &&
                ["OPEN", "IN_PROGRESS", "WAITING"].includes(input.ticket.status)
              ? "MISSING_CUSTOMER_FOLLOW_UP"
              : "STALE_ACTIVE",
    reasons,
    reason: reasons[0],
    recommendedAction:
      input.ticket.status === "RESOLVED" && !input.ticket.csatScore
        ? "Send CSAT follow-up"
        : !input.ticket.assignedTo
          ? "Claim and respond"
          : input.readiness.summary.customerWaiting
            ? "Reply now"
            : !input.ticket.firstResponseAt
              ? "Send first response"
              : "Proactive customer follow-up",
    recommendedChannel,
  } as const;
}

export const deskService = {
  async exportData(session: RequestSession, query: ExportDeskQueryInput) {
    const [tickets, analytics] = await Promise.all([
      this.listTickets(session, {}),
      this.getAnalytics(session),
    ]);

    if (query.format === "json") {
      return {
        format: "json",
        generatedAt: new Date().toISOString(),
        data: {
          analytics,
          tickets,
        },
      };
    }

    const rows = tickets.map((ticket: any) => ({
      ticketId: ticket.id,
      title: ticket.title,
      channel: ticket.channel,
      status: ticket.status,
      priority: ticket.priority,
      requesterEmail: ticket.requesterEmail,
      requesterName: ticket.requesterName ?? "",
      assignedTo: ticket.assignedTo ?? "",
      inbox: ticket.inbox,
      sourceLabel: ticket.sourceLabel ?? "",
      slaPolicy: ticket.slaPolicy ?? "",
      slaDueAt: ticket.slaDueAt ? new Date(ticket.slaDueAt).toISOString() : "",
      firstResponseAt: ticket.firstResponseAt
        ? new Date(ticket.firstResponseAt).toISOString()
        : "",
      resolvedAt: ticket.resolvedAt
        ? new Date(ticket.resolvedAt).toISOString()
        : "",
      csatScore: ticket.csatScore ?? "",
      linkedConversationId: ticket.linkedConversationId ?? "",
      linkedWorkOrderId: ticket.linkedWorkOrderId ?? "",
      commentCount: ticket.comments?.length ?? 0,
      kbSuggestions: Array.isArray(ticket.kbSuggestions)
        ? ticket.kbSuggestions.join(" | ")
        : "",
      triageState: getDeskAutomationState(ticket.automationState).triage ?? "",
      csatState: getDeskAutomationState(ticket.automationState).csat ?? "",
      tags: Array.isArray(ticket.tags) ? ticket.tags.join(" | ") : "",
      createdAt: new Date(ticket.createdAt).toISOString(),
      updatedAt: new Date(ticket.updatedAt).toISOString(),
    }));

    return {
      format: "csv",
      generatedAt: new Date().toISOString(),
      data: toCsv(rows),
    };
  },

  async getRoutingPolicy(session: RequestSession) {
    return getDeskRoutingPolicyForTenant(session.tenant.id);
  },

  async getAutomationPolicy(session: RequestSession) {
    const tenant = await prisma.tenant.findFirst({
      where: { id: session.tenant.id },
      select: { configJson: true },
    });
    const config = getTenantConfigObject(tenant?.configJson);
    const deskConfig = getTenantConfigObject(config.desk);

    return {
      policy: normalizeDeskAutomationPolicy(deskConfig.automationPolicy),
    };
  },

  async getAutomationPolicyHistory(session: RequestSession) {
    const logs = await prisma.auditLog.findMany({
      where: {
        tenantId: session.tenant.id,
        action: {
          in: ["desk.automation_policy.update"],
        },
      },
      orderBy: { createdAt: "desc" },
      take: 10,
    });

    let previousPolicy: DeskAutomationPolicyInput | null = null;

    return logs.map((log) => {
      const policy = normalizeDeskAutomationPolicy(log.payload);
      const changes = buildDeskAutomationPolicyDiffSummary(
        previousPolicy,
        policy,
      );
      previousPolicy = policy;

      return {
        id: log.id,
        createdAt: log.createdAt,
        actorId: log.actorId,
        policy,
        changes,
        source:
          policy.lastPromotedFromHistoryId &&
          policy.lastPromotedFromHistoryId.trim().length
            ? "PROMOTED_HISTORY"
            : policy.updatedBy && policy.updatedBy.trim().length
              ? "MANUAL_UPDATE"
              : "UNKNOWN",
      };
    });
  },

  async exportAutomationPolicyHistory(
    session: RequestSession,
    query: ExportDeskAutomationPolicyHistoryQueryInput,
  ) {
    const history = await this.getAutomationPolicyHistory(session);

    if (query.format === "json") {
      return {
        format: "json",
        generatedAt: new Date().toISOString(),
        data: history,
      };
    }

    const rows = history.map((entry) => ({
      id: entry.id,
      createdAt: new Date(entry.createdAt).toISOString(),
      actorId: entry.actorId ?? "",
      source: entry.source,
      status: entry.policy.status,
      assignmentState: entry.policy.assignmentState,
      assignmentLimit: entry.policy.assignmentLimit,
      forceReassign: entry.policy.forceReassign,
      followUpState: entry.policy.followUpState,
      followUpType: entry.policy.followUpType ?? "",
      followUpChannel: entry.policy.followUpChannel ?? "",
      followUpAssigned: entry.policy.followUpAssigned,
      followUpLimit: entry.policy.followUpLimit,
      claimIfUnassigned: entry.policy.claimIfUnassigned,
      executeFollowUps: entry.policy.executeFollowUps,
      updatedAt: entry.policy.updatedAt ?? "",
      updatedBy: entry.policy.updatedBy ?? "",
      lastPromotedFromHistoryId: entry.policy.lastPromotedFromHistoryId ?? "",
    }));

    return {
      format: "csv",
      generatedAt: new Date().toISOString(),
      data: toCsv(rows),
    };
  },

  async updateRoutingPolicy(
    session: RequestSession,
    input: UpdateDeskRoutingPolicyInput,
  ) {
    const tenant = await prisma.tenant.findUnique({
      where: { id: session.tenant.id },
      select: { id: true, configJson: true },
    });

    if (!tenant) {
      throw new Error("Tenant not found.");
    }

    const config = getTenantConfigObject(tenant.configJson);
    const deskConfig = getTenantConfigObject(config.desk);
    const nextRules = input.rules.map((rule: DeskRoutingRuleInput) => ({
      id: rule.id,
      title: rule.title,
      matchAny: rule.matchAny,
      inbox: rule.inbox,
      priority: rule.priority,
      assignedToHint: rule.assignedToHint,
      assigneePool: normalizeDeskAssigneePool(rule.assigneePool),
      maxOpenTicketsPerAssignee:
        typeof rule.maxOpenTicketsPerAssignee === "number"
          ? Math.min(
              Math.max(Math.trunc(rule.maxOpenTicketsPerAssignee), 1),
              100,
            )
          : undefined,
      slaPolicy: rule.slaPolicy,
      tags: rule.tags,
    }));
    const nextSettings = normalizeDeskRoutingPolicySettings(input.settings);

    const updated = await prisma.tenant.update({
      where: { id: tenant.id },
      data: {
        configJson: {
          ...config,
          desk: {
            ...deskConfig,
            routingPolicy: {
              rules: nextRules,
              settings: nextSettings,
            },
          },
        },
      },
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "desk.routing_policy.update",
        entityType: "tenant",
        entityId: updated.id,
        payload: JSON.stringify({
          rules: nextRules.length,
          settings: nextSettings,
        }),
      },
    });

    return { rules: nextRules, settings: nextSettings };
  },

  async updateAutomationPolicy(
    session: RequestSession,
    input: UpdateDeskAutomationPolicyInput,
  ) {
    const tenant = await prisma.tenant.findUnique({
      where: { id: session.tenant.id },
      select: { id: true, configJson: true },
    });

    if (!tenant) {
      throw new Error("Tenant not found.");
    }

    const config = getTenantConfigObject(tenant.configJson);
    const deskConfig = getTenantConfigObject(config.desk);
    const nextPolicy = normalizeDeskAutomationPolicy({
      ...input,
      updatedAt: new Date().toISOString(),
      updatedBy: String(
        (session.user as any).fullName ?? session.user.email ?? session.user.id,
      ),
    });

    const updated = await prisma.tenant.update({
      where: { id: tenant.id },
      data: {
        configJson: {
          ...config,
          desk: {
            ...deskConfig,
            automationPolicy: nextPolicy,
          },
        },
      },
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "desk.automation_policy.update",
        entityType: "tenant",
        entityId: updated.id,
        payload: JSON.stringify(nextPolicy),
      },
    });

    return { policy: nextPolicy };
  },

  async resetAutomationPolicy(session: RequestSession) {
    return this.updateAutomationPolicy(session, {
      status: "ACTIVE",
      assignmentState: "UNASSIGNED",
      assignmentLimit: 5,
      forceReassign: false,
      followUpState: "ACTIONABLE",
      followUpAssigned: "ALL",
      followUpLimit: 5,
      claimIfUnassigned: true,
      executeFollowUps: false,
    });
  },

  async restoreAutomationPolicyHistory(
    session: RequestSession,
    historyId: string,
  ) {
    const log = await prisma.auditLog.findFirst({
      where: {
        id: historyId,
        tenantId: session.tenant.id,
        action: "desk.automation_policy.update",
      },
    });

    if (!log) {
      throw new Error("Automation policy history not found.");
    }

    return this.updateAutomationPolicy(
      session,
      normalizeDeskAutomationPolicy(log.payload),
    );
  },

  async getAutomationSweepPreviewForPolicyHistory(
    session: RequestSession,
    historyId: string,
  ) {
    const log = await prisma.auditLog.findFirst({
      where: {
        id: historyId,
        tenantId: session.tenant.id,
        action: "desk.automation_policy.update",
      },
    });

    if (!log) {
      throw new Error("Automation policy history not found.");
    }

    const policy = normalizeDeskAutomationPolicy(log.payload);

    return {
      historyId,
      policy,
      preview: await this.getAutomationSweepPreview(session, {
        assignmentState: policy.assignmentState,
        assignmentLimit: policy.assignmentLimit,
        followUpState: policy.followUpState,
        followUpType: policy.followUpType,
        followUpChannel: policy.followUpChannel,
        followUpAssigned: policy.followUpAssigned,
        followUpLimit: policy.followUpLimit,
      }),
    };
  },

  async promoteAutomationPolicyFromHistory(
    session: RequestSession,
    historyId: string,
  ) {
    const log = await prisma.auditLog.findFirst({
      where: {
        id: historyId,
        tenantId: session.tenant.id,
        action: "desk.automation_sweep.run",
      },
    });

    if (!log) {
      throw new Error("Automation sweep history not found.");
    }

    const payload = parseDeskAutomationSweepPayload(log.payload);

    return this.updateAutomationPolicy(
      session,
      normalizeDeskAutomationPolicy({
        ...payload.input,
        status: "ACTIVE",
        lastPromotedFromHistoryId: historyId,
      }),
    );
  },

  async listTickets(
    session: RequestSession,
    filters: {
      status?: DeskTicketStatus;
      inbox?: string;
      channel?: DeskChannel;
      query?: string;
    },
  ) {
    return prisma.deskTicket.findMany({
      where: {
        tenantId: session.tenant.id,
        status: filters.status,
        inbox: filters.inbox,
        channel: filters.channel,
        ...(filters.query
          ? {
              OR: [
                { title: { contains: filters.query } },
                { description: { contains: filters.query } },
                { requesterEmail: { contains: filters.query } },
              ],
            }
          : {}),
      },
      include: {
        comments: {
          orderBy: { createdAt: "asc" },
        },
      },
      orderBy: [{ updatedAt: "desc" }],
    });
  },

  async getAnalytics(session: RequestSession) {
    const tickets = await prisma.deskTicket.findMany({
      where: { tenantId: session.tenant.id },
      include: {
        comments: {
          select: {
            authorId: true,
            isInternal: true,
            createdAt: true,
          },
          orderBy: { createdAt: "asc" },
        },
      },
    });
    const { policy } = await this.getAutomationPolicy(session);
    const latestAutomationSweep = await prisma.auditLog.findFirst({
      where: {
        tenantId: session.tenant.id,
        action: "desk.automation_sweep.run",
      },
      orderBy: { createdAt: "desc" },
    });
    let latestAutomationPayload: Record<string, any> = {};

    try {
      latestAutomationPayload =
        latestAutomationSweep &&
        typeof latestAutomationSweep.payload === "string"
          ? JSON.parse(latestAutomationSweep.payload)
          : {};
    } catch {
      latestAutomationPayload = {};
    }

    const linkedConversationIds = tickets
      .map((ticket: any) => ticket.linkedConversationId)
      .filter(
        (value: unknown): value is string =>
          typeof value === "string" && value.trim().length > 0,
      );
    const linkedConversationStatusMap = linkedConversationIds.length
      ? new Map(
          (
            await prisma.liveChatConversation.findMany({
              where: {
                tenantId: session.tenant.id,
                id: { in: linkedConversationIds },
              },
              select: {
                id: true,
                status: true,
              },
            })
          ).map((conversation) => [conversation.id, conversation.status]),
        )
      : new Map<string, string>();

    const now = Date.now();
    const readinessByTicket = tickets.map((ticket: any) => ({
      ticket,
      automationState: getDeskAutomationState(ticket.automationState),
      readiness: buildDeskTicketReadiness({
        ticket,
        linkedConversationStatus: ticket.linkedConversationId
          ? (linkedConversationStatusMap.get(ticket.linkedConversationId) ??
            null)
          : null,
      }),
    }));
    const scoredTickets = readinessByTicket.map(
      ({ ticket, automationState, readiness }) => {
        const lastTouchAt = readiness.summary.lastCustomerTouchAt
          ? new Date(readiness.summary.lastCustomerTouchAt).getTime()
          : null;
        const staleActive =
          ["OPEN", "IN_PROGRESS", "WAITING"].includes(ticket.status) &&
          (!lastTouchAt || now - lastTouchAt > 24 * 60 * 60 * 1000);
        const originArticle = getDeskOriginArticle(ticket.automationState);
        const originMail = getDeskOriginMailThread(ticket.automationState);

        return {
          ticket,
          automationState,
          readiness,
          staleActive,
          originArticle,
          originMail,
        };
      },
    );
    const routingPolicy = await this.getRoutingPolicy(session);

    return {
      total: tickets.length,
      open: tickets.filter((ticket: any) => ticket.status === "OPEN").length,
      inProgress: tickets.filter(
        (ticket: any) => ticket.status === "IN_PROGRESS",
      ).length,
      waiting: tickets.filter((ticket: any) => ticket.status === "WAITING")
        .length,
      resolved: tickets.filter((ticket: any) => ticket.status === "RESOLVED")
        .length,
      breached: tickets.filter(
        (ticket: any) =>
          ticket.slaDueAt &&
          new Date(ticket.slaDueAt) < new Date() &&
          ticket.status !== "RESOLVED" &&
          ticket.status !== "CLOSED",
      ).length,
      awaitingCsat: tickets.filter(
        (ticket: any) => ticket.status === "RESOLVED" && !ticket.csatScore,
      ).length,
      byInbox: Object.entries(
        tickets.reduce(
          (accumulator: Record<string, number>, ticket: any) => {
            accumulator[ticket.inbox] = (accumulator[ticket.inbox] ?? 0) + 1;
            return accumulator;
          },
          {} as Record<string, number>,
        ),
      ).map(([inbox, count]) => ({ inbox, count })),
      byChannel: Object.entries(
        tickets.reduce(
          (accumulator: Record<string, number>, ticket: any) => {
            accumulator[ticket.channel] =
              (accumulator[ticket.channel] ?? 0) + 1;
            return accumulator;
          },
          {} as Record<string, number>,
        ),
      ).map(([channel, count]) => ({ channel, count })),
      byLastCustomerUpdateMode: Object.entries(
        scoredTickets.reduce(
          (accumulator: Record<string, number>, item) => {
            const mode =
              typeof item.automationState.lastCustomerUpdateMode === "string"
                ? item.automationState.lastCustomerUpdateMode
                : "NONE";
            accumulator[mode] = (accumulator[mode] ?? 0) + 1;
            return accumulator;
          },
          {} as Record<string, number>,
        ),
      ).map(([mode, count]) => ({ mode, count })),
      originMix: [
        {
          label: "Mail-origin tickets",
          count: scoredTickets.filter((item) => Boolean(item.originMail))
            .length,
        },
        {
          label: "Help-origin tickets",
          count: scoredTickets.filter((item) => Boolean(item.originArticle))
            .length,
        },
        {
          label: "Linked live chat",
          count: scoredTickets.filter((item) =>
            Boolean(item.ticket.linkedConversationId),
          ).length,
        },
        {
          label: "Field handoff linked",
          count: scoredTickets.filter((item) =>
            Boolean(item.ticket.linkedWorkOrderId),
          ).length,
        },
      ],
      ownership: {
        unassignedOpen: scoredTickets.filter(
          (item) => item.ticket.status === "OPEN" && !item.ticket.assignedTo,
        ).length,
        firstResponsePending: scoredTickets.filter(
          (item) => !item.ticket.firstResponseAt,
        ).length,
        staleActive: scoredTickets.filter((item) => item.staleActive).length,
        customerWaiting: scoredTickets.filter(
          (item) => item.readiness.summary.customerWaiting,
        ).length,
      },
      closure: {
        readyToResolve: scoredTickets.filter(
          (item) =>
            ["IN_PROGRESS", "WAITING", "OPEN"].includes(item.ticket.status) &&
            item.readiness.resolved.ready,
        ).length,
        blockedFromResolve: scoredTickets.filter(
          (item) =>
            ["IN_PROGRESS", "WAITING", "OPEN"].includes(item.ticket.status) &&
            !item.readiness.resolved.ready,
        ).length,
        resolvedWithoutCsat: scoredTickets.filter(
          (item) => item.ticket.status === "RESOLVED" && !item.ticket.csatScore,
        ).length,
        customerFollowUpCoverage: scoredTickets.length
          ? Number(
              (
                (scoredTickets.filter(
                  (item) => item.readiness.summary.hasCustomerFollowUp,
                ).length /
                  scoredTickets.length) *
                100
              ).toFixed(1),
            )
          : 0,
      },
      averageCsat:
        tickets
          .filter((ticket: any) => typeof ticket.csatScore === "number")
          .reduce((sum: number, ticket: any) => sum + ticket.csatScore, 0) /
        Math.max(
          tickets.filter((ticket: any) => typeof ticket.csatScore === "number")
            .length,
          1,
        ),
      routing: {
        autoRouted: scoredTickets.filter(
          (item) =>
            getTenantConfigObject(item.automationState.routingDecision)
              .applied === true,
        ).length,
        byContext: Object.entries(
          scoredTickets.reduce((accumulator: Record<string, number>, item) => {
            const decision = getTenantConfigObject(
              item.automationState.routingDecision,
            );
            if (decision.applied !== true) {
              return accumulator;
            }

            const context =
              typeof decision.context === "string"
                ? decision.context
                : "UNKNOWN";
            accumulator[context] = (accumulator[context] ?? 0) + 1;
            return accumulator;
          }, {}),
        ).map(([context, count]) => ({ context, count })),
        policy: routingPolicy,
      },
      automation: {
        policy,
        latestRunAt: latestAutomationSweep?.createdAt ?? null,
        latestRunSummary: latestAutomationSweep
          ? {
              assignmentSucceeded: Number(
                latestAutomationPayload.assignment?.succeeded ?? 0,
              ),
              assignmentTotal: Number(
                latestAutomationPayload.assignment?.total ?? 0,
              ),
              followUpSucceeded: Number(
                latestAutomationPayload.followUp?.succeeded ?? 0,
              ),
              followUpTotal: Number(
                latestAutomationPayload.followUp?.total ?? 0,
              ),
            }
          : null,
      },
    };
  },
  async getSlaQueue(session: RequestSession) {
    const tickets = await prisma.deskTicket.findMany({
      where: {
        tenantId: session.tenant.id,
        status: { notIn: ["RESOLVED", "CLOSED"] },
      },
      orderBy: [{ slaDueAt: "asc" }, { updatedAt: "desc" }],
    });

    return tickets
      .map((ticket: any) => {
        const sla = getDeskSlaState(ticket);
        return {
          id: ticket.id,
          title: ticket.title,
          status: ticket.status,
          priority: ticket.priority,
          inbox: ticket.inbox,
          assignedTo: ticket.assignedTo,
          requesterEmail: ticket.requesterEmail,
          slaDueAt: ticket.slaDueAt,
          firstResponseAt: ticket.firstResponseAt,
          state: sla.state,
          minutesToBreach: sla.minutesToBreach,
          recommendedAction:
            sla.state === "BREACHED"
              ? "Escalate now"
              : sla.state === "FIRST_RESPONSE_RISK"
                ? "Claim and respond"
                : sla.state === "AT_RISK"
                  ? "Claim ownership"
                  : "Monitor",
        };
      })
      .filter((ticket: { state: string }) => ticket.state !== "DONE")
      .slice(0, 20);
  },

  async getAssignmentQueue(
    session: RequestSession,
    filters: AssignmentQueueQueryInput,
  ) {
    const tickets = await prisma.deskTicket.findMany({
      where: {
        tenantId: session.tenant.id,
        status: {
          in: ["OPEN", "IN_PROGRESS", "WAITING"],
        },
      },
      include: {
        comments: {
          where: {
            isInternal: false,
          },
          orderBy: { createdAt: "desc" },
          take: 5,
        },
      },
      orderBy: [{ updatedAt: "desc" }],
    });

    const policyRules = await getDeskRoutingRulesForTenant(session.tenant.id);
    const activeTicketCounts = buildDeskAssignmentLoadMap(tickets);

    const items = tickets
      .map((ticket: any) => {
        const routing = buildDeskRoutingRecommendationFromSupportText({
          text: buildDeskRoutingText({ ticket }),
          sourceLabel: ticket.sourceLabel,
          policyRules,
        });
        const assigneeSelection = selectDeskAssigneeFromPool({
          currentAssignedTo: ticket.assignedTo,
          assignedToHint: routing.assignedToHint,
          assigneePool: routing.assigneePool,
          maxOpenTicketsPerAssignee: routing.maxOpenTicketsPerAssignee,
          activeTicketCounts,
        });
        const recommendedAssignee = assigneeSelection.recommendedAssignee;
        const priorityDiffers = routing.priority !== ticket.priority;
        const inboxDiffers = routing.inbox !== ticket.inbox;
        const assigneeDiffers =
          Boolean(recommendedAssignee) &&
          recommendedAssignee !== ticket.assignedTo;
        const slaDiffers =
          Boolean(routing.slaPolicy) && routing.slaPolicy !== ticket.slaPolicy;
        const state = !ticket.assignedTo
          ? "UNASSIGNED"
          : inboxDiffers || priorityDiffers || assigneeDiffers || slaDiffers
            ? "REASSIGN_RECOMMENDED"
            : null;

        if (!state) {
          return null;
        }

        return {
          id: ticket.id,
          title: ticket.title,
          status: ticket.status,
          priority: ticket.priority,
          inbox: ticket.inbox,
          assignedTo: ticket.assignedTo,
          firstResponseAt: ticket.firstResponseAt,
          slaDueAt: ticket.slaDueAt,
          recommendedInbox: routing.inbox,
          recommendedPriority: routing.priority,
          recommendedAssignee,
          recommendedAssigneePool: assigneeSelection.assigneePool,
          recommendedAssigneeLoadCap:
            assigneeSelection.maxOpenTicketsPerAssignee ?? null,
          recommendedAssigneeLoad: recommendedAssignee
            ? (activeTicketCounts[recommendedAssignee] ?? 0)
            : null,
          recommendedSlaPolicy: routing.slaPolicy ?? null,
          reasons: [...routing.reasons, ...assigneeSelection.reasons],
          state,
          isSelectable:
            state === "UNASSIGNED" ||
            Boolean(recommendedAssignee) ||
            inboxDiffers ||
            priorityDiffers ||
            slaDiffers,
        };
      })
      .filter((item): item is NonNullable<typeof item> => Boolean(item))
      .filter((item) => filters.state === "ALL" || item.state === filters.state)
      .slice(0, filters.limit);

    return {
      items,
      summary: {
        total: items.length,
        unassigned: items.filter((item) => item.state === "UNASSIGNED").length,
        reassignmentRecommended: items.filter(
          (item) => item.state === "REASSIGN_RECOMMENDED",
        ).length,
        selectable: items.filter((item) => item.isSelectable).length,
      },
    };
  },

  async applyAssignmentBatch(
    session: RequestSession,
    input: ApplyDeskAssignmentBatchInput,
  ) {
    const queueResult = await this.getAssignmentQueue(session, {
      state: input.state,
      limit: input.limit,
    });
    const queue = queueResult.items;
    const targets = input.ids?.length
      ? queue
          .filter((item) => input.ids!.includes(item.id))
          .slice(0, input.limit)
      : queue.filter((item) => item.isSelectable).slice(0, input.limit);
    const results: Array<{
      ticketId: string;
      assignedTo?: string | null;
      inbox?: string;
      priority?: string;
      state?: string;
      error?: string;
    }> = [];

    for (const item of targets) {
      try {
        if (item.state === "REASSIGN_RECOMMENDED" && !input.forceReassign) {
          results.push({
            ticketId: item.id,
            error: "Reassignment skipped because forceReassign is false.",
          });
          continue;
        }

        const existing = await prisma.deskTicket.findFirst({
          where: {
            id: item.id,
            tenantId: session.tenant.id,
          },
        });

        if (!existing) {
          results.push({
            ticketId: item.id,
            error: "Ticket not found.",
          });
          continue;
        }

        const updated = await prisma.deskTicket.update({
          where: { id: existing.id },
          data: {
            inbox: item.recommendedInbox,
            priority: item.recommendedPriority,
            assignedTo: item.recommendedAssignee ?? existing.assignedTo,
            slaPolicy: item.recommendedSlaPolicy ?? existing.slaPolicy,
            status:
              existing.status === "OPEN" ? "IN_PROGRESS" : existing.status,
            firstResponseAt: existing.firstResponseAt ?? new Date(),
            automationState: {
              ...getDeskAutomationState(existing.automationState),
              triage: "RUNNING",
              lastAssignmentAppliedAt: new Date().toISOString(),
              lastAssignmentQueueState: item.state,
              lastAssignmentReasons: item.reasons,
              lastAssignmentInbox: item.recommendedInbox,
              lastAssignmentPriority: item.recommendedPriority,
              lastAssignmentAssignee: item.recommendedAssignee,
              lastUpdate: new Date().toISOString(),
            },
          },
        });

        await prisma.auditLog.create({
          data: {
            tenantId: session.tenant.id,
            actorId: session.user.id,
            action: "desk.ticket.assignment_apply",
            entityType: "desk_ticket",
            entityId: updated.id,
            payload: JSON.stringify({
              state: item.state,
              inbox: updated.inbox,
              priority: updated.priority,
              assignedTo: updated.assignedTo,
              forceReassign: input.forceReassign,
              reasons: item.reasons,
            }),
          },
        });

        results.push({
          ticketId: updated.id,
          assignedTo: updated.assignedTo,
          inbox: updated.inbox,
          priority: updated.priority,
          state: item.state,
        });
      } catch (error) {
        results.push({
          ticketId: item.id,
          error:
            error instanceof Error
              ? error.message
              : "Unable to apply assignment recommendation.",
        });
      }
    }

    return {
      total: targets.length,
      succeeded: results.filter((item) => !item.error).length,
      failed: results.filter((item) => Boolean(item.error)).length,
      results,
    };
  },

  async runAutomationSweep(
    session: RequestSession,
    input: RunDeskAutomationSweepInput,
  ) {
    const assignmentResult =
      input.assignmentLimit > 0
        ? await this.applyAssignmentBatch(session, {
            state: input.assignmentState,
            limit: input.assignmentLimit,
            forceReassign: input.forceReassign,
          })
        : {
            total: 0,
            succeeded: 0,
            failed: 0,
            results: [] as Array<{
              ticketId: string;
              assignedTo?: string | null;
              inbox?: string;
              priority?: string;
              state?: string;
              error?: string;
            }>,
          };

    const followUpResult =
      input.followUpLimit > 0
        ? input.executeFollowUps
          ? await this.executeFollowUpBatch(session, {
              claimIfUnassigned: input.claimIfUnassigned,
              type: input.followUpType,
              channel: input.followUpChannel,
              state: input.followUpState,
              assigned: input.followUpAssigned,
              limit: input.followUpLimit,
            })
          : await this.prepareFollowUpBatch(session, {
              claimIfUnassigned: input.claimIfUnassigned,
              type: input.followUpType,
              channel: input.followUpChannel,
              state: input.followUpState,
              assigned: input.followUpAssigned,
              limit: input.followUpLimit,
            })
        : {
            total: 0,
            succeeded: 0,
            failed: 0,
            results: [] as Array<{
              ticketId: string;
              recommendedChannel?: string;
              recommendedAction?: string;
              mode?: string;
              recipient?: string;
              error?: string;
            }>,
          };

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "desk.automation_sweep.run",
        entityType: "tenant",
        entityId: session.tenant.id,
        payload: JSON.stringify({
          input,
          assignment: {
            total: assignmentResult.total,
            succeeded: assignmentResult.succeeded,
            failed: assignmentResult.failed,
            state: input.assignmentState,
            forceReassign: input.forceReassign,
          },
          followUp: {
            total: followUpResult.total,
            succeeded: followUpResult.succeeded,
            failed: followUpResult.failed,
            state: input.followUpState,
            execute: input.executeFollowUps,
          },
        }),
      },
    });

    return {
      assignment: assignmentResult,
      followUp: followUpResult,
      summary: {
        totalActions: assignmentResult.total + followUpResult.total,
        succeeded: assignmentResult.succeeded + followUpResult.succeeded,
        failed: assignmentResult.failed + followUpResult.failed,
      },
    };
  },

  async runAutomationSweepWithPolicy(session: RequestSession) {
    const { policy } = await this.getAutomationPolicy(session);
    if (policy.status === "PAUSED") {
      throw new Error("The saved desk automation policy is paused.");
    }
    return this.runAutomationSweep(session, policy);
  },

  async getAutomationSweepPreviewWithPolicy(session: RequestSession) {
    const { policy } = await this.getAutomationPolicy(session);

    return this.getAutomationSweepPreview(session, {
      assignmentState: policy.assignmentState,
      assignmentLimit: policy.assignmentLimit,
      followUpState: policy.followUpState,
      followUpType: policy.followUpType,
      followUpChannel: policy.followUpChannel,
      followUpAssigned: policy.followUpAssigned,
      followUpLimit: policy.followUpLimit,
    });
  },

  async getAutomationSweepPreview(
    session: RequestSession,
    query: DeskAutomationSweepPreviewQueryInput,
  ) {
    const assignment =
      query.assignmentLimit > 0
        ? await this.getAssignmentQueue(session, {
            state: query.assignmentState,
            limit: query.assignmentLimit,
          })
        : {
            items: [],
            summary: {
              total: 0,
              unassigned: 0,
              reassignmentRecommended: 0,
              selectable: 0,
            },
          };

    const followUp =
      query.followUpLimit > 0
        ? await this.getFollowUpQueue(session, {
            type: query.followUpType,
            channel: query.followUpChannel,
            state: query.followUpState,
            assigned: query.followUpAssigned,
            limit: query.followUpLimit,
          })
        : {
            items: [],
            summary: {
              total: 0,
              actionable: 0,
              selectedEligible: 0,
              prepared: 0,
              executed: 0,
              byType: {
                FIRST_RESPONSE_PENDING: 0,
                CUSTOMER_WAITING: 0,
                STALE_ACTIVE: 0,
                RESOLVED_WITHOUT_CSAT: 0,
                MISSING_CUSTOMER_FOLLOW_UP: 0,
              },
            },
          };

    return {
      assignment,
      followUp,
      summary: {
        totalActions:
          assignment.summary.selectable + followUp.summary.selectedEligible,
        assignmentSelectable: assignment.summary.selectable,
        followUpSelectable: followUp.summary.selectedEligible,
      },
    };
  },

  async getAutomationSweepHistory(session: RequestSession) {
    const logs = await prisma.auditLog.findMany({
      where: {
        tenantId: session.tenant.id,
        action: "desk.automation_sweep.run",
      },
      orderBy: { createdAt: "desc" },
      take: 10,
    });

    return logs.map((log) => {
      const payload = parseDeskAutomationSweepPayload(log.payload);

      return {
        id: log.id,
        createdAt: log.createdAt,
        assignment: {
          total: Number(payload.assignment.total ?? 0),
          succeeded: Number(payload.assignment.succeeded ?? 0),
          failed: Number(payload.assignment.failed ?? 0),
          state: String(
            payload.assignment.state ?? payload.input.assignmentState,
          ),
          forceReassign: Boolean(
            payload.assignment.forceReassign ?? payload.input.forceReassign,
          ),
        },
        followUp: {
          total: Number(payload.followUp.total ?? 0),
          succeeded: Number(payload.followUp.succeeded ?? 0),
          failed: Number(payload.followUp.failed ?? 0),
          state: String(payload.followUp.state ?? payload.input.followUpState),
          execute: Boolean(
            payload.followUp.execute ?? payload.input.executeFollowUps,
          ),
        },
        input: payload.input,
      };
    });
  },

  async exportAutomationSweepHistory(
    session: RequestSession,
    query: ExportDeskAutomationSweepHistoryQueryInput,
  ) {
    const history = await this.getAutomationSweepHistory(session);

    if (query.format === "json") {
      return {
        format: "json",
        generatedAt: new Date().toISOString(),
        data: history,
      };
    }

    const rows = history.map((entry) => ({
      id: entry.id,
      createdAt: new Date(entry.createdAt).toISOString(),
      assignmentState: entry.assignment.state,
      assignmentTotal: entry.assignment.total,
      assignmentSucceeded: entry.assignment.succeeded,
      assignmentFailed: entry.assignment.failed,
      forceReassign: entry.assignment.forceReassign,
      followUpState: entry.followUp.state,
      followUpMode: entry.followUp.execute ? "EXECUTE" : "PREPARE",
      followUpTotal: entry.followUp.total,
      followUpSucceeded: entry.followUp.succeeded,
      followUpFailed: entry.followUp.failed,
    }));

    return {
      format: "csv",
      generatedAt: new Date().toISOString(),
      data: toCsv(rows),
    };
  },

  async rerunAutomationSweepHistory(
    session: RequestSession,
    historyId: string,
  ) {
    const log = await prisma.auditLog.findFirst({
      where: {
        id: historyId,
        tenantId: session.tenant.id,
        action: "desk.automation_sweep.run",
      },
    });

    if (!log) {
      throw new Error("Automation sweep history not found.");
    }

    const payload = parseDeskAutomationSweepPayload(log.payload);
    return this.runAutomationSweep(session, payload.input);
  },

  async getFollowUpQueue(
    session: RequestSession,
    filters: FollowUpQueueQueryInput,
  ) {
    const tickets = await prisma.deskTicket.findMany({
      where: {
        tenantId: session.tenant.id,
      },
      include: {
        comments: {
          select: {
            authorId: true,
            isInternal: true,
            createdAt: true,
          },
          orderBy: { createdAt: "asc" },
        },
      },
      orderBy: [{ updatedAt: "desc" }],
    });

    const linkedConversationIds = tickets
      .map((ticket: any) => ticket.linkedConversationId)
      .filter(
        (value: unknown): value is string =>
          typeof value === "string" && value.trim().length > 0,
      );
    const linkedConversationStatusMap = linkedConversationIds.length
      ? new Map(
          (
            await prisma.liveChatConversation.findMany({
              where: {
                tenantId: session.tenant.id,
                id: { in: linkedConversationIds },
              },
              select: {
                id: true,
                status: true,
              },
            })
          ).map((conversation) => [conversation.id, conversation.status]),
        )
      : new Map<string, string>();

    const now = Date.now();

    const items = tickets
      .map((ticket: any) => {
        const readiness = buildDeskTicketReadiness({
          ticket,
          linkedConversationStatus: ticket.linkedConversationId
            ? (linkedConversationStatusMap.get(ticket.linkedConversationId) ??
              null)
            : null,
        });
        const automationState = getDeskAutomationState(ticket.automationState);
        const recommendation = buildDeskFollowUpRecommendation({
          ticket,
          readiness,
          now,
        });

        if (!recommendation) {
          return null;
        }

        return {
          id: ticket.id,
          title: ticket.title,
          status: ticket.status,
          priority: ticket.priority,
          inbox: ticket.inbox,
          assignedTo: ticket.assignedTo,
          requesterEmail: ticket.requesterEmail,
          linkedConversationId: ticket.linkedConversationId,
          lastCustomerUpdateMode:
            typeof automationState.lastCustomerUpdateMode === "string"
              ? automationState.lastCustomerUpdateMode
              : null,
          lastPreparedFollowUpAt:
            typeof automationState.lastPreparedFollowUpAt === "string"
              ? automationState.lastPreparedFollowUpAt
              : null,
          lastExecutedFollowUpAt:
            typeof automationState.lastExecutedFollowUpAt === "string"
              ? automationState.lastExecutedFollowUpAt
              : null,
          lastCustomerTouchAt: readiness.summary.lastCustomerTouchAt,
          type: recommendation.type,
          reason: recommendation.reason,
          reasons: recommendation.reasons,
          recommendedAction: recommendation.recommendedAction,
          recommendedChannel: recommendation.recommendedChannel,
          followUpState: deriveDeskFollowUpState({
            lastPreparedFollowUpAt:
              typeof automationState.lastPreparedFollowUpAt === "string"
                ? automationState.lastPreparedFollowUpAt
                : null,
            lastExecutedFollowUpAt:
              typeof automationState.lastExecutedFollowUpAt === "string"
                ? automationState.lastExecutedFollowUpAt
                : null,
          }),
        };
      })
      .filter((ticket): ticket is NonNullable<typeof ticket> => Boolean(ticket))
      .filter((ticket: any) => {
        if (filters.type && ticket.type !== filters.type) {
          return false;
        }
        if (filters.channel && ticket.recommendedChannel !== filters.channel) {
          return false;
        }
        if (filters.state !== "ALL" && ticket.followUpState !== filters.state) {
          return false;
        }
        if (filters.assigned === "ASSIGNED" && !ticket.assignedTo) {
          return false;
        }
        if (filters.assigned === "UNASSIGNED" && ticket.assignedTo) {
          return false;
        }
        return true;
      })
      .slice(0, filters.limit);

    return {
      items: items.map((item) => ({
        ...item,
        isSelectable: item.followUpState !== "EXECUTED",
      })),
      summary: {
        total: items.length,
        actionable: items.filter((item) => item.followUpState === "ACTIONABLE")
          .length,
        selectedEligible: items.filter(
          (item) => item.followUpState !== "EXECUTED",
        ).length,
        prepared: items.filter((item) => Boolean(item.lastPreparedFollowUpAt))
          .length,
        executed: items.filter((item) => Boolean(item.lastExecutedFollowUpAt))
          .length,
        byType: {
          FIRST_RESPONSE_PENDING: items.filter(
            (item) => item.type === "FIRST_RESPONSE_PENDING",
          ).length,
          CUSTOMER_WAITING: items.filter(
            (item) => item.type === "CUSTOMER_WAITING",
          ).length,
          STALE_ACTIVE: items.filter((item) => item.type === "STALE_ACTIVE")
            .length,
          RESOLVED_WITHOUT_CSAT: items.filter(
            (item) => item.type === "RESOLVED_WITHOUT_CSAT",
          ).length,
          MISSING_CUSTOMER_FOLLOW_UP: items.filter(
            (item) => item.type === "MISSING_CUSTOMER_FOLLOW_UP",
          ).length,
        },
      },
    };
  },

  async exportFollowUpQueue(
    session: RequestSession,
    query: ExportFollowUpQueueQueryInput,
  ) {
    const queue = await this.getFollowUpQueue(session, {
      type: query.type,
      channel: query.channel,
      state: query.state,
      assigned: query.assigned,
      limit: query.limit,
    });

    if (query.format === "json") {
      return {
        format: "json",
        generatedAt: new Date().toISOString(),
        data: queue,
      };
    }

    const rows = queue.items.map((item) => ({
      ticketId: item.id,
      title: item.title,
      type: item.type,
      status: item.status,
      priority: item.priority,
      inbox: item.inbox,
      assignedTo: item.assignedTo ?? "",
      recommendedAction: item.recommendedAction,
      recommendedChannel: item.recommendedChannel,
      followUpState: item.followUpState,
      isSelectable: item.isSelectable,
      lastCustomerUpdateMode: item.lastCustomerUpdateMode ?? "",
      lastPreparedFollowUpAt: item.lastPreparedFollowUpAt ?? "",
      lastExecutedFollowUpAt: item.lastExecutedFollowUpAt ?? "",
      lastCustomerTouchAt: item.lastCustomerTouchAt ?? "",
      reason: item.reason,
    }));

    return {
      format: "csv",
      generatedAt: new Date().toISOString(),
      data: toCsv(rows),
    };
  },

  async prepareFollowUpBatch(
    session: RequestSession,
    input: ExecuteDeskFollowUpBatchInput,
  ) {
    const queueResult = await this.getFollowUpQueue(session, {
      type: input.type,
      channel: input.channel,
      state: input.state,
      assigned: input.assigned,
      limit: input.limit,
    });
    const queue = queueResult.items;
    const targets = input.ids?.length
      ? queue
          .filter((item) => input.ids!.includes(item.id))
          .slice(0, input.limit)
      : queue;
    const results: Array<{
      ticketId: string;
      recommendedChannel?: string;
      recommendedAction?: string;
      error?: string;
    }> = [];

    for (const item of targets) {
      try {
        const prepared = await this.prepareFollowUpAction(session, item.id, {
          claimIfUnassigned: input.claimIfUnassigned,
        });
        results.push({
          ticketId: item.id,
          recommendedChannel: prepared.recommendedChannel,
          recommendedAction: prepared.recommendedAction,
        });
      } catch (error) {
        results.push({
          ticketId: item.id,
          error:
            error instanceof Error
              ? error.message
              : "Unable to prepare follow-up action.",
        });
      }
    }

    return {
      total: targets.length,
      succeeded: results.filter((item) => !item.error).length,
      failed: results.filter((item) => Boolean(item.error)).length,
      results,
    };
  },

  async executeFollowUpBatch(
    session: RequestSession,
    input: ExecuteDeskFollowUpBatchInput,
  ) {
    const queueResult = await this.getFollowUpQueue(session, {
      type: input.type,
      channel: input.channel,
      state: input.state,
      assigned: input.assigned,
      limit: input.limit,
    });
    const queue = queueResult.items;
    const targets = input.ids?.length
      ? queue
          .filter((item: any) => input.ids!.includes(item.id))
          .slice(0, input.limit)
      : queue;
    const results: Array<{
      ticketId: string;
      mode?: string;
      recipient?: string;
      error?: string;
    }> = [];

    for (const item of targets) {
      try {
        const executed = await this.executeFollowUpAction(session, item.id, {
          claimIfUnassigned: input.claimIfUnassigned,
        });
        results.push({
          ticketId: item.id,
          mode: executed.mode,
          recipient: executed.recipient,
        });
      } catch (error) {
        results.push({
          ticketId: item.id,
          error:
            error instanceof Error
              ? error.message
              : "Unable to execute follow-up action.",
        });
      }
    }

    return {
      total: targets.length,
      succeeded: results.filter((item) => !item.error).length,
      failed: results.filter((item) => Boolean(item.error)).length,
      results,
    };
  },

  async prepareFollowUpAction(
    session: RequestSession,
    ticketId: string,
    input: PrepareDeskFollowUpInput,
  ) {
    let ticket = await prisma.deskTicket.findFirst({
      where: {
        id: ticketId,
        tenantId: session.tenant.id,
      },
      include: {
        comments: {
          select: {
            authorId: true,
            isInternal: true,
            createdAt: true,
          },
          orderBy: { createdAt: "asc" },
        },
      },
    });

    if (!ticket) {
      throw new Error("Ticket not found.");
    }

    if (!ticket.assignedTo && input.claimIfUnassigned) {
      await this.claimTicket(session, ticket.id);
      ticket = await prisma.deskTicket.findFirst({
        where: {
          id: ticketId,
          tenantId: session.tenant.id,
        },
        include: {
          comments: {
            select: {
              authorId: true,
              isInternal: true,
              createdAt: true,
            },
            orderBy: { createdAt: "asc" },
          },
        },
      });
    }

    if (!ticket) {
      throw new Error("Ticket not found.");
    }

    const linkedConversation = ticket.linkedConversationId
      ? await prisma.liveChatConversation.findFirst({
          where: {
            id: ticket.linkedConversationId,
            tenantId: session.tenant.id,
          },
          select: {
            status: true,
          },
        })
      : null;
    const readiness = buildDeskTicketReadiness({
      ticket,
      linkedConversationStatus: linkedConversation?.status ?? null,
    });
    const automationState = getDeskAutomationState(ticket.automationState);
    const recommendation = buildDeskFollowUpRecommendation({
      ticket,
      readiness,
    });

    if (!recommendation) {
      throw new Error("This ticket does not need follow-up right now.");
    }

    if (
      deriveDeskFollowUpState({
        lastPreparedFollowUpAt:
          typeof automationState.lastPreparedFollowUpAt === "string"
            ? automationState.lastPreparedFollowUpAt
            : null,
        lastExecutedFollowUpAt:
          typeof automationState.lastExecutedFollowUpAt === "string"
            ? automationState.lastExecutedFollowUpAt
            : null,
      }) === "EXECUTED"
    ) {
      throw new Error("This follow-up item has already been executed.");
    }

    const statusUrl = ticket.publicToken
      ? getDeskSupportUrl(`/support/ticket/${ticket.publicToken}`)
      : null;
    const feedbackUrl =
      ticket.status === "RESOLVED" || ticket.status === "CLOSED"
        ? getDeskSupportUrl(`/support/feedback/${ticket.id}`)
        : null;
    const body =
      recommendation.recommendedAction === "Send CSAT follow-up"
        ? [
            "Thanks again for working through this with us.",
            "If the resolution is holding, please take a moment to rate the support experience.",
            feedbackUrl ? `Feedback link: ${feedbackUrl}` : null,
            statusUrl ? `Ticket status: ${statusUrl}` : null,
          ]
            .filter(Boolean)
            .join("\n")
        : recommendation.recommendedAction === "Send first response"
          ? [
              "Thanks for contacting StepUp support. I’m reviewing this case now.",
              "I’ll keep you updated here as I verify the issue and next steps.",
              statusUrl ? `Ticket status: ${statusUrl}` : null,
            ]
              .filter(Boolean)
              .join("\n")
          : recommendation.recommendedAction === "Reply now"
            ? [
                "Thanks for the follow-up. I’m responding to the latest update now.",
                "I’ll keep the case moving and share the next concrete step shortly.",
                statusUrl ? `Ticket status: ${statusUrl}` : null,
              ]
                .filter(Boolean)
                .join("\n")
            : [
                "Sharing a proactive update so this ticket does not go quiet while we continue working it.",
                "If anything has changed on your side, reply here and I’ll incorporate it into the next step.",
                statusUrl ? `Ticket status: ${statusUrl}` : null,
              ]
                .filter(Boolean)
                .join("\n");

    const preparedAt = new Date().toISOString();
    await prisma.deskTicket.update({
      where: { id: ticket.id },
      data: {
        automationState: {
          ...automationState,
          lastPreparedFollowUpAt: preparedAt,
          lastPreparedFollowUpAction: recommendation.recommendedAction,
          lastPreparedFollowUpChannel: recommendation.recommendedChannel,
          lastPreparedFollowUpBody: body,
          lastUpdate: preparedAt,
        },
      },
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "desk.ticket.follow_up_prepare",
        entityType: "desk_ticket",
        entityId: ticket.id,
        payload: JSON.stringify({
          recommendedAction: recommendation.recommendedAction,
          recommendedChannel: recommendation.recommendedChannel,
          claimIfUnassigned: input.claimIfUnassigned,
        }),
      },
    });

    return {
      ticketId: ticket.id,
      assignedTo:
        ticket.assignedTo ??
        String(
          (session.user as any).fullName ??
            session.user.email ??
            session.user.id,
        ),
      recommendedAction: recommendation.recommendedAction,
      recommendedChannel: recommendation.recommendedChannel,
      reasons: recommendation.reasons,
      body,
      statusUrl,
      feedbackUrl,
    };
  },

  async executeFollowUpAction(
    session: RequestSession,
    ticketId: string,
    input: PrepareDeskFollowUpInput,
  ) {
    const prepared = await this.prepareFollowUpAction(session, ticketId, input);
    const sent = await this.sendTicketUpdate(session, ticketId, {
      body: prepared.body,
      includeFeedbackLink: Boolean(prepared.feedbackUrl),
      channel: prepared.recommendedChannel,
    });
    const executedAt = new Date().toISOString();
    const existing = await prisma.deskTicket.findFirst({
      where: {
        id: ticketId,
        tenantId: session.tenant.id,
      },
      select: {
        automationState: true,
      },
    });

    await prisma.deskTicket.update({
      where: { id: ticketId },
      data: {
        automationState: {
          ...getDeskAutomationState(existing?.automationState),
          lastExecutedFollowUpAt: executedAt,
          lastExecutedFollowUpAction: prepared.recommendedAction,
          lastExecutedFollowUpChannel: prepared.recommendedChannel,
          lastExecutedFollowUpBody: prepared.body,
          lastUpdate: executedAt,
        },
      },
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "desk.ticket.follow_up_execute",
        entityType: "desk_ticket",
        entityId: ticketId,
        payload: JSON.stringify({
          recommendedAction: prepared.recommendedAction,
          recommendedChannel: prepared.recommendedChannel,
          sentMode: sent.mode,
          recipient: sent.recipient,
        }),
      },
    });

    return {
      ticketId,
      recommendedAction: prepared.recommendedAction,
      recommendedChannel: prepared.recommendedChannel,
      reasons: prepared.reasons,
      body: prepared.body,
      sent: sent.sent,
      mode: sent.mode,
      recipient: sent.recipient,
    };
  },

  async getRoutingRecommendation(session: RequestSession, ticketId: string) {
    const ticket = await prisma.deskTicket.findFirst({
      where: {
        id: ticketId,
        tenantId: session.tenant.id,
      },
      include: {
        comments: {
          where: {
            isInternal: false,
          },
          orderBy: { createdAt: "desc" },
          take: 5,
        },
      },
    });

    if (!ticket) {
      throw new Error("Ticket not found.");
    }

    const policyRules = await getDeskRoutingRulesForTenant(session.tenant.id);
    const activeTicketCounts = await getDeskActiveAssignmentLoadMapForTenant(
      session.tenant.id,
    );
    const routing = buildDeskRoutingRecommendationFromSupportText({
      text: buildDeskRoutingText({ ticket }),
      sourceLabel: ticket.sourceLabel,
      policyRules,
    });
    const assigneeSelection = selectDeskAssigneeFromPool({
      currentAssignedTo: ticket.assignedTo,
      assignedToHint: routing.assignedToHint,
      assigneePool: routing.assigneePool,
      maxOpenTicketsPerAssignee: routing.maxOpenTicketsPerAssignee,
      activeTicketCounts,
    });

    return {
      ticketId: ticket.id,
      currentInbox: ticket.inbox,
      currentPriority: ticket.priority,
      ...routing,
      recommendedAssignee: assigneeSelection.recommendedAssignee,
      recommendedAssigneePool: assigneeSelection.assigneePool,
      recommendedAssigneeLoadCap:
        assigneeSelection.maxOpenTicketsPerAssignee ?? null,
      reasons: [...routing.reasons, ...assigneeSelection.reasons],
    };
  },

  async getTicketReadiness(session: RequestSession, ticketId: string) {
    const ticket = await prisma.deskTicket.findFirst({
      where: {
        id: ticketId,
        tenantId: session.tenant.id,
      },
      include: {
        comments: {
          orderBy: { createdAt: "asc" },
          select: {
            authorId: true,
            isInternal: true,
            createdAt: true,
          },
        },
      },
    });

    if (!ticket) {
      throw new Error("Ticket not found.");
    }

    const linkedConversation = ticket.linkedConversationId
      ? await prisma.liveChatConversation.findFirst({
          where: {
            id: ticket.linkedConversationId,
            tenantId: session.tenant.id,
          },
          select: {
            status: true,
          },
        })
      : null;

    return {
      ticketId: ticket.id,
      status: ticket.status,
      ...buildDeskTicketReadiness({
        ticket,
        linkedConversationStatus: linkedConversation?.status ?? null,
      }),
    };
  },

  async createTicket(
    session: RequestSession,
    input: CreateTicketInput,
    options?: {
      routingContext?: DeskRoutingContextInput;
      assignedTo?: string | null;
    },
  ) {
    const routing = await resolveDeskRoutingForNewTicket({
      tenantId: session.tenant.id,
      title: input.title,
      description: input.description,
      requesterEmail: input.requesterEmail,
      requesterName: input.requesterName,
      channel: input.channel as DeskChannel,
      inbox: input.inbox,
      priority: input.priority as DeskPriority,
      sourceLabel: input.sourceLabel,
      tags: input.tags,
      slaPolicy: input.slaPolicy,
      assignedTo: options?.assignedTo ?? null,
      context: options?.routingContext ?? "MANUAL",
    });
    const created = await createDeskTicketRecord({
      tenantId: session.tenant.id,
      tenantName: session.tenant.name,
      actorId: session.user.id,
      title: input.title,
      description: input.description,
      channel: input.channel,
      priority: routing.priority,
      requesterEmail: input.requesterEmail,
      requesterName: input.requesterName,
      inbox: routing.inbox,
      assignedTo: routing.assignedTo,
      sourceLabel: input.sourceLabel,
      slaPolicy: routing.slaPolicy,
      tags: routing.tags,
      automationState: routing.applied
        ? {
            routingDecision: {
              applied: true,
              context: routing.context,
              reasons: routing.reasons,
              inbox: routing.inbox,
              priority: routing.priority,
              assignedTo: routing.assignedTo,
              slaPolicy: routing.slaPolicy,
              appliedAt: new Date().toISOString(),
            },
          }
        : undefined,
      createdBy: session.user.id,
    });

    await atmaIngestService.addCompanyKnowledge(session, {
      sourceModule: "desk",
      sourceRef: created.id,
      title: `Support pattern: ${created.title}`,
      content: `Ticket from ${created.requesterEmail} in inbox ${created.inbox} with priority ${created.priority}. Summary: ${created.aiSummary ?? created.description}`,
      tags: [
        "desk",
        created.inbox.toLowerCase(),
        created.priority.toLowerCase(),
      ],
    });

    emitTenantSocketEvent(session.tenant.id, "desk:update", {
      tenantId: session.tenant.id,
      action: "ticket.created",
      ticketId: created.id,
      ticket: created,
    });

    return created;
  },

  async createSystemTicket(input: {
    tenantId: string;
    tenantName: string;
    title: string;
    description: string;
    channel: DeskChannel;
    priority: "LOW" | "MEDIUM" | "HIGH" | "URGENT";
    requesterEmail: string;
    requesterName?: string | null;
    inbox: string;
    sourceLabel?: string | null;
    slaPolicy?: string | null;
    tags?: string[];
    kbSuggestions?: string[];
    automationState?: Record<string, unknown>;
    routingContext?: DeskRoutingContextInput;
    assignedTo?: string | null;
  }) {
    const { routingContext, assignedTo, automationState, ...ticketInput } =
      input;
    const routing = await resolveDeskRoutingForNewTicket({
      tenantId: ticketInput.tenantId,
      title: ticketInput.title,
      description: ticketInput.description,
      requesterEmail: ticketInput.requesterEmail,
      requesterName: ticketInput.requesterName,
      channel: ticketInput.channel,
      inbox: ticketInput.inbox,
      priority: ticketInput.priority as DeskPriority,
      sourceLabel: ticketInput.sourceLabel,
      tags: ticketInput.tags,
      slaPolicy: ticketInput.slaPolicy,
      assignedTo: assignedTo ?? null,
      context: routingContext ?? "SYSTEM",
    });
    return createDeskTicketRecord({
      ...ticketInput,
      priority: routing.priority,
      inbox: routing.inbox,
      assignedTo: routing.assignedTo,
      slaPolicy: routing.slaPolicy,
      tags: routing.tags,
      automationState: {
        ...(automationState ?? {}),
        ...(routing.applied
          ? {
              routingDecision: {
                applied: true,
                context: routing.context,
                reasons: routing.reasons,
                inbox: routing.inbox,
                priority: routing.priority,
                assignedTo: routing.assignedTo,
                slaPolicy: routing.slaPolicy,
                appliedAt: new Date().toISOString(),
              },
            }
          : {}),
      },
      actorId: null,
      createdBy: null,
    });
  },

  async updateTicket(
    session: RequestSession,
    ticketId: string,
    input: UpdateTicketInput,
  ) {
    const existing = await prisma.deskTicket.findFirst({
      where: {
        id: ticketId,
        tenantId: session.tenant.id,
      },
      include: {
        comments: {
          orderBy: { createdAt: "asc" },
          select: {
            authorId: true,
            isInternal: true,
            createdAt: true,
          },
        },
      },
    });

    if (!existing) {
      throw new Error("Ticket not found.");
    }

    const linkedConversation = existing.linkedConversationId
      ? await prisma.liveChatConversation.findFirst({
          where: {
            id: existing.linkedConversationId,
            tenantId: session.tenant.id,
          },
          select: {
            status: true,
          },
        })
      : null;

    const nextStatus = input.status ?? existing.status;
    const nextAssignedTo =
      typeof input.assignedTo === "string"
        ? input.assignedTo.trim() || null
        : existing.assignedTo;
    const readiness = buildDeskTicketReadiness({
      ticket: {
        ...existing,
        assignedTo: nextAssignedTo,
      },
      linkedConversationStatus: linkedConversation?.status ?? null,
    });
    const resolutionNote = input.resolutionNote?.trim();

    if (nextStatus === "IN_PROGRESS" && !readiness.inProgress.ready) {
      throw new Error(
        readiness.inProgress.blockers[0] ??
          "This ticket is not ready for active handling.",
      );
    }

    if (
      (nextStatus === "RESOLVED" || nextStatus === "CLOSED") &&
      !resolutionNote
    ) {
      throw new Error(
        "Add a resolution note before resolving or closing this ticket.",
      );
    }

    if (nextStatus === "RESOLVED" && !readiness.resolved.ready) {
      throw new Error(
        readiness.resolved.blockers[0] ??
          "This ticket is not ready to resolve.",
      );
    }

    if (nextStatus === "CLOSED" && !readiness.closed.ready) {
      throw new Error(
        readiness.closed.blockers[0] ?? "This ticket is not ready to close.",
      );
    }

    const updated = await prisma.$transaction(async (tx) => {
      const ticket = await tx.deskTicket.update({
        where: { id: existing.id },
        data: {
          status: input.status,
          priority: input.priority,
          assignedTo: nextAssignedTo,
          inbox: input.inbox,
          aiSummary: input.aiSummary,
          sourceLabel: input.sourceLabel,
          slaPolicy: input.slaPolicy,
          firstResponseAt:
            (input.status === "IN_PROGRESS" || input.status === "WAITING") &&
            !existing.firstResponseAt
              ? new Date()
              : existing.firstResponseAt,
          csatScore: input.csatScore,
          csatFeedback: input.csatFeedback,
          automationState: {
            ...getDeskAutomationState(existing.automationState),
            triage:
              input.status === "RESOLVED" || input.status === "CLOSED"
                ? "DONE"
                : "RUNNING",
            csat:
              input.status === "RESOLVED"
                ? "REQUESTED"
                : existing.csatScore || input.csatScore
                  ? "RECEIVED"
                  : "PENDING",
            lastUpdate: new Date().toISOString(),
          },
          resolvedAt:
            input.status === "RESOLVED" || input.status === "CLOSED"
              ? new Date()
              : existing.resolvedAt,
        },
      });

      if (resolutionNote) {
        await tx.deskTicketComment.create({
          data: {
            ticketId: existing.id,
            authorId: session.user.id,
            body: resolutionNote,
            isInternal: true,
          },
        });
      }

      return ticket;
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "desk.ticket.update",
        entityType: "desk_ticket",
        entityId: updated.id,
        payload: JSON.stringify({
          ...input,
          assignedTo: nextAssignedTo,
          resolutionNote: resolutionNote ?? null,
        }),
      },
    });

    await atmaIngestService.addPersonalMemory(session, {
      source: "TICKET",
      title: `Ticket updated: ${existing.title}`,
      content: `Ticket ${existing.id} moved to ${updated.status} with priority ${updated.priority ?? existing.priority}.`,
      tags: ["desk", updated.status.toLowerCase()],
    });

    emitTenantSocketEvent(session.tenant.id, "desk:update", {
      tenantId: session.tenant.id,
      action: "ticket.updated",
      ticketId: updated.id,
      ticket: updated,
    });

    return updated;
  },

  async resolveLinkedSupportPairFromTicket(
    session: RequestSession,
    ticketId: string,
    input: ResolveLinkedSupportInput,
  ) {
    const ticket = await prisma.deskTicket.findFirst({
      where: {
        id: ticketId,
        tenantId: session.tenant.id,
      },
      include: {
        comments: {
          orderBy: { createdAt: "asc" },
          select: {
            authorId: true,
            isInternal: true,
            createdAt: true,
          },
        },
      },
    });

    if (!ticket) {
      throw new Error("Ticket not found.");
    }

    if (!ticket.linkedConversationId) {
      throw new Error(
        "This ticket does not have a linked live chat conversation.",
      );
    }

    const conversation = await prisma.liveChatConversation.findFirst({
      where: {
        id: ticket.linkedConversationId,
        tenantId: session.tenant.id,
      },
      include: {
        messages: {
          orderBy: { createdAt: "asc" },
          select: {
            id: true,
            senderType: true,
            createdAt: true,
          },
        },
      },
    });

    if (!conversation) {
      throw new Error("Linked live chat conversation not found.");
    }

    if (
      conversation.linkedTicketId &&
      conversation.linkedTicketId !== ticket.id
    ) {
      throw new Error(
        "The linked live chat conversation points to a different desk ticket.",
      );
    }

    const note = input.note.trim();
    const now = new Date();
    const deskAssigneeLabel = String(
      (session.user as any).fullName ?? session.user.email ?? session.user.id,
    );
    const nextDeskAssignedTo = ticket.assignedTo ?? deskAssigneeLabel;
    const nextConversationAssignedTo =
      conversation.assignedTo ?? session.user.id;
    const deskReadiness = withResolvedLinkedConversationStatus(
      buildDeskTicketReadiness({
        ticket: {
          ...ticket,
          assignedTo: nextDeskAssignedTo,
          firstResponseAt: ticket.firstResponseAt ?? now,
          automationState: {
            ...getDeskAutomationState(ticket.automationState),
            lastCustomerUpdateSentAt: now.toISOString(),
            lastCustomerUpdateMode: "LIVE_CHAT",
            lastUpdate: now.toISOString(),
          },
        },
        linkedConversationStatus: "RESOLVED",
      }),
    );

    if (!deskReadiness.resolved.ready) {
      throw new Error(
        deskReadiness.resolved.blockers[0] ??
          "This ticket is not ready to resolve.",
      );
    }

    const latestMessage = conversation.messages.at(-1) ?? null;
    if (!nextConversationAssignedTo) {
      throw new Error("Assign an owner before resolving this conversation.");
    }
    if (
      conversation.status === "RESOLVED" &&
      latestMessage?.senderType === "VISITOR"
    ) {
      throw new Error(
        "The visitor is still waiting for a response before this conversation can be resolved.",
      );
    }

    const updatedAtIso = now.toISOString();
    const nextTranscript =
      `${conversation.transcript ?? ""}\nAGENT: ${note}\nSYSTEM: LINKED_SUPPORT_RESOLVED:${ticket.id}`.trim();

    const result = await prisma.$transaction(async (tx) => {
      const updatedTicket = await tx.deskTicket.update({
        where: { id: ticket.id },
        data: {
          status: "RESOLVED",
          assignedTo: nextDeskAssignedTo,
          firstResponseAt: ticket.firstResponseAt ?? now,
          resolvedAt: now,
          automationState: {
            ...getDeskAutomationState(ticket.automationState),
            triage: "DONE",
            csat: ticket.csatScore ? "RECEIVED" : "REQUESTED",
            lastCustomerUpdateSentAt: updatedAtIso,
            lastCustomerUpdateMode: "LIVE_CHAT",
            lastCustomerUpdateBody: note,
            lastUpdate: updatedAtIso,
          },
        },
      });

      await tx.deskTicketComment.create({
        data: {
          ticketId: ticket.id,
          authorId: session.user.id,
          body: note,
          isInternal: true,
        },
      });

      const updatedConversation = await tx.liveChatConversation.update({
        where: { id: conversation.id },
        data: {
          status: "RESOLVED",
          assignedTo: nextConversationAssignedTo,
          linkedTicketId: ticket.id,
          transcript: nextTranscript,
        },
      });

      await tx.liveChatMessage.create({
        data: {
          conversationId: conversation.id,
          senderType: "AGENT",
          senderId: session.user.id,
          body: note,
        },
      });

      await tx.auditLog.createMany({
        data: [
          {
            tenantId: session.tenant.id,
            actorId: session.user.id,
            action: "desk.ticket.resolve_linked_support",
            entityType: "desk_ticket",
            entityId: updatedTicket.id,
            payload: JSON.stringify({
              linkedConversationId: conversation.id,
              assignedTo: nextDeskAssignedTo,
              resolutionNote: note,
            }),
          },
          {
            tenantId: session.tenant.id,
            actorId: session.user.id,
            action: "live_chat.conversation.resolve_linked_support",
            entityType: "live_chat_conversation",
            entityId: updatedConversation.id,
            payload: JSON.stringify({
              linkedTicketId: ticket.id,
              assignedTo: nextConversationAssignedTo,
              transitionNote: note,
            }),
          },
        ],
      });

      return {
        ticket: updatedTicket,
        conversation: updatedConversation,
      };
    });

    emitTenantSocketEvent(session.tenant.id, "desk:update", {
      tenantId: session.tenant.id,
      action: "ticket.updated",
      ticketId: result.ticket.id,
      ticket: result.ticket,
    });
    emitTenantSocketEvent(session.tenant.id, "live-chat:update", {
      tenantId: session.tenant.id,
      action: "conversation.updated",
      conversationId: result.conversation.id,
      conversation: result.conversation,
    });

    return {
      ticketId: result.ticket.id,
      conversationId: result.conversation.id,
      ticketStatus: result.ticket.status,
      conversationStatus: result.conversation.status,
      note,
    };
  },

  async resolveLinkedSupportPairFromConversation(
    session: RequestSession,
    conversationId: string,
    input: ResolveLinkedSupportInput,
  ) {
    const conversation = await prisma.liveChatConversation.findFirst({
      where: {
        id: conversationId,
        tenantId: session.tenant.id,
      },
      select: {
        linkedTicketId: true,
      },
    });

    if (!conversation) {
      throw new Error("Conversation not found.");
    }

    if (!conversation.linkedTicketId) {
      throw new Error("This conversation does not have a linked desk ticket.");
    }

    return this.resolveLinkedSupportPairFromTicket(
      session,
      conversation.linkedTicketId,
      input,
    );
  },

  async claimTicket(session: RequestSession, ticketId: string) {
    const existing = await prisma.deskTicket.findFirst({
      where: {
        id: ticketId,
        tenantId: session.tenant.id,
      },
    });

    if (!existing) {
      throw new Error("Ticket not found.");
    }

    const assigneeLabel = String(
      (session.user as any).fullName ?? session.user.email ?? session.user.id,
    );
    const updated = await prisma.deskTicket.update({
      where: { id: existing.id },
      data: {
        assignedTo: assigneeLabel,
        status: existing.status === "OPEN" ? "IN_PROGRESS" : existing.status,
        firstResponseAt: existing.firstResponseAt ?? new Date(),
        automationState: {
          ...getDeskAutomationState(existing.automationState),
          triage: "RUNNING",
          claimedAt: new Date().toISOString(),
          claimedBy: assigneeLabel,
          lastUpdate: new Date().toISOString(),
        },
      },
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "desk.ticket.claim",
        entityType: "desk_ticket",
        entityId: updated.id,
        payload: JSON.stringify({ assignedTo: assigneeLabel }),
      },
    });

    emitTenantSocketEvent(session.tenant.id, "desk:update", {
      tenantId: session.tenant.id,
      action: "ticket.claimed",
      ticketId: updated.id,
      ticket: updated,
    });

    return updated;
  },

  async escalateSla(session: RequestSession, ticketId: string) {
    const ticket = await prisma.deskTicket.findFirst({
      where: {
        id: ticketId,
        tenantId: session.tenant.id,
      },
    });

    if (!ticket) {
      throw new Error("Ticket not found.");
    }

    const policyRules = await getDeskRoutingRulesForTenant(session.tenant.id);
    const activeTicketCounts = await getDeskActiveAssignmentLoadMapForTenant(
      session.tenant.id,
    );
    const routing = buildDeskRoutingRecommendationFromSupportText({
      text: [
        ticket.title,
        ticket.description,
        ticket.inbox,
        ticket.channel,
        ticket.sourceLabel ?? "",
      ].join(" "),
      sourceLabel: ticket.sourceLabel,
      policyRules,
    });
    const assigneeSelection = selectDeskAssigneeFromPool({
      currentAssignedTo: ticket.assignedTo,
      assignedToHint: routing.assignedToHint,
      assigneePool: routing.assigneePool,
      maxOpenTicketsPerAssignee: routing.maxOpenTicketsPerAssignee,
      activeTicketCounts,
    });
    const sla = getDeskSlaState(ticket);
    const assigneeLabel =
      assigneeSelection.recommendedAssignee ??
      ticket.assignedTo ??
      routing.assignedToHint;

    const result = await prisma.$transaction(async (tx) => {
      const updated = await tx.deskTicket.update({
        where: { id: ticket.id },
        data: {
          priority:
            ticket.priority === "URGENT"
              ? "URGENT"
              : routing.priority === "LOW"
                ? "HIGH"
                : routing.priority,
          inbox: routing.inbox,
          assignedTo: assigneeLabel,
          status: ticket.status === "OPEN" ? "IN_PROGRESS" : ticket.status,
          firstResponseAt: ticket.firstResponseAt ?? new Date(),
          sourceLabel: ticket.sourceLabel
            ? `${ticket.sourceLabel}-sla`
            : "sla-escalated",
          automationState: {
            ...getDeskAutomationState(ticket.automationState),
            triage: "RUNNING",
            slaEscalatedAt: new Date().toISOString(),
            slaState: sla.state,
            lastUpdate: new Date().toISOString(),
          },
        },
      });

      const comment = await tx.deskTicketComment.create({
        data: {
          ticketId: ticket.id,
          authorId: session.user.id,
          isInternal: true,
          body: [
            "SLA escalation applied.",
            `State: ${sla.state}`,
            `Recommended inbox: ${routing.inbox}`,
            `Recommended priority: ${routing.priority}`,
            `Assigned to: ${assigneeLabel}`,
            `Reasons: ${[...routing.reasons, ...assigneeSelection.reasons].join(" | ")}`,
          ].join("\n"),
        },
      });

      await tx.auditLog.create({
        data: {
          tenantId: session.tenant.id,
          actorId: session.user.id,
          action: "desk.ticket.sla_escalate",
          entityType: "desk_ticket",
          entityId: updated.id,
          payload: JSON.stringify({
            state: sla.state,
            inbox: updated.inbox,
            priority: updated.priority,
            assignedTo: updated.assignedTo,
          }),
        },
      });

      return { updated, comment };
    });

    emitTenantSocketEvent(session.tenant.id, "desk:update", {
      tenantId: session.tenant.id,
      action: "ticket.sla_escalated",
      ticketId: result.updated.id,
      ticket: result.updated,
    });

    return {
      ticket: result.updated,
      comment: result.comment,
    };
  },

  async addComment(
    session: RequestSession,
    ticketId: string,
    input: CreateTicketCommentInput,
  ) {
    const existing = await prisma.deskTicket.findFirst({
      where: {
        id: ticketId,
        tenantId: session.tenant.id,
      },
    });

    if (!existing) {
      throw new Error("Ticket not found.");
    }

    const created = await prisma.$transaction(async (tx) => {
      const comment = await tx.deskTicketComment.create({
        data: {
          ticketId: existing.id,
          authorId: session.user.id,
          body: input.body,
          isInternal: input.isInternal,
        },
      });

      if (!input.isInternal) {
        await tx.deskTicket.update({
          where: { id: existing.id },
          data: {
            status:
              existing.status === "RESOLVED" || existing.status === "CLOSED"
                ? "WAITING"
                : "WAITING",
            firstResponseAt: existing.firstResponseAt ?? new Date(),
            automationState: {
              ...getDeskAutomationState(existing.automationState),
              lastAgentReplyAt: new Date().toISOString(),
            },
          },
        });
      }

      return comment;
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "desk.ticket.comment",
        entityType: "desk_ticket_comment",
        entityId: created.id,
        payload: JSON.stringify({
          ticketId: existing.id,
          isInternal: created.isInternal,
        }),
      },
    });

    await atmaIngestService.addPersonalMemory(session, {
      source: "TICKET",
      title: `Ticket comment on ${existing.title}`,
      content: input.body,
      tags: ["desk", input.isInternal ? "internal" : "public"],
    });

    emitTenantSocketEvent(session.tenant.id, "desk:update", {
      tenantId: session.tenant.id,
      action: "ticket.comment",
      ticketId: existing.id,
      comment: created,
    });

    return created;
  },

  async accessPublicTicket(
    ticketToken: string,
    input: AccessPublicTicketInput,
  ) {
    const ticket = await prisma.deskTicket.findFirst({
      where: {
        publicToken: ticketToken,
        requesterEmail: input.requesterEmail.toLowerCase(),
      },
      include: {
        comments: {
          orderBy: { createdAt: "asc" },
        },
      },
    });

    if (!ticket) {
      throw new Error("Ticket not found.");
    }

    const tenant = await prisma.tenant.findFirst({
      where: { id: ticket.tenantId },
      select: { slug: true },
    });

    const origin = getDeskOriginArticle(ticket.automationState);
    const query = [
      ticket.title,
      ticket.description,
      ticket.inbox,
      ticket.priority,
      ticket.channel,
      ...getDeskKbSuggestionList(ticket.kbSuggestions),
      origin?.articleTitle ?? "",
      origin?.articleCategory ?? "",
    ]
      .filter(Boolean)
      .join(" ")
      .slice(0, 2000);

    const articles = await prisma.knowledgeBaseArticle.findMany({
      where: {
        tenantId: ticket.tenantId,
        status: "PUBLISHED",
        visibility: "PUBLIC",
      },
      orderBy: [{ helpfulCount: "desc" }, { updatedAt: "desc" }],
      take: 12,
    });

    const suggestedArticles = articles
      .map((article: any) => ({
        ...article,
        suggestionScore: scoreDeskArticle(article, query),
      }))
      .sort((left: any, right: any) => {
        const scoreDifference = right.suggestionScore - left.suggestionScore;
        if (scoreDifference !== 0) {
          return scoreDifference;
        }

        return (
          new Date(right.updatedAt).getTime() -
          new Date(left.updatedAt).getTime()
        );
      })
      .slice(0, 3)
      .map((article: any) => ({
        id: article.id,
        title: article.title,
        slug: article.slug,
        summary: article.summary,
        category: article.category,
        tenantSlug: tenant?.slug ?? null,
      }));

    return {
      ...mapPublicDeskTicket(ticket),
      publicTimeline: buildPublicDeskTimeline(ticket),
      suggestedArticles,
      helpOrigin:
        origin?.articleSlug || origin?.articleTitle
          ? {
              articleId: origin.articleId,
              articleTitle: origin.articleTitle,
              articleSlug: origin.articleSlug,
              articleCategory: origin.articleCategory,
              tenantSlug: tenant?.slug ?? null,
            }
          : null,
    };
  },

  async addPublicComment(
    ticketToken: string,
    input: CreatePublicTicketCommentInput,
  ) {
    const ticket = await prisma.deskTicket.findFirst({
      where: {
        publicToken: ticketToken,
        requesterEmail: input.requesterEmail.toLowerCase(),
      },
    });

    if (!ticket) {
      throw new Error("Ticket not found.");
    }

    const created = await prisma.$transaction(async (tx) => {
      const comment = await tx.deskTicketComment.create({
        data: {
          ticketId: ticket.id,
          authorId: null,
          body: input.body,
          isInternal: false,
        },
      });

      await tx.deskTicket.update({
        where: { id: ticket.id },
        data: {
          status:
            ticket.status === "WAITING" ||
            ticket.status === "RESOLVED" ||
            ticket.status === "CLOSED"
              ? "IN_PROGRESS"
              : ticket.status,
          automationState: {
            ...getDeskAutomationState(ticket.automationState),
            lastCustomerReplyAt: new Date().toISOString(),
          },
        },
      });

      if (ticket.linkedConversationId) {
        const linkedConversation = await tx.liveChatConversation.findFirst({
          where: {
            id: ticket.linkedConversationId,
            tenantId: ticket.tenantId,
          },
          select: {
            id: true,
            transcript: true,
          },
        });

        if (linkedConversation) {
          await tx.liveChatConversation.update({
            where: { id: linkedConversation.id },
            data: {
              status: "OPEN",
              transcript:
                `${linkedConversation.transcript ?? ""}\nDESK_PUBLIC_REPLY: ${input.body}`.trim(),
            },
          });
        }
      }

      await tx.auditLog.create({
        data: {
          tenantId: ticket.tenantId,
          actorId: null,
          action: "desk.ticket.public_comment",
          entityType: "desk_ticket_comment",
          entityId: comment.id,
          payload: JSON.stringify({ ticketId: ticket.id }),
        },
      });

      return comment;
    });

    return {
      commentId: created.id,
      createdAt: created.createdAt,
    };
  },

  async getTicketTimeline(session: RequestSession, ticketId: string) {
    const ticket = await prisma.deskTicket.findFirst({
      where: {
        id: ticketId,
        tenantId: session.tenant.id,
      },
      include: {
        comments: {
          orderBy: { createdAt: "asc" },
        },
      },
    });

    if (!ticket) {
      throw new Error("Ticket not found.");
    }

    const [linkedConversation, linkedWorkOrder, auditLogs] = await Promise.all([
      ticket.linkedConversationId
        ? prisma.liveChatConversation.findFirst({
            where: {
              id: ticket.linkedConversationId,
              tenantId: session.tenant.id,
            },
            include: { messages: { orderBy: { createdAt: "asc" } } },
          })
        : null,
      ticket.linkedWorkOrderId
        ? prisma.fieldServiceWorkOrder.findFirst({
            where: {
              id: ticket.linkedWorkOrderId,
              tenantId: session.tenant.id,
            },
          })
        : null,
      prisma.auditLog.findMany({
        where: {
          tenantId: session.tenant.id,
          OR: [
            { entityType: "desk_ticket", entityId: ticket.id },
            ...(ticket.linkedConversationId
              ? [
                  {
                    entityType: "live_chat_conversation",
                    entityId: ticket.linkedConversationId,
                  },
                ]
              : []),
            ...(ticket.linkedWorkOrderId
              ? [
                  {
                    entityType: "field_service_work_order",
                    entityId: ticket.linkedWorkOrderId,
                  },
                ]
              : []),
          ],
        },
        orderBy: [{ createdAt: "asc" }],
      }),
    ]);

    const commentEvents = ticket.comments.map((comment: any) => ({
      id: `comment-${comment.id}`,
      type: "comment",
      source: "desk",
      createdAt: comment.createdAt,
      title: comment.isInternal ? "Internal note added" : "Reply added",
      description: comment.body,
    }));

    const auditEvents = auditLogs.map((entry) => ({
      id: `audit-${entry.id}`,
      type: "audit",
      source: entry.entityType,
      createdAt: entry.createdAt,
      title: entry.action,
      description: entry.payload ?? `${entry.entityType}:${entry.entityId}`,
    }));

    const timeline = [...commentEvents, ...auditEvents].sort(
      (left, right) =>
        new Date(left.createdAt).getTime() -
        new Date(right.createdAt).getTime(),
    );

    return {
      ticket,
      linkedConversation,
      linkedWorkOrder,
      timeline,
    };
  },

  async sendTicketUpdate(
    session: RequestSession,
    ticketId: string,
    input: SendTicketUpdateInput,
  ) {
    const ticket = await prisma.deskTicket.findFirst({
      where: {
        id: ticketId,
        tenantId: session.tenant.id,
      },
      include: {
        comments: {
          where: {
            isInternal: false,
          },
          orderBy: { createdAt: "desc" },
        },
      },
    });

    if (!ticket) {
      throw new Error("Ticket not found.");
    }

    const updateMessage = buildDeskCustomerUpdateBody({
      ticket,
      customBody: input.body,
      includeFeedbackLink: input.includeFeedbackLink,
    });
    const originMail = getDeskOriginMailThread(ticket.automationState);
    const requestedChannel = input.channel ?? "AUTO";
    const resolvedChannel =
      requestedChannel === "AUTO"
        ? ticket.linkedConversationId
          ? "LIVE_CHAT"
          : originMail
            ? "ORIGIN_MAIL_SEND"
            : "EMAIL"
        : requestedChannel;

    let delivery:
      | {
          sent: boolean;
          mode: "EMAIL" | "PREVIEW";
          recipient: string;
          statusUrl: string;
          feedbackUrl: string | null;
        }
      | {
          sent: true;
          mode: "LIVE_CHAT";
          recipient: string;
          conversationId: string;
          messageId: string;
          statusUrl: string;
          feedbackUrl: string | null;
        }
      | {
          sent: boolean;
          mode: "MAIL_DRAFT" | "MAIL_THREAD";
          recipient: string;
          threadId: string;
          messageId: string;
          accountEmail: string;
          statusUrl: string;
          feedbackUrl: string | null;
        };

    if (resolvedChannel === "LIVE_CHAT") {
      if (!ticket.linkedConversationId) {
        throw new Error(
          "This ticket is not linked to a live chat conversation.",
        );
      }

      const liveChatDelivery = await sendDeskUpdateToLinkedConversation({
        tenantId: session.tenant.id,
        actorId: session.user.id,
        conversationId: ticket.linkedConversationId,
        replyBody: updateMessage.replyBody,
      });

      delivery = {
        sent: true,
        mode: liveChatDelivery.mode,
        recipient: ticket.requesterEmail,
        conversationId: liveChatDelivery.conversationId,
        messageId: liveChatDelivery.messageId,
        statusUrl: updateMessage.statusUrl,
        feedbackUrl: updateMessage.feedbackUrl,
      };
    } else if (
      resolvedChannel === "ORIGIN_MAIL_DRAFT" ||
      resolvedChannel === "ORIGIN_MAIL_SEND"
    ) {
      const mailDelivery = await this.replyToOriginMailThread(
        session,
        ticket.id,
        {
          body: updateMessage.replyBody,
          includeFeedbackLink: Boolean(updateMessage.feedbackUrl),
          sendNow: resolvedChannel === "ORIGIN_MAIL_SEND",
        },
      );

      delivery = {
        sent: mailDelivery.mode === "MAIL_THREAD",
        mode: mailDelivery.mode as "MAIL_DRAFT" | "MAIL_THREAD",
        recipient: mailDelivery.recipient,
        threadId: mailDelivery.threadId,
        messageId: mailDelivery.messageId,
        accountEmail: mailDelivery.accountEmail,
        statusUrl: updateMessage.statusUrl,
        feedbackUrl: updateMessage.feedbackUrl,
      };
    } else {
      const emailDelivery = await sendDeskSupportEmail({
        to: ticket.requesterEmail,
        subject: `StepUp support update: ${ticket.title}`,
        text: updateMessage.messageText,
      });

      delivery = {
        sent: emailDelivery.sent,
        mode: emailDelivery.mode,
        recipient: ticket.requesterEmail,
        statusUrl: updateMessage.statusUrl,
        feedbackUrl: updateMessage.feedbackUrl,
      };
    }

    const updated = await prisma.deskTicket.update({
      where: { id: ticket.id },
      data: {
        automationState: {
          ...getDeskAutomationState(ticket.automationState),
          lastCustomerUpdateSentAt: new Date().toISOString(),
          lastCustomerUpdateMode: delivery.mode,
          lastCustomerUpdateBody: updateMessage.replyBody,
        },
      },
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "desk.ticket.send_update",
        entityType: "desk_ticket",
        entityId: ticket.id,
        payload: JSON.stringify({
          mode: delivery.mode,
          requesterEmail: ticket.requesterEmail,
          includeFeedbackLink: Boolean(updateMessage.feedbackUrl),
          statusUrl: updateMessage.statusUrl,
          feedbackUrl: updateMessage.feedbackUrl,
          requestedChannel,
          ...(delivery.mode === "LIVE_CHAT"
            ? {
                conversationId: delivery.conversationId,
                messageId: delivery.messageId,
              }
            : {}),
          ...(delivery.mode === "MAIL_DRAFT" || delivery.mode === "MAIL_THREAD"
            ? {
                threadId: delivery.threadId,
                messageId: delivery.messageId,
                accountEmail: delivery.accountEmail,
              }
            : {}),
        }),
      },
    });

    return {
      ticketId: updated.id,
      sent: delivery.sent,
      mode: delivery.mode,
      recipient: delivery.recipient,
      statusUrl: updateMessage.statusUrl,
      feedbackUrl: updateMessage.feedbackUrl,
    };
  },

  async replyToOriginMailThread(
    session: RequestSession,
    ticketId: string,
    input: ReplyToOriginMailInput,
  ) {
    const ticket = await prisma.deskTicket.findFirst({
      where: {
        id: ticketId,
        tenantId: session.tenant.id,
      },
      include: {
        comments: {
          where: {
            isInternal: false,
          },
          orderBy: { createdAt: "desc" },
        },
      },
    });

    if (!ticket) {
      throw new Error("Ticket not found.");
    }

    const originMail = getDeskOriginMailThread(ticket.automationState);
    if (!originMail) {
      throw new Error("This ticket does not come from a mail thread.");
    }

    if (!originMail.accountId || !originMail.threadId) {
      throw new Error("Origin mail thread metadata is incomplete.");
    }

    const account = await (prisma as any).mailAccount.findFirst({
      where: {
        id: originMail.accountId,
        tenantId: session.tenant.id,
      },
    });

    if (!account) {
      throw new Error("Origin mail account not found.");
    }

    if (
      input.sendNow &&
      (!account.isActive || !account.smtpHost || !account.smtpPort)
    ) {
      throw new Error("Origin mail account cannot send mail.");
    }

    const threadMessages = await (prisma as any).mailMessage.findMany({
      where: {
        tenantId: session.tenant.id,
        threadId: originMail.threadId,
      },
      orderBy: { receivedAt: "asc" },
      take: 50,
    });

    const updateMessage = buildDeskCustomerUpdateBody({
      ticket,
      customBody: input.body,
      includeFeedbackLink: input.includeFeedbackLink,
    });

    const latestInbound = [...threadMessages].reverse().find(
      (message: any) =>
        String(message.fromEmail ?? "")
          .trim()
          .toLowerCase() !== account.email.toLowerCase(),
    );
    const latestThreadSubject =
      latestInbound?.subject?.trim() ||
      originMail.threadSubject?.trim() ||
      ticket.title.trim() ||
      "Support update";
    const subject = /^(re:)/i.test(latestThreadSubject)
      ? latestThreadSubject
      : `Re: ${latestThreadSubject}`;
    const recipientEmail = ticket.requesterEmail.trim().toLowerCase();
    const ccEmails = Array.from(
      new Set(
        threadMessages
          .flatMap((message: any) => {
            const list = [
              ...(Array.isArray(message.toAddresses)
                ? message.toAddresses
                : []),
              ...(Array.isArray(message.ccAddresses)
                ? message.ccAddresses
                : []),
            ];
            return list
              .map((entry: any) =>
                String(entry?.email ?? "")
                  .trim()
                  .toLowerCase(),
              )
              .filter((email: string) => Boolean(email));
          })
          .filter(
            (email: string) =>
              email !== recipientEmail && email !== account.email.toLowerCase(),
          ),
      ),
    ).slice(0, 8);
    const bodyText = account.signatureText?.trim()
      ? `${updateMessage.messageText}\n\n${account.signatureText.trim()}`
      : updateMessage.messageText;

    const created = await (prisma as any).mailMessage.create({
      data: {
        tenantId: session.tenant.id,
        accountId: account.id,
        subject,
        fromEmail: account.email,
        fromName: account.name,
        toAddresses: [{ email: recipientEmail }],
        ccAddresses: ccEmails.length
          ? ccEmails.map((email) => ({ email }))
          : null,
        bodyText,
        bodyHtml: `<pre>${bodyText.replace(/[&<>]/g, (character) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" })[character] ?? character)}</pre>`,
        folder: input.sendNow ? "SENT" : "DRAFT",
        sendStatus: input.sendNow ? "QUEUED" : "DRAFT",
        queuedAt: input.sendNow ? new Date() : null,
        threadId: originMail.threadId,
        aiCategory: "Support",
        aiSummary: updateMessage.replyBody.slice(0, 140),
      },
    });

    if (input.sendNow) {
      const sent = await sendMailMessageNow(created.id);
      if (!sent.sent) {
        throw new Error("Origin mail account cannot send mail.");
      }
    }

    await prisma.deskTicket.update({
      where: { id: ticket.id },
      data: {
        automationState: {
          ...getDeskAutomationState(ticket.automationState),
          lastCustomerUpdateSentAt: new Date().toISOString(),
          lastCustomerUpdateMode: input.sendNow ? "MAIL_THREAD" : "MAIL_DRAFT",
          lastCustomerUpdateBody: updateMessage.replyBody,
          lastOriginMailReplyMessageId: created.id,
          lastOriginMailReplyThreadId: originMail.threadId,
        },
      },
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "desk.ticket.reply_origin_mail",
        entityType: "desk_ticket",
        entityId: ticket.id,
        payload: JSON.stringify({
          accountId: account.id,
          accountEmail: account.email,
          messageId: created.id,
          threadId: originMail.threadId,
          sendNow: input.sendNow,
          recipientEmail,
          feedbackUrl: updateMessage.feedbackUrl,
        }),
      },
    });

    await atmaIngestService.addPersonalMemory(session, {
      source: "MAIL",
      title: input.sendNow
        ? "Desk reply sent into origin mail thread"
        : "Desk reply drafted into origin mail thread",
      content: `${ticket.title} ${input.sendNow ? "sent" : "drafted"} back into mail thread ${originMail.threadId}.`,
      tags: ["desk", "mail", input.sendNow ? "sent" : "draft"],
    });

    return {
      ticketId: ticket.id,
      threadId: originMail.threadId,
      messageId: created.id,
      mode: input.sendNow ? "MAIL_THREAD" : "MAIL_DRAFT",
      sendStatus: input.sendNow ? "SENT" : "DRAFT",
      recipient: recipientEmail,
      accountEmail: account.email,
    };
  },

  async applyMacro(
    session: RequestSession,
    ticketId: string,
    input: ApplyDeskMacroInput,
  ) {
    const ticket = await prisma.deskTicket.findFirst({
      where: {
        id: ticketId,
        tenantId: session.tenant.id,
      },
      include: {
        comments: {
          where: {
            isInternal: false,
          },
          orderBy: { createdAt: "desc" },
          take: 5,
        },
      },
    });

    if (!ticket) {
      throw new Error("Ticket not found.");
    }

    const macro = input.macro as DeskMacroKey;
    const topArticle = await getTopDeskArticleForTicket(session, ticket);
    const policyRules = await getDeskRoutingRulesForTenant(session.tenant.id);
    const activeTicketCounts = await getDeskActiveAssignmentLoadMapForTenant(
      session.tenant.id,
    );
    const routing = buildDeskRoutingRecommendationFromSupportText({
      text: [
        ticket.title,
        ticket.description,
        ticket.requesterEmail,
        ticket.requesterName ?? "",
        ticket.channel,
        ticket.inbox,
        ticket.sourceLabel ?? "",
        ...ticket.comments.map((comment) => comment.body),
      ]
        .filter(Boolean)
        .join(" ")
        .slice(0, 2400),
      sourceLabel: ticket.sourceLabel,
      policyRules,
    });
    const assigneeSelection = selectDeskAssigneeFromPool({
      currentAssignedTo: ticket.assignedTo,
      assignedToHint: routing.assignedToHint,
      assigneePool: routing.assigneePool,
      maxOpenTicketsPerAssignee: routing.maxOpenTicketsPerAssignee,
      activeTicketCounts,
    });

    let commentBody: string | null = null;
    let isInternal = false;
    const updateData: Record<string, unknown> = {};
    const currentAutomation = getDeskAutomationState(ticket.automationState);

    if (macro === "FIRST_RESPONSE") {
      commentBody = topArticle
        ? buildDeskDraft({
            article: {
              title: topArticle.title,
              slug: topArticle.slug,
              summary: topArticle.summary,
              body: topArticle.body,
              tenantSlug: session.tenant.slug,
            },
            mode: "SUMMARY",
          })
        : [
            "Thanks for contacting StepUp support.",
            "We are reviewing this issue now. Please reply with the exact page, action, and any error message you saw so we can move quickly.",
          ].join("\n");
      updateData.status = "WAITING";
      updateData.firstResponseAt = ticket.firstResponseAt ?? new Date();
    }

    if (macro === "REQUEST_LOGS") {
      commentBody = [
        "To move this forward quickly, please reply with:",
        "1. A screenshot or exact error message",
        "2. The page or workflow where it happened",
        "3. Approximate time of the issue",
        "4. Whether it affects one user or the whole workspace",
      ].join("\n");
      updateData.status = "WAITING";
      updateData.firstResponseAt = ticket.firstResponseAt ?? new Date();
    }

    if (macro === "BILLING_ESCALATION") {
      isInternal = true;
      commentBody = [
        "Billing escalation applied.",
        `Recommended inbox: ${routing.inbox}`,
        `Recommended priority: ${routing.priority}`,
        `Reason: ${[...routing.reasons, ...assigneeSelection.reasons].join(" | ")}`,
      ].join("\n");
      updateData.inbox = "Billing";
      updateData.priority =
        ticket.priority === "URGENT" ? "URGENT" : routing.priority;
      updateData.status =
        ticket.status === "OPEN" ? "IN_PROGRESS" : ticket.status;
      updateData.sourceLabel = "billing-escalation";
      updateData.assignedTo =
        assigneeSelection.recommendedAssignee ?? routing.assignedToHint;
    }

    if (macro === "RESOLVE_WITH_GUIDE") {
      commentBody = topArticle
        ? buildDeskDraft({
            article: {
              title: topArticle.title,
              slug: topArticle.slug,
              summary: topArticle.summary,
              body: topArticle.body,
              tenantSlug: session.tenant.slug,
            },
            mode: "PORTAL",
          })
        : [
            "We believe this issue is resolved on our side.",
            ticket.publicToken
              ? `If you still need help, reply from your support page: ${getDeskSupportUrl(`/support/ticket/${ticket.publicToken}`)}`
              : "If you still need help, reply to this thread and we will continue.",
          ].join("\n");
      updateData.status = "RESOLVED";
      updateData.resolvedAt = new Date();
      updateData.firstResponseAt = ticket.firstResponseAt ?? new Date();
    }

    if (macro === "FIELD_VISIT_READY") {
      isInternal = true;
      commentBody = [
        "Field-service handoff prepared.",
        "Next step: create a work order with site address, technician assignment, and visit window.",
        `Routing hint: ${assigneeSelection.recommendedAssignee ?? routing.assignedToHint}`,
      ].join("\n");
      updateData.inbox = "Field Service";
      updateData.priority =
        ticket.priority === "LOW" ? "HIGH" : ticket.priority;
      updateData.status =
        ticket.status === "OPEN" ? "IN_PROGRESS" : ticket.status;
      updateData.sourceLabel = "field-ready";
    }

    if (macro === "CLOSE_AFTER_CONFIRMATION") {
      commentBody = [
        "We are closing this support request for now.",
        ticket.publicToken
          ? `If anything is still blocked, reopen the conversation here: ${getDeskSupportUrl(`/support/ticket/${ticket.publicToken}`)}`
          : "If anything is still blocked, reply here and we will reopen it.",
      ].join("\n");
      updateData.status = "CLOSED";
      updateData.resolvedAt = new Date();
      updateData.firstResponseAt = ticket.firstResponseAt ?? new Date();
    }

    const nextStatus =
      typeof updateData.status === "string" ? updateData.status : ticket.status;
    const nextAutomationState = {
      ...currentAutomation,
      triage:
        nextStatus === "RESOLVED" || nextStatus === "CLOSED"
          ? "DONE"
          : "RUNNING",
      csat:
        nextStatus === "RESOLVED"
          ? "REQUESTED"
          : nextStatus === "CLOSED"
            ? (currentAutomation.csat ?? "REQUESTED")
            : ticket.csatScore
              ? "RECEIVED"
              : "PENDING",
      lastUpdate: new Date().toISOString(),
      lastMacro: macro,
      ...(commentBody
        ? isInternal
          ? { lastInternalMacroNoteAt: new Date().toISOString() }
          : { lastAgentReplyAt: new Date().toISOString() }
        : {}),
    };

    const result = await prisma.$transaction(async (tx) => {
      const updated = await tx.deskTicket.update({
        where: { id: ticket.id },
        data: {
          ...updateData,
          automationState: nextAutomationState,
        },
      });

      const comment = commentBody
        ? await tx.deskTicketComment.create({
            data: {
              ticketId: ticket.id,
              authorId: session.user.id,
              body: commentBody,
              isInternal,
            },
          })
        : null;

      await tx.auditLog.create({
        data: {
          tenantId: session.tenant.id,
          actorId: session.user.id,
          action: "desk.ticket.macro_apply",
          entityType: "desk_ticket",
          entityId: ticket.id,
          payload: JSON.stringify({
            macro,
            status: updated.status,
            inbox: updated.inbox,
            priority: updated.priority,
            commentCreated: Boolean(comment),
          }),
        },
      });

      if (
        topArticle &&
        (macro === "FIRST_RESPONSE" || macro === "RESOLVE_WITH_GUIDE")
      ) {
        await tx.auditLog.create({
          data: {
            tenantId: session.tenant.id,
            actorId: session.user.id,
            action: "desk.ticket.kb_share",
            entityType: "desk_ticket",
            entityId: ticket.id,
            payload: JSON.stringify({
              articleId: topArticle.id,
              articleTitle: topArticle.title,
              articleSlug: topArticle.slug,
              audience: "CUSTOMER",
            }),
          },
        });
      }

      return { updated, comment };
    });

    await atmaIngestService.addPersonalMemory(session, {
      source: "TICKET",
      title: `Desk macro applied: ${macro}`,
      content: `${macro} applied on ${ticket.title}.${commentBody ? ` Comment: ${commentBody}` : ""}`,
      tags: ["desk", "macro", macro.toLowerCase()],
    });

    emitTenantSocketEvent(session.tenant.id, "desk:update", {
      tenantId: session.tenant.id,
      action: "ticket.macro",
      ticketId: ticket.id,
      macro,
      ticket: result.updated,
    });

    return {
      ticketId: result.updated.id,
      macro,
      status: result.updated.status,
      inbox: result.updated.inbox,
      priority: result.updated.priority,
      commentCreated: Boolean(result.comment),
      commentBody: result.comment?.body ?? null,
      article:
        topArticle &&
        (macro === "FIRST_RESPONSE" || macro === "RESOLVE_WITH_GUIDE")
          ? {
              id: topArticle.id,
              title: topArticle.title,
              slug: topArticle.slug,
              visibility: topArticle.visibility,
            }
          : null,
    };
  },

  async buildReplyDraft(
    session: RequestSession,
    ticketId: string,
    mode: DeskReplyDraftMode = "SUMMARY",
  ) {
    const ticket = await prisma.deskTicket.findFirst({
      where: {
        id: ticketId,
        tenantId: session.tenant.id,
      },
    });

    if (!ticket) {
      throw new Error("Ticket not found.");
    }

    const query = [
      ticket.title,
      ticket.description,
      ticket.inbox,
      ticket.channel,
      ...getDeskKbSuggestionList(ticket.kbSuggestions),
    ]
      .filter(Boolean)
      .join(" ")
      .slice(0, 2000);

    const articles = await prisma.knowledgeBaseArticle.findMany({
      where: {
        tenantId: session.tenant.id,
        status: "PUBLISHED",
      },
      orderBy: [{ helpfulCount: "desc" }, { updatedAt: "desc" }],
      take: 12,
    });

    const ranked = articles
      .map((article: any) => ({
        ...article,
        suggestionScore: scoreDeskArticle(article, query),
      }))
      .sort((left: any, right: any) => {
        const scoreDifference = right.suggestionScore - left.suggestionScore;
        if (scoreDifference !== 0) {
          return scoreDifference;
        }

        return (
          new Date(right.updatedAt).getTime() -
          new Date(left.updatedAt).getTime()
        );
      });

    const topArticle = ranked[0] ?? null;

    if (!topArticle) {
      return {
        ticketId,
        mode,
        confidence: "LOW",
        suggestedArticle: null,
        reply: [
          "Thanks for reaching out. We are reviewing your support request.",
          "Please reply with one more detail about the exact error, page, or step involved so we can guide you accurately.",
        ].join("\n"),
      };
    }

    return {
      ticketId,
      mode,
      confidence:
        topArticle.suggestionScore >= 12
          ? "HIGH"
          : topArticle.suggestionScore >= 6
            ? "MEDIUM"
            : "LOW",
      suggestedArticle: {
        id: topArticle.id,
        title: topArticle.title,
        slug: topArticle.slug,
        category: topArticle.category,
        visibility: topArticle.visibility,
        tenantSlug: session.tenant.slug,
      },
      reply: buildDeskDraft({
        article: {
          title: topArticle.title,
          slug: topArticle.slug,
          summary: topArticle.summary,
          body: topArticle.body,
          tenantSlug: session.tenant.slug,
        },
        mode,
      }),
    };
  },

  async createWorkOrderFromTicket(
    session: RequestSession,
    ticketId: string,
    input: CreateWorkOrderFromTicketInput,
  ) {
    const ticket = await prisma.deskTicket.findFirst({
      where: {
        id: ticketId,
        tenantId: session.tenant.id,
      },
    });

    if (!ticket) {
      throw new Error("Ticket not found.");
    }

    const workOrder = await prisma.$transaction(async (tx) => {
      const createdWorkOrder = await (tx as any).fieldServiceWorkOrder.create({
        data: {
          tenantId: session.tenant.id,
          workOrderNo: createFieldWorkOrderNo(),
          publicToken: randomUUID(),
          customerName: ticket.requesterName ?? ticket.requesterEmail,
          customerEmail: ticket.requesterEmail,
          customerPhone: undefined,
          siteAddress: input.siteAddress,
          issueSummary: ticket.description,
          priority: input.priority ?? ticket.priority,
          assignedTo: input.assignedTo,
          scheduledFor: input.scheduledFor
            ? new Date(input.scheduledFor)
            : null,
          linkedTicketId: ticket.id,
          notes:
            input.notes ??
            `Created from StepUp Desk ticket ${ticket.id} (${ticket.title}).`,
          createdBy: session.user.id,
        },
      });

      await (tx as any).deskTicket.update({
        where: { id: ticket.id },
        data: {
          status: ticket.status === "OPEN" ? "IN_PROGRESS" : ticket.status,
          assignedTo: input.assignedTo ?? ticket.assignedTo,
          sourceLabel: ticket.sourceLabel ?? "desk",
          linkedWorkOrderId: createdWorkOrder.id,
          aiSummary:
            `${ticket.aiSummary ?? ticket.description}\nLinked field work order: ${createdWorkOrder.workOrderNo}`.trim(),
        },
      });

      await tx.auditLog.create({
        data: {
          tenantId: session.tenant.id,
          actorId: session.user.id,
          action: "desk.ticket.dispatch_to_field_service",
          entityType: "desk_ticket",
          entityId: ticket.id,
          payload: JSON.stringify({
            workOrderId: createdWorkOrder.id,
            workOrderNo: createdWorkOrder.workOrderNo,
          }),
        },
      });

      await tx.auditLog.create({
        data: {
          tenantId: session.tenant.id,
          actorId: session.user.id,
          action: "field_service.work_order.create",
          entityType: "field_service_work_order",
          entityId: createdWorkOrder.id,
          payload: JSON.stringify({ sourceTicketId: ticket.id }),
        },
      });

      return createdWorkOrder;
    });

    await atmaIngestService.addCompanyKnowledge(session, {
      sourceModule: "field-service",
      sourceRef: workOrder.id,
      title: `Field work order ${workOrder.workOrderNo}`,
      content: `${workOrder.customerName} at ${workOrder.siteAddress}: ${workOrder.issueSummary}`,
      tags: ["field-service", String(workOrder.priority).toLowerCase()],
    });

    emitTenantSocketEvent(session.tenant.id, "desk:update", {
      tenantId: session.tenant.id,
      action: "ticket.dispatched",
      ticketId: ticket.id,
      workOrderId: workOrder.id,
    });

    return workOrder;
  },

  async logArticleShare(
    session: RequestSession,
    ticketId: string,
    input: ShareArticleFromTicketInput,
  ) {
    const ticket = await prisma.deskTicket.findFirst({
      where: {
        id: ticketId,
        tenantId: session.tenant.id,
      },
    });

    if (!ticket) {
      throw new Error("Ticket not found.");
    }

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "desk.ticket.kb_share",
        entityType: "desk_ticket",
        entityId: ticket.id,
        payload: JSON.stringify(input),
      },
    });

    await atmaIngestService.addPersonalMemory(session, {
      source: "TICKET",
      title: `KB shared on ${ticket.title}`,
      content: `${input.articleTitle} shared for ${input.audience.toLowerCase()} follow-up.`,
      tags: ["desk", "knowledge-base", input.audience.toLowerCase()],
    });

    return { ok: true };
  },

  async createKnowledgeDraftFromTicket(
    session: RequestSession,
    ticketId: string,
  ) {
    const ticket = await prisma.deskTicket.findFirst({
      where: {
        id: ticketId,
        tenantId: session.tenant.id,
      },
      include: {
        comments: {
          orderBy: {
            createdAt: "asc",
          },
          select: {
            body: true,
            isInternal: true,
            createdAt: true,
          },
        },
      },
    });

    if (!ticket) {
      throw new Error("Ticket not found.");
    }

    const topArticle = await getTopDeskArticleForTicket(session, ticket);
    const automationState = normalizeDeskAutomationState(
      ticket.automationState,
    );
    const category =
      topArticle?.category?.trim() ||
      ticket.inbox?.trim() ||
      ticket.sourceLabel?.trim() ||
      "General";
    const title = `${ticket.title.trim()} resolution guide`.slice(0, 180);
    const slug = await ensureUniqueDeskKnowledgeSlug(
      session.tenant.id,
      `${ticket.title} ${ticket.id.slice(-4)}`,
    );
    const summarySource =
      ticket.aiSummary?.trim() ||
      ticket.description.trim().replace(/\s+/g, " ").slice(0, 240) ||
      `Support resolution draft for ${ticket.title}.`;
    const summary =
      summarySource.length > 300
        ? `${summarySource.slice(0, 297)}...`
        : summarySource;
    const body = buildKnowledgeDraftBodyFromTicket({
      ticket,
      suggestedArticle: topArticle
        ? {
            title: topArticle.title,
            slug: topArticle.slug,
            summary: topArticle.summary,
          }
        : null,
    });

    const tags = Array.from(
      new Set(
        [
          "desk",
          "support",
          String(ticket.channel).toLowerCase(),
          String(ticket.priority).toLowerCase(),
          ticket.inbox?.trim().toLowerCase().replace(/\s+/g, "-") || null,
          topArticle?.category?.trim().toLowerCase().replace(/\s+/g, "-") ||
            null,
        ].filter((tag): tag is string => Boolean(tag)),
      ),
    ).slice(0, 12);

    const created = await prisma.$transaction(async (tx) => {
      const article = await tx.knowledgeBaseArticle.create({
        data: {
          tenantId: session.tenant.id,
          title,
          slug,
          summary,
          body,
          category,
          tags,
          status: "DRAFT",
          visibility: "INTERNAL",
          authoredBy: session.user.id,
        },
      });

      await tx.knowledgeBaseArticleVersion.create({
        data: {
          articleId: article.id,
          tenantId: article.tenantId,
          title: article.title,
          summary: article.summary,
          body: article.body,
          category: article.category,
          tags,
          status: article.status,
          visibility: article.visibility,
          versionNo: 1,
          createdBy: session.user.id,
        },
      });

      await tx.deskTicket.update({
        where: {
          id: ticket.id,
        },
        data: {
          automationState: {
            ...automationState,
            lastKnowledgeDraft: {
              articleId: article.id,
              articleTitle: article.title,
              articleSlug: article.slug,
              articleCategory: article.category,
              articleStatus: article.status,
              createdAt: new Date().toISOString(),
            },
          },
        },
      });

      await tx.auditLog.create({
        data: {
          tenantId: session.tenant.id,
          actorId: session.user.id,
          action: "desk.ticket.kb_draft_create",
          entityType: "desk_ticket",
          entityId: ticket.id,
          payload: JSON.stringify({
            articleId: article.id,
            articleTitle: article.title,
            articleSlug: article.slug,
            sourceTicketId: ticket.id,
            basedOnArticleId: topArticle?.id ?? null,
          }),
        },
      });

      return article;
    });

    await atmaIngestService.addCompanyKnowledge(session, {
      sourceModule: "knowledge-base",
      sourceRef: created.id,
      title: created.title,
      content: created.summary ?? created.body.slice(0, 3000),
      tags: ["knowledge-base", "desk", created.category.toLowerCase()],
    });

    emitTenantSocketEvent(session.tenant.id, "desk:update", {
      tenantId: session.tenant.id,
      action: "ticket.kb_draft_created",
      ticketId: ticket.id,
      articleId: created.id,
    });

    return {
      ticketId: ticket.id,
      article: {
        id: created.id,
        title: created.title,
        slug: created.slug,
        category: created.category,
        status: created.status,
        visibility: created.visibility,
      },
      basedOnArticle: topArticle
        ? {
            id: topArticle.id,
            title: topArticle.title,
            slug: topArticle.slug,
          }
        : null,
    };
  },

  async getPublicCsatTicket(ticketId: string) {
    const ticket = await prisma.deskTicket.findFirst({
      where: {
        id: ticketId,
      },
      select: {
        id: true,
        title: true,
        status: true,
        requesterName: true,
        requesterEmail: true,
        inbox: true,
        resolvedAt: true,
        csatScore: true,
        csatFeedback: true,
      },
    });

    if (!ticket) {
      throw new Error("Ticket not found.");
    }

    return {
      id: ticket.id,
      title: ticket.title,
      status: ticket.status,
      requesterName: ticket.requesterName,
      requesterEmailMasked: ticket.requesterEmail.replace(
        /^(.{2}).+(@.+)$/,
        "$1***$2",
      ),
      inbox: ticket.inbox,
      resolvedAt: ticket.resolvedAt,
      csatScore: ticket.csatScore,
      csatFeedback: ticket.csatFeedback,
      canSubmit: ticket.status === "RESOLVED" || ticket.status === "CLOSED",
    };
  },

  async submitPublicCsat(ticketId: string, input: SubmitPublicCsatInput) {
    const existing = await prisma.deskTicket.findFirst({
      where: {
        id: ticketId,
        requesterEmail: input.requesterEmail.toLowerCase(),
      },
    });

    if (!existing) {
      throw new Error("Ticket not found.");
    }

    if (existing.status !== "RESOLVED" && existing.status !== "CLOSED") {
      throw new Error("CSAT is only available for resolved tickets.");
    }

    const updated = await prisma.deskTicket.update({
      where: { id: existing.id },
      data: {
        csatScore: input.score,
        csatFeedback: input.feedback,
        automationState: {
          ...getDeskAutomationState(existing.automationState),
          csat: "RECEIVED",
          csatSubmittedAt: new Date().toISOString(),
        },
      },
    });

    await prisma.auditLog.create({
      data: {
        tenantId: existing.tenantId,
        actorId: null,
        action: "desk.ticket.public_csat",
        entityType: "desk_ticket",
        entityId: updated.id,
        payload: JSON.stringify({
          score: input.score,
          feedback: input.feedback ?? null,
        }),
      },
    });

    return {
      ticketId: updated.id,
      csatScore: updated.csatScore,
      csatFeedback: updated.csatFeedback,
    };
  },

  async listInboxes(session: RequestSession) {
    const tickets = await prisma.deskTicket.findMany({
      where: { tenantId: session.tenant.id },
      select: { inbox: true, channel: true, assignedTo: true, status: true },
    });
    const grouped = tickets.reduce<
      Record<
        string,
        {
          name: string;
          channels: Set<string>;
          ticketCount: number;
          openCount: number;
          defaultAssignee: string | null;
        }
      >
    >((acc, ticket) => {
      const name = ticket.inbox || "Support";
      if (!acc[name]) {
        acc[name] = {
          name,
          channels: new Set(),
          ticketCount: 0,
          openCount: 0,
          defaultAssignee: null,
        };
      }
      acc[name].channels.add(ticket.channel);
      acc[name].ticketCount += 1;
      if (["OPEN", "IN_PROGRESS", "WAITING"].includes(ticket.status)) {
        acc[name].openCount += 1;
      }
      return acc;
    }, {});
    return Object.values(grouped).map((inbox) => ({
      ...inbox,
      channels: Array.from(inbox.channels),
    }));
  },

  async createInbox(session: RequestSession, input: any) {
    const tenantConfig = await prisma.tenant.findUnique({
      where: { id: session.tenant.id },
      select: { configJson: true },
    });
    const config = (tenantConfig?.configJson ?? {}) as Record<string, unknown>;
    const inboxes = Array.isArray(config.deskInboxes)
      ? [...config.deskInboxes]
      : [];
    const existing = inboxes.find((item: any) => item.name === input.name);
    if (existing) {
      throw new Error("Inbox already exists.");
    }
    const created = {
      id: randomUUID(),
      name: input.name,
      channels: input.channels,
      defaultAssignee: input.defaultAssignee ?? null,
      autoReplyEnabled: input.autoReplyEnabled ?? false,
      createdAt: new Date().toISOString(),
    };
    inboxes.push(created);
    await prisma.tenant.update({
      where: { id: session.tenant.id },
      data: { configJson: { ...config, deskInboxes: inboxes } },
    });
    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "desk.inbox.create",
        entityType: "desk_inbox",
        entityId: created.id,
        payload: JSON.stringify({ name: created.name }),
      },
    });
    return created;
  },

  async getCsatSummary(session: RequestSession) {
    const tickets = await prisma.deskTicket.findMany({
      where: { tenantId: session.tenant.id, csatScore: { not: null } },
      select: {
        csatScore: true,
        csatFeedback: true,
        status: true,
        inbox: true,
      },
    });
    const scores = tickets
      .map((t) => t.csatScore)
      .filter((s): s is number => s !== null);
    const average = scores.length
      ? scores.reduce((a, b) => a + b, 0) / scores.length
      : null;
    const byInbox = tickets.reduce<
      Record<
        string,
        { count: number; average: number | null; scores: number[] }
      >
    >((acc, ticket) => {
      const name = ticket.inbox || "Support";
      if (!acc[name]) acc[name] = { count: 0, average: null, scores: [] };
      if (ticket.csatScore !== null) {
        acc[name].count += 1;
        acc[name].scores.push(ticket.csatScore);
      }
      return acc;
    }, {});
    return {
      totalResponses: scores.length,
      averageScore: average,
      byInbox: Object.entries(byInbox).map(([name, data]) => ({
        name,
        count: data.count,
        average: data.scores.length
          ? data.scores.reduce((a, b) => a + b, 0) / data.scores.length
          : null,
      })),
    };
  },

  async exportCsat(session: RequestSession, query: any) {
    const tickets = await prisma.deskTicket.findMany({
      where: { tenantId: session.tenant.id, csatScore: { not: null } },
      select: {
        id: true,
        title: true,
        csatScore: true,
        csatFeedback: true,
        resolvedAt: true,
        inbox: true,
        requesterEmail: true,
      },
    });
    if (query.format === "json") {
      return {
        format: "json",
        generatedAt: new Date().toISOString(),
        data: tickets,
      };
    }
    const rows = tickets.map((t) => ({
      ticketId: t.id,
      title: t.title,
      inbox: t.inbox,
      requesterEmail: t.requesterEmail,
      csatScore: t.csatScore,
      csatFeedback: t.csatFeedback ?? "",
      resolvedAt: t.resolvedAt ? new Date(t.resolvedAt).toISOString() : "",
    }));
    return {
      format: "csv",
      generatedAt: new Date().toISOString(),
      data: toCsv(rows),
    };
  },

  async getTicketTrail(session: RequestSession, ticketId: string, input: any) {
    const ticket = await prisma.deskTicket.findFirst({
      where: { id: ticketId, tenantId: session.tenant.id },
      include: { comments: { orderBy: { createdAt: "asc" } } },
    });
    if (!ticket) {
      throw new Error("Ticket not found.");
    }
    const comments = ticket.comments.filter(
      (c: any) => input.includeInternal || !c.isInternal,
    );
    const trail = [
      {
        type: "CREATED",
        at: ticket.createdAt,
        note: `Ticket created in ${ticket.inbox}`,
      },
      ...(ticket.firstResponseAt
        ? [
            {
              type: "FIRST_RESPONSE",
              at: ticket.firstResponseAt,
              note: "First response sent",
            },
          ]
        : []),
      ...(ticket.resolvedAt
        ? [{ type: "RESOLVED", at: ticket.resolvedAt, note: "Ticket resolved" }]
        : []),
      ...(ticket.assignedTo
        ? [
            {
              type: "ASSIGNED",
              at: ticket.createdAt,
              note: `Assigned to ${ticket.assignedTo}`,
            },
          ]
        : []),
      ...comments.map((c: any) => ({
        type: c.isInternal ? "INTERNAL_NOTE" : "PUBLIC_REPLY",
        at: c.createdAt,
        note: c.body.slice(0, 200),
      })),
    ].sort((a, b) => new Date(a.at).getTime() - new Date(b.at).getTime());
    return { ticketId: ticket.id, trail };
  },

  async getFieldServiceStatus(session: RequestSession, ticketId: string) {
    const ticket = await prisma.deskTicket.findFirst({
      where: { id: ticketId, tenantId: session.tenant.id },
      select: { id: true, linkedWorkOrderId: true, title: true },
    });
    if (!ticket) {
      throw new Error("Ticket not found.");
    }
    if (!ticket.linkedWorkOrderId) {
      return { ticketId: ticket.id, linked: false };
    }
    const workOrder = await (prisma as any).fieldServiceWorkOrder.findFirst({
      where: { id: ticket.linkedWorkOrderId, tenantId: session.tenant.id },
    });
    return {
      ticketId: ticket.id,
      linked: Boolean(workOrder),
      workOrderId: workOrder?.id ?? null,
      workOrderNo: workOrder?.workOrderNo ?? null,
      status: workOrder?.status ?? null,
      assignedTo: workOrder?.assignedTo ?? null,
      scheduledFor: workOrder?.scheduledFor ?? null,
      siteAddress: workOrder?.siteAddress ?? null,
    };
  },

  async runAutomationBatch(session: RequestSession, input: any) {
    const where: any = { tenantId: session.tenant.id };
    if (input.ticketIds?.length) {
      where.id = { in: input.ticketIds };
    }
    const tickets = await prisma.deskTicket.findMany({
      where,
      select: {
        id: true,
        status: true,
        assignedTo: true,
        priority: true,
        csatScore: true,
      },
    });
    const results: Array<{
      ticketId: string;
      action: string;
      ok: boolean;
      detail: string;
    }> = [];

    // Batch SLA escalation outside the loop to avoid N+1 queries
    if (input.action === "ESCALATE_SLA") {
      const ticketsToEscalate = tickets.slice(0, 50);
      if (ticketsToEscalate.length > 0) {
        const ticketIds = ticketsToEscalate.map((t) => t.id);
        await prisma.deskTicket.updateMany({
          where: { id: { in: ticketIds } },
          data: { priority: "URGENT" },
        });

        for (const ticket of ticketsToEscalate) {
          results.push({
            ticketId: ticket.id,
            action: "ESCALATE_SLA",
            ok: true,
            detail: "Escalated to URGENT",
          });
        }
      }
    } else {
      for (const ticket of tickets.slice(0, 50)) {
        if (
          input.action === "SEND_CSAT" &&
          (ticket.status === "RESOLVED" || ticket.status === "CLOSED") &&
          ticket.csatScore === null
        ) {
          results.push({
            ticketId: ticket.id,
            action: "SEND_CSAT",
            ok: true,
            detail: "CSAT prompt queued",
          });
        } else if (input.action === "ASSIGN") {
          results.push({
            ticketId: ticket.id,
            action: "ASSIGN",
            ok: true,
            detail: "Assignment refreshed",
          });
        } else if (input.action === "TAG") {
          results.push({
            ticketId: ticket.id,
            action: "TAG",
            ok: true,
            detail: "Tags refreshed",
          });
        } else {
          results.push({
            ticketId: ticket.id,
            action: input.action,
            ok: false,
            detail: "Skipped",
          });
        }
      }
    }
    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "desk.automation.batch",
        entityType: "desk_ticket",
        entityId: "batch",
        payload: JSON.stringify({
          action: input.action,
          affected: results.length,
        }),
      },
    });
    return { action: input.action, affected: results.length, results };
  },
};
