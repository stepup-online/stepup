"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { SiteFrame } from "../../../components/site-frame";
import { apiBase, authorizedRequest } from "../../../lib/auth/api";
import { getAuthToken } from "../../../lib/auth/storage";

type MailAccount = {
  id: string;
  email: string;
  name: string;
  provider: string;
  username?: string | null;
  smtpHost?: string | null;
  smtpPort?: number | null;
  signatureText?: string | null;
  isActive?: boolean;
  folders?: Record<string, number>;
  messageCount: number;
  unreadCount: number;
  starredCount: number;
  lastMessageAt: string | null;
};

type MailMessage = {
  id: string;
  threadId?: string | null;
  subject: string;
  fromEmail: string;
  bodyText: string | null;
  folder: string;
  attachments?: Array<{
    name: string;
    url?: string | null;
    contentType?: string | null;
    sizeBytes?: number | null;
    inline?: boolean;
  }> | null;
  sendStatus?: string | null;
  deliveryError?: string | null;
  aiCategory: string | null;
  receivedAt: string;
  isRead: boolean;
  isStarred: boolean;
  scheduledFor?: string | null;
  queuedAt?: string | null;
  sentAt?: string | null;
  failedAt?: string | null;
  snoozedUntil?: string | null;
};

type MailSummary = {
  total: number;
  unread: number;
  starred: number;
  scheduled: number;
  snoozed: number;
  inbox: number;
  sent: number;
  drafts: number;
  archive: number;
};

type MailThread = {
  threadId: string;
  subject: string;
  messageCount: number;
  latestAt: string | null;
  unreadCount: number;
  participants: string[];
};

type MailThreadDetail = MailThread & {
  firstMessageAt: string | null;
  latestAt: string | null;
  scheduledCount: number;
  attachmentCount: number;
  items: MailMessage[];
};

type MailThreadReport = {
  thread: {
    threadId: string;
    subject: string;
    participants: string[];
  };
  totals: {
    messages: number;
    unread: number;
    scheduled: number;
    attachments: number;
  };
  folderMix: Record<string, number>;
  latestMessage: MailMessage | null;
};

type MailThreadKnowledgeSuggestion = {
  thread: {
    threadId: string;
    subject: string;
    messageCount: number;
    participants: string[];
  };
  knowledgeSignal: {
    query: string;
    inferredCategory: string;
    suggestedTitle: string;
    shouldDraftArticle: boolean;
    bodySample: string;
  };
  items: Array<{
    articleId: string;
    title: string;
    slug: string;
    category: string;
    status: string;
    visibility: string;
    helpfulCount: number;
    updatedAt: string;
    score: number;
    reasons: string[];
  }>;
};

type MailThreadDeskTicketResult = {
  thread: {
    threadId: string;
    subject: string;
    participants: string[];
  };
  ticket: {
    id: string;
    title: string;
    status: string;
    priority: string;
    inbox: string;
  };
};

type MailAccountReport = {
  account: {
    id: string;
    name: string;
    email: string;
    provider: string;
    isActive: boolean;
  };
  totals: {
    messages: number;
    unread: number;
    starred: number;
    scheduled: number;
  };
  folderMix: Record<string, number>;
  categoryMix: Record<string, number>;
  latestMessages: MailMessage[];
};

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

type MailSuiteReport = {
  totals: {
    accounts: number;
    activeAccounts: number;
    templates: number;
    rules: number;
    activeRules: number;
    messages: number;
    unread: number;
    starred: number;
    scheduled: number;
    snoozed: number;
    threads: number;
  };
  providerMix: Record<string, number>;
  folderMix: Record<string, number>;
  categoryMix: Record<string, number>;
  deliveryMix: Record<string, number>;
  connectedAccounts: Array<{
    id: string;
    name: string;
    email: string;
    provider: string;
    isActive: boolean;
    lastSyncAt: string | null;
  }>;
  recentMessages: Array<{
    id: string;
    subject: string;
    fromEmail: string;
    folder: string;
    sendStatus: string | null;
    aiCategory: string | null;
    receivedAt: string;
    isRead: boolean;
  }>;
  templates: Array<{
    id: string;
    name: string;
    category: string;
    subject: string;
    isSystem?: boolean;
    updatedAt?: string | null;
  }>;
  rules: Array<{
    id: string;
    name: string;
    accountId: string | null;
    isActive: boolean;
    orderIndex: number;
    lastRunAt: string | null;
  }>;
};

type MailRule = {
  id: string;
  accountId: string | null;
  name: string;
  fromContains?: string | null;
  subjectContains?: string | null;
  bodyContains?: string | null;
  hasAttachments?: boolean | null;
  aiCategory?: string | null;
  actionFolder?: string | null;
  actionMarkRead: boolean;
  actionStar: boolean;
  actionAiCategory?: string | null;
  actionSnoozeHours?: number | null;
  orderIndex: number;
  isActive: boolean;
  lastRunAt?: string | null;
};

type MailRuleRunResult = {
  evaluatedRules: number;
  evaluatedMessages: number;
  updatedMessages: number;
  results: Array<{
    messageId: string;
    subject: string;
    ruleId: string;
    ruleName: string;
    actions: string[];
  }>;
};

type MailThreadReplyAssist = {
  thread: {
    threadId: string;
    subject: string;
  };
  assist: {
    subject: string;
    summary: string;
    suggestedBody: string;
    references: Array<{
      title: string;
      category: string | null;
      slug: string | null;
      score: number;
    }>;
  };
};

type MailFollowUpItem = {
  threadId: string;
  subject: string;
  accountId: string;
  accountEmail: string;
  latestMessageId: string;
  latestAt: string | null;
  latestFolder: string;
  latestSendStatus: string | null;
  participants: string[];
  unreadCount: number;
  messageCount: number;
  failedCount: number;
  overdueSnoozes: number;
  scheduledPendingCount: number;
  reasons: string[];
  priority: "critical" | "high" | "medium" | "low";
  recommendedAction: "retry_send" | "unsnooze" | "reply" | "review";
  actionMessageId: string | null;
};

type MailFollowUpQueue = {
  totals: {
    items: number;
    critical: number;
    high: number;
    unreadThreads: number;
    failedThreads: number;
  };
  items: MailFollowUpItem[];
};

type MailSuiteExportResponse = {
  format: "json" | "csv";
  filename: string;
  content: string;
};

type MailTemplate = {
  id: string;
  name: string;
  category: string;
  subject: string;
  bodyText: string;
};

type ComposeDraft = {
  subject: string;
  fromEmail: string;
  toEmail: string;
  ccEmail: string;
  templateId: string;
  folder: string;
  scheduledFor: string;
  aiCategory: string;
  attachmentName: string;
  attachmentUrl: string;
  attachmentContentType: string;
  attachmentSizeBytes: string;
  bodyText: string;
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

const folders = ["INBOX", "SENT", "DRAFT", "ARCHIVE"] as const;

function emptyComposeDraft(fromEmail = ""): ComposeDraft {
  return {
    subject: "",
    fromEmail,
    toEmail: "",
    ccEmail: "",
    templateId: "",
    folder: "DRAFT",
    scheduledFor: "",
    aiCategory: "",
    attachmentName: "",
    attachmentUrl: "",
    attachmentContentType: "",
    attachmentSizeBytes: "",
    bodyText: ""
  };
}

export default function WorkspaceMailPage() {
  const [accounts, setAccounts] = useState<MailAccount[]>([]);
  const [messages, setMessages] = useState<MailMessage[]>([]);
  const [threads, setThreads] = useState<MailThread[]>([]);
  const [templates, setTemplates] = useState<MailTemplate[]>([]);
  const [rules, setRules] = useState<MailRule[]>([]);
  const [summary, setSummary] = useState<MailSummary | null>(null);
  const [selectedThread, setSelectedThread] = useState<MailThreadDetail | null>(null);
  const [selectedThreadReport, setSelectedThreadReport] = useState<MailThreadReport | null>(null);
  const [selectedThreadKnowledge, setSelectedThreadKnowledge] = useState<MailThreadKnowledgeSuggestion | null>(null);
  const [selectedThreadDeskTicket, setSelectedThreadDeskTicket] = useState<MailThreadDeskTicketResult["ticket"] | null>(null);
  const [selectedThreadReplyAssist, setSelectedThreadReplyAssist] = useState<MailThreadReplyAssist | null>(null);
  const [accountReport, setAccountReport] = useState<MailAccountReport | null>(null);
  const [accountReadiness, setAccountReadiness] = useState<MailAccountReadiness | null>(null);
  const [suiteReport, setSuiteReport] = useState<MailSuiteReport | null>(null);
  const [followUpQueue, setFollowUpQueue] = useState<MailFollowUpQueue | null>(null);
  const [selectedMessageId, setSelectedMessageId] = useState("");
  const [selectedMessageReadiness, setSelectedMessageReadiness] = useState<MailMessageReadiness | null>(null);
  const [latestRuleRun, setLatestRuleRun] = useState<MailRuleRunResult | null>(null);
  const [accountId, setAccountId] = useState("");
  const [folder, setFolder] = useState<string>("INBOX");
  const [selectedThreadId, setSelectedThreadId] = useState("");
  const [query, setQuery] = useState("");
  const [onlyUnread, setOnlyUnread] = useState(false);
  const [onlyStarred, setOnlyStarred] = useState(false);
  const [messagePage, setMessagePage] = useState(1);
  const [threadPage, setThreadPage] = useState(1);
  const [messageHasNextPage, setMessageHasNextPage] = useState(false);
  const [threadHasNextPage, setThreadHasNextPage] = useState(false);
  const [editingTemplateId, setEditingTemplateId] = useState("");
  const [editingRuleId, setEditingRuleId] = useState("");
  const [composeDraft, setComposeDraft] = useState<ComposeDraft>(emptyComposeDraft());
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const activeAccount = useMemo(
    () => accounts.find((account) => account.id === accountId) ?? accounts[0] ?? null,
    [accountId, accounts]
  );
  const usingUnifiedInbox = accountId === "";
  const editingTemplate = useMemo(
    () => templates.find((template) => template.id === editingTemplateId) ?? null,
    [templates, editingTemplateId]
  );
  const editingRule = useMemo(
    () => rules.find((rule) => rule.id === editingRuleId) ?? null,
    [rules, editingRuleId]
  );
  const selectedTemplate = useMemo(
    () => templates.find((template) => template.id === composeDraft.templateId) ?? null,
    [composeDraft.templateId, templates]
  );

  async function loadMail(nextAccountId?: string) {
    const token = getAuthToken();
    if (!token) {
      setError("Sign in first to open StepUp Mail.");
      return;
    }

    setError(null);

    try {
      const accountsResult = await authorizedRequest<MailAccount[]>("/api/v1/mail/accounts", token);
      setAccounts(accountsResult);

      const active =
        nextAccountId !== undefined
          ? nextAccountId
          : accountId === ""
            ? ""
            : (accountId && accountsResult.some((account) => account.id === accountId) ? accountId : "") ||
              accountsResult[0]?.id ||
              "";
      setAccountId(active);

      const [suiteReportResult, templatesResult, rulesResult] = await Promise.all([
        authorizedRequest<MailSuiteReport>("/api/v1/mail/report", token),
        authorizedRequest<MailTemplate[]>("/api/v1/mail/templates", token),
        authorizedRequest<MailRule[]>(`/api/v1/mail/rules${active ? `?accountId=${active}` : ""}`, token)
      ]);
      setSuiteReport(suiteReportResult);
      setTemplates(templatesResult);
      setRules(rulesResult);

      if (!accountsResult.length) {
        setMessages([]);
        setThreads([]);
        setSummary(null);
        setFollowUpQueue(null);
        setSelectedThread(null);
        setSelectedThreadKnowledge(null);
        setSelectedThreadReplyAssist(null);
        setSelectedThreadDeskTicket(null);
        setMessageHasNextPage(false);
        setThreadHasNextPage(false);
        return;
      }

      const searchParams = new URLSearchParams();
      if (active) {
        searchParams.set("accountId", active);
      }
      if (folder) {
        searchParams.set("folder", folder);
      }
      if (query.trim()) {
        searchParams.set("q", query.trim());
      }
      if (onlyUnread) {
        searchParams.set("unread", "true");
      }
      if (onlyStarred) {
        searchParams.set("starred", "true");
      }
      searchParams.set("page", String(messagePage));
      searchParams.set("pageSize", "25");

      const threadParams = new URLSearchParams({
        folder,
        page: String(threadPage),
        pageSize: "25"
      });
      if (active) {
        threadParams.set("accountId", active);
      }
      if (query.trim()) {
        threadParams.set("q", query.trim());
      }
      if (onlyUnread) {
        threadParams.set("unread", "true");
      }
      if (onlyStarred) {
        threadParams.set("starred", "true");
      }

      const [summaryResult, messagesResult, threadsResult, followUpQueueResult] = await Promise.all([
        authorizedRequest<MailSummary>(`/api/v1/mail/summary${active ? `?accountId=${active}` : ""}`, token),
        authorizedRequest<PaginatedResult<MailMessage>>(`/api/v1/mail/messages?${searchParams.toString()}`, token),
        authorizedRequest<PaginatedResult<MailThread>>(`/api/v1/mail/threads?${threadParams.toString()}`, token),
        authorizedRequest<MailFollowUpQueue>(
          `/api/v1/mail/follow-up-queue?${new URLSearchParams(active ? { accountId: active, limit: "12" } : { limit: "12" }).toString()}`,
          token
        )
      ]);

      setSummary(summaryResult);
      setMessages(messagesResult.items);
      setThreads(threadsResult.items);
      setFollowUpQueue(followUpQueueResult);
      setMessageHasNextPage(messagesResult.meta.hasNextPage);
      setThreadHasNextPage(threadsResult.meta.hasNextPage);
      setSelectedThreadId((current) => {
        const nextThreadId =
          current && threadsResult.items.some((thread) => thread.threadId === current) ? current : "";
      if (!nextThreadId) {
        setSelectedThread(null);
        setSelectedThreadKnowledge(null);
      }
        return nextThreadId;
      });
      setComposeDraft((current) => ({
        ...current,
        fromEmail: active
          ? accountsResult.find((account) => account.id === active)?.email ?? current.fromEmail
          : current.fromEmail || accountsResult[0]?.email || ""
      }));
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Unable to load StepUp Mail.");
    }
  }

  async function loadThreadDetail(threadId: string) {
    const token = getAuthToken();
    if (!token) return;

    try {
      const [detail, report, knowledge, replyAssist] = await Promise.all([
        authorizedRequest<MailThreadDetail>(`/api/v1/mail/threads/${encodeURIComponent(threadId)}`, token),
        authorizedRequest<MailThreadReport>(`/api/v1/mail/threads/${encodeURIComponent(threadId)}/report`, token),
        authorizedRequest<MailThreadKnowledgeSuggestion>(`/api/v1/mail/threads/${encodeURIComponent(threadId)}/knowledge-suggestions`, token),
        authorizedRequest<MailThreadReplyAssist>(`/api/v1/mail/threads/${encodeURIComponent(threadId)}/reply-assist`, token)
      ]);
      setSelectedThread(detail);
      setSelectedThreadReport(report);
      setSelectedThreadKnowledge(knowledge);
      setSelectedThreadReplyAssist(replyAssist);
      setSelectedThreadDeskTicket(null);
    } catch (requestError) {
      setSelectedThread(null);
      setSelectedThreadReport(null);
      setSelectedThreadKnowledge(null);
      setSelectedThreadReplyAssist(null);
      setSelectedThreadDeskTicket(null);
      setMessage(requestError instanceof Error ? requestError.message : "Unable to load thread details.");
    }
  }

  useEffect(() => {
    void loadMail();
  }, []);

  useEffect(() => {
    if (!accountId) {
      setAccountReport(null);
      setAccountReadiness(null);
      return;
    }

    void loadMail(accountId);
  }, [folder, onlyUnread, onlyStarred, messagePage, threadPage]);

  useEffect(() => {
    const token = getAuthToken();
    if (!token || !activeAccount?.id) {
      setAccountReport(null);
      setAccountReadiness(null);
      return;
    }

    void Promise.all([
      authorizedRequest<MailAccountReport>(`/api/v1/mail/accounts/${activeAccount.id}/report`, token),
      authorizedRequest<MailAccountReadiness>(`/api/v1/mail/accounts/${activeAccount.id}/readiness`, token)
    ])
      .then(([report, readiness]) => {
        setAccountReport(report);
        setAccountReadiness(readiness);
      })
      .catch(() => {
        setAccountReport(null);
        setAccountReadiness(null);
      });
  }, [activeAccount?.id]);

  useEffect(() => {
    if (!selectedThreadId) {
      setSelectedThread(null);
      setSelectedThreadReport(null);
      setSelectedThreadKnowledge(null);
      setSelectedThreadReplyAssist(null);
      setSelectedThreadDeskTicket(null);
      return;
    }

    void loadThreadDetail(selectedThreadId);
  }, [selectedThreadId]);

  useEffect(() => {
    const token = getAuthToken();
    if (!token || !selectedMessageId) {
      setSelectedMessageReadiness(null);
      return;
    }

    void authorizedRequest<MailMessageReadiness>(`/api/v1/mail/messages/${selectedMessageId}/readiness`, token)
      .then(setSelectedMessageReadiness)
      .catch(() => setSelectedMessageReadiness(null));
  }, [selectedMessageId]);

  async function createAccount(formData: FormData) {
    const token = getAuthToken();
    if (!token) return;

    setMessage("Connecting inbox...");

    try {
      await authorizedRequest("/api/v1/mail/accounts", token, {
        method: "POST",
        body: JSON.stringify({
          email: String(formData.get("email") ?? ""),
          name: String(formData.get("name") ?? ""),
          provider: String(formData.get("provider") ?? "gmail"),
          username: String(formData.get("username") ?? "").trim() || undefined,
          smtpHost: String(formData.get("smtpHost") ?? "").trim() || undefined,
          smtpPort: formData.get("smtpPort") ? Number(formData.get("smtpPort")) : undefined,
          passwordEnc: String(formData.get("passwordEnc") ?? "").trim() || undefined,
          signatureText: String(formData.get("signatureText") ?? "").trim() || undefined
        })
      });

      setMessage("Inbox connected.");
      await loadMail();
    } catch (requestError) {
      setMessage(requestError instanceof Error ? requestError.message : "Unable to connect inbox.");
    }
  }

  async function composeMail(formData: FormData) {
    const token = getAuthToken();
    if (!token || !activeAccount) return;

    setMessage("Saving mail...");

    try {
      await authorizedRequest("/api/v1/mail/messages", token, {
        method: "POST",
        body: JSON.stringify({
          accountId: activeAccount.id,
          subject: String(formData.get("subject") ?? ""),
          fromEmail: String(formData.get("fromEmail") ?? ""),
          toAddresses: [{ email: String(formData.get("toEmail") ?? "") }],
          ccAddresses: String(formData.get("ccEmail") ?? "").trim()
            ? [{ email: String(formData.get("ccEmail") ?? "").trim() }]
            : undefined,
          attachments: String(formData.get("attachmentName") ?? "").trim()
            ? [{
                name: String(formData.get("attachmentName") ?? "").trim(),
                url: String(formData.get("attachmentUrl") ?? "").trim() || undefined,
                contentType: String(formData.get("attachmentContentType") ?? "").trim() || undefined,
                sizeBytes: String(formData.get("attachmentSizeBytes") ?? "").trim()
                  ? Number(formData.get("attachmentSizeBytes"))
                  : undefined
              }]
            : undefined,
          bodyText: String(formData.get("bodyText") ?? ""),
          folder: String(formData.get("folder") ?? "DRAFT"),
          scheduledFor: String(formData.get("scheduledFor") ?? "").trim() || undefined,
          aiCategory: String(formData.get("aiCategory") ?? "") || undefined,
          templateId: String(formData.get("templateId") ?? "").trim() || undefined
        })
      });

      setMessage("Message saved.");
      setComposeDraft(emptyComposeDraft(activeAccount.email));
      await loadMail(activeAccount?.id ?? "");
    } catch (requestError) {
      setMessage(requestError instanceof Error ? requestError.message : "Unable to save mail.");
    }
  }

  async function runMailRules() {
    const token = getAuthToken();
    if (!token) return;

    setMessage("Running inbox rules...");

    try {
      const result = await authorizedRequest<MailRuleRunResult>("/api/v1/mail/rules/run", token, {
        method: "POST",
        body: JSON.stringify({
          accountId: activeAccount?.id || undefined,
          limit: 50
        })
      });
      setLatestRuleRun(result);
      setMessage(`Inbox rules applied to ${result.updatedMessages} messages.`);
      await loadMail(activeAccount?.id ?? "");
    } catch (requestError) {
      setMessage(requestError instanceof Error ? requestError.message : "Unable to run inbox rules.");
    }
  }

  function applyReplyAssistToCompose() {
    if (!selectedThreadReplyAssist) {
      return;
    }

    setComposeDraft((current) => ({
      ...current,
      subject: selectedThreadReplyAssist.assist.subject,
      bodyText: selectedThreadReplyAssist.assist.suggestedBody,
      folder: "DRAFT",
      aiCategory: current.aiCategory || "Reply"
    }));
    setMessage("Reply assist copied into compose.");
  }

  async function updateMailMessage(
    mailId: string,
    updates: Partial<Pick<MailMessage, "isRead" | "isStarred" | "folder" | "snoozedUntil">> & { sendNow?: boolean }
  ) {
    const token = getAuthToken();
    if (!token) return;

    try {
      await authorizedRequest(`/api/v1/mail/messages/${mailId}`, token, {
        method: "PATCH",
        body: JSON.stringify(updates)
      });

      await loadMail(accountId);
    } catch (requestError) {
      setMessage(requestError instanceof Error ? requestError.message : "Unable to update mail state.");
    }
  }

  async function saveAccountSettings(formData: FormData) {
    const token = getAuthToken();
    if (!token || !activeAccount) return;

    setMessage("Updating mailbox...");

    try {
      await authorizedRequest(`/api/v1/mail/accounts/${activeAccount.id}`, token, {
        method: "PATCH",
        body: JSON.stringify({
          name: String(formData.get("name") ?? "").trim(),
          provider: String(formData.get("provider") ?? activeAccount.provider).trim(),
          username: String(formData.get("username") ?? "").trim() || null,
          smtpHost: String(formData.get("smtpHost") ?? "").trim() || null,
          smtpPort: formData.get("smtpPort") ? Number(formData.get("smtpPort")) : null,
          passwordEnc: String(formData.get("passwordEnc") ?? "").trim() || null,
          signatureText: String(formData.get("signatureText") ?? "").trim() || null,
          isActive: String(formData.get("isActive") ?? "") === "on"
        })
      });

      setMessage("Mailbox updated.");
      await loadMail(activeAccount.id);
    } catch (requestError) {
      setMessage(requestError instanceof Error ? requestError.message : "Unable to update mailbox.");
    }
  }

  async function syncActiveMailbox() {
    const token = getAuthToken();
    if (!token || !activeAccount) return;

    setMessage("Syncing mailbox...");

    try {
      await authorizedRequest(`/api/v1/mail/accounts/${activeAccount.id}/sync`, token, {
        method: "POST"
      });
      setMessage("Mailbox sync recorded.");
      await loadMail(activeAccount.id);
    } catch (requestError) {
      setMessage(requestError instanceof Error ? requestError.message : "Unable to sync mailbox.");
    }
  }

  async function dispatchDueMailboxMail() {
    const token = getAuthToken();
    if (!token || !activeAccount) return;

    setMessage("Dispatching due mailbox sends...");

    try {
      const result = await authorizedRequest<{ dispatched: number; failed: number }>(
        `/api/v1/mail/accounts/${activeAccount.id}/dispatch-due`,
        token,
        {
          method: "POST"
        }
      );
      setMessage(`Dispatched ${result.dispatched} due messages. ${result.failed} failed readiness or delivery.`);
      await loadMail(activeAccount.id);
    } catch (requestError) {
      setMessage(requestError instanceof Error ? requestError.message : "Unable to dispatch due mailbox mail.");
    }
  }

  async function saveTemplate(formData: FormData) {
    const token = getAuthToken();
    if (!token) return;

    setMessage("Saving template...");

    try {
      const templateId = String(formData.get("templateId") ?? "").trim();
      await authorizedRequest(templateId ? `/api/v1/mail/templates/${templateId}` : "/api/v1/mail/templates", token, {
        method: templateId ? "PATCH" : "POST",
        body: JSON.stringify({
          name: String(formData.get("name") ?? "").trim(),
          category: String(formData.get("category") ?? "GENERAL").trim(),
          subject: String(formData.get("subject") ?? "").trim(),
          bodyText: String(formData.get("bodyText") ?? "").trim()
        })
      });

      setMessage("Template saved.");
      setEditingTemplateId("");
      await loadMail(activeAccount?.id);
    } catch (requestError) {
      setMessage(requestError instanceof Error ? requestError.message : "Unable to save template.");
    }
  }

  async function saveRule(formData: FormData) {
    const token = getAuthToken();
    if (!token) return;

    setMessage("Saving inbox rule...");

    try {
      const ruleId = String(formData.get("ruleId") ?? "").trim();
      await authorizedRequest(ruleId ? `/api/v1/mail/rules/${ruleId}` : "/api/v1/mail/rules", token, {
        method: ruleId ? "PATCH" : "POST",
        body: JSON.stringify({
          accountId: activeAccount?.id || undefined,
          name: String(formData.get("name") ?? "").trim(),
          fromContains: String(formData.get("fromContains") ?? "").trim() || undefined,
          subjectContains: String(formData.get("subjectContains") ?? "").trim() || undefined,
          bodyContains: String(formData.get("bodyContains") ?? "").trim() || undefined,
          hasAttachments: String(formData.get("hasAttachments") ?? "") === "any"
            ? undefined
            : String(formData.get("hasAttachments") ?? "") === "yes",
          aiCategory: String(formData.get("aiCategory") ?? "").trim() || undefined,
          actionFolder: String(formData.get("actionFolder") ?? "").trim() || undefined,
          actionMarkRead: String(formData.get("actionMarkRead") ?? "") === "on",
          actionStar: String(formData.get("actionStar") ?? "") === "on",
          actionAiCategory: String(formData.get("actionAiCategory") ?? "").trim() || undefined,
          actionSnoozeHours: String(formData.get("actionSnoozeHours") ?? "").trim()
            ? Number(formData.get("actionSnoozeHours"))
            : undefined,
          orderIndex: Number(formData.get("orderIndex") ?? 0),
          isActive: String(formData.get("isActive") ?? "") === "on"
        })
      });
      setEditingRuleId("");
      setMessage("Inbox rule saved.");
      await loadMail(activeAccount?.id ?? "");
    } catch (requestError) {
      setMessage(requestError instanceof Error ? requestError.message : "Unable to save inbox rule.");
    }
  }

  async function deleteRule(ruleId: string) {
    const token = getAuthToken();
    if (!token) return;

    setMessage("Deleting inbox rule...");

    try {
      await authorizedRequest(`/api/v1/mail/rules/${ruleId}`, token, {
        method: "DELETE"
      });
      setEditingRuleId("");
      setMessage("Inbox rule deleted.");
      await loadMail(activeAccount?.id ?? "");
    } catch (requestError) {
      setMessage(requestError instanceof Error ? requestError.message : "Unable to delete inbox rule.");
    }
  }

  async function deleteTemplate(templateId: string) {
    const token = getAuthToken();
    if (!token) return;

    setMessage("Deleting template...");

    try {
      await authorizedRequest(`/api/v1/mail/templates/${templateId}`, token, {
        method: "DELETE"
      });

      setEditingTemplateId("");
      setComposeDraft((current) =>
        current.templateId === templateId ? { ...current, templateId: "" } : current
      );
      setMessage("Template deleted.");
      await loadMail(activeAccount?.id);
    } catch (requestError) {
      setMessage(requestError instanceof Error ? requestError.message : "Unable to delete template.");
    }
  }

  async function duplicateTemplate(templateId: string) {
    const token = getAuthToken();
    if (!token) return;

    setMessage("Duplicating template...");

    try {
      await authorizedRequest(`/api/v1/mail/templates/${templateId}/duplicate`, token, {
        method: "POST"
      });
      setMessage("Template duplicated.");
      await loadMail(activeAccount?.id);
    } catch (requestError) {
      setMessage(requestError instanceof Error ? requestError.message : "Unable to duplicate template.");
    }
  }

  function applyTemplateToCompose(templateId: string) {
    const template = templates.find((item) => item.id === templateId);

    setComposeDraft((current) => ({
      ...current,
      templateId,
      subject: template ? template.subject : current.subject,
      bodyText: template ? template.bodyText : current.bodyText
    }));
  }

  function useThreadForReply(thread: MailThread) {
    setSelectedThreadId(thread.threadId);
    setComposeDraft((current) => ({
      ...current,
      subject: thread.subject.toLowerCase().startsWith("re:") ? thread.subject : `Re: ${thread.subject}`,
      toEmail: thread.participants[0] ?? current.toEmail,
      folder: "DRAFT",
      aiCategory: current.aiCategory || "Reply"
    }));
    setMessage("Reply draft prepared from thread.");
  }

  function reasonLabel(reason: string) {
    switch (reason) {
      case "failed_delivery":
        return "Failed delivery";
      case "snooze_due":
        return "Snooze due";
      case "stale_unread":
        return "Stale unread";
      case "scheduled_outbound_due":
        return "Scheduled send due";
      default:
        return reason;
    }
  }

  function openQueueThread(item: MailFollowUpItem) {
    setSelectedThreadId(item.threadId);
    setFolder(item.latestFolder === "ARCHIVE" ? "INBOX" : item.latestFolder);
    setMessage(`Opened ${item.subject} from the follow-up queue.`);
  }

  async function actOnFollowUpItem(item: MailFollowUpItem) {
    if (item.recommendedAction === "reply") {
      openQueueThread(item);
      setComposeDraft((current) => ({
        ...current,
        subject: item.subject.toLowerCase().startsWith("re:") ? item.subject : `Re: ${item.subject}`,
        toEmail: item.participants[0] ?? current.toEmail,
        folder: "DRAFT",
        aiCategory: current.aiCategory || "Follow-up"
      }));
      return;
    }

    if (!item.actionMessageId) {
      openQueueThread(item);
      return;
    }

    if (item.recommendedAction === "retry_send") {
      await updateMailMessage(item.actionMessageId, { sendNow: true });
      return;
    }

    if (item.recommendedAction === "unsnooze") {
      await updateMailMessage(item.actionMessageId, { snoozedUntil: null, folder: "INBOX", isRead: false });
      return;
    }

    openQueueThread(item);
  }

  async function downloadMailArtifact(path: string, filename: string) {
    const token = getAuthToken();
    if (!token) return;

    try {
      const response = await fetch(`${apiBase}${path}`, {
        headers: {
          Authorization: `Bearer ${token}`
        }
      });

      if (!response.ok) {
        const body = await response.json().catch(() => ({}));
        throw new Error(body.message ?? "Unable to download mail export.");
      }

      const blob = await response.blob();
      const objectUrl = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = objectUrl;
      anchor.download = filename;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(objectUrl);
      setMessage(`Downloaded ${filename}.`);
    } catch (requestError) {
      setMessage(requestError instanceof Error ? requestError.message : "Unable to download mail export.");
    }
  }

  async function markThreadRead(threadId: string) {
    const token = getAuthToken();
    if (!token) return;

    try {
      await authorizedRequest(`/api/v1/mail/threads/${encodeURIComponent(threadId)}/mark-read`, token, {
        method: "POST"
      });
      setMessage("Thread marked as read.");
      await loadMail(accountId);
      if (selectedThreadId === threadId) {
        await loadThreadDetail(threadId);
      }
    } catch (requestError) {
      setMessage(requestError instanceof Error ? requestError.message : "Unable to mark thread as read.");
    }
  }

  async function markSelectedThreadRead() {
    if (!selectedThread) return;
    await markThreadRead(selectedThread.threadId);
  }

  async function createDeskTicketFromSelectedThread() {
    const token = getAuthToken();
    if (!token || !selectedThread) {
      setMessage("Choose a mail thread first.");
      return;
    }

    setMessage("Creating Desk ticket from mail thread...");

    try {
      const result = await authorizedRequest<MailThreadDeskTicketResult>(
        `/api/v1/mail/threads/${encodeURIComponent(selectedThread.threadId)}/create-desk-ticket`,
        token,
        {
          method: "POST",
          body: JSON.stringify({
            inbox: selectedThreadKnowledge?.knowledgeSignal.inferredCategory ?? undefined
          })
        }
      );
      setSelectedThreadDeskTicket(result.ticket);
      setMessage(`Created Desk ticket ${result.ticket.title}.`);
    } catch (requestError) {
      setMessage(
        requestError instanceof Error ? requestError.message : "Unable to create Desk ticket from mail thread."
      );
    }
  }

  async function downloadAccountExport(format: "txt" | "json") {
    if (!activeAccount) return;
    await downloadMailArtifact(
      `/api/v1/mail/accounts/${activeAccount.id}/export?format=${format}`,
      `${activeAccount.email.replace(/[^a-z0-9]+/gi, "-").toLowerCase() || "mail-account"}.${format}`
    );
  }

  async function downloadSuiteExport(format: "json" | "csv") {
    const token = getAuthToken();
    if (!token) return;

    try {
      const result = await authorizedRequest<MailSuiteExportResponse>(`/api/v1/mail/export?format=${format}`, token);
      const blob = new Blob([result.content], {
        type: result.format === "json" ? "application/json;charset=utf-8" : "text/csv;charset=utf-8"
      });
      const objectUrl = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = objectUrl;
      anchor.download = result.filename;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(objectUrl);
      setMessage(`Downloaded ${result.filename}.`);
    } catch (requestError) {
      setMessage(requestError instanceof Error ? requestError.message : "Unable to download suite export.");
    }
  }

  async function deleteActiveAccount() {
    const token = getAuthToken();
    if (!token || !activeAccount) return;

    setMessage("Deleting mailbox...");

    try {
      await authorizedRequest(`/api/v1/mail/accounts/${activeAccount.id}`, token, {
        method: "DELETE"
      });
      setAccountId("");
      setSelectedThread(null);
      setSelectedThreadId("");
      setSelectedThreadReport(null);
      setSelectedThreadKnowledge(null);
      setAccountReport(null);
      setMessage("Mailbox deleted.");
      await loadMail("");
    } catch (requestError) {
      setMessage(requestError instanceof Error ? requestError.message : "Unable to delete mailbox.");
    }
  }

  const visibleMessages = useMemo(
    () => (selectedThread ? selectedThread.items : selectedThreadId ? messages.filter((mail) => (mail as { threadId?: string }).threadId === selectedThreadId) : messages),
    [messages, selectedThread, selectedThreadId]
  );

  return (
    <SiteFrame>
      <section className="page-hero compact-hero">
        <div className="page-copy">
          <div className="eyebrow">StepUp Mail</div>
          <h1>Run a real workspace inbox with folders, unread state, starring, and fast account switching.</h1>
          <p>
            This foundation slice now supports account summaries, inbox filtering, drafts and sent views,
            workspace search, and message-state updates inside the tenant workspace.
          </p>
          <div className="hero-actions">
            <Link className="button button-primary" href="/workspace">
              Workspace
            </Link>
            <Link className="button button-secondary" href="/workspace/chat">
              Open StepUp Chat
            </Link>
            <button className="button button-secondary" type="button" onClick={() => void downloadSuiteExport("json")}>
              Export suite JSON
            </button>
            <button className="button button-secondary" type="button" onClick={() => void downloadSuiteExport("csv")}>
              Export suite CSV
            </button>
          </div>
        </div>
        <div className="page-visual page-image-card">
          <Image
            src="/assets/generated/Enterprise_mail_and_chat_dashboard_a58c529c81.jpeg"
            alt="StepUp Mail"
            width={960}
            height={720}
          />
        </div>
      </section>

      <section className="section workspace-grid">
        <article className="panel auth-card">
          <div className="eyebrow">Accounts</div>
          <h2>Connected inboxes</h2>
          <div className="workspace-list voice-stack-list">
            <button
              type="button"
              className={`workspace-list-item workspace-list-button${usingUnifiedInbox ? " is-active" : ""}`}
              onClick={() => {
                setAccountId("");
                void loadMail("");
              }}
            >
              <div>
                <strong>All accounts</strong>
                <p>Unified inbox across connected mailboxes</p>
                <p>{accounts.reduce((total, account) => total + account.messageCount, 0)} messages</p>
              </div>
              <span>{accounts.reduce((total, account) => total + account.unreadCount, 0)} unread</span>
            </button>
            {accounts.length ? accounts.map((account) => (
              <button
                key={account.id}
                type="button"
                className={`workspace-list-item workspace-list-button${activeAccount?.id === account.id ? " is-active" : ""}`}
                onClick={() => {
                  setAccountId(account.id);
                  void loadMail(account.id);
                }}
              >
                <div>
                  <strong>{account.name}</strong>
                  <p>{account.email}</p>
                  <p>{account.provider} | {account.messageCount} messages</p>
                </div>
                <span>{account.unreadCount} unread</span>
              </button>
            )) : <p className="muted">No accounts connected yet.</p>}
          </div>
          <form className="auth-form workspace-form" action={(fd) => void createAccount(fd)}>
            <label className="field"><span>Name</span><input name="name" placeholder="Founder Inbox" required /></label>
            <label className="field"><span>Email</span><input name="email" type="email" placeholder="hello@stepup-online.net" required /></label>
            <label className="field">
              <span>Provider</span>
              <select name="provider" defaultValue="gmail">
                <option value="gmail">Gmail</option>
                <option value="outlook">Outlook</option>
                <option value="custom">Custom</option>
              </select>
            </label>
            <label className="field"><span>SMTP username</span><input name="username" placeholder="user@stepup-online.xyz" /></label>
            <label className="field"><span>SMTP host</span><input name="smtpHost" placeholder="smtp.stepup-online.xyz" /></label>
            <label className="field"><span>SMTP port</span><input name="smtpPort" type="number" placeholder="587" /></label>
            <label className="field"><span>SMTP password</span><input name="passwordEnc" type="password" placeholder="App password or SMTP password" /></label>
            <label className="field"><span>Signature</span><textarea name="signatureText" rows={3} placeholder="Regards,\nStepUp Team" /></label>
            <button className="button button-secondary" type="submit">Connect account</button>
          </form>
        </article>

        <article className="panel auth-card">
          <div className="eyebrow">Compose</div>
          <h2>Draft or send</h2>
          <form className="auth-form workspace-form" action={(fd) => void composeMail(fd)}>
            <label className="field"><span>Subject</span><input name="subject" placeholder="Invoice follow-up" value={composeDraft.subject} onChange={(event) => setComposeDraft((current) => ({ ...current, subject: event.target.value }))} required /></label>
                <label className="field"><span>From</span><input name="fromEmail" type="email" placeholder={activeAccount?.email ?? "hello@stepup-online.net"} value={composeDraft.fromEmail} onChange={(event) => setComposeDraft((current) => ({ ...current, fromEmail: event.target.value }))} required /></label>
            <label className="field"><span>To</span><input name="toEmail" type="email" placeholder="client@company.com" value={composeDraft.toEmail} onChange={(event) => setComposeDraft((current) => ({ ...current, toEmail: event.target.value }))} required /></label>
            <label className="field"><span>CC</span><input name="ccEmail" type="email" placeholder="finance@company.com" value={composeDraft.ccEmail} onChange={(event) => setComposeDraft((current) => ({ ...current, ccEmail: event.target.value }))} /></label>
            <label className="field">
              <span>Template</span>
              <select name="templateId" value={composeDraft.templateId} onChange={(event) => applyTemplateToCompose(event.target.value)}>
                <option value="">No template</option>
                {templates.map((template) => (
                  <option key={template.id} value={template.id}>{template.name}</option>
                ))}
              </select>
            </label>
            <label className="field">
              <span>Folder</span>
              <select name="folder" value={composeDraft.folder} onChange={(event) => setComposeDraft((current) => ({ ...current, folder: event.target.value }))}>
                <option value="DRAFT">Draft</option>
                <option value="SENT">Sent</option>
                <option value="INBOX">Inbox</option>
              </select>
            </label>
            <label className="field"><span>Schedule for</span><input name="scheduledFor" type="datetime-local" value={composeDraft.scheduledFor} onChange={(event) => setComposeDraft((current) => ({ ...current, scheduledFor: event.target.value }))} /></label>
            <label className="field"><span>AI category</span><input name="aiCategory" placeholder="Sales" value={composeDraft.aiCategory} onChange={(event) => setComposeDraft((current) => ({ ...current, aiCategory: event.target.value }))} /></label>
            <label className="field"><span>Attachment name</span><input name="attachmentName" placeholder="invoice.pdf" value={composeDraft.attachmentName} onChange={(event) => setComposeDraft((current) => ({ ...current, attachmentName: event.target.value }))} /></label>
            <label className="field"><span>Attachment URL</span><input name="attachmentUrl" placeholder="https://..." value={composeDraft.attachmentUrl} onChange={(event) => setComposeDraft((current) => ({ ...current, attachmentUrl: event.target.value }))} /></label>
            <label className="field"><span>Attachment type</span><input name="attachmentContentType" placeholder="application/pdf" value={composeDraft.attachmentContentType} onChange={(event) => setComposeDraft((current) => ({ ...current, attachmentContentType: event.target.value }))} /></label>
            <label className="field"><span>Attachment size bytes</span><input name="attachmentSizeBytes" type="number" min="0" placeholder="1200" value={composeDraft.attachmentSizeBytes} onChange={(event) => setComposeDraft((current) => ({ ...current, attachmentSizeBytes: event.target.value }))} /></label>
            <label className="field"><span>Body</span><textarea name="bodyText" rows={5} placeholder="Write your email here." value={composeDraft.bodyText} onChange={(event) => setComposeDraft((current) => ({ ...current, bodyText: event.target.value }))} required /></label>
            {selectedTemplate ? <p className="muted">Template ready: {selectedTemplate.name}. The active mailbox signature will be appended on save/send.</p> : null}
            <button className="button button-primary" type="submit" disabled={!activeAccount}>Save message</button>
          </form>
          {message ? <p className="muted">{message}</p> : null}
        </article>

        <article className="panel auth-card workspace-wide">
          <div className="eyebrow">Inbox controls</div>
          <h2>{usingUnifiedInbox ? "Unified inbox" : activeAccount?.name ?? "Choose an inbox"}</h2>
          <div className="build-runtime-grid">
            <div className="workspace-list-item">
              <div>
                <strong>Total</strong>
                <p>{summary?.total ?? 0} messages</p>
              </div>
              <span>{summary?.inbox ?? 0} inbox</span>
            </div>
            <div className="workspace-list-item">
              <div>
                <strong>Unread</strong>
                <p>{summary?.unread ?? 0} pending review</p>
              </div>
              <span>{summary?.starred ?? 0} starred</span>
            </div>
            <div className="workspace-list-item">
              <div>
                <strong>Drafts / Sent</strong>
                <p>{summary?.drafts ?? 0} drafts</p>
              </div>
              <span>{summary?.sent ?? 0} sent</span>
            </div>
            <div className="workspace-list-item">
              <div>
                <strong>Scheduled</strong>
                <p>{summary?.scheduled ?? 0} queued sends</p>
              </div>
              <span>{threads.length} threads</span>
            </div>
            <div className="workspace-list-item">
              <div>
                <strong>Snoozed</strong>
                <p>{summary?.snoozed ?? 0} delayed follow-ups</p>
              </div>
              <span>{summary?.archive ?? 0} archived</span>
            </div>
          </div>

          {followUpQueue ? (
            <>
              <div className="workspace-metrics">
                <div><strong>Follow-up</strong><p>{followUpQueue.totals.items}</p></div>
                <div><strong>Critical</strong><p>{followUpQueue.totals.critical}</p></div>
                <div><strong>High</strong><p>{followUpQueue.totals.high}</p></div>
                <div><strong>Unread risk</strong><p>{followUpQueue.totals.unreadThreads}</p></div>
                <div><strong>Failures</strong><p>{followUpQueue.totals.failedThreads}</p></div>
              </div>
              <div className="workspace-list">
                {followUpQueue.items.length ? followUpQueue.items.map((item) => (
                  <div className="workspace-list-item" key={`${item.threadId}-${item.latestMessageId}`}>
                    <div>
                      <strong>{item.subject}</strong>
                      <p>{item.accountEmail} | {item.priority.toUpperCase()} priority</p>
                      <p>{item.participants.join(", ") || "No participants"}</p>
                      <p>
                        {item.messageCount} msgs | {item.unreadCount} unread | {item.failedCount} failed | {item.overdueSnoozes} snooze due
                      </p>
                      <p>{item.reasons.map(reasonLabel).join(", ")}</p>
                      {item.latestAt ? <p>Latest activity: {new Date(item.latestAt).toLocaleString()}</p> : null}
                    </div>
                    <div className="build-inline-actions">
                      <button className="button button-secondary" type="button" onClick={() => openQueueThread(item)}>
                        Open thread
                      </button>
                      <button className="button button-secondary" type="button" onClick={() => void actOnFollowUpItem(item)}>
                        {item.recommendedAction === "retry_send"
                          ? "Retry send"
                          : item.recommendedAction === "unsnooze"
                            ? "Unsnooze"
                            : item.recommendedAction === "reply"
                              ? "Prepare reply"
                              : "Review"}
                      </button>
                      {item.reasons.includes("stale_unread") ? (
                        <button className="button button-secondary" type="button" onClick={() => void markThreadRead(item.threadId)}>
                          Mark read
                        </button>
                      ) : null}
                    </div>
                  </div>
                )) : <p className="muted">No inbox follow-ups are waiting right now.</p>}
              </div>
            </>
          ) : null}

          {suiteReport ? (
            <>
              <div className="workspace-metrics">
                <div><strong>Mailboxes</strong><p>{suiteReport.totals.accounts}</p></div>
                <div><strong>Active</strong><p>{suiteReport.totals.activeAccounts}</p></div>
                <div><strong>Threads</strong><p>{suiteReport.totals.threads}</p></div>
                <div><strong>Templates</strong><p>{suiteReport.totals.templates}</p></div>
                <div><strong>Rules</strong><p>{suiteReport.totals.activeRules} active / {suiteReport.totals.rules}</p></div>
              </div>
              <div className="workspace-list">
                {Object.entries(suiteReport.providerMix).map(([provider, count]) => (
                  <div className="workspace-list-item" key={provider}>
                    <div>
                      <strong>{provider}</strong>
                      <p>Mailbox provider mix</p>
                    </div>
                    <span>{count}</span>
                  </div>
                ))}
              </div>
              <div className="workspace-list">
                {suiteReport.connectedAccounts.map((account) => (
                  <div className="workspace-list-item" key={account.id}>
                    <div>
                      <strong>{account.name}</strong>
                      <p>{account.email}</p>
                      <p>{account.provider}</p>
                    </div>
                    <span>{account.isActive ? "Active" : "Paused"}</span>
                  </div>
                ))}
              </div>
              {suiteReport.rules.length ? (
                <div className="workspace-list">
                  {suiteReport.rules.map((rule) => (
                    <div className="workspace-list-item" key={rule.id}>
                      <div>
                        <strong>{rule.name}</strong>
                        <p>{rule.accountId ? "Mailbox-scoped" : "Tenant-wide"} | order {rule.orderIndex}</p>
                        {rule.lastRunAt ? <p>Last run: {new Date(rule.lastRunAt).toLocaleString()}</p> : <p>Not run yet</p>}
                      </div>
                      <span>{rule.isActive ? "Active" : "Paused"}</span>
                    </div>
                  ))}
                </div>
              ) : null}
            </>
          ) : null}

          <div className="panel" style={{ marginTop: "1rem" }}>
            <div className="eyebrow">Inbox automation</div>
            <h3>Rules</h3>
            <p>Store foldering, categorization, star, read, and snooze logic directly on the mailbox.</p>
            <div className="hero-actions">
              <button className="button button-secondary" type="button" onClick={() => void runMailRules()} disabled={!accounts.length}>
                Run inbox rules
              </button>
              <button className="button button-secondary" type="button" onClick={() => setEditingRuleId("")}>
                New rule
              </button>
            </div>
            {latestRuleRun ? (
              <div className="workspace-list-item" style={{ marginTop: "1rem" }}>
                <div>
                  <strong>Latest automation sweep</strong>
                  <p>{latestRuleRun.updatedMessages} updated from {latestRuleRun.evaluatedMessages} messages across {latestRuleRun.evaluatedRules} rules.</p>
                </div>
              </div>
            ) : null}
            <form className="auth-form workspace-form" action={(fd) => void saveRule(fd)}>
              <input type="hidden" name="ruleId" value={editingRuleId} />
              <label className="field"><span>Rule name</span><input name="name" placeholder="Route vendor invoices" defaultValue={editingRule?.name ?? ""} required /></label>
              <label className="field"><span>From contains</span><input name="fromContains" placeholder="billing@" defaultValue={editingRule?.fromContains ?? ""} /></label>
              <label className="field"><span>Subject contains</span><input name="subjectContains" placeholder="invoice" defaultValue={editingRule?.subjectContains ?? ""} /></label>
              <label className="field"><span>Body contains</span><input name="bodyContains" placeholder="payment due" defaultValue={editingRule?.bodyContains ?? ""} /></label>
              <label className="field">
                <span>Has attachments</span>
                <select name="hasAttachments" defaultValue={editingRule?.hasAttachments === true ? "yes" : editingRule?.hasAttachments === false ? "no" : "any"}>
                  <option value="any">Any</option>
                  <option value="yes">Yes</option>
                  <option value="no">No</option>
                </select>
              </label>
              <label className="field"><span>Match AI category</span><input name="aiCategory" placeholder="Billing" defaultValue={editingRule?.aiCategory ?? ""} /></label>
              <label className="field"><span>Move to folder</span><input name="actionFolder" placeholder="BILLING" defaultValue={editingRule?.actionFolder ?? ""} /></label>
              <label className="field"><span>Set AI category</span><input name="actionAiCategory" placeholder="Billing" defaultValue={editingRule?.actionAiCategory ?? ""} /></label>
              <label className="field"><span>Snooze hours</span><input name="actionSnoozeHours" type="number" min="1" max="720" defaultValue={editingRule?.actionSnoozeHours ?? ""} /></label>
              <label className="field"><span>Order</span><input name="orderIndex" type="number" min="0" max="999" defaultValue={editingRule?.orderIndex ?? 0} /></label>
              <label className="checkbox-row"><input name="actionMarkRead" type="checkbox" defaultChecked={editingRule?.actionMarkRead ?? false} /><span>Mark read</span></label>
              <label className="checkbox-row"><input name="actionStar" type="checkbox" defaultChecked={editingRule?.actionStar ?? false} /><span>Star matched mail</span></label>
              <label className="checkbox-row"><input name="isActive" type="checkbox" defaultChecked={editingRule?.isActive ?? true} /><span>Rule active</span></label>
              <button className="button button-secondary" type="submit">{editingRuleId ? "Update rule" : "Save rule"}</button>
            </form>
            {rules.length ? (
              <div className="workspace-list voice-stack-list">
                {rules.map((rule) => (
                  <div
                    key={rule.id}
                    className={`workspace-list-item workspace-list-button${editingRuleId === rule.id ? " is-active" : ""}`}
                    onClick={() => setEditingRuleId(rule.id)}
                    onKeyDown={(event) => {
                      if (event.key === "Enter" || event.key === " ") {
                        event.preventDefault();
                        setEditingRuleId(rule.id);
                      }
                    }}
                    role="button"
                    tabIndex={0}
                  >
                    <div>
                      <strong>{rule.name}</strong>
                      <p>
                        {rule.accountId ? "Mailbox-scoped" : "Tenant-wide"} | order {rule.orderIndex} | {rule.isActive ? "active" : "paused"}
                      </p>
                      <p>
                        {rule.fromContains ? `from:${rule.fromContains} ` : ""}
                        {rule.subjectContains ? `subject:${rule.subjectContains} ` : ""}
                        {rule.bodyContains ? `body:${rule.bodyContains} ` : ""}
                      </p>
                    </div>
                    <div className="build-inline-actions">
                      <button className="button button-secondary" type="button" onClick={(event) => { event.stopPropagation(); setEditingRuleId(rule.id); }}>
                        Edit
                      </button>
                      <button className="button button-secondary" type="button" onClick={(event) => { event.stopPropagation(); void deleteRule(rule.id); }}>
                        Delete
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            ) : <p className="muted">No inbox rules saved yet.</p>}
          </div>

          {activeAccount ? (
            <form className="auth-form workspace-form" action={(fd) => void saveAccountSettings(fd)}>
              <label className="field"><span>Mailbox name</span><input name="name" defaultValue={activeAccount.name} /></label>
              <label className="field"><span>Provider</span><input name="provider" defaultValue={activeAccount.provider} /></label>
              <label className="field"><span>SMTP username</span><input name="username" defaultValue={activeAccount.username ?? ""} /></label>
              <label className="field"><span>SMTP host</span><input name="smtpHost" defaultValue={activeAccount.smtpHost ?? ""} /></label>
              <label className="field"><span>SMTP port</span><input name="smtpPort" type="number" defaultValue={activeAccount.smtpPort ?? ""} /></label>
              <label className="field"><span>SMTP password</span><input name="passwordEnc" type="password" placeholder="Set or replace SMTP password" /></label>
              <label className="field"><span>Signature</span><textarea name="signatureText" rows={3} defaultValue={activeAccount.signatureText ?? ""} /></label>
              <label className="checkbox-row"><input name="isActive" type="checkbox" defaultChecked={activeAccount.isActive ?? true} /><span>Mailbox active</span></label>
              <div className="hero-actions">
                <button className="button button-secondary" type="submit">Save mailbox settings</button>
                <button className="button button-secondary" type="button" onClick={() => void syncActiveMailbox()}>Sync mailbox</button>
                <button className="button button-secondary" type="button" onClick={() => void dispatchDueMailboxMail()}>Dispatch due sends</button>
              </div>
            </form>
          ) : null}
          {accountReadiness ? (
            <div className="panel" style={{ marginTop: "1rem" }}>
              <div className="eyebrow">Mailbox readiness</div>
              <h3>{accountReadiness.isReady ? "Mailbox ready" : "Mailbox needs attention"}</h3>
              <p>
                Recommended action: <strong>{accountReadiness.recommendedAction}</strong>
              </p>
              <div className="workspace-metrics">
                <div><strong>Unread</strong><p>{accountReadiness.account.unreadCount}</p></div>
                <div><strong>Scheduled</strong><p>{accountReadiness.account.scheduledCount}</p></div>
                <div><strong>Failed</strong><p>{accountReadiness.account.failedCount}</p></div>
                <div><strong>Days since sync</strong><p>{accountReadiness.account.daysSinceSync ?? 0}</p></div>
              </div>
              {accountReadiness.blockers.map((item) => (
                <div className="stack-item" key={`acct-block-${item}`}>
                  <strong>Blocker</strong>
                  <p>{item}</p>
                </div>
              ))}
              {accountReadiness.warnings.map((item) => (
                <div className="stack-item" key={`acct-warn-${item}`}>
                  <strong>Warning</strong>
                  <p>{item}</p>
                </div>
              ))}
            </div>
          ) : null}
          {accountReport ? (
            <>
              <div className="workspace-metrics">
                <div><strong>Mailbox msgs</strong><p>{accountReport.totals.messages}</p></div>
                <div><strong>Unread</strong><p>{accountReport.totals.unread}</p></div>
                <div><strong>Starred</strong><p>{accountReport.totals.starred}</p></div>
                <div><strong>Scheduled</strong><p>{accountReport.totals.scheduled}</p></div>
              </div>
              <div className="workspace-list">
                {Object.entries(accountReport.folderMix).map(([folderName, count]) => (
                  <div className="workspace-list-item" key={folderName}>
                    <div>
                      <strong>{folderName}</strong>
                      <p>Mailbox folder mix</p>
                    </div>
                    <span>{count}</span>
                  </div>
                ))}
              </div>
              <div className="hero-actions">
                <button className="button button-secondary" type="button" onClick={() => void downloadAccountExport("txt")}>Export mailbox TXT</button>
                <button className="button button-secondary" type="button" onClick={() => void downloadAccountExport("json")}>Export mailbox JSON</button>
                <button className="button button-secondary" type="button" onClick={() => void deleteActiveAccount()}>Delete mailbox</button>
              </div>
            </>
          ) : null}

          <form className="auth-form workspace-form" action={(fd) => void saveTemplate(fd)}>
            <input type="hidden" name="templateId" value={editingTemplateId} />
            <label className="field"><span>Template name</span><input name="name" placeholder="Collections follow-up" defaultValue={editingTemplate?.name ?? ""} required /></label>
            <label className="field"><span>Category</span><input name="category" placeholder="COLLECTIONS" defaultValue={editingTemplate?.category ?? ""} /></label>
            <label className="field"><span>Subject</span><input name="subject" placeholder="Friendly reminder" defaultValue={editingTemplate?.subject ?? ""} required /></label>
            <label className="field"><span>Body</span><textarea name="bodyText" rows={3} placeholder="Reusable email body" defaultValue={editingTemplate?.bodyText ?? ""} required /></label>
            <button className="button button-secondary" type="submit">{editingTemplateId ? "Update template" : "Save template"}</button>
          </form>

          {templates.length ? (
            <div className="workspace-list voice-stack-list">
              {templates.map((template) => (
                <div
                  key={template.id}
                  className={`workspace-list-item workspace-list-button${editingTemplateId === template.id ? " is-active" : ""}`}
                  onClick={() => setEditingTemplateId(template.id)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter" || event.key === " ") {
                      event.preventDefault();
                      setEditingTemplateId(template.id);
                    }
                  }}
                  role="button"
                  tabIndex={0}
                >
                  <div>
                    <strong>{template.name}</strong>
                    <p>{template.category}</p>
                    <p>{template.subject}</p>
                  </div>
                  <div className="build-inline-actions">
                    <button className="button button-secondary" type="button" onClick={(event) => { event.stopPropagation(); applyTemplateToCompose(template.id); }}>
                      Use in compose
                    </button>
                    <button className="button button-secondary" type="button" onClick={(event) => { event.stopPropagation(); void duplicateTemplate(template.id); }}>
                      Duplicate
                    </button>
                    <button className="button button-secondary" type="button" onClick={(event) => { event.stopPropagation(); void deleteTemplate(template.id); }}>
                      Delete
                    </button>
                  </div>
                </div>
              ))}
            </div>
          ) : null}

          <div className="build-chip-grid">
            {folders.map((item) => (
              <button
                key={item}
                type="button"
                className={`build-check-chip${folder === item ? " is-active" : ""}`}
                onClick={() => setFolder(item)}
              >
                {item}
              </button>
            ))}
          </div>

          <form
            className="auth-form workspace-form"
            action={(fd) => {
              setQuery(String(fd.get("q") ?? ""));
              setMessagePage(1);
              setThreadPage(1);
              void loadMail(activeAccount?.id);
            }}
          >
            <label className="field"><span>Search</span><input name="q" defaultValue={query} placeholder="Search subject, sender, or content" /></label>
            <label className="field checkbox-row"><input type="checkbox" checked={onlyUnread} onChange={() => setOnlyUnread((value) => !value)} /><span>Unread only</span></label>
            <label className="field checkbox-row"><input type="checkbox" checked={onlyStarred} onChange={() => setOnlyStarred((value) => !value)} /><span>Starred only</span></label>
            <button className="button button-secondary" type="submit">Refresh inbox</button>
          </form>

          <div className="workspace-list voice-stack-list">
            {threads.length ? (
              threads.map((thread) => (
                <div
                  key={thread.threadId}
                  className={`workspace-list-item workspace-list-button${selectedThreadId === thread.threadId ? " is-active" : ""}`}
                  onClick={() => setSelectedThreadId((current) => current === thread.threadId ? "" : thread.threadId)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter" || event.key === " ") {
                      event.preventDefault();
                      setSelectedThreadId((current) => current === thread.threadId ? "" : thread.threadId);
                    }
                  }}
                  role="button"
                  tabIndex={0}
                >
                  <div>
                    <strong>{thread.subject}</strong>
                    <p>{thread.participants.join(", ") || "No participants"}</p>
                  </div>
                  <div className="build-inline-actions">
                    <span>{thread.unreadCount} unread / {thread.messageCount}</span>
                    <button
                      className="button button-secondary"
                      type="button"
                      onClick={(event) => {
                        event.stopPropagation();
                        void downloadMailArtifact(
                          `/api/v1/mail/threads/${encodeURIComponent(thread.threadId)}/export?format=txt`,
                          `${thread.subject.replace(/[^a-z0-9]+/gi, "-").toLowerCase() || "thread"}.txt`
                        );
                      }}
                    >
                      Export
                    </button>
                    <button className="button button-secondary" type="button" onClick={(event) => { event.stopPropagation(); useThreadForReply(thread); }}>
                      Use for reply
                    </button>
                  </div>
                </div>
              ))
            ) : null}
            <div className="hero-actions">
              <button className="button button-secondary" type="button" disabled={threadPage <= 1} onClick={() => setThreadPage((current) => Math.max(1, current - 1))}>
                Previous threads
              </button>
              <button className="button button-secondary" type="button" disabled={!threadHasNextPage} onClick={() => setThreadPage((current) => current + 1)}>
                Next threads
              </button>
            </div>
            {selectedThread ? (
              <div className="workspace-list-item">
                <div>
                  <strong>Selected thread</strong>
                  <p>{selectedThread.subject}</p>
                  <p>{selectedThread.participants.join(", ") || "No participants"}</p>
                  <p>
                    {selectedThread.messageCount} messages | {selectedThread.unreadCount} unread | {selectedThread.attachmentCount} attachments
                  </p>
                  {selectedThread.firstMessageAt ? <p>Started: {new Date(selectedThread.firstMessageAt).toLocaleString()}</p> : null}
                  {selectedThread.latestAt ? <p>Latest: {new Date(selectedThread.latestAt).toLocaleString()}</p> : null}
                  {selectedThreadReport ? (
                    <p>
                      Report: {selectedThreadReport.totals.messages} msgs | {selectedThreadReport.totals.unread} unread | {selectedThreadReport.totals.scheduled} scheduled
                    </p>
                  ) : null}
                </div>
                <div className="build-inline-actions">
                  <button className="button button-secondary" type="button" onClick={() => void markSelectedThreadRead()}>
                    Mark thread read
                  </button>
                  <button className="button button-primary" type="button" onClick={() => void createDeskTicketFromSelectedThread()}>
                    Create Desk ticket
                  </button>
                  <button
                    className="button button-secondary"
                    type="button"
                    onClick={() =>
                      void downloadMailArtifact(
                        `/api/v1/mail/threads/${encodeURIComponent(selectedThread.threadId)}/export?format=txt`,
                        `${selectedThread.subject.replace(/[^a-z0-9]+/gi, "-").toLowerCase() || "thread"}.txt`
                      )
                    }
                  >
                    Download TXT
                  </button>
                  <button
                    className="button button-secondary"
                    type="button"
                    onClick={() =>
                      void downloadMailArtifact(
                        `/api/v1/mail/threads/${encodeURIComponent(selectedThread.threadId)}/export?format=json`,
                        `${selectedThread.subject.replace(/[^a-z0-9]+/gi, "-").toLowerCase() || "thread"}.json`
                      )
                    }
                  >
                    Download JSON
                  </button>
                </div>
              </div>
            ) : null}
            {selectedThreadDeskTicket ? (
              <div className="workspace-list-item">
                <div>
                  <strong>Desk escalation</strong>
                  <p>{selectedThreadDeskTicket.title}</p>
                  <p>{selectedThreadDeskTicket.inbox} | {selectedThreadDeskTicket.priority} | {selectedThreadDeskTicket.status}</p>
                </div>
                <div className="build-inline-actions">
                  <Link className="button button-secondary" href="/workspace/desk">
                    Open Desk
                  </Link>
                </div>
              </div>
            ) : null}
            {selectedThreadReport ? (
              <div className="workspace-list">
                {Object.entries(selectedThreadReport.folderMix).map(([folderName, count]) => (
                  <div className="workspace-list-item" key={folderName}>
                    <div>
                      <strong>{folderName}</strong>
                      <p>Thread folder mix</p>
                    </div>
                    <span>{count}</span>
                  </div>
                ))}
              </div>
            ) : null}
            {selectedThreadKnowledge ? (
              <div className="panel" style={{ marginTop: "1rem" }}>
                <div className="eyebrow">Knowledge assist</div>
                <h3>Suggested help articles</h3>
                <p>
                  Category: <strong>{selectedThreadKnowledge.knowledgeSignal.inferredCategory}</strong>
                  {" | "}
                  Suggested article title: <strong>{selectedThreadKnowledge.knowledgeSignal.suggestedTitle}</strong>
                </p>
                {selectedThreadKnowledge.knowledgeSignal.shouldDraftArticle ? (
                  <div className="stack-item">
                    <strong>No strong article match yet</strong>
                    <p>This thread likely needs a new or updated knowledge article. Use the suggested title in Knowledge Base.</p>
                  </div>
                ) : null}
                {selectedThreadKnowledge.knowledgeSignal.query ? (
                  <p className="muted">Search basis: {selectedThreadKnowledge.knowledgeSignal.query}</p>
                ) : null}
                {selectedThreadKnowledge.knowledgeSignal.bodySample ? (
                  <p className="muted">Recent issue context: {selectedThreadKnowledge.knowledgeSignal.bodySample}</p>
                ) : null}
                <div className="hero-actions">
                  <Link className="button button-secondary" href="/workspace/knowledge-base">Open Knowledge Base</Link>
                </div>
                <div className="workspace-list">
                  {selectedThreadKnowledge.items.length ? selectedThreadKnowledge.items.map((item) => (
                    <div className="workspace-list-item" key={item.articleId}>
                      <div>
                        <strong>{item.title}</strong>
                        <p>{item.category} | {item.status} | {item.visibility}</p>
                        <p>Score: {item.score} | Helpful: {item.helpfulCount}</p>
                        <p>{item.reasons.join(", ")}</p>
                        <p>Updated: {new Date(item.updatedAt).toLocaleString()}</p>
                      </div>
                      <span>{item.slug}</span>
                    </div>
                  )) : (
                    <p className="muted">No candidate articles found for this thread yet.</p>
                  )}
                </div>
              </div>
            ) : null}
            {selectedThreadReplyAssist ? (
              <div className="panel" style={{ marginTop: "1rem" }}>
                <div className="eyebrow">Reply assist</div>
                <h3>Suggested response</h3>
                {selectedThreadReplyAssist.assist.summary ? <p className="muted">Thread summary: {selectedThreadReplyAssist.assist.summary}</p> : null}
                <div className="stack-item">
                  <strong>{selectedThreadReplyAssist.assist.subject}</strong>
                  <p style={{ whiteSpace: "pre-wrap" }}>{selectedThreadReplyAssist.assist.suggestedBody}</p>
                </div>
                {selectedThreadReplyAssist.assist.references.length ? (
                  <div className="workspace-list">
                    {selectedThreadReplyAssist.assist.references.map((reference) => (
                      <div className="workspace-list-item" key={`${reference.slug ?? reference.title}-${reference.score}`}>
                        <div>
                          <strong>{reference.title}</strong>
                          <p>{reference.category ?? "General"} | score {reference.score}</p>
                        </div>
                        <span>{reference.slug ?? "n/a"}</span>
                      </div>
                    ))}
                  </div>
                ) : null}
                <div className="hero-actions">
                  <button className="button button-secondary" type="button" onClick={applyReplyAssistToCompose}>
                    Use in compose
                  </button>
                </div>
              </div>
            ) : null}
            {selectedMessageReadiness ? (
              <div className="panel" style={{ marginTop: "1rem" }}>
                <div className="eyebrow">Message readiness</div>
                <h3>{selectedMessageReadiness.isReady ? "Message ready" : "Message blocked"}</h3>
                <p>
                  Recommended action: <strong>{selectedMessageReadiness.recommendedAction}</strong>
                </p>
                <div className="workspace-metrics">
                  <div><strong>Recipients</strong><p>{selectedMessageReadiness.message.recipientCount}</p></div>
                  <div><strong>Attachments</strong><p>{selectedMessageReadiness.message.attachmentCount}</p></div>
                  <div><strong>Body length</strong><p>{selectedMessageReadiness.message.bodyLength}</p></div>
                  <div><strong>Send status</strong><p>{selectedMessageReadiness.message.sendStatus ?? "n/a"}</p></div>
                </div>
                {selectedMessageReadiness.blockers.map((item) => (
                  <div className="stack-item" key={`msg-block-${item}`}>
                    <strong>Blocker</strong>
                    <p>{item}</p>
                  </div>
                ))}
                {selectedMessageReadiness.warnings.map((item) => (
                  <div className="stack-item" key={`msg-warn-${item}`}>
                    <strong>Warning</strong>
                    <p>{item}</p>
                  </div>
                ))}
              </div>
            ) : null}
            {visibleMessages.length ? visibleMessages.map((mail) => (
              <div key={mail.id} className="workspace-list-item">
                <div>
                  <strong>{mail.subject}</strong>
                  <p>{mail.fromEmail} | {mail.aiCategory ?? "General"} | {mail.folder}</p>
                  {mail.sendStatus ? <p>Delivery: {mail.sendStatus}</p> : null}
                  <p>{mail.bodyText ?? "No body text."}</p>
                  {mail.scheduledFor ? <p>Scheduled: {new Date(mail.scheduledFor).toLocaleString()}</p> : null}
                  {mail.queuedAt ? <p>Queued: {new Date(mail.queuedAt).toLocaleString()}</p> : null}
                  {mail.sentAt ? <p>Sent: {new Date(mail.sentAt).toLocaleString()}</p> : null}
                  {mail.failedAt ? <p>Failed: {new Date(mail.failedAt).toLocaleString()}</p> : null}
                  {mail.deliveryError ? <p>Delivery error: {mail.deliveryError}</p> : null}
                  {mail.snoozedUntil ? <p>Snoozed until: {new Date(mail.snoozedUntil).toLocaleString()}</p> : null}
                </div>
                <div className="build-inline-actions">
                  <button
                    className="button button-secondary"
                    type="button"
                    onClick={() => setSelectedMessageId((current) => current === mail.id ? "" : mail.id)}
                  >
                    {selectedMessageId === mail.id ? "Hide readiness" : "Inspect readiness"}
                  </button>
                  <button
                    className="button button-secondary"
                    type="button"
                    onClick={() => void updateMailMessage(mail.id, { isRead: !mail.isRead })}
                  >
                    {mail.isRead ? "Mark unread" : "Mark read"}
                  </button>
                  <button
                    className="button button-secondary"
                    type="button"
                    onClick={() => void updateMailMessage(mail.id, { isStarred: !mail.isStarred })}
                  >
                    {mail.isStarred ? "Unstar" : "Star"}
                  </button>
                  <button
                    className="button button-secondary"
                    type="button"
                    onClick={() => void updateMailMessage(mail.id, { folder: mail.folder === "ARCHIVE" ? "INBOX" : "ARCHIVE", isRead: true })}
                  >
                    {mail.folder === "ARCHIVE" ? "Restore" : "Archive"}
                  </button>
                  <button
                    className="button button-secondary"
                    type="button"
                    onClick={() =>
                      void updateMailMessage(mail.id, {
                        snoozedUntil: mail.snoozedUntil ? null : new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
                        isRead: true
                      })
                    }
                  >
                    {mail.snoozedUntil ? "Unsnooze" : "Snooze 1 day"}
                  </button>
                  <button
                    className="button button-secondary"
                    type="button"
                    disabled={mail.folder === "SENT"}
                    onClick={() => void updateMailMessage(mail.id, { sendNow: true })}
                  >
                    Send now
                  </button>
                  <button
                    className="button button-secondary"
                    type="button"
                    onClick={() =>
                      void downloadMailArtifact(
                        `/api/v1/mail/messages/${mail.id}/export?format=txt`,
                        `${mail.subject.replace(/[^a-z0-9]+/gi, "-").toLowerCase() || "message"}.txt`
                      )
                    }
                  >
                    Export
                  </button>
                  <span>{new Date(mail.receivedAt).toLocaleString()}</span>
                </div>
              </div>
            )) : <p className="muted">No messages for this view yet.</p>}
          </div>
          <div className="hero-actions">
            <button className="button button-secondary" type="button" disabled={messagePage <= 1} onClick={() => setMessagePage((current) => Math.max(1, current - 1))}>
              Previous messages
            </button>
            <button className="button button-secondary" type="button" disabled={!messageHasNextPage} onClick={() => setMessagePage((current) => current + 1)}>
              Next messages
            </button>
          </div>
          {error ? <p className="form-error">{error}</p> : null}
        </article>
      </section>
    </SiteFrame>
  );
}
