import { prisma } from "../../lib/prisma";
import { enqueueJob, queueNames } from "../../lib/queue";
import { encryptSecret } from "../../lib/secrets";
import { atmaIngestService } from "../atma/atma-ingest.service";
import { deskService } from "../desk/desk.service";
import { sendMailMessageNow } from "./mail.transport";
import type { RequestSession } from "../../types/fastify";
import type {
  CreateMailThreadDeskTicketInput,
  CreateMailAccountInput,
  CreateMailMessageInput,
  CreateMailRuleInput,
  CreateMailTemplateInput,
  ListMailRulesQueryInput,
  MailExportQueryInput,
  MailFollowUpQueueQueryInput,
  MailSuiteExportQueryInput,
  ListMailMessagesQueryInput,
  ListMailThreadsQueryInput,
  RunMailRulesInput,
  UpdateMailAccountInput,
  UpdateMailMessageInput,
  UpdateMailRuleInput,
  UpdateMailTemplateInput
} from "./mail.schema";

const db = prisma as any;

function buildThreadId(subject: string) {
  return subject
    .trim()
    .toLowerCase()
    .replace(/^(re:|fwd:|fw:)\s*/g, "")
    .replace(/\s+/g, " ")
    .slice(0, 120);
}

function normaliseThreadId(threadId: string) {
  return decodeURIComponent(threadId).trim().toLowerCase();
}

function getDerivedThreadId(message: { threadId?: string | null; subject?: string | null }) {
  return message.threadId ?? buildThreadId(message.subject ?? "untitled thread");
}

function isDue(value: string | Date | null | undefined, now = Date.now()) {
  if (!value) {
    return false;
  }

  return new Date(value).getTime() <= now;
}

function hoursBetween(from: string | Date | null | undefined, to = Date.now()) {
  if (!from) {
    return 0;
  }

  return Math.max(0, (to - new Date(from).getTime()) / (1000 * 60 * 60));
}

function stringifyAddressList(value: unknown) {
  if (!Array.isArray(value)) {
    return "";
  }

  return value
    .map((item) => {
      if (!item || typeof item !== "object") {
        return "";
      }

      const entry = item as { name?: string; email?: string };
      if (entry.name && entry.email) {
        return `${entry.name} <${entry.email}>`;
      }

      return entry.email ?? entry.name ?? "";
    })
    .filter(Boolean)
    .join(", ");
}

function extractQueryTokens(value: string) {
  return value
    .toLowerCase()
    .split(/[^a-z0-9@._-]+/i)
    .map((token) => token.trim())
    .filter((token) => token.length > 2)
    .slice(0, 24);
}

function inferDeskPriorityFromMailThread(thread: {
  subject: string;
  unreadCount: number;
  items: Array<{ bodyText?: string | null; aiCategory?: string | null }>;
}) {
  const text = [
    thread.subject,
    ...thread.items.slice(-3).map((item) => `${item.aiCategory ?? ""} ${item.bodyText ?? ""}`)
  ]
    .join(" ")
    .toLowerCase();

  if (/(outage|down|critical|urgent|asap|immediately|blocked completely)/.test(text)) {
    return "URGENT" as const;
  }

  if (thread.unreadCount >= 2 || /(billing|payment|invoice|refund|login|access|locked)/.test(text)) {
    return "HIGH" as const;
  }

  return "MEDIUM" as const;
}

function buildDeskDescriptionFromThread(thread: {
  subject: string;
  participants: string[];
  items: any[];
}) {
  const recentMessages = thread.items.slice(-4);
  const excerpts = recentMessages
    .map((item) => {
      const sender = item.fromEmail ?? "Unknown sender";
      const body = String(item.bodyText ?? "")
        .trim()
        .replace(/\s+/g, " ")
        .slice(0, 320);

      if (!body) {
        return null;
      }

      return `- ${sender}: ${body}`;
    })
    .filter((item): item is string => Boolean(item));

  return [
    `Mail thread escalated into Desk support.`,
    `Subject: ${thread.subject}`,
    `Participants: ${thread.participants.join(", ") || "Unknown participants"}`,
    "",
    `Recent conversation`,
    excerpts.join("\n") || "- No usable message body found in the latest thread activity."
  ].join("\n");
}

function countTextMatches(text: string, tokens: string[]) {
  const normalized = text.toLowerCase();
  return tokens.reduce((score, token) => score + (normalized.includes(token) ? 1 : 0), 0);
}

type MailAccountReadiness = {
  isReady: boolean;
  blockers: string[];
  warnings: string[];
  recommendedAction: string;
  account: {
    id: string;
    email: string;
    provider: string;
    isActive: boolean;
    hasSmtp: boolean;
    hasSignature: boolean;
    unreadCount: number;
    scheduledCount: number;
    failedCount: number;
    daysSinceSync: number | null;
    lastMessageAt: string | null;
  };
};

type MailMessageReadiness = {
  isReady: boolean;
  blockers: string[];
  warnings: string[];
  recommendedAction: string;
  message: {
    id: string;
    subject: string;
    folder: string;
    sendStatus: string | null;
    recipientCount: number;
    attachmentCount: number;
    bodyLength: number;
    isScheduled: boolean;
    isDraftLike: boolean;
  };
};

function daysSince(date: string | Date | null | undefined) {
  if (!date) {
    return null;
  }

  return Math.max(0, Math.floor((Date.now() - new Date(date).getTime()) / 86_400_000));
}

function addressCount(value: unknown) {
  return Array.isArray(value) ? value.filter((item) => Boolean(item && typeof item === "object" && (item as { email?: string }).email)).length : 0;
}

function buildAccountReadiness(account: any, messages: any[]): MailAccountReadiness {
  const blockers: string[] = [];
  const warnings: string[] = [];
  const unreadCount = messages.filter((item) => !item.isRead).length;
  const scheduledCount = messages.filter((item) => Boolean(item.scheduledFor) && !item.sentAt).length;
  const failedCount = messages.filter((item) => item.sendStatus === "FAILED" || item.deliveryError).length;
  const hasSmtp = Boolean(account.smtpHost && account.smtpPort);
  const hasSignature = Boolean(account.signatureText && String(account.signatureText).trim().length >= 8);
  const lastMessageAt = messages[0]?.receivedAt ?? null;
  const daysSinceSync = daysSince(account.lastSyncAt);

  if (account.isActive && !hasSmtp) {
    blockers.push("Active mailbox is missing SMTP delivery settings.");
  }

  if (!account.isActive && scheduledCount > 0) {
    blockers.push("Paused mailbox still has scheduled outbound mail.");
  }

  if (!account.username) {
    warnings.push("Mailbox is missing an SMTP username.");
  }

  if (!hasSignature) {
    warnings.push("Mailbox signature is missing or too short.");
  }

  if (daysSinceSync !== null && daysSinceSync >= 7) {
    warnings.push("Mailbox sync is stale.");
  }

  if (failedCount > 0) {
    warnings.push("Mailbox has failed outbound mail that needs review.");
  }

  if (unreadCount >= 25) {
    warnings.push("Mailbox has a large unread backlog.");
  }

  const recommendedAction = blockers.length
    ? "repair_mailbox"
    : warnings.some((item) => item.toLowerCase().includes("failed"))
      ? "review_failures"
      : warnings.some((item) => item.toLowerCase().includes("stale"))
        ? "sync_mailbox"
        : warnings.some((item) => item.toLowerCase().includes("unread"))
          ? "triage_inbox"
          : "monitor";

  return {
    isReady: blockers.length === 0,
    blockers,
    warnings,
    recommendedAction,
    account: {
      id: account.id,
      email: account.email,
      provider: account.provider,
      isActive: Boolean(account.isActive),
      hasSmtp,
      hasSignature,
      unreadCount,
      scheduledCount,
      failedCount,
      daysSinceSync,
      lastMessageAt
    }
  };
}

function buildMessageReadiness(message: any, account: any): MailMessageReadiness {
  const blockers: string[] = [];
  const warnings: string[] = [];
  const recipientCount = addressCount(message.toAddresses) + addressCount(message.ccAddresses);
  const attachmentCount = Array.isArray(message.attachments) ? message.attachments.length : 0;
  const bodyLength = (message.bodyText ?? "").trim().length;
  const isScheduled = Boolean(message.scheduledFor && !message.sentAt);
  const isDraftLike = message.folder === "DRAFT" || !message.sentAt;
  const shouldDeliver = message.folder === "SENT" || isScheduled || message.sendStatus === "QUEUED";

  if (!message.subject?.trim()) {
    blockers.push("Message subject is empty.");
  }

  if (recipientCount === 0) {
    blockers.push("Message has no recipients.");
  }

  if (bodyLength < 12) {
    blockers.push("Message body is too short.");
  }

  if (shouldDeliver && !account.isActive) {
    blockers.push("Mailbox is paused.");
  }

  if (shouldDeliver && !(account.smtpHost && account.smtpPort)) {
    blockers.push("Mailbox is missing SMTP delivery settings.");
  }

  if (isScheduled && new Date(message.scheduledFor).getTime() <= Date.now() && message.sendStatus !== "QUEUED") {
    warnings.push("Scheduled message is due and not queued.");
  }

  if (attachmentCount > 0) {
    const invalidAttachment = (message.attachments as Array<{ name?: string; url?: string; contentType?: string; sizeBytes?: number | null }>).some(
      (attachment) =>
        !attachment.name ||
        !attachment.url ||
        !attachment.contentType ||
        typeof attachment.sizeBytes !== "number" ||
        attachment.sizeBytes <= 0
    );
    if (invalidAttachment) {
      warnings.push("Some attachments are missing file metadata.");
    }
  }

  if (!message.aiCategory) {
    warnings.push("Message has no category.");
  }

  const recommendedAction = blockers.length
    ? "complete_draft"
    : warnings.some((item) => item.toLowerCase().includes("queued"))
      ? "queue_delivery"
      : warnings.some((item) => item.toLowerCase().includes("attachments"))
        ? "review_attachments"
        : "monitor";

  return {
    isReady: blockers.length === 0,
    blockers,
    warnings,
    recommendedAction,
    message: {
      id: message.id,
      subject: message.subject,
      folder: message.folder,
      sendStatus: message.sendStatus ?? null,
      recipientCount,
      attachmentCount,
      bodyLength,
      isScheduled,
      isDraftLike
    }
  };
}

function toCsvValue(value: unknown): string {
  if (value === null || value === undefined) {
    return "";
  }

  const normalized =
    typeof value === "string"
      ? value
      : typeof value === "number" || typeof value === "boolean"
        ? String(value)
        : JSON.stringify(value);

  return `"${normalized.replace(/"/g, '""')}"`;
}

function toCsv(rows: Array<Record<string, unknown>>): string {
  if (!rows.length) {
    return "";
  }

  const headers = Array.from(
    rows.reduce((set, row) => {
      Object.keys(row).forEach((key) => set.add(key));
      return set;
    }, new Set<string>())
  );

  return [
    headers.join(","),
    ...rows.map((row: Record<string, unknown>) => headers.map((header) => toCsvValue(row[header])).join(","))
  ].join("\n");
}

function buildMessageExport(message: any, format: MailExportQueryInput["format"]) {
  const payload = {
    id: message.id,
    threadId: message.threadId,
    subject: message.subject,
    from: message.fromName ? `${message.fromName} <${message.fromEmail}>` : message.fromEmail,
    to: stringifyAddressList(message.toAddresses),
    cc: stringifyAddressList(message.ccAddresses),
    folder: message.folder,
    receivedAt: message.receivedAt,
    scheduledFor: message.scheduledFor,
    bodyText: message.bodyText ?? "",
    bodyHtml: message.bodyHtml ?? "",
    attachments: message.attachments ?? []
  };

  if (format === "json") {
    return JSON.stringify(payload, null, 2);
  }

  if (format === "html") {
    return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <title>${payload.subject}</title>
  </head>
  <body>
    <h1>${payload.subject}</h1>
    <p><strong>From:</strong> ${payload.from}</p>
    <p><strong>To:</strong> ${payload.to}</p>
    ${payload.cc ? `<p><strong>CC:</strong> ${payload.cc}</p>` : ""}
    <p><strong>Folder:</strong> ${payload.folder}</p>
    <p><strong>Received:</strong> ${new Date(payload.receivedAt).toISOString()}</p>
    ${payload.scheduledFor ? `<p><strong>Scheduled:</strong> ${new Date(payload.scheduledFor).toISOString()}</p>` : ""}
    <hr />
    ${payload.bodyHtml || `<pre>${payload.bodyText}</pre>`}
  </body>
</html>`;
  }

  return [
    `Subject: ${payload.subject}`,
    `From: ${payload.from}`,
    `To: ${payload.to}`,
    payload.cc ? `CC: ${payload.cc}` : null,
    `Folder: ${payload.folder}`,
    `Received: ${new Date(payload.receivedAt).toISOString()}`,
    payload.scheduledFor ? `Scheduled: ${new Date(payload.scheduledFor).toISOString()}` : null,
    "",
    payload.bodyText
  ]
    .filter(Boolean)
    .join("\n");
}

async function listThreadMessages(session: RequestSession, threadId: string) {
  const normalisedThreadId = normaliseThreadId(threadId);
  return db.mailMessage.findMany({
    where: {
      tenantId: session.tenant.id,
      OR: [{ threadId: normalisedThreadId }, { threadId: null, subject: { contains: normalisedThreadId } }]
    },
    orderBy: { receivedAt: "asc" }
  });
}

function buildKnowledgeSuggestion(thread: {
  subject: string;
  participants: string[];
  items: any[];
}) {
  const latestMessages = thread.items.slice(-3);
  const bodySample = latestMessages
    .map((item) => String(item.bodyText ?? "").trim())
    .filter(Boolean)
    .join(" ");
  const categoryHints = latestMessages
    .map((item) => String(item.aiCategory ?? "").trim())
    .filter(Boolean)
    .join(" ");
  const querySource = [thread.subject, bodySample, categoryHints, thread.participants.join(" ")].join(" ").trim();
  const tokens = extractQueryTokens(querySource);
  const inferredCategory =
    latestMessages.find((item) => item.aiCategory)?.aiCategory ??
    (tokens.some((token) => ["billing", "invoice", "payment", "refund"].includes(token)) ? "Billing" :
      tokens.some((token) => ["login", "password", "access", "account"].includes(token)) ? "Account" :
      tokens.some((token) => ["meeting", "calendar", "mail", "chat"].includes(token)) ? "Workspace" :
      "Support");

  return {
    tokens,
    inferredCategory,
    suggestedTitle: thread.subject.replace(/^(re:|fwd:|fw:)\s*/i, "").trim() || "Support resolution guide",
    bodySample
  };
}

export function normalizeMailAttachments(value: unknown) {
  if (!Array.isArray(value)) {
    return [];
  }

  return value
    .map((item) => {
      if (!item || typeof item !== "object") {
        return null;
      }

      const attachment = item as {
        name?: string;
        url?: string;
        contentType?: string;
        sizeBytes?: number;
        inline?: boolean;
      };
      const name = String(attachment.name ?? "").trim();
      if (!name) {
        return null;
      }

      return {
        name,
        url: attachment.url ? String(attachment.url).trim() : null,
        contentType: attachment.contentType ? String(attachment.contentType).trim() : null,
        sizeBytes:
          typeof attachment.sizeBytes === "number" && Number.isFinite(attachment.sizeBytes)
            ? Math.max(0, Math.min(25_000_000, Math.round(attachment.sizeBytes)))
            : null,
        inline: Boolean(attachment.inline)
      };
    })
    .filter((item): item is NonNullable<typeof item> => Boolean(item));
}

export function doesMailRuleMatch(rule: any, message: any) {
  const fromEmail = String(message.fromEmail ?? "").toLowerCase();
  const subject = String(message.subject ?? "").toLowerCase();
  const bodyText = String(message.bodyText ?? "").toLowerCase();
  const aiCategory = String(message.aiCategory ?? "").toLowerCase();
  const attachmentCount = Array.isArray(message.attachments) ? message.attachments.length : 0;

  if (!rule?.isActive) {
    return false;
  }

  if (rule.accountId && rule.accountId !== message.accountId) {
    return false;
  }

  if (rule.fromContains && !fromEmail.includes(String(rule.fromContains).toLowerCase())) {
    return false;
  }

  if (rule.subjectContains && !subject.includes(String(rule.subjectContains).toLowerCase())) {
    return false;
  }

  if (rule.bodyContains && !bodyText.includes(String(rule.bodyContains).toLowerCase())) {
    return false;
  }

  if (typeof rule.hasAttachments === "boolean" && rule.hasAttachments !== (attachmentCount > 0)) {
    return false;
  }

  if (rule.aiCategory && aiCategory !== String(rule.aiCategory).toLowerCase()) {
    return false;
  }

  return true;
}

export function applyMailRuleToMessage(rule: any, message: any, now = new Date()) {
  const nextData: Record<string, unknown> = {};
  const actions: string[] = [];

  if (rule.actionFolder && rule.actionFolder !== message.folder) {
    nextData.folder = rule.actionFolder;
    actions.push(`move:${rule.actionFolder}`);
  }

  if (rule.actionMarkRead && !message.isRead) {
    nextData.isRead = true;
    actions.push("mark_read");
  }

  if (rule.actionStar && !message.isStarred) {
    nextData.isStarred = true;
    actions.push("star");
  }

  if (rule.actionAiCategory && rule.actionAiCategory !== message.aiCategory) {
    nextData.aiCategory = rule.actionAiCategory;
    actions.push(`categorize:${rule.actionAiCategory}`);
  }

  if (rule.actionSnoozeHours && Number.isFinite(rule.actionSnoozeHours) && message.folder === "INBOX") {
    const snoozedUntil = new Date(now.getTime() + Number(rule.actionSnoozeHours) * 60 * 60 * 1000);
    nextData.snoozedUntil = snoozedUntil;
    actions.push(`snooze:${rule.actionSnoozeHours}h`);
  }

  return {
    data: nextData,
    actions
  };
}

export function buildMailThreadReplyAssist(input: {
  thread: { subject: string; participants: string[]; items: Array<{ fromEmail?: string | null; bodyText?: string | null }> };
  knowledge: Array<{ title: string; category?: string | null; score?: number; slug?: string | null }>;
}) {
  const latestInbound = [...input.thread.items]
    .reverse()
    .find((item) => item.fromEmail && !input.thread.participants.some((participant) => participant.toLowerCase() === item.fromEmail!.toLowerCase()));
  const summary = String(latestInbound?.bodyText ?? input.thread.items[input.thread.items.length - 1]?.bodyText ?? "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 220);
  const references = input.knowledge.slice(0, 3);

  return {
    subject: /^re:/i.test(input.thread.subject) ? input.thread.subject : `Re: ${input.thread.subject}`,
    summary,
    suggestedBody: [
      "Hello,",
      "",
      summary ? `Thanks for the note about "${summary}".` : "Thanks for the update.",
      references.length
        ? `The fastest next step is to follow the guidance in ${references.map((item) => item.title).join(", ")}.`
        : "We reviewed the thread and have the context needed to follow up.",
      "",
      "Please reply here if anything has changed on your side.",
      "",
      "Regards,"
    ].join("\n"),
    references: references.map((item) => ({
      title: item.title,
      category: item.category ?? null,
      slug: item.slug ?? null,
      score: item.score ?? 0
    }))
  };
}

async function getAccountOrThrow(session: RequestSession, accountId: string) {
  const account = await db.mailAccount.findFirst({
    where: {
      id: accountId,
      tenantId: session.tenant.id
    }
  });

  if (!account) {
    throw new Error("Mail account not found.");
  }

  return account;
}

function buildFollowUpQueue(messages: any[], accounts: any[], limit: number) {
  const now = Date.now();
  const accountMap = new Map(accounts.map((account: any) => [account.id, account]));
  const grouped = new Map<
    string,
    {
      threadId: string;
      subject: string;
      accountId: string;
      accountEmail: string;
      latestMessageId: string;
      latestAt: string | Date | null;
      latestFolder: string;
      latestSendStatus: string | null;
      unreadCount: number;
      messageCount: number;
      failedCount: number;
      overdueSnoozes: number;
      scheduledPendingCount: number;
      participants: Set<string>;
      reasons: Set<string>;
      actionMessageId: string | null;
      actionType: "retry_send" | "unsnooze" | "reply" | "review";
      priorityScore: number;
    }
  >();

  for (const message of messages) {
    const threadId = getDerivedThreadId(message);
    const account = accountMap.get(message.accountId);
    if (!grouped.has(threadId)) {
      grouped.set(threadId, {
        threadId,
        subject: message.subject ?? "Untitled thread",
        accountId: message.accountId,
        accountEmail: account?.email ?? "Unknown mailbox",
        latestMessageId: message.id,
        latestAt: message.receivedAt ?? null,
        latestFolder: message.folder,
        latestSendStatus: message.sendStatus ?? null,
        unreadCount: 0,
        messageCount: 0,
        failedCount: 0,
        overdueSnoozes: 0,
        scheduledPendingCount: 0,
        participants: new Set<string>(),
        reasons: new Set<string>(),
        actionMessageId: null,
        actionType: "review",
        priorityScore: 0
      });
    }

    const entry = grouped.get(threadId)!;
    entry.messageCount += 1;
    entry.participants.add(message.fromEmail);

    if (!entry.latestAt || new Date(message.receivedAt).getTime() > new Date(entry.latestAt).getTime()) {
      entry.latestAt = message.receivedAt ?? entry.latestAt;
      entry.subject = message.subject ?? entry.subject;
      entry.latestMessageId = message.id;
      entry.latestFolder = message.folder;
      entry.latestSendStatus = message.sendStatus ?? null;
    }

    if (!message.isRead && message.folder === "INBOX" && !message.snoozedUntil) {
      entry.unreadCount += 1;
      const ageHours = hoursBetween(message.receivedAt, now);
      if (ageHours >= 24) {
        entry.reasons.add("stale_unread");
        entry.priorityScore = Math.max(entry.priorityScore, ageHours >= 72 ? 90 : 70);
        if (!entry.actionMessageId) {
          entry.actionMessageId = message.id;
          entry.actionType = "reply";
        }
      }
    }

    if (message.sendStatus === "FAILED" || message.deliveryError) {
      entry.failedCount += 1;
      entry.reasons.add("failed_delivery");
      entry.priorityScore = Math.max(entry.priorityScore, 100);
      entry.actionMessageId = message.id;
      entry.actionType = "retry_send";
    }

    if (message.snoozedUntil && isDue(message.snoozedUntil, now)) {
      entry.overdueSnoozes += 1;
      entry.reasons.add("snooze_due");
      entry.priorityScore = Math.max(entry.priorityScore, 95);
      if (entry.actionType !== "retry_send") {
        entry.actionMessageId = message.id;
        entry.actionType = "unsnooze";
      }
    }

    if (message.scheduledFor && !message.sentAt && (message.sendStatus === "QUEUED" || message.folder === "SENT")) {
      const scheduledAgeHours = hoursBetween(message.scheduledFor, now);
      if (scheduledAgeHours >= 0) {
        entry.scheduledPendingCount += 1;
        entry.reasons.add("scheduled_outbound_due");
        entry.priorityScore = Math.max(entry.priorityScore, scheduledAgeHours >= 6 ? 88 : 75);
        if (entry.actionType === "review") {
          entry.actionMessageId = message.id;
        }
      }
    }
  }

  return Array.from(grouped.values())
    .filter((entry) => entry.reasons.size > 0)
    .sort((left, right) => {
      if (right.priorityScore !== left.priorityScore) {
        return right.priorityScore - left.priorityScore;
      }
      return new Date(right.latestAt ?? 0).getTime() - new Date(left.latestAt ?? 0).getTime();
    })
    .slice(0, limit)
    .map((entry) => ({
      threadId: entry.threadId,
      subject: entry.subject,
      accountId: entry.accountId,
      accountEmail: entry.accountEmail,
      latestMessageId: entry.latestMessageId,
      latestAt: entry.latestAt,
      latestFolder: entry.latestFolder,
      latestSendStatus: entry.latestSendStatus,
      participants: Array.from(entry.participants).slice(0, 6),
      unreadCount: entry.unreadCount,
      messageCount: entry.messageCount,
      failedCount: entry.failedCount,
      overdueSnoozes: entry.overdueSnoozes,
      scheduledPendingCount: entry.scheduledPendingCount,
      reasons: Array.from(entry.reasons),
      priority:
        entry.priorityScore >= 95 ? "critical" : entry.priorityScore >= 80 ? "high" : entry.priorityScore >= 60 ? "medium" : "low",
      recommendedAction: entry.actionType,
      actionMessageId: entry.actionMessageId
    }));
}

export const mailService = {
  async listAccounts(session: RequestSession) {
    const accounts = await db.mailAccount.findMany({
      where: { tenantId: session.tenant.id },
      include: {
        messages: {
          orderBy: { receivedAt: "desc" }
        }
      },
      orderBy: { createdAt: "desc" }
    });

    return accounts.map((account: any) => ({
      ...account,
      messageCount: account.messages.length,
      unreadCount: account.messages.filter((message: any) => !message.isRead).length,
      starredCount: account.messages.filter((message: any) => message.isStarred).length,
      lastMessageAt: account.messages[0]?.receivedAt ?? null,
      folders: account.messages.reduce((accumulator: Record<string, number>, message: any) => {
        accumulator[message.folder] = (accumulator[message.folder] ?? 0) + 1;
        return accumulator;
      }, {})
    }));
  },
  async listTemplates(session: RequestSession) {
    return db.mailTemplate.findMany({
      where: { tenantId: session.tenant.id },
      orderBy: [{ isSystem: "desc" }, { updatedAt: "desc" }]
    });
  },
  async listRules(session: RequestSession, filters: ListMailRulesQueryInput) {
    if (filters.accountId) {
      await getAccountOrThrow(session, filters.accountId);
    }

    return db.mailRule.findMany({
      where: {
        tenantId: session.tenant.id,
        ...(filters.accountId ? { OR: [{ accountId: filters.accountId }, { accountId: null }] } : {})
      },
      orderBy: [{ isActive: "desc" }, { orderIndex: "asc" }, { createdAt: "desc" }]
    });
  },
  async createRule(session: RequestSession, input: CreateMailRuleInput) {
    if (input.accountId) {
      await getAccountOrThrow(session, input.accountId);
    }

    const created = await db.mailRule.create({
      data: {
        tenantId: session.tenant.id,
        createdBy: session.user.id,
        accountId: input.accountId ?? null,
        name: input.name,
        fromContains: input.fromContains ?? null,
        subjectContains: input.subjectContains ?? null,
        bodyContains: input.bodyContains ?? null,
        hasAttachments: input.hasAttachments ?? null,
        aiCategory: input.aiCategory ?? null,
        actionFolder: input.actionFolder ?? null,
        actionMarkRead: input.actionMarkRead ?? false,
        actionStar: input.actionStar ?? false,
        actionAiCategory: input.actionAiCategory ?? null,
        actionSnoozeHours: input.actionSnoozeHours ?? null,
        orderIndex: input.orderIndex ?? 0,
        isActive: input.isActive ?? true
      }
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "mail.rule.create",
        entityType: "mail_rule",
        entityId: created.id,
        payload: JSON.stringify({ name: created.name, accountId: created.accountId })
      }
    });

    return created;
  },
  async updateRule(session: RequestSession, ruleId: string, input: UpdateMailRuleInput) {
    const existing = await db.mailRule.findFirst({
      where: {
        id: ruleId,
        tenantId: session.tenant.id
      }
    });

    if (!existing) {
      throw new Error("Mail rule not found.");
    }

    if (input.accountId) {
      await getAccountOrThrow(session, input.accountId);
    }

    const updated = await db.mailRule.update({
      where: { id: existing.id },
      data: {
        accountId: input.accountId === undefined ? undefined : input.accountId ?? null,
        name: input.name,
        fromContains: input.fromContains === undefined ? undefined : input.fromContains ?? null,
        subjectContains: input.subjectContains === undefined ? undefined : input.subjectContains ?? null,
        bodyContains: input.bodyContains === undefined ? undefined : input.bodyContains ?? null,
        hasAttachments: input.hasAttachments === undefined ? undefined : input.hasAttachments,
        aiCategory: input.aiCategory === undefined ? undefined : input.aiCategory ?? null,
        actionFolder: input.actionFolder === undefined ? undefined : input.actionFolder ?? null,
        actionMarkRead: input.actionMarkRead,
        actionStar: input.actionStar,
        actionAiCategory: input.actionAiCategory === undefined ? undefined : input.actionAiCategory ?? null,
        actionSnoozeHours: input.actionSnoozeHours === undefined ? undefined : input.actionSnoozeHours ?? null,
        orderIndex: input.orderIndex,
        isActive: input.isActive
      }
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "mail.rule.update",
        entityType: "mail_rule",
        entityId: updated.id,
        payload: JSON.stringify(input)
      }
    });

    return updated;
  },
  async deleteRule(session: RequestSession, ruleId: string) {
    const existing = await db.mailRule.findFirst({
      where: {
        id: ruleId,
        tenantId: session.tenant.id
      }
    });

    if (!existing) {
      throw new Error("Mail rule not found.");
    }

    await db.mailRule.delete({
      where: { id: existing.id }
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "mail.rule.delete",
        entityType: "mail_rule",
        entityId: existing.id,
        payload: JSON.stringify({ name: existing.name })
      }
    });
  },
  async getAccountReport(session: RequestSession, accountId: string) {
    const account = await db.mailAccount.findFirst({
      where: {
        id: accountId,
        tenantId: session.tenant.id
      },
      include: {
        messages: {
          orderBy: { receivedAt: "desc" }
        }
      }
    });

    if (!account) {
      throw new Error("Mail account not found.");
    }

    const folderMix = account.messages.reduce((accumulator: Record<string, number>, message: any) => {
      accumulator[message.folder] = (accumulator[message.folder] ?? 0) + 1;
      return accumulator;
    }, {});

    const categoryMix = account.messages.reduce((accumulator: Record<string, number>, message: any) => {
      const key = message.aiCategory ?? "General";
      accumulator[key] = (accumulator[key] ?? 0) + 1;
      return accumulator;
    }, {});

    return {
      account: {
        id: account.id,
        name: account.name,
        email: account.email,
        provider: account.provider,
        isActive: account.isActive
      },
      totals: {
        messages: account.messages.length,
        unread: account.messages.filter((item: any) => !item.isRead).length,
        starred: account.messages.filter((item: any) => item.isStarred).length,
        scheduled: account.messages.filter((item: any) => Boolean(item.scheduledFor)).length
      },
      folderMix,
      categoryMix,
      latestMessages: account.messages.slice(0, 5)
    };
  },
  async getAccountReadiness(session: RequestSession, accountId: string) {
    const account = await db.mailAccount.findFirst({
      where: { id: accountId, tenantId: session.tenant.id },
      include: {
        messages: {
          orderBy: { receivedAt: "desc" },
          take: 200
        }
      }
    });

    if (!account) {
      throw new Error("Mail account not found.");
    }

    return buildAccountReadiness(account, account.messages);
  },
  async syncAccount(session: RequestSession, accountId: string) {
    const account = await getAccountOrThrow(session, accountId);

    const updated = await db.mailAccount.update({
      where: { id: account.id },
      data: {
        lastSyncAt: new Date()
      }
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "mail.account.sync",
        entityType: "mail_account",
        entityId: updated.id,
        payload: JSON.stringify({ email: updated.email })
      }
    });

    return {
      accountId: updated.id,
      syncedAt: updated.lastSyncAt
    };
  },
  async dispatchDueMail(session: RequestSession, accountId: string) {
    const account = await getAccountOrThrow(session, accountId);

    const dueMessages: any[] = await db.mailMessage.findMany({
      where: {
        tenantId: session.tenant.id,
        accountId: account.id,
        sentAt: null,
        scheduledFor: { lte: new Date() },
        OR: [{ sendStatus: "QUEUED" }, { sendStatus: "DRAFT" }, { sendStatus: "FAILED" }],
        folder: { in: ["SENT", "DRAFT"] }
      },
      orderBy: { scheduledFor: "asc" },
      take: 50
    });

    let dispatched = 0;
    let failed = 0;

    for (const message of dueMessages) {
      const readiness = buildMessageReadiness(message, account);
      if (readiness.blockers.length) {
        failed += 1;
        await db.mailMessage.update({
          where: { id: message.id },
          data: {
            sendStatus: "FAILED",
            deliveryError: readiness.blockers[0],
            failedAt: new Date()
          }
        });
        continue;
      }

      await db.mailMessage.update({
        where: { id: message.id },
        data: {
          sendStatus: "QUEUED",
          queuedAt: new Date(),
          deliveryError: null,
          failedAt: null,
          folder: message.folder === "DRAFT" ? "SENT" : message.folder
        }
      });

      const sent = await sendMailMessageNow(message.id);
      if (sent.sent) {
        dispatched += 1;
      } else {
        failed += 1;
      }
    }

    await db.mailAccount.update({
      where: { id: account.id },
      data: {
        lastSyncAt: new Date()
      }
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "mail.account.dispatch_due",
        entityType: "mail_account",
        entityId: account.id,
        payload: JSON.stringify({ dispatched, failed })
      }
    });

    return {
      accountId: account.id,
      dispatched,
      failed
    };
  },
  async exportAccount(session: RequestSession, accountId: string, format: MailExportQueryInput["format"]) {
    const report = await this.getAccountReport(session, accountId);

    if (format === "json") {
      return JSON.stringify(report, null, 2);
    }

    if (format === "html") {
      return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <title>${report.account.name} mailbox report</title>
  </head>
  <body>
    <h1>${report.account.name} (${report.account.email})</h1>
    <p>Provider: ${report.account.provider}</p>
    <p>Messages: ${report.totals.messages} | Unread: ${report.totals.unread} | Starred: ${report.totals.starred} | Scheduled: ${report.totals.scheduled}</p>
    <h2>Folder mix</h2>
    <ul>${Object.entries(report.folderMix).map(([name, count]) => `<li>${name}: ${count}</li>`).join("")}</ul>
  </body>
</html>`;
    }

    return [
      `Mailbox: ${report.account.name} <${report.account.email}>`,
      `Provider: ${report.account.provider}`,
      `Messages: ${report.totals.messages}`,
      `Unread: ${report.totals.unread}`,
      `Starred: ${report.totals.starred}`,
      `Scheduled: ${report.totals.scheduled}`,
      "",
      "Folder mix",
      ...Object.entries(report.folderMix).map(([name, count]) => `- ${name}: ${count}`),
      "",
      "Category mix",
      ...Object.entries(report.categoryMix).map(([name, count]) => `- ${name}: ${count}`)
    ].join("\n");
  },
  async listMessages(session: RequestSession, filters: ListMailMessagesQueryInput) {
    if (filters.accountId) {
      await getAccountOrThrow(session, filters.accountId);
    }

    const skip = (filters.page - 1) * filters.pageSize;
    const where = {
      tenantId: session.tenant.id,
      ...(filters.accountId ? { accountId: filters.accountId } : {}),
      ...(filters.folder ? { folder: filters.folder } : {}),
      ...(filters.folder === "INBOX" ? { OR: [{ snoozedUntil: null }, { snoozedUntil: { lte: new Date() } }] } : {}),
      ...(filters.unread === "true" ? { isRead: false } : {}),
      ...(filters.starred === "true" ? { isStarred: true } : {}),
      ...(filters.q
        ? { OR: [{ subject: { contains: filters.q } }, { fromEmail: { contains: filters.q } }, { bodyText: { contains: filters.q } }] }
        : {})
    };

    const [items, total] = await Promise.all([
      db.mailMessage.findMany({
        where,
        orderBy: { receivedAt: "desc" },
        skip,
        take: filters.pageSize
      }),
      db.mailMessage.count({ where })
    ]);

    return {
      items,
      meta: {
        page: filters.page,
        pageSize: filters.pageSize,
        total,
        hasNextPage: skip + items.length < total
      }
    };
  },
  async listThreads(session: RequestSession, filters: ListMailThreadsQueryInput) {
    if (filters.accountId) {
      await getAccountOrThrow(session, filters.accountId);
    }

    const where = {
      tenantId: session.tenant.id,
      ...(filters.accountId ? { accountId: filters.accountId } : {}),
      ...(filters.folder ? { folder: filters.folder } : {}),
      ...(filters.unread === "true" ? { isRead: false } : {}),
      ...(filters.starred === "true" ? { isStarred: true } : {}),
      ...(filters.q
        ? {
            OR: [
              { subject: { contains: filters.q } },
              { fromEmail: { contains: filters.q } },
              { bodyText: { contains: filters.q } }
            ]
          }
        : {})
    };

    const startIndex = (filters.page - 1) * filters.pageSize;
    const targetThreadCount = startIndex + filters.pageSize + 1;
    const discoveredThreads = new Map<
      string,
      {
        threadId: string;
        subject: string;
        latestAt: string | Date | null;
        participants: Set<string>;
        unreadCount: number;
        messageCount: number;
        persisted: boolean;
      }
    >();

    let skip = 0;
    const batchSize = Math.max(filters.pageSize * 4, 100);

    while (discoveredThreads.size < targetThreadCount) {
      const batch: any[] = await db.mailMessage.findMany({
        where,
        orderBy: { receivedAt: "desc" },
        skip,
        take: batchSize,
        select: {
          threadId: true,
          subject: true,
          fromEmail: true,
          isRead: true,
          receivedAt: true
        }
      });

      if (!batch.length) {
        break;
      }

      for (const message of batch) {
        const derivedThreadId = message.threadId ?? buildThreadId(message.subject);
        if (!discoveredThreads.has(derivedThreadId)) {
          discoveredThreads.set(derivedThreadId, {
            threadId: derivedThreadId,
            subject: message.subject ?? "Untitled thread",
            latestAt: message.receivedAt ?? null,
            participants: new Set([message.fromEmail]),
            unreadCount: message.isRead ? 0 : 1,
            messageCount: 1,
            persisted: Boolean(message.threadId)
          });
          continue;
        }

        const existing = discoveredThreads.get(derivedThreadId)!;
        existing.messageCount += 1;
        existing.participants.add(message.fromEmail);
        if (!message.isRead) {
          existing.unreadCount += 1;
        }
      }

      skip += batch.length;
    }

    const orderedKeys = Array.from(discoveredThreads.keys());
    const pageKeys = orderedKeys.slice(startIndex, startIndex + filters.pageSize);
    const hasNextPage = orderedKeys.length > startIndex + filters.pageSize;
    const selectedPersistedIds = pageKeys.filter((key) => discoveredThreads.get(key)?.persisted);

    if (selectedPersistedIds.length) {
      const selectedMessages: any[] = await db.mailMessage.findMany({
        where: {
          ...where,
          threadId: { in: selectedPersistedIds }
        },
        orderBy: { receivedAt: "desc" },
        select: {
          threadId: true,
          subject: true,
          fromEmail: true,
          isRead: true,
          receivedAt: true
        }
      });

      for (const threadKey of selectedPersistedIds) {
        const summary = discoveredThreads.get(threadKey);
        if (!summary) {
          continue;
        }

        summary.messageCount = 0;
        summary.unreadCount = 0;
        summary.participants = new Set();
      }

      for (const message of selectedMessages) {
        const threadKey = message.threadId;
        const summary = discoveredThreads.get(threadKey);
        if (!summary) {
          continue;
        }

        summary.messageCount += 1;
        summary.participants.add(message.fromEmail);
        if (!message.isRead) {
          summary.unreadCount += 1;
        }
        if (!summary.latestAt || new Date(message.receivedAt).getTime() > new Date(summary.latestAt).getTime()) {
          summary.latestAt = message.receivedAt;
          summary.subject = message.subject ?? summary.subject;
        }
      }
    }

    const items = pageKeys
      .map((threadKey) => discoveredThreads.get(threadKey))
      .filter((item): item is NonNullable<typeof item> => Boolean(item))
      .map((thread) => ({
        threadId: thread.threadId,
        subject: thread.subject,
        messageCount: thread.messageCount,
        latestAt: thread.latestAt,
        unreadCount: thread.unreadCount,
        participants: Array.from(thread.participants).slice(0, 5)
      }));

    return {
      items,
      meta: {
        page: filters.page,
        pageSize: filters.pageSize,
        hasNextPage
      }
    };
  },
  async getSummary(session: RequestSession, filters: { accountId?: string }) {
    if (filters.accountId) {
      await getAccountOrThrow(session, filters.accountId);
    }

    const messages: any[] = await db.mailMessage.findMany({
      where: {
        tenantId: session.tenant.id,
        ...(filters.accountId ? { accountId: filters.accountId } : {})
      }
    });

    const folderCounts: Record<string, number> = messages.reduce((accumulator: Record<string, number>, message: any) => {
      accumulator[message.folder] = (accumulator[message.folder] ?? 0) + 1;
      return accumulator;
    }, {});

    return {
      total: messages.length,
      unread: messages.filter((message: any) => !message.isRead).length,
      starred: messages.filter((message: any) => message.isStarred).length,
      scheduled: messages.filter((message: any) => Boolean(message.scheduledFor)).length,
      snoozed: messages.filter((message: any) => Boolean(message.snoozedUntil)).length,
      inbox: folderCounts.INBOX ?? 0,
      sent: folderCounts.SENT ?? 0,
      drafts: folderCounts.DRAFT ?? 0,
      archive: folderCounts.ARCHIVE ?? 0
    };
  },
  async getSuiteReport(session: RequestSession) {
    const [accounts, messages, templates, rules] = await Promise.all([
      db.mailAccount.findMany({
        where: { tenantId: session.tenant.id },
        orderBy: { createdAt: "desc" }
      }),
      db.mailMessage.findMany({
        where: { tenantId: session.tenant.id },
        orderBy: { receivedAt: "desc" }
      }),
      db.mailTemplate.findMany({
        where: { tenantId: session.tenant.id },
        orderBy: [{ isSystem: "desc" }, { updatedAt: "desc" }]
      }),
      db.mailRule.findMany({
        where: { tenantId: session.tenant.id },
        orderBy: [{ isActive: "desc" }, { orderIndex: "asc" }, { createdAt: "desc" }]
      })
    ]);

    const folderMix = messages.reduce((accumulator: Record<string, number>, message: any) => {
      accumulator[message.folder] = (accumulator[message.folder] ?? 0) + 1;
      return accumulator;
    }, {});

    const categoryMix = messages.reduce((accumulator: Record<string, number>, message: any) => {
      const key = message.aiCategory ?? "General";
      accumulator[key] = (accumulator[key] ?? 0) + 1;
      return accumulator;
    }, {});

    const providerMix = accounts.reduce((accumulator: Record<string, number>, account: any) => {
      const key = account.provider ?? "Unknown";
      accumulator[key] = (accumulator[key] ?? 0) + 1;
      return accumulator;
    }, {});

    const deliveryMix = messages.reduce((accumulator: Record<string, number>, message: any) => {
      const key = message.sendStatus ?? "UNKNOWN";
      accumulator[key] = (accumulator[key] ?? 0) + 1;
      return accumulator;
    }, {});

    const threadIds = new Set(
      messages.map((message: any) => message.threadId ?? buildThreadId(message.subject ?? "untitled thread"))
    );

    return {
      totals: {
        accounts: accounts.length,
        activeAccounts: accounts.filter((account: any) => account.isActive).length,
        templates: templates.length,
        rules: rules.length,
        activeRules: rules.filter((rule: any) => rule.isActive).length,
        messages: messages.length,
        unread: messages.filter((message: any) => !message.isRead).length,
        starred: messages.filter((message: any) => message.isStarred).length,
        scheduled: messages.filter((message: any) => Boolean(message.scheduledFor)).length,
        snoozed: messages.filter((message: any) => Boolean(message.snoozedUntil)).length,
        threads: threadIds.size
      },
      providerMix,
      folderMix,
      categoryMix,
      deliveryMix,
      connectedAccounts: accounts.slice(0, 8).map((account: any) => ({
        id: account.id,
        name: account.name,
        email: account.email,
        provider: account.provider,
        isActive: account.isActive,
        lastSyncAt: account.lastSyncAt
      })),
      recentMessages: messages.slice(0, 8).map((message: any) => ({
        id: message.id,
        subject: message.subject,
        fromEmail: message.fromEmail,
        folder: message.folder,
        sendStatus: message.sendStatus,
        aiCategory: message.aiCategory,
        receivedAt: message.receivedAt,
        isRead: message.isRead
      })),
      templates: templates.slice(0, 8).map((template: any) => ({
        id: template.id,
        name: template.name,
        category: template.category,
        subject: template.subject,
        isSystem: template.isSystem,
        updatedAt: template.updatedAt
      })),
      rules: rules.slice(0, 8).map((rule: any) => ({
        id: rule.id,
        name: rule.name,
        accountId: rule.accountId,
        isActive: rule.isActive,
        orderIndex: rule.orderIndex,
        lastRunAt: rule.lastRunAt
      }))
    };
  },
  async getFollowUpQueue(session: RequestSession, input: MailFollowUpQueueQueryInput) {
    if (input.accountId) {
      await getAccountOrThrow(session, input.accountId);
    }

    const [accounts, messages] = await Promise.all([
      db.mailAccount.findMany({
        where: {
          tenantId: session.tenant.id,
          ...(input.accountId ? { id: input.accountId } : {})
        },
        select: {
          id: true,
          email: true
        }
      }),
      db.mailMessage.findMany({
        where: {
          tenantId: session.tenant.id,
          ...(input.accountId ? { accountId: input.accountId } : {})
        },
        orderBy: { receivedAt: "desc" },
        select: {
          id: true,
          accountId: true,
          threadId: true,
          subject: true,
          fromEmail: true,
          folder: true,
          sendStatus: true,
          deliveryError: true,
          scheduledFor: true,
          snoozedUntil: true,
          sentAt: true,
          receivedAt: true,
          isRead: true
        }
      })
    ]);

    const items = buildFollowUpQueue(messages, accounts, input.limit);

    return {
      totals: {
        items: items.length,
        critical: items.filter((item) => item.priority === "critical").length,
        high: items.filter((item) => item.priority === "high").length,
        unreadThreads: items.filter((item) => item.reasons.includes("stale_unread")).length,
        failedThreads: items.filter((item) => item.reasons.includes("failed_delivery")).length
      },
      items
    };
  },
  async runRules(session: RequestSession, input: RunMailRulesInput) {
    if (input.accountId) {
      await getAccountOrThrow(session, input.accountId);
    }

    const [rules, messages] = await Promise.all([
      db.mailRule.findMany({
        where: {
          tenantId: session.tenant.id,
          isActive: true,
          ...(input.accountId ? { OR: [{ accountId: input.accountId }, { accountId: null }] } : {})
        },
        orderBy: [{ orderIndex: "asc" }, { createdAt: "asc" }],
        take: 100
      }),
      db.mailMessage.findMany({
        where: {
          tenantId: session.tenant.id,
          folder: "INBOX",
          ...(input.accountId ? { accountId: input.accountId } : {})
        },
        orderBy: { receivedAt: "desc" },
        take: input.limit
      })
    ]);

    const results: Array<{ messageId: string; subject: string; ruleId: string; ruleName: string; actions: string[] }> = [];
    const touchedRuleIds = new Set<string>();
    let updatedMessages = 0;

    for (const message of messages) {
      for (const rule of rules) {
        if (!doesMailRuleMatch(rule, message)) {
          continue;
        }

        const application = applyMailRuleToMessage(rule, message, new Date());
        if (!application.actions.length) {
          continue;
        }

        await db.mailMessage.update({
          where: { id: message.id },
          data: application.data
        });

        touchedRuleIds.add(rule.id);
        updatedMessages += 1;
        results.push({
          messageId: message.id,
          subject: message.subject,
          ruleId: rule.id,
          ruleName: rule.name,
          actions: application.actions
        });
        break;
      }
    }

    if (touchedRuleIds.size) {
      await db.mailRule.updateMany({
        where: {
          tenantId: session.tenant.id,
          id: { in: Array.from(touchedRuleIds) }
        },
        data: {
          lastRunAt: new Date()
        }
      });
    }

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "mail.rule.run",
        entityType: "mail_rule",
        entityId: input.accountId ?? "tenant",
        payload: JSON.stringify({
          accountId: input.accountId ?? null,
          evaluatedRules: rules.length,
          evaluatedMessages: messages.length,
          updatedMessages
        })
      }
    });

    return {
      evaluatedRules: rules.length,
      evaluatedMessages: messages.length,
      updatedMessages,
      results
    };
  },
  async exportData(session: RequestSession, input: MailSuiteExportQueryInput) {
    const report = await this.getSuiteReport(session);

    if (input.format === "json") {
      return {
        format: "json" as const,
        filename: "mail-suite-export.json",
        content: JSON.stringify(report, null, 2)
      };
    }

    const rows: Array<Record<string, unknown>> = [
      ...Object.entries(report.totals).map(([metric, value]) => ({
        section: "totals",
        key: metric,
        value
      })),
      ...Object.entries(report.providerMix).map(([provider, count]) => ({
        section: "providers",
        key: provider,
        value: count
      })),
      ...Object.entries(report.folderMix).map(([folder, count]) => ({
        section: "folders",
        key: folder,
        value: count
      })),
      ...Object.entries(report.categoryMix).map(([category, count]) => ({
        section: "categories",
        key: category,
        value: count
      })),
      ...Object.entries(report.deliveryMix).map(([status, count]) => ({
        section: "delivery",
        key: status,
        value: count
      })),
      ...report.connectedAccounts.map((account: {
        id: string;
        name: string;
        email: string;
        provider: string;
        isActive: boolean;
        lastSyncAt: string | Date | null;
      }) => ({
        section: "accounts",
        id: account.id,
        name: account.name,
        email: account.email,
        provider: account.provider,
        isActive: account.isActive,
        lastSyncAt: account.lastSyncAt
      })),
      ...report.recentMessages.map((message: {
        id: string;
        subject: string;
        fromEmail: string;
        folder: string;
        sendStatus: string | null;
        aiCategory: string | null;
        receivedAt: string | Date;
        isRead: boolean;
      }) => ({
        section: "recent_messages",
        id: message.id,
        subject: message.subject,
        fromEmail: message.fromEmail,
        folder: message.folder,
        sendStatus: message.sendStatus,
        aiCategory: message.aiCategory,
        receivedAt: message.receivedAt,
        isRead: message.isRead
      })),
      ...report.templates.map((template: {
        id: string;
        name: string;
        category: string;
        subject: string;
        isSystem?: boolean;
        updatedAt?: string | Date | null;
      }) => ({
        section: "templates",
        id: template.id,
        name: template.name,
        category: template.category,
        subject: template.subject,
        isSystem: template.isSystem,
        updatedAt: template.updatedAt
      }))
    ];

    return {
      format: "csv" as const,
      filename: "mail-suite-export.csv",
      content: toCsv(rows)
    };
  },
  async getThread(session: RequestSession, threadId: string) {
    const items: any[] = await listThreadMessages(session, threadId);

    if (!items.length) {
      throw new Error("Mail thread not found.");
    }

    const participants = Array.from(
      new Set(
        items.flatMap((message) => [
          message.fromEmail,
          ...((Array.isArray(message.toAddresses) ? message.toAddresses : []).map((entry: { email?: string }) => entry.email).filter(Boolean)),
          ...((Array.isArray(message.ccAddresses) ? message.ccAddresses : []).map((entry: { email?: string }) => entry.email).filter(Boolean))
        ])
      )
    );

    return {
      threadId: items[0].threadId ?? buildThreadId(items[0].subject),
      subject: items[items.length - 1]?.subject ?? items[0].subject,
      messageCount: items.length,
      unreadCount: items.filter((message) => !message.isRead).length,
      participants,
      firstMessageAt: items[0]?.receivedAt ?? null,
      latestAt: items[items.length - 1]?.receivedAt ?? null,
      scheduledCount: items.filter((message) => Boolean(message.scheduledFor)).length,
      attachmentCount: items.reduce(
        (total, message) => total + (Array.isArray(message.attachments) ? message.attachments.length : 0),
        0
      ),
      items
    };
  },
  async getThreadReport(session: RequestSession, threadId: string) {
    const thread = await this.getThread(session, threadId);
    const folderMix = thread.items.reduce((accumulator: Record<string, number>, item: any) => {
      accumulator[item.folder] = (accumulator[item.folder] ?? 0) + 1;
      return accumulator;
    }, {});

    return {
      thread: {
        threadId: thread.threadId,
        subject: thread.subject,
        participants: thread.participants
      },
      totals: {
        messages: thread.messageCount,
        unread: thread.unreadCount,
        scheduled: thread.scheduledCount,
        attachments: thread.attachmentCount
      },
      folderMix,
      latestMessage: thread.items[thread.items.length - 1] ?? null
    };
  },
  async getThreadKnowledgeSuggestions(session: RequestSession, threadId: string) {
    const thread = await this.getThread(session, threadId);
    const suggestion = buildKnowledgeSuggestion(thread);
    const candidateQuery = suggestion.tokens.slice(0, 8).join(" ");
    const articles = await db.knowledgeBaseArticle.findMany({
      where: {
        tenantId: session.tenant.id,
        status: { not: "ARCHIVED" }
      },
      orderBy: [{ helpfulCount: "desc" }, { updatedAt: "desc" }],
      take: 40
    });

    const ranked = articles
      .map((article: any) => {
        const articleTags = Array.isArray(article.tags) ? article.tags.join(" ") : "";
        const titleScore = countTextMatches(String(article.title ?? ""), suggestion.tokens) * 5;
        const summaryScore = countTextMatches(String(article.summary ?? ""), suggestion.tokens) * 4;
        const bodyScore = countTextMatches(String(article.body ?? ""), suggestion.tokens) * 2;
        const tagScore = countTextMatches(articleTags, suggestion.tokens) * 3;
        const categoryScore =
          String(article.category ?? "").toLowerCase() === suggestion.inferredCategory.toLowerCase() ? 4 : 0;
        const freshnessScore = Math.max(0, 6 - Math.min(6, daysSince(article.updatedAt) ?? 6));
        const score = titleScore + summaryScore + bodyScore + tagScore + categoryScore + freshnessScore;

        if (score <= 0) {
          return null;
        }

        const reasons: string[] = [];
        if (titleScore > 0) reasons.push("title_match");
        if (summaryScore > 0) reasons.push("summary_match");
        if (tagScore > 0) reasons.push("tag_match");
        if (categoryScore > 0) reasons.push("category_match");
        if ((daysSince(article.updatedAt) ?? 999) <= 30) reasons.push("recently_updated");
        if ((article.helpfulCount ?? 0) > (article.notHelpfulCount ?? 0)) reasons.push("proven_helpful");

        return {
          articleId: article.id,
          title: article.title,
          slug: article.slug,
          category: article.category,
          status: article.status,
          visibility: article.visibility,
          helpfulCount: article.helpfulCount ?? 0,
          updatedAt: article.updatedAt,
          score,
          reasons
        };
      })
      .filter((item: any): item is NonNullable<typeof item> => Boolean(item))
      .sort((left: any, right: any) => right.score - left.score || new Date(right.updatedAt).getTime() - new Date(left.updatedAt).getTime())
      .slice(0, 6);

    return {
      thread: {
        threadId: thread.threadId,
        subject: thread.subject,
        messageCount: thread.messageCount,
        participants: thread.participants
      },
      knowledgeSignal: {
        query: candidateQuery,
        inferredCategory: suggestion.inferredCategory,
        suggestedTitle: suggestion.suggestedTitle,
        shouldDraftArticle: ranked.length === 0 || ranked[0].score < 10,
        bodySample: suggestion.bodySample.slice(0, 400)
      },
      items: ranked
    };
  },
  async getThreadReplyAssist(session: RequestSession, threadId: string) {
    const [thread, knowledge] = await Promise.all([
      this.getThread(session, threadId),
      this.getThreadKnowledgeSuggestions(session, threadId)
    ]);

    return {
      thread: {
        threadId: thread.threadId,
        subject: thread.subject
      },
      assist: buildMailThreadReplyAssist({
        thread,
        knowledge: knowledge.items
      })
    };
  },
  async createDeskTicketFromThread(
    session: RequestSession,
    threadId: string,
    input: CreateMailThreadDeskTicketInput
  ) {
    const thread = await this.getThread(session, threadId);
    const latestMessage = thread.items[thread.items.length - 1] ?? null;
    const accountId = latestMessage?.accountId ?? thread.items[0]?.accountId;

    if (!accountId) {
      throw new Error("Mail thread is missing an owning account.");
    }

    const account = await getAccountOrThrow(session, accountId);
    const suggestion = buildKnowledgeSuggestion(thread);
    const requesterEmail =
      thread.items
        .slice()
        .reverse()
        .map((item) => String(item.fromEmail ?? "").trim().toLowerCase())
        .find((email) => email && email !== account.email.toLowerCase()) ??
      thread.participants.find((email) => email.toLowerCase() !== account.email.toLowerCase()) ??
      account.email;

    const requesterName =
      thread.items
        .slice()
        .reverse()
        .find((item) => {
          const email = String(item.fromEmail ?? "").trim().toLowerCase();
          return email && email !== account.email.toLowerCase() && String(item.fromName ?? "").trim();
        })
        ?.fromName ?? null;

    const created = await deskService.createTicket(session, {
      title: thread.subject.replace(/^(re:|fwd:|fw:)\s*/i, "").trim() || "Mail support request",
      description: buildDeskDescriptionFromThread(thread),
      channel: "EMAIL",
      priority: input.priority ?? inferDeskPriorityFromMailThread(thread),
      requesterEmail,
      requesterName,
      inbox: input.inbox ?? suggestion.inferredCategory ?? "Support",
      sourceLabel: input.sourceLabel ?? `Mail:${account.email}`,
      tags: Array.from(
        new Set(
          [
            "mail",
            "desk",
            suggestion.inferredCategory.toLowerCase(),
            account.provider.toLowerCase()
          ].filter(Boolean)
        )
      ).slice(0, 10)
    }, {
      routingContext: "MAIL"
    });

    await prisma.deskTicket.update({
      where: {
        id: created.id
      },
      data: {
        automationState: {
          ...(created.automationState && typeof created.automationState === "object" && !Array.isArray(created.automationState)
            ? (created.automationState as Record<string, unknown>)
            : {}),
          origin: {
            type: "MAIL_THREAD",
            threadId: thread.threadId,
            accountId: account.id,
            accountEmail: account.email,
            threadSubject: thread.subject
          }
        }
      }
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "mail.thread.create_desk_ticket",
        entityType: "mail_thread",
        entityId: thread.threadId,
        payload: JSON.stringify({
          ticketId: created.id,
          threadId: thread.threadId,
          accountId: account.id,
          inferredCategory: suggestion.inferredCategory
        })
      }
    });

    await atmaIngestService.addPersonalMemory(session, {
      source: "MAIL",
      title: "Mail thread escalated to Desk",
      content: `${thread.subject} converted into Desk ticket ${created.title}.`,
      tags: ["mail", "desk", suggestion.inferredCategory.toLowerCase()]
    });

    return {
      thread: {
        threadId: thread.threadId,
        subject: thread.subject,
        participants: thread.participants
      },
      ticket: {
        id: created.id,
        title: created.title,
        status: created.status,
        priority: created.priority,
        inbox: created.inbox
      }
    };
  },
  async exportThread(session: RequestSession, threadId: string, format: MailExportQueryInput["format"]) {
    const thread = await this.getThread(session, threadId);

    if (format === "json") {
      return JSON.stringify(thread, null, 2);
    }

    if (format === "html") {
      const sections = thread.items
        .map(
          (message: any) => `<article>
  <h2>${message.subject}</h2>
  <p><strong>From:</strong> ${message.fromName ? `${message.fromName} <${message.fromEmail}>` : message.fromEmail}</p>
  <p><strong>To:</strong> ${stringifyAddressList(message.toAddresses)}</p>
  ${message.ccAddresses ? `<p><strong>CC:</strong> ${stringifyAddressList(message.ccAddresses)}</p>` : ""}
  <p><strong>Received:</strong> ${new Date(message.receivedAt).toISOString()}</p>
  <div>${message.bodyHtml || `<pre>${message.bodyText ?? ""}</pre>`}</div>
</article>`
        )
        .join("\n<hr />\n");

      return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <title>${thread.subject}</title>
  </head>
  <body>
    <h1>${thread.subject}</h1>
    <p><strong>Participants:</strong> ${thread.participants.join(", ")}</p>
    <p><strong>Messages:</strong> ${thread.messageCount}</p>
    ${sections}
  </body>
</html>`;
    }

    return thread.items
      .map((message: any, index: number) =>
        [
          `Message ${index + 1}`,
          `Subject: ${message.subject}`,
          `From: ${message.fromName ? `${message.fromName} <${message.fromEmail}>` : message.fromEmail}`,
          `To: ${stringifyAddressList(message.toAddresses)}`,
          message.ccAddresses ? `CC: ${stringifyAddressList(message.ccAddresses)}` : null,
          `Received: ${new Date(message.receivedAt).toISOString()}`,
          "",
          message.bodyText ?? "",
          ""
        ]
          .filter(Boolean)
          .join("\n")
      )
      .join("\n----------------------------------------\n\n");
  },
  async exportMessage(session: RequestSession, messageId: string, format: MailExportQueryInput["format"]) {
    const message = await db.mailMessage.findFirst({
      where: {
        id: messageId,
        tenantId: session.tenant.id
      }
    });

    if (!message) {
      throw new Error("Mail message not found.");
    }

    return buildMessageExport(message, format);
  },
  async getMessageReadiness(session: RequestSession, messageId: string) {
    const message = await db.mailMessage.findFirst({
      where: { id: messageId, tenantId: session.tenant.id }
    });

    if (!message) {
      throw new Error("Mail message not found.");
    }

    const account = await getAccountOrThrow(session, message.accountId);
    return buildMessageReadiness(message, account);
  },
  async createAccount(session: RequestSession, input: CreateMailAccountInput) {
    const created = await db.mailAccount.create({
      data: {
        tenantId: session.tenant.id,
        userId: session.user.id,
        ...input,
        passwordEnc: input.passwordEnc ? encryptSecret(input.passwordEnc) : undefined
      }
    });
    await prisma.auditLog.create({ data: { tenantId: session.tenant.id, actorId: session.user.id, action: "mail.account.create", entityType: "mail_account", entityId: created.id } });
    await atmaIngestService.addCompanyKnowledge(session, {
      sourceModule: "mail",
      sourceRef: created.id,
      title: `Mailbox connected: ${created.email}`,
      content: `${created.name} connected a ${created.provider} mailbox for unified company communication.`,
      tags: ["mail", "account", created.provider]
    });
    return created;
  },
  async updateAccount(session: RequestSession, accountId: string, input: UpdateMailAccountInput) {
    const account = await getAccountOrThrow(session, accountId);
    const updated = await db.mailAccount.update({
      where: { id: account.id },
      data: {
        name: input.name,
        provider: input.provider,
        username: input.username === undefined ? undefined : input.username,
        smtpHost: input.smtpHost === undefined ? undefined : input.smtpHost,
        smtpPort: input.smtpPort === undefined ? undefined : input.smtpPort,
        passwordEnc: input.passwordEnc === undefined ? undefined : input.passwordEnc ? encryptSecret(input.passwordEnc) : null,
        signatureText: input.signatureText,
        isActive: input.isActive,
        lastSyncAt: new Date()
      }
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "mail.account.update",
        entityType: "mail_account",
        entityId: updated.id,
        payload: JSON.stringify({ updatedFields: Object.keys(input) })
      }
    });

    return updated;
  },
  async deleteAccount(session: RequestSession, accountId: string) {
    const existing = await getAccountOrThrow(session, accountId);

    await db.mailMessage.deleteMany({
      where: {
        tenantId: session.tenant.id,
        accountId: existing.id
      }
    });

    await db.mailAccount.delete({
      where: { id: existing.id }
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "mail.account.delete",
        entityType: "mail_account",
        entityId: existing.id,
        payload: JSON.stringify({ email: existing.email, name: existing.name })
      }
    });
  },
  async createTemplate(session: RequestSession, input: CreateMailTemplateInput) {
    const created = await db.mailTemplate.create({
      data: {
        tenantId: session.tenant.id,
        createdBy: session.user.id,
        ...input
      }
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "mail.template.create",
        entityType: "mail_template",
        entityId: created.id,
        payload: JSON.stringify({ category: created.category, subject: created.subject })
      }
    });

    return created;
  },
  async updateTemplate(session: RequestSession, templateId: string, input: UpdateMailTemplateInput) {
    const existing = await db.mailTemplate.findFirst({
      where: { id: templateId, tenantId: session.tenant.id }
    });

    if (!existing) {
      throw new Error("Mail template not found.");
    }

    const updated = await db.mailTemplate.update({
      where: { id: existing.id },
      data: input
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "mail.template.update",
        entityType: "mail_template",
        entityId: updated.id,
        payload: JSON.stringify({ updatedFields: Object.keys(input) })
      }
    });

    return updated;
  },
  async duplicateTemplate(session: RequestSession, templateId: string) {
    const existing = await db.mailTemplate.findFirst({
      where: { id: templateId, tenantId: session.tenant.id }
    });

    if (!existing) {
      throw new Error("Mail template not found.");
    }

    const duplicated = await db.mailTemplate.create({
      data: {
        tenantId: session.tenant.id,
        createdBy: session.user.id,
        name: `${existing.name} copy`,
        category: existing.category,
        subject: existing.subject,
        bodyText: existing.bodyText,
        isSystem: false
      }
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "mail.template.duplicate",
        entityType: "mail_template",
        entityId: duplicated.id,
        payload: JSON.stringify({ sourceTemplateId: existing.id })
      }
    });

    return duplicated;
  },
  async deleteTemplate(session: RequestSession, templateId: string) {
    const existing = await db.mailTemplate.findFirst({
      where: { id: templateId, tenantId: session.tenant.id }
    });

    if (!existing) {
      throw new Error("Mail template not found.");
    }

    await db.mailTemplate.delete({
      where: { id: existing.id }
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "mail.template.delete",
        entityType: "mail_template",
        entityId: existing.id,
        payload: JSON.stringify({ name: existing.name, category: existing.category })
      }
    });
  },
  async createMessage(session: RequestSession, input: CreateMailMessageInput) {
    const account = await getAccountOrThrow(session, input.accountId);
    let template: any = null;
    const attachments = normalizeMailAttachments(input.attachments);

    if (input.templateId) {
      template = await db.mailTemplate.findFirst({
        where: { id: input.templateId, tenantId: session.tenant.id }
      });

      if (!template) {
        throw new Error("Mail template not found.");
      }
    }

    const bodyText = template
      ? `${template.bodyText}\n\n${input.bodyText}${account.signatureText ? `\n\n${account.signatureText}` : ""}`.trim()
      : account.signatureText
        ? `${input.bodyText}\n\n${account.signatureText}`.trim()
        : input.bodyText;

    const scheduledFor = input.scheduledFor ? new Date(input.scheduledFor) : null;
    const shouldDispatch = input.folder === "SENT" || Boolean(scheduledFor);
    const canDeliver = Boolean(account.smtpHost && account.smtpPort);
    const draftRecord = {
      id: "draft",
      subject: template ? `${template.subject} | ${input.subject}`.trim() : input.subject,
      folder: input.folder,
      sendStatus: shouldDispatch && canDeliver ? "QUEUED" : "DRAFT",
      toAddresses: input.toAddresses,
      ccAddresses: input.ccAddresses ?? null,
      attachments: attachments.length ? attachments : null,
      bodyText,
      scheduledFor,
      sentAt: null,
      aiCategory: input.aiCategory ?? "General"
    };
    const readiness = buildMessageReadiness(draftRecord, account);

    if (shouldDispatch && readiness.blockers.length) {
      throw new Error(readiness.blockers[0]!);
    }

    const created = await db.mailMessage.create({
      data: {
        tenantId: session.tenant.id,
        accountId: input.accountId,
        subject: template ? `${template.subject} | ${input.subject}`.trim() : input.subject,
        fromEmail: input.fromEmail,
        fromName: input.fromName,
        toAddresses: input.toAddresses,
        ccAddresses: input.ccAddresses ?? null,
        attachments: attachments.length ? attachments : null,
        bodyText,
        bodyHtml: `<p>${bodyText}</p>`,
        folder: input.folder,
        sendStatus: shouldDispatch && canDeliver ? "QUEUED" : "DRAFT",
        queuedAt: shouldDispatch && canDeliver ? new Date() : null,
        threadId: buildThreadId(template ? `${template.subject} ${input.subject}` : input.subject),
        scheduledFor,
        aiCategory: input.aiCategory ?? "General",
        aiSummary: bodyText.slice(0, 140)
      }
    });
    await prisma.auditLog.create({ data: { tenantId: session.tenant.id, actorId: session.user.id, action: "mail.message.create", entityType: "mail_message", entityId: created.id, payload: JSON.stringify({ subject: created.subject }) } });
    await atmaIngestService.addPersonalMemory(session, {
      source: "MAIL",
      title: `Mail draft or message: ${created.subject}`,
      content: `Email with subject "${created.subject}" in folder ${created.folder} involving ${created.fromEmail}.${created.scheduledFor ? ` Scheduled for ${created.scheduledFor.toISOString()}.` : ""} Summary: ${created.aiSummary ?? created.subject}`,
      tags: ["mail", created.folder.toLowerCase(), (created.aiCategory ?? "general").toLowerCase()]
    });

    if (shouldDispatch && canDeliver) {
      const delayMs =
        created.scheduledFor && new Date(created.scheduledFor).getTime() > Date.now()
          ? new Date(created.scheduledFor).getTime() - Date.now()
          : 0;

      const queued = await enqueueJob(
        queueNames.outboundMail,
        "mail.send",
        {
          tenantId: session.tenant.id,
          messageId: created.id,
          accountId: account.id
        },
        { delayMs }
      );

      if (!queued.queued && delayMs > 0) {
        await db.mailMessage.update({
          where: { id: created.id },
          data: {
            sendStatus: "FAILED",
            deliveryError: "Redis is required for scheduled outbound mail delivery.",
            failedAt: new Date()
          }
        });
        throw new Error("Redis is required for scheduled outbound mail delivery.");
      }

      if (!queued.queued && delayMs === 0) {
        const sent = await sendMailMessageNow(created.id);
        if (!sent.sent) {
          throw new Error(sent.reason ?? "Unable to send mail immediately.");
        }
      }
    }

    return created;
  },
  async updateMessage(session: RequestSession, messageId: string, input: UpdateMailMessageInput) {
    const existing = await db.mailMessage.findFirst({
      where: {
        id: messageId,
        tenantId: session.tenant.id
      }
    });

    if (!existing) {
      throw new Error("Mail message not found.");
    }

    const account = await getAccountOrThrow(session, existing.accountId);
    const nextRecord = {
      ...existing,
      folder: input.folder ?? existing.folder,
      isRead: input.isRead ?? existing.isRead,
      isStarred: input.isStarred ?? existing.isStarred,
      aiCategory: input.aiCategory ?? existing.aiCategory,
      snoozedUntil:
        input.snoozedUntil === undefined
          ? existing.snoozedUntil
          : input.snoozedUntil
            ? new Date(input.snoozedUntil)
            : null,
      scheduledFor: input.sendNow ? null : existing.scheduledFor
    };
    const readiness = buildMessageReadiness(nextRecord, account);

    const updated = await db.mailMessage.update({
      where: { id: existing.id },
      data: {
        folder: input.folder,
        isRead: input.isRead,
        isStarred: input.isStarred,
        aiCategory: input.aiCategory,
        snoozedUntil:
          input.snoozedUntil === undefined
            ? undefined
            : input.snoozedUntil
              ? new Date(input.snoozedUntil)
              : null,
        ...(input.sendNow ? { scheduledFor: null } : {})
      }
    });

    if (input.sendNow) {
      if (readiness.blockers.length) {
        throw new Error(readiness.blockers[0]!);
      }

      await db.mailMessage.update({
        where: { id: existing.id },
        data: {
          sendStatus: "QUEUED",
          queuedAt: new Date(),
          deliveryError: null,
          failedAt: null,
          folder: existing.folder === "DRAFT" ? "SENT" : existing.folder
        }
      });

      const sent = await sendMailMessageNow(existing.id);
      if (!sent.sent) {
        throw new Error(sent.reason ?? "Unable to send mail.");
      }
    }

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "mail.message.update",
        entityType: "mail_message",
        entityId: updated.id,
        payload: JSON.stringify(input)
      }
    });

    if (input.sendNow) {
      return db.mailMessage.findFirst({
        where: {
          id: existing.id,
          tenantId: session.tenant.id
        }
      });
    }

    return updated;
  },
  async markThreadRead(session: RequestSession, threadId: string) {
    const items: any[] = await listThreadMessages(session, threadId);

    if (!items.length) {
      throw new Error("Mail thread not found.");
    }

    await db.mailMessage.updateMany({
      where: {
        tenantId: session.tenant.id,
        id: { in: items.map((item) => item.id) }
      },
      data: {
        isRead: true
      }
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "mail.thread.mark_read",
        entityType: "mail_message",
        entityId: items[0].id,
        payload: JSON.stringify({ threadId: items[0].threadId ?? buildThreadId(items[0].subject), count: items.length })
      }
    });

    return this.getThread(session, threadId);
  }
};
