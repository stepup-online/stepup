import { prisma } from "../../lib/prisma";
import {
  createHash,
  randomInt,
  randomUUID,
  timingSafeEqual,
} from "node:crypto";
import { env } from "../../config/env";
import { atmaIngestService } from "../atma/atma-ingest.service";
import {
  enqueueRequiredJob,
  isQueueEnabled,
  queueNames,
} from "../../lib/queue";
import { getSignedDownloadUrl, storeStorageObject } from "../../lib/storage";
import type { RequestSession } from "../../types/fastify";
import type {
  CreateReportDefinitionInput,
  DeliverReportRunInput,
  ListReportRunsQueryInput,
  RunReportInput,
  ShareReportRunInput,
  UpdateReportDefinitionInput,
} from "./reports.schema";
import { generateReportArtifact } from "./report-generation";
import { sendTransactionalEmailNow } from "../mail/mail.transport";

const db = prisma as any;
const DEFAULT_REPORT_TIMEZONE = "Asia/Calcutta";
const REPORT_SHARE_MAX_VERIFICATION_ATTEMPTS = 5;
const WEEKDAY_LABELS = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
] as const;
type ReportScheduleCadence = "MANUAL" | "DAILY" | "WEEKLY" | "MONTHLY";
type NormalizedReportSchedule = {
  enabled: boolean;
  cadence: ReportScheduleCadence;
  dayOfWeek: number | null;
  dayOfMonth: number | null;
  hour: number;
  minute: number;
  timezone: string;
  label: string;
  usesLegacyFallback: boolean;
};

type ScheduleWindowStatus = "ACTIVE" | "BEFORE_START" | "ENDED" | "MANUAL";
type ReportApprovalStatus = "NOT_REQUIRED" | "PENDING" | "APPROVED";
type ReportApprovalAction = "DELIVERY" | "SHARE";
type NormalizedReportGovernance = {
  approvalRequiredForDelivery: boolean;
  approvalRequiredForPublicShare: boolean;
  approvalEscalationEmails: string[];
  publicShareRequireRecipientMatch: boolean;
  publicShareAllowedViewerEmails: string[];
};

function normalizeDateOnly(
  value: Date | string | null | undefined,
  mode: "start" | "end",
) {
  if (!value) {
    return null;
  }

  const parsed =
    value instanceof Date ? new Date(value) : new Date(String(value));
  if (Number.isNaN(parsed.getTime())) {
    return null;
  }

  if (mode === "start") {
    parsed.setHours(0, 0, 0, 0);
  } else {
    parsed.setHours(23, 59, 59, 999);
  }

  return parsed;
}

function formatScheduleBoundary(value: Date | null) {
  return value ? value.toISOString().slice(0, 10) : null;
}

function getRecipientDomain(email: string | null | undefined) {
  const normalized = String(email ?? "")
    .trim()
    .toLowerCase();
  const atIndex = normalized.lastIndexOf("@");
  if (atIndex <= 0 || atIndex === normalized.length - 1) {
    return null;
  }

  return normalized.slice(atIndex + 1);
}

function normalizeRecipientDomains(domains: Array<string | null | undefined>) {
  return Array.from(
    new Set(
      domains
        .map((domain) =>
          String(domain ?? "")
            .trim()
            .toLowerCase()
            .replace(/^@+/, ""),
        )
        .filter((domain) => Boolean(domain)),
    ),
  );
}

export function assertRecipientDomainsAllowed(
  recipients: Array<string | null | undefined>,
  allowlist: Array<string | null | undefined>,
) {
  const normalizedRecipients = normalizeRecipientEmails(recipients);
  const normalizedAllowlist = normalizeRecipientDomains(allowlist);

  if (!normalizedRecipients.length || !normalizedAllowlist.length) {
    return {
      allowed: normalizedRecipients,
      allowlist: normalizedAllowlist,
    };
  }

  const invalidRecipients = normalizedRecipients.filter((recipient) => {
    const domain = getRecipientDomain(recipient);
    return !domain || !normalizedAllowlist.includes(domain);
  });

  if (invalidRecipients.length) {
    throw new Error(
      `Recipient domain policy blocked ${invalidRecipients.join(", ")}. Allowed domains: ${normalizedAllowlist.join(", ")}.`,
    );
  }

  return {
    allowed: normalizedRecipients,
    allowlist: normalizedAllowlist,
  };
}

function summarizeScheduleWindow(
  input: {
    scheduleEnabled?: boolean | null;
    scheduleStartDate?: Date | string | null;
    scheduleEndDate?: Date | string | null;
  },
  now: Date,
) {
  if (!input.scheduleEnabled) {
    return {
      status: "MANUAL" as const,
      startDate: normalizeDateOnly(input.scheduleStartDate, "start"),
      endDate: normalizeDateOnly(input.scheduleEndDate, "end"),
    };
  }

  const startDate = normalizeDateOnly(input.scheduleStartDate, "start");
  const endDate = normalizeDateOnly(input.scheduleEndDate, "end");

  if (startDate && now.getTime() < startDate.getTime()) {
    return {
      status: "BEFORE_START" as const,
      startDate,
      endDate,
    };
  }

  if (endDate && now.getTime() > endDate.getTime()) {
    return {
      status: "ENDED" as const,
      startDate,
      endDate,
    };
  }

  return {
    status: "ACTIVE" as const,
    startDate,
    endDate,
  };
}

function buildScheduleLabel(schedule: {
  enabled: boolean;
  cadence: ReportScheduleCadence;
  dayOfWeek?: number | null;
  dayOfMonth?: number | null;
  hour?: number | null;
  minute?: number | null;
}) {
  if (!schedule.enabled || schedule.cadence === "MANUAL") {
    return "Manual";
  }

  const hour = Math.max(0, Math.min(23, schedule.hour ?? 9));
  const minute = Math.max(0, Math.min(59, schedule.minute ?? 0));
  const time = `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`;

  if (schedule.cadence === "DAILY") {
    return `Daily ${time}`;
  }

  if (schedule.cadence === "WEEKLY") {
    const weekday =
      WEEKDAY_LABELS[Math.max(0, Math.min(6, schedule.dayOfWeek ?? 1))] ??
      "Monday";
    return `Every ${weekday} ${time}`;
  }

  if (schedule.cadence === "MONTHLY") {
    const dayOfMonth = Math.max(1, Math.min(31, schedule.dayOfMonth ?? 1));
    return dayOfMonth === 31
      ? `Monthly month-end ${time}`
      : `Monthly day ${dayOfMonth} ${time}`;
  }

  return "Manual";
}

function inferLegacyScheduleConfig(
  schedule: string | null | undefined,
): NormalizedReportSchedule {
  const value = String(schedule ?? "").trim();
  const lower = value.toLowerCase();
  const timeMatch = lower.match(/(\d{1,2})(?::(\d{2}))?\s*(am|pm)?/);
  let hour = 9;
  let minute = 0;

  if (timeMatch) {
    hour = Number(timeMatch[1] ?? 9);
    minute = Number(timeMatch[2] ?? 0);
    const meridiem = timeMatch[3];
    if (meridiem === "pm" && hour < 12) {
      hour += 12;
    }
    if (meridiem === "am" && hour === 12) {
      hour = 0;
    }
  }

  if (!value) {
    return {
      enabled: false,
      cadence: "MANUAL",
      dayOfWeek: null,
      dayOfMonth: null,
      hour,
      minute,
      timezone: DEFAULT_REPORT_TIMEZONE,
      label: "Manual",
      usesLegacyFallback: true,
    };
  }

  if (lower.includes("month")) {
    return {
      enabled: true,
      cadence: "MONTHLY",
      dayOfWeek: null,
      dayOfMonth: 31,
      hour,
      minute,
      timezone: DEFAULT_REPORT_TIMEZONE,
      label: value,
      usesLegacyFallback: true,
    };
  }

  const weekdayIndex = WEEKDAY_LABELS.findIndex((weekday) =>
    lower.includes(weekday.toLowerCase()),
  );
  if (weekdayIndex >= 0 || lower.includes("week")) {
    return {
      enabled: true,
      cadence: "WEEKLY",
      dayOfWeek: weekdayIndex >= 0 ? weekdayIndex : 1,
      dayOfMonth: null,
      hour,
      minute,
      timezone: DEFAULT_REPORT_TIMEZONE,
      label: value,
      usesLegacyFallback: true,
    };
  }

  if (lower.includes("day") || lower.includes("daily")) {
    return {
      enabled: true,
      cadence: "DAILY",
      dayOfWeek: null,
      dayOfMonth: null,
      hour,
      minute,
      timezone: DEFAULT_REPORT_TIMEZONE,
      label: value,
      usesLegacyFallback: true,
    };
  }

  return {
    enabled: true,
    cadence: "DAILY",
    dayOfWeek: null,
    dayOfMonth: null,
    hour,
    minute,
    timezone: DEFAULT_REPORT_TIMEZONE,
    label: value,
    usesLegacyFallback: true,
  };
}

function normalizeReportSchedule(source: {
  schedule?: string | null;
  scheduleEnabled?: boolean | null;
  scheduleCadence?: string | null;
  scheduleDayOfWeek?: number | null;
  scheduleDayOfMonth?: number | null;
  scheduleHour?: number | null;
  scheduleMinute?: number | null;
  scheduleTimezone?: string | null;
}): NormalizedReportSchedule {
  const hasStructuredFields =
    source.scheduleEnabled != null ||
    source.scheduleCadence != null ||
    source.scheduleDayOfWeek != null ||
    source.scheduleDayOfMonth != null ||
    source.scheduleHour != null ||
    source.scheduleMinute != null ||
    source.scheduleTimezone != null;

  if (!hasStructuredFields) {
    return inferLegacyScheduleConfig(source.schedule);
  }

  const cadence = (source.scheduleCadence ?? "MANUAL") as ReportScheduleCadence;
  const enabled = Boolean(source.scheduleEnabled) && cadence !== "MANUAL";
  const normalized: NormalizedReportSchedule = {
    enabled,
    cadence: enabled ? cadence : "MANUAL",
    dayOfWeek:
      cadence === "WEEKLY"
        ? Math.max(0, Math.min(6, source.scheduleDayOfWeek ?? 1))
        : null,
    dayOfMonth:
      cadence === "MONTHLY"
        ? Math.max(1, Math.min(31, source.scheduleDayOfMonth ?? 1))
        : null,
    hour: Math.max(0, Math.min(23, source.scheduleHour ?? 9)),
    minute: Math.max(0, Math.min(59, source.scheduleMinute ?? 0)),
    timezone:
      String(source.scheduleTimezone ?? DEFAULT_REPORT_TIMEZONE).trim() ||
      DEFAULT_REPORT_TIMEZONE,
    label: "",
    usesLegacyFallback: false,
  };
  normalized.label = buildScheduleLabel(normalized);
  return normalized;
}

const reportTemplates = [
  {
    id: "finance-cash-position",
    name: "Cash Position Snapshot",
    category: "FINANCE",
    format: "PDF",
    schedule: "Every Monday 09:00",
    scheduleEnabled: true,
    scheduleCadence: "WEEKLY",
    scheduleDayOfWeek: 1,
    scheduleHour: 9,
    scheduleMinute: 0,
    scheduleTimezone: DEFAULT_REPORT_TIMEZONE,
    recipients: ["finance@company.com"],
    definition: {
      source: "books",
      metricSet: "cash-position",
      filters: ["asset-accounts", "bank-balances", "receivables"],
      sections: ["summary", "bank-balances", "open-receivables"],
    },
  },
  {
    id: "finance-payroll-control",
    name: "Payroll Control Review",
    category: "PAYROLL",
    format: "XLSX",
    schedule: "Every month end",
    scheduleEnabled: true,
    scheduleCadence: "MONTHLY",
    scheduleDayOfMonth: 31,
    scheduleHour: 18,
    scheduleMinute: 0,
    scheduleTimezone: DEFAULT_REPORT_TIMEZONE,
    recipients: ["payroll@company.com"],
    definition: {
      source: "payroll",
      metricSet: "payroll-control",
      filters: ["processed", "paid", "pending"],
      sections: ["summary", "runs", "exceptions"],
    },
  },
  {
    id: "compliance-gst-review",
    name: "GST Liability Review",
    category: "COMPLIANCE",
    format: "PDF",
    schedule: "Monthly filing prep",
    scheduleEnabled: true,
    scheduleCadence: "MONTHLY",
    scheduleDayOfMonth: 28,
    scheduleHour: 10,
    scheduleMinute: 0,
    scheduleTimezone: DEFAULT_REPORT_TIMEZONE,
    recipients: ["tax@company.com"],
    definition: {
      source: "gst",
      metricSet: "gstr-review",
      filters: ["draft-returns", "net-liability", "outward-vs-inward"],
      sections: ["summary", "returns", "liability"],
    },
  },
  {
    id: "ops-exec-health",
    name: "Operations Executive Summary",
    category: "OPERATIONS",
    format: "PDF",
    schedule: "Every Friday 17:00",
    scheduleEnabled: true,
    scheduleCadence: "WEEKLY",
    scheduleDayOfWeek: 5,
    scheduleHour: 17,
    scheduleMinute: 0,
    scheduleTimezone: DEFAULT_REPORT_TIMEZONE,
    recipients: ["ops@company.com"],
    definition: {
      source: "stepup",
      metricSet: "ops-summary",
      filters: ["inventory", "purchase", "reports", "billing"],
      sections: ["summary", "risks", "activity"],
    },
  },
] as const;

export function inferScheduleCadence(schedule: string | null | undefined) {
  return {
    cadence: normalizeReportSchedule({ schedule }).cadence,
    intervalMs: null,
  };
}

function getMonthlyOccurrence(
  base: Date,
  dayOfMonth: number,
  hour: number,
  minute: number,
) {
  const year = base.getFullYear();
  const month = base.getMonth();
  const lastDay = new Date(year, month + 1, 0).getDate();
  return new Date(
    year,
    month,
    Math.min(dayOfMonth, lastDay),
    hour,
    minute,
    0,
    0,
  );
}

function getLatestScheduledOccurrence(
  schedule: NormalizedReportSchedule,
  now: Date,
) {
  if (!schedule.enabled || schedule.cadence === "MANUAL") {
    return null;
  }

  if (schedule.cadence === "DAILY") {
    const occurrence = new Date(now);
    occurrence.setHours(schedule.hour, schedule.minute, 0, 0);
    if (occurrence > now) {
      occurrence.setDate(occurrence.getDate() - 1);
    }
    return occurrence;
  }

  if (schedule.cadence === "WEEKLY") {
    const occurrence = new Date(now);
    occurrence.setHours(schedule.hour, schedule.minute, 0, 0);
    const currentDay = occurrence.getDay();
    const delta = (currentDay - (schedule.dayOfWeek ?? 1) + 7) % 7;
    occurrence.setDate(occurrence.getDate() - delta);
    if (occurrence > now) {
      occurrence.setDate(occurrence.getDate() - 7);
    }
    return occurrence;
  }

  const occurrence = getMonthlyOccurrence(
    now,
    schedule.dayOfMonth ?? 1,
    schedule.hour,
    schedule.minute,
  );
  if (occurrence > now) {
    const previousMonth = new Date(
      now.getFullYear(),
      now.getMonth() - 1,
      1,
      schedule.hour,
      schedule.minute,
      0,
      0,
    );
    return getMonthlyOccurrence(
      previousMonth,
      schedule.dayOfMonth ?? 1,
      schedule.hour,
      schedule.minute,
    );
  }
  return occurrence;
}

function getNextScheduledOccurrence(
  schedule: NormalizedReportSchedule,
  now: Date,
) {
  if (!schedule.enabled || schedule.cadence === "MANUAL") {
    return null;
  }

  if (schedule.cadence === "DAILY") {
    const occurrence = new Date(now);
    occurrence.setHours(schedule.hour, schedule.minute, 0, 0);
    if (occurrence <= now) {
      occurrence.setDate(occurrence.getDate() + 1);
    }
    return occurrence;
  }

  if (schedule.cadence === "WEEKLY") {
    const occurrence = new Date(now);
    occurrence.setHours(schedule.hour, schedule.minute, 0, 0);
    const currentDay = occurrence.getDay();
    let delta = ((schedule.dayOfWeek ?? 1) - currentDay + 7) % 7;
    if (delta === 0 && occurrence <= now) {
      delta = 7;
    }
    occurrence.setDate(occurrence.getDate() + delta);
    return occurrence;
  }

  const occurrence = getMonthlyOccurrence(
    now,
    schedule.dayOfMonth ?? 1,
    schedule.hour,
    schedule.minute,
  );
  if (occurrence <= now) {
    const nextMonth = new Date(
      now.getFullYear(),
      now.getMonth() + 1,
      1,
      schedule.hour,
      schedule.minute,
      0,
      0,
    );
    return getMonthlyOccurrence(
      nextMonth,
      schedule.dayOfMonth ?? 1,
      schedule.hour,
      schedule.minute,
    );
  }
  return occurrence;
}

export function buildScheduleSummary(report: {
  schedule?: string | null;
  scheduleEnabled?: boolean | null;
  scheduleCadence?: string | null;
  scheduleDayOfWeek?: number | null;
  scheduleDayOfMonth?: number | null;
  scheduleHour?: number | null;
  scheduleMinute?: number | null;
  scheduleTimezone?: string | null;
  scheduleAutoDeliver?: boolean | null;
  scheduleStartDate?: Date | string | null;
  scheduleEndDate?: Date | string | null;
  lastGeneratedAt?: Date | null;
}) {
  const schedule = normalizeReportSchedule(report);
  if (!schedule.enabled) {
    return {
      enabled: false,
      cadence: "MANUAL",
      label: schedule.label,
      isDue: false,
      dueReason: "Manual run only.",
      autoDeliver: false,
      windowStatus: "MANUAL" as ScheduleWindowStatus,
      windowStartDate: formatScheduleBoundary(
        normalizeDateOnly(report.scheduleStartDate, "start"),
      ),
      windowEndDate: formatScheduleBoundary(
        normalizeDateOnly(report.scheduleEndDate, "end"),
      ),
      nextRunAt: null,
      lastScheduledAt: null,
    };
  }

  const now = new Date();
  const window = summarizeScheduleWindow(report, now);
  const anchorForSchedule =
    window.status === "BEFORE_START" && window.startDate
      ? window.startDate
      : now;
  const latestOccurrence = getLatestScheduledOccurrence(
    schedule,
    anchorForSchedule,
  );
  let nextOccurrence = getNextScheduledOccurrence(schedule, anchorForSchedule);

  if (
    window.endDate &&
    nextOccurrence &&
    nextOccurrence.getTime() > window.endDate.getTime()
  ) {
    nextOccurrence = null;
  }

  if (window.status === "BEFORE_START") {
    return {
      enabled: true,
      cadence: schedule.cadence,
      label: schedule.label,
      isDue: false,
      dueReason: `Schedule starts on ${formatScheduleBoundary(window.startDate)}.`,
      autoDeliver: Boolean(report.scheduleAutoDeliver),
      windowStatus: window.status,
      windowStartDate: formatScheduleBoundary(window.startDate),
      windowEndDate: formatScheduleBoundary(window.endDate),
      nextRunAt: nextOccurrence,
      lastScheduledAt: null,
    };
  }

  if (window.status === "ENDED") {
    return {
      enabled: true,
      cadence: schedule.cadence,
      label: schedule.label,
      isDue: false,
      dueReason: `Schedule window ended on ${formatScheduleBoundary(window.endDate)}.`,
      autoDeliver: Boolean(report.scheduleAutoDeliver),
      windowStatus: window.status,
      windowStartDate: formatScheduleBoundary(window.startDate),
      windowEndDate: formatScheduleBoundary(window.endDate),
      nextRunAt: null,
      lastScheduledAt: latestOccurrence,
    };
  }

  if (!report.lastGeneratedAt) {
    return {
      enabled: true,
      cadence: schedule.cadence,
      label: schedule.label,
      isDue: true,
      dueReason: "No successful generation yet.",
      autoDeliver: Boolean(report.scheduleAutoDeliver),
      windowStatus: window.status,
      windowStartDate: formatScheduleBoundary(window.startDate),
      windowEndDate: formatScheduleBoundary(window.endDate),
      nextRunAt: nextOccurrence,
      lastScheduledAt: latestOccurrence,
    };
  }

  const isDue = latestOccurrence
    ? new Date(report.lastGeneratedAt).getTime() < latestOccurrence.getTime()
    : false;

  return {
    enabled: true,
    cadence: schedule.cadence,
    label: schedule.label,
    isDue,
    dueReason: isDue
      ? `Due for ${schedule.label.toLowerCase()}.`
      : `Next run follows ${schedule.label.toLowerCase()}.`,
    autoDeliver: Boolean(report.scheduleAutoDeliver),
    windowStatus: window.status,
    windowStartDate: formatScheduleBoundary(window.startDate),
    windowEndDate: formatScheduleBoundary(window.endDate),
    nextRunAt: nextOccurrence,
    lastScheduledAt: latestOccurrence,
  };
}

type SharedReportAccessResult = {
  id: string;
  status: string;
  accessScope: "RECIPIENT" | "RUN";
  outputFormat: string;
  storageUrl: string;
  storageKey?: string | null;
  tenantId: string;
  generatedSummary: string | null;
  createdAt: Date;
  completedAt: Date | null;
  sharedAt: Date | null;
  publicShareExpiresAt: Date | null;
  shareRevokedAt?: Date | null;
  shareAccessCount: number;
  latestShareAccessAt: Date | null;
  recentShareAccesses: Array<{
    accessedAt: Date;
    recipientEmail?: string | null;
    ipAddress?: string | null;
    userAgent?: string | null;
  }>;
  report: {
    id: string;
    name: string;
    category: string;
  };
};

type ReportOpsItem = {
  id: string;
  name: string;
  category: string;
  priority: "CRITICAL" | "HIGH" | "MEDIUM";
  reasons: string[];
  latestRunStatus: string | null;
  latestRunAt: Date | null;
  nextRunAt: Date | null;
};

async function queueRunForTenant(input: {
  tenantId: string;
  actorId: string;
  reportId: string;
  reportName: string;
  outputFormat: string;
  reason: string;
  autoDeliver?: boolean;
  approvalRequiredForDelivery?: boolean;
  approvalRequiredForPublicShare?: boolean;
}) {
  const created = await db.reportRun.create({
    data: {
      tenantId: input.tenantId,
      reportId: input.reportId,
      status: "QUEUED",
      outputFormat: input.outputFormat,
      generatedSummary: input.reason,
      deliveryApprovalStatus: getRequiredApprovalStatus(
        Boolean(input.approvalRequiredForDelivery),
      ),
      shareApprovalStatus: getRequiredApprovalStatus(
        Boolean(input.approvalRequiredForPublicShare),
      ),
    },
  });

  const queued = await enqueueRequiredJob(
    queueNames.reports,
    "reports.run",
    {
      runId: created.id,
      reportId: input.reportId,
      tenantId: input.tenantId,
      outputFormat: input.outputFormat,
      initiatedBy: input.actorId,
      autoDeliver: Boolean(input.autoDeliver),
    },
    {
      attempts: 3,
      backoffMs: 15_000,
    },
  );

  const updated = await db.reportRun.update({
    where: { id: created.id },
    data: {
      jobId: queued.jobId ? String(queued.jobId) : null,
      generatedSummary: `${input.reason} Queued on ${queued.queueName} for ${input.outputFormat} generation.`,
    },
  });

  await prisma.auditLog.create({
    data: {
      tenantId: input.tenantId,
      actorId: input.actorId,
      action: "reports.run.queue",
      entityType: "report_run",
      entityId: updated.id,
      payload: JSON.stringify({
        reportId: input.reportId,
        outputFormat: updated.outputFormat,
        queueName: queued.queueName,
        jobId: queued.jobId,
        autoDeliver: Boolean(input.autoDeliver),
      }),
    },
  });

  return updated;
}

async function ensureSharedRun(run: any) {
  const shareToken = run.publicShareToken ?? randomUUID();
  if (!run.publicShareEnabled || !run.publicShareToken) {
    return db.reportRun.update({
      where: { id: run.id },
      data: {
        publicShareEnabled: true,
        publicShareToken: shareToken,
        sharedAt: run.sharedAt ?? new Date(),
        publicShareExpiresAt:
          run.publicShareExpiresAt ??
          new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
      },
    });
  }

  return run;
}

function readScopedRecipients(value: unknown) {
  if (!Array.isArray(value)) {
    return [] as string[];
  }

  return normalizeRecipientEmails(
    value.map((entry) => (typeof entry === "string" ? entry : null)),
  );
}

export function normalizeReportGovernance(source: {
  approvalRequiredForDelivery?: boolean | null;
  approvalRequiredForPublicShare?: boolean | null;
  approvalEscalationEmails?: unknown;
  publicShareRequireRecipientMatch?: boolean | null;
  publicShareAllowedViewerEmails?: unknown;
}) {
  return {
    approvalRequiredForDelivery: Boolean(source.approvalRequiredForDelivery),
    approvalRequiredForPublicShare: Boolean(
      source.approvalRequiredForPublicShare,
    ),
    approvalEscalationEmails: readScopedRecipients(
      source.approvalEscalationEmails,
    ),
    publicShareRequireRecipientMatch: Boolean(
      source.publicShareRequireRecipientMatch,
    ),
    publicShareAllowedViewerEmails: readScopedRecipients(
      source.publicShareAllowedViewerEmails,
    ),
  } satisfies NormalizedReportGovernance;
}

function getRequiredApprovalStatus(required: boolean): ReportApprovalStatus {
  return required ? "PENDING" : "NOT_REQUIRED";
}

export function validatePublicShareViewer(input: {
  recipientEmail?: string | null;
  allowedRecipientDomains?: Array<string | null | undefined>;
  requireRecipientMatch?: boolean | null;
  configuredRecipients?: Array<string | null | undefined>;
  allowedViewerEmails?: Array<string | null | undefined>;
}) {
  const normalizedRecipientEmail = String(input.recipientEmail ?? "")
    .trim()
    .toLowerCase();
  const configuredRecipients = normalizeRecipientEmails(
    input.configuredRecipients ?? [],
  );
  const allowedViewerEmails = normalizeRecipientEmails(
    input.allowedViewerEmails ?? [],
  );
  const allowedRecipientDomains = normalizeRecipientDomains(
    input.allowedRecipientDomains ?? [],
  );

  if (input.requireRecipientMatch) {
    if (!normalizedRecipientEmail) {
      throw new Error("Shared report recipient email required.");
    }

    const exactAllowlist = allowedViewerEmails.length
      ? allowedViewerEmails
      : configuredRecipients;
    if (
      exactAllowlist.length &&
      !exactAllowlist.includes(normalizedRecipientEmail)
    ) {
      throw new Error("Shared report recipient email does not match.");
    }
  }

  if (normalizedRecipientEmail && allowedRecipientDomains.length) {
    const recipientDomain = getRecipientDomain(normalizedRecipientEmail);
    if (
      !recipientDomain ||
      !allowedRecipientDomains.includes(recipientDomain)
    ) {
      throw new Error("Shared report recipient domain is not allowed.");
    }
  }

  return {
    recipientEmail: normalizedRecipientEmail || null,
    matchedAgainst: allowedViewerEmails.length
      ? "VIEWER_ALLOWLIST"
      : configuredRecipients.length
        ? "RECIPIENTS"
        : allowedRecipientDomains.length
          ? "DOMAIN_ALLOWLIST"
          : "OPEN",
  };
}

function buildRecipientShareUrl(shareToken: string) {
  return `${env.APP_ORIGIN}/reports/shared/${shareToken}`;
}

function generateShareAccessCode() {
  return String(randomInt(100000, 999999));
}

function hashShareAccessCode(accessCode: string) {
  return createHash("sha256").update(accessCode).digest("hex");
}

async function issueRecipientDeliveryShare(input: {
  tenantId: string;
  run: any;
  recipientEmail: string;
  deliveryMode: string;
  existingDeliveryId?: string;
}) {
  const shareToken = randomUUID();
  const shareAccessCode = generateShareAccessCode();
  const shareExpiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
  const shareUrl = buildRecipientShareUrl(shareToken);
  const subject = `${input.run.report.name} report is ready`;

  const transportResult = await sendTransactionalEmailNow({
    to: input.recipientEmail,
    from: env.SMTP_FROM,
    subject,
    text: [
      "Your StepUp report export is ready.",
      "",
      `Report: ${input.run.report.name}`,
      `Format: ${input.run.outputFormat}`,
      `Shared link: ${shareUrl}`,
      `Access code: ${shareAccessCode}`,
    ].join("\n"),
    html: `
        <p>Your StepUp report export is ready.</p>
        <p><strong>Report:</strong> ${input.run.report.name}</p>
        <p><strong>Format:</strong> ${input.run.outputFormat}</p>
        <p><a href="${shareUrl}">Open shared report</a></p>
        <p><strong>Access code:</strong> ${shareAccessCode}</p>
      `,
  });

  const result = await prisma.$transaction(async (tx) => {
    if (input.existingDeliveryId) {
      return tx.reportRunDelivery.update({
        where: { id: input.existingDeliveryId },
        data: {
          recipientEmail: input.recipientEmail,
          subject,
          status: transportResult.sent ? "SENT" : "FAILED",
          deliveryMode: input.deliveryMode,
          shareToken,
          shareAccessCodeHash: hashShareAccessCode(shareAccessCode),
          shareVerificationAttempts: 0,
          shareVerificationLockedAt: null,
          shareUrl,
          shareExpiresAt,
          shareRevokedAt: null,
          error: transportResult.sent
            ? null
            : (transportResult.reason ?? "Report delivery failed."),
          sentAt: transportResult.sent ? new Date() : null,
        },
      });
    }

    return tx.reportRunDelivery.create({
      data: {
        tenantId: input.tenantId,
        reportRunId: input.run.id,
        recipientEmail: input.recipientEmail,
        subject,
        status: transportResult.sent ? "SENT" : "FAILED",
        deliveryMode: input.deliveryMode,
        shareToken,
        shareAccessCodeHash: hashShareAccessCode(shareAccessCode),
        shareUrl,
        shareExpiresAt,
        error: transportResult.sent
          ? null
          : (transportResult.reason ?? "Report delivery failed."),
        sentAt: transportResult.sent ? new Date() : null,
      },
    });
  });

  return {
    delivery: result,
    transportResult,
    shareUrl,
  };
}

async function queueReportDeliveryJob(input: {
  tenantId: string;
  actorId: string;
  runId: string;
  recipients: string[];
  deliveryMode: string;
}) {
  const queued = await enqueueRequiredJob(
    queueNames.reports,
    "reports.deliver",
    {
      tenantId: input.tenantId,
      runId: input.runId,
      recipients: input.recipients,
      actorId: input.actorId,
      deliveryMode: input.deliveryMode,
    },
    {
      attempts: 4,
      backoffMs: 30_000,
    },
  );

  await prisma.auditLog.create({
    data: {
      tenantId: input.tenantId,
      actorId: input.actorId,
      action: "reports.run.deliver_queue",
      entityType: "report_run",
      entityId: input.runId,
      payload: JSON.stringify({
        recipients: input.recipients,
        deliveryMode: input.deliveryMode,
        queueName: queued.queueName,
        jobId: queued.jobId,
      }),
    },
  });

  return {
    queued: input.recipients.length,
    queueName: queued.queueName,
    jobId: queued.jobId,
  };
}

function normalizeRecipientEmails(emails: Array<string | null | undefined>) {
  return Array.from(
    new Set(
      emails
        .map((email) =>
          String(email ?? "")
            .trim()
            .toLowerCase(),
        )
        .filter((email) => Boolean(email)),
    ),
  );
}

function getRunApprovalFieldNames(action: ReportApprovalAction) {
  return action === "DELIVERY"
    ? {
        status: "deliveryApprovalStatus",
        requestedAt: "deliveryApprovalRequestedAt",
        approvedAt: "deliveryApprovedAt",
        approvedBy: "deliveryApprovedBy",
        escalatedAt: "deliveryApprovalEscalatedAt",
      }
    : {
        status: "shareApprovalStatus",
        requestedAt: "shareApprovalRequestedAt",
        approvedAt: "shareApprovedAt",
        approvedBy: "shareApprovedBy",
        escalatedAt: "shareApprovalEscalatedAt",
      };
}

function getRunApprovalRequirement(report: any, action: ReportApprovalAction) {
  const governance = normalizeReportGovernance(report ?? {});
  return action === "DELIVERY"
    ? governance.approvalRequiredForDelivery
    : governance.approvalRequiredForPublicShare;
}

function getNormalizedRunApprovalStatus(
  run: any,
  report: any,
  action: ReportApprovalAction,
): ReportApprovalStatus {
  const fields = getRunApprovalFieldNames(action);
  const current = String(run?.[fields.status] ?? "")
    .trim()
    .toUpperCase();
  if (
    current === "APPROVED" ||
    current === "PENDING" ||
    current === "NOT_REQUIRED"
  ) {
    return current as ReportApprovalStatus;
  }

  return getRequiredApprovalStatus(getRunApprovalRequirement(report, action));
}

async function ensureRunActionApproved(
  session: RequestSession,
  run: any,
  action: ReportApprovalAction,
) {
  const requiresApproval = getRunApprovalRequirement(run.report, action);
  const fields = getRunApprovalFieldNames(action);
  const currentStatus = getNormalizedRunApprovalStatus(run, run.report, action);

  if (!requiresApproval || currentStatus === "APPROVED") {
    return {
      required: requiresApproval,
      status: currentStatus,
    };
  }

  if (currentStatus !== "PENDING" || !run?.[fields.requestedAt]) {
    await db.reportRun.update({
      where: { id: run.id },
      data: {
        [fields.status]: "PENDING",
        [fields.requestedAt]: run?.[fields.requestedAt] ?? new Date(),
      },
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action:
          action === "DELIVERY"
            ? "reports.run.delivery_approval_requested"
            : "reports.run.share_approval_requested",
        entityType: "report_run",
        entityId: run.id,
        payload: JSON.stringify({
          reportId: run.reportId,
          escalationRecipients: normalizeReportGovernance(run.report)
            .approvalEscalationEmails,
        }),
      },
    });
  }

  throw new Error(
    action === "DELIVERY"
      ? "Report run delivery approval required."
      : "Report run sharing approval required.",
  );
}

function createSystemSession(
  tenantId: string,
  actorId: string,
): RequestSession {
  return {
    tenant: { id: tenantId },
    user: { id: actorId },
  } as RequestSession;
}

function buildSchedulePersistence(source: {
  schedule?: string | null;
  scheduleEnabled?: boolean | null;
  scheduleCadence?: string | null;
  scheduleDayOfWeek?: number | null;
  scheduleDayOfMonth?: number | null;
  scheduleHour?: number | null;
  scheduleMinute?: number | null;
  scheduleTimezone?: string | null;
  scheduleAutoDeliver?: boolean | null;
  scheduleStartDate?: Date | string | null;
  scheduleEndDate?: Date | string | null;
  allowedRecipientDomains?: Array<string | null | undefined> | null;
}) {
  const normalized = normalizeReportSchedule(source);
  return {
    schedule: normalized.label === "Manual" ? null : normalized.label,
    scheduleEnabled: normalized.enabled,
    scheduleCadence: normalized.enabled ? normalized.cadence : "MANUAL",
    scheduleDayOfWeek:
      normalized.enabled && normalized.cadence === "WEEKLY"
        ? normalized.dayOfWeek
        : null,
    scheduleDayOfMonth:
      normalized.enabled && normalized.cadence === "MONTHLY"
        ? normalized.dayOfMonth
        : null,
    scheduleHour: normalized.enabled ? normalized.hour : null,
    scheduleMinute: normalized.enabled ? normalized.minute : null,
    scheduleTimezone: normalized.enabled
      ? normalized.timezone
      : DEFAULT_REPORT_TIMEZONE,
    scheduleAutoDeliver: normalized.enabled
      ? Boolean(source.scheduleAutoDeliver)
      : false,
    scheduleStartDate: normalized.enabled
      ? normalizeDateOnly(source.scheduleStartDate, "start")
      : null,
    scheduleEndDate: normalized.enabled
      ? normalizeDateOnly(source.scheduleEndDate, "end")
      : null,
    allowedRecipientDomains: normalizeRecipientDomains(
      source.allowedRecipientDomains ?? [],
    ),
  };
}

async function finalizeReportRun(
  session: RequestSession,
  run: any,
  report: any,
  initiatedBy: string,
  auditAction: string,
) {
  if (run.status === "SUCCEEDED" && run.storageUrl) {
    return run;
  }

  if (run.status !== "RUNNING") {
    await db.reportRun.update({
      where: { id: run.id },
      data: {
        status: "RUNNING",
        generatedSummary: "Generating report export now.",
      },
    });
  }

  try {
    const artifact = await generateReportArtifact(
      report,
      run.outputFormat as "PDF" | "CSV" | "XLSX",
    );
    const storageKey = `reports/${session.tenant.id}/${report.id}/${run.id}-${artifact.fileName}`;
    const stored = await storeStorageObject({
      tenantId: session.tenant.id,
      storageKey,
      body: artifact.buffer,
      contentType: artifact.contentType,
    });

    const updated = await db.reportRun.update({
      where: { id: run.id },
      data: {
        status: "SUCCEEDED",
        storageUrl: stored.publicUrl,
        storageKey,
        contentType: artifact.contentType,
        generatedSummary: artifact.summary,
        completedAt: new Date(),
      },
    });

    await db.reportDefinition.update({
      where: { id: report.id },
      data: { lastGeneratedAt: new Date() },
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: initiatedBy,
        action: auditAction,
        entityType: "report_run",
        entityId: updated.id,
        payload: JSON.stringify({
          reportId: report.id,
          outputFormat: updated.outputFormat,
          storageUrl: updated.storageUrl,
        }),
      },
    });

    await atmaIngestService.addPersonalMemory(session, {
      source: "DOC",
      title: `Report generated: ${report.name}`,
      content: `Generated ${updated.outputFormat} report ${report.name} and stored it at ${updated.storageUrl}.`,
      tags: ["reports", "export", updated.outputFormat.toLowerCase()],
    });

    return updated;
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : "Unable to generate report export.";
    return db.reportRun.update({
      where: { id: run.id },
      data: {
        status: "FAILED",
        error: message,
        generatedSummary: message,
        completedAt: new Date(),
      },
    });
  }
}

export const reportsService = {
  async queueRun(
    session: RequestSession,
    report: {
      id: string;
      name: string;
      approvalRequiredForDelivery?: boolean | null;
      approvalRequiredForPublicShare?: boolean | null;
    },
    outputFormat: string,
  ) {
    const updated = await queueRunForTenant({
      tenantId: session.tenant.id,
      actorId: session.user.id,
      reportId: report.id,
      reportName: report.name,
      outputFormat,
      reason: "Queued for async report generation.",
      approvalRequiredForDelivery: Boolean(report.approvalRequiredForDelivery),
      approvalRequiredForPublicShare: Boolean(
        report.approvalRequiredForPublicShare,
      ),
    });

    await atmaIngestService.addPersonalMemory(session, {
      source: "DOC",
      title: `Report queued: ${report.name}`,
      content: `Queued ${updated.outputFormat} generation for report ${report.name}.`,
      tags: ["reports", "queued", updated.outputFormat.toLowerCase()],
    });

    return updated;
  },
  listTemplates() {
    return reportTemplates.map((template) => {
      const schedule = normalizeReportSchedule(template);
      return {
        ...template,
        schedule: schedule.label,
        scheduleSummary: buildScheduleSummary(template),
      };
    });
  },
  getSchedulerStatus() {
    const automaticSchedulingEnabled =
      env.REPORTS_SCHEDULER_ENABLED && isQueueEnabled();
    return {
      enabled: automaticSchedulingEnabled,
      queueEnabled: isQueueEnabled(),
      schedulerConfigured: env.REPORTS_SCHEDULER_ENABLED,
      intervalSeconds: env.REPORTS_SCHEDULER_INTERVAL_SECONDS,
      mode: automaticSchedulingEnabled ? "AUTOMATIC" : "MANUAL_SWEEP",
      reason: automaticSchedulingEnabled
        ? "BullMQ recurring sweep is active for due reports."
        : env.REPORTS_SCHEDULER_ENABLED
          ? "Configure REDIS_URL to enable automatic scheduled report sweeps."
          : "Automatic scheduling is disabled by configuration.",
    };
  },
  async listReports(session: RequestSession) {
    const reports = await db.reportDefinition.findMany({
      where: { tenantId: session.tenant.id },
      include: {
        runs: {
          orderBy: { createdAt: "desc" },
          take: 12,
          include: {
            deliveries: {
              orderBy: { createdAt: "desc" },
              take: 5,
            },
            shareAccesses: {
              orderBy: { accessedAt: "desc" },
              take: 3,
            },
          },
        },
      },
      orderBy: { updatedAt: "desc" },
    });

    return reports.map((report: any) => {
      const latestRun = report.runs[0] ?? null;
      const succeededRuns = report.runs.filter(
        (run: any) => run.status === "SUCCEEDED",
      ).length;
      const failedRuns = report.runs.filter(
        (run: any) => run.status === "FAILED",
      ).length;
      const queuedRuns = report.runs.filter(
        (run: any) => run.status === "QUEUED" || run.status === "RUNNING",
      ).length;

      return {
        ...report,
        governance: normalizeReportGovernance(report),
        runSummary: {
          totalRuns: report.runs.length,
          succeededRuns,
          failedRuns,
          queuedRuns,
          latestRunStatus: latestRun?.status ?? null,
          latestRunAt: latestRun?.createdAt ?? null,
          latestStorageUrl: latestRun?.storageUrl ?? null,
          storageHealthyRuns: report.runs.filter(
            (run: any) => run.status === "SUCCEEDED" && Boolean(run.storageUrl),
          ).length,
        },
        schedule:
          normalizeReportSchedule(report).label === "Manual"
            ? null
            : normalizeReportSchedule(report).label,
        scheduleSummary: buildScheduleSummary(report),
      };
    });
  },
  async getOpsQueue(session: RequestSession) {
    const reports = await db.reportDefinition.findMany({
      where: { tenantId: session.tenant.id },
      include: {
        runs: {
          orderBy: { createdAt: "desc" },
          take: 5,
          include: {
            deliveries: {
              orderBy: { createdAt: "desc" },
              take: 5,
            },
          },
        },
      },
      orderBy: { updatedAt: "desc" },
    });

    const items = reports
      .map((report: any) => {
        const scheduleSummary = buildScheduleSummary(report);
        const latestRun = report.runs[0] ?? null;
        const reasons: string[] = [];
        const allowedRecipientDomains = normalizeRecipientDomains(
          readScopedRecipients(report.allowedRecipientDomains),
        );
        const configuredRecipients = normalizeRecipientEmails(
          readScopedRecipients(report.recipients),
        );
        const governance = normalizeReportGovernance(report);

        if (
          scheduleSummary.enabled &&
          scheduleSummary.autoDeliver &&
          !configuredRecipients.length
        ) {
          reasons.push("Scheduled report has no recipients configured.");
        }

        if (scheduleSummary.enabled && scheduleSummary.isDue) {
          reasons.push(scheduleSummary.dueReason);
        }

        if (
          scheduleSummary.windowStatus === "BEFORE_START" ||
          scheduleSummary.windowStatus === "ENDED"
        ) {
          reasons.push(scheduleSummary.dueReason);
        }

        if (
          allowedRecipientDomains.length &&
          configuredRecipients.some((recipient) => {
            const domain = getRecipientDomain(recipient);
            return !domain || !allowedRecipientDomains.includes(domain);
          })
        ) {
          reasons.push(
            "Recipient domain policy no longer matches all configured recipients.",
          );
        }

        if (latestRun?.status === "FAILED") {
          reasons.push("Latest report run failed and needs retry.");
        }

        if (latestRun?.status === "SUCCEEDED" && !latestRun.storageUrl) {
          reasons.push("Latest successful run is missing stored output.");
        }

        const failedDeliveries = (latestRun?.deliveries ?? []).filter(
          (delivery: any) => delivery.status === "FAILED",
        ).length;
        if (failedDeliveries > 0) {
          reasons.push(`Latest run has ${failedDeliveries} failed deliveries.`);
        }

        if (
          latestRun &&
          getNormalizedRunApprovalStatus(latestRun, report, "DELIVERY") ===
            "PENDING"
        ) {
          reasons.push("Latest run is waiting for delivery approval.");
        }

        if (
          latestRun &&
          getNormalizedRunApprovalStatus(latestRun, report, "SHARE") ===
            "PENDING"
        ) {
          reasons.push("Latest run is waiting for public-share approval.");
        }

        if (
          governance.publicShareRequireRecipientMatch &&
          !normalizeRecipientEmails([
            ...configuredRecipients,
            ...governance.publicShareAllowedViewerEmails,
          ]).length
        ) {
          reasons.push(
            "Public share verification requires recipient matching, but no viewer emails are configured.",
          );
        }

        const staleSuccess =
          latestRun?.status === "SUCCEEDED" &&
          latestRun.completedAt &&
          scheduleSummary.enabled &&
          scheduleSummary.nextRunAt &&
          new Date(latestRun.completedAt).getTime() <
            new Date(scheduleSummary.nextRunAt).getTime() -
              7 * 24 * 60 * 60 * 1000;
        if (staleSuccess) {
          reasons.push(
            "Latest successful export is stale relative to the current schedule.",
          );
        }

        if (!reasons.length) {
          return null;
        }

        return {
          id: report.id,
          name: report.name,
          category: report.category,
          priority:
            latestRun?.status === "FAILED" ||
            reasons.some(
              (reason) =>
                reason.includes("no recipients") ||
                reason.includes("domain policy"),
            )
              ? "CRITICAL"
              : scheduleSummary.isDue || failedDeliveries > 0
                ? "HIGH"
                : "MEDIUM",
          reasons,
          latestRunStatus: latestRun?.status ?? null,
          latestRunAt: latestRun?.createdAt ?? null,
          nextRunAt: scheduleSummary.nextRunAt ?? null,
        } satisfies ReportOpsItem;
      })
      .filter((item: ReportOpsItem | null): item is ReportOpsItem =>
        Boolean(item),
      )
      .sort((left: ReportOpsItem, right: ReportOpsItem) => {
        const rank = { CRITICAL: 0, HIGH: 1, MEDIUM: 2 };
        return rank[left.priority] - rank[right.priority];
      });

    return {
      items,
      total: items.length,
      critical: items.filter(
        (item: ReportOpsItem) => item.priority === "CRITICAL",
      ).length,
      high: items.filter((item: ReportOpsItem) => item.priority === "HIGH")
        .length,
      medium: items.filter((item: ReportOpsItem) => item.priority === "MEDIUM")
        .length,
    };
  },
  async getReportDrilldown(session: RequestSession, reportId: string) {
    const report = await db.reportDefinition.findFirst({
      where: { id: reportId, tenantId: session.tenant.id },
      include: {
        runs: {
          orderBy: { createdAt: "desc" },
          take: 40,
          include: {
            deliveries: {
              orderBy: { createdAt: "desc" },
              take: 50,
            },
            shareAccesses: {
              orderBy: { accessedAt: "desc" },
              take: 50,
            },
          },
        },
      },
    });

    if (!report) {
      throw new Error("Report not found.");
    }

    const runs = Array.isArray(report.runs) ? report.runs : [];
    const deliveries = runs.flatMap((run: any) =>
      Array.isArray(run.deliveries) ? run.deliveries : [],
    );
    const shareAccesses = runs.flatMap((run: any) =>
      Array.isArray(run.shareAccesses) ? run.shareAccesses : [],
    );
    const runStatusCounts: Record<string, number> = runs.reduce(
      (acc: Record<string, number>, run: any) => {
        const key = String(run.status ?? "UNKNOWN");
        acc[key] = (acc[key] ?? 0) + 1;
        return acc;
      },
      {},
    );
    const deliveryStatusCounts: Record<string, number> = deliveries.reduce(
      (acc: Record<string, number>, delivery: any) => {
        const key = String(delivery.status ?? "UNKNOWN");
        acc[key] = (acc[key] ?? 0) + 1;
        return acc;
      },
      {},
    );
    const deliveryModeCounts: Record<string, number> = deliveries.reduce(
      (acc: Record<string, number>, delivery: any) => {
        const key = String(delivery.deliveryMode ?? "UNKNOWN");
        acc[key] = (acc[key] ?? 0) + 1;
        return acc;
      },
      {},
    );
    const recentFailureRecipients = deliveries
      .filter((delivery: any) => delivery.status === "FAILED")
      .slice(0, 5)
      .map((delivery: any) => ({
        recipientEmail: delivery.recipientEmail,
        error: delivery.error ?? null,
        createdAt: delivery.createdAt,
      }));

    return {
      reportId: report.id,
      governance: normalizeReportGovernance(report),
      approvals: {
        pendingDeliveryRuns: runs.filter(
          (run: any) =>
            getNormalizedRunApprovalStatus(run, report, "DELIVERY") ===
            "PENDING",
        ).length,
        pendingShareRuns: runs.filter(
          (run: any) =>
            getNormalizedRunApprovalStatus(run, report, "SHARE") === "PENDING",
        ).length,
        latestDeliveryApprovalStatus: runs[0]
          ? getNormalizedRunApprovalStatus(runs[0], report, "DELIVERY")
          : "NOT_REQUIRED",
        latestShareApprovalStatus: runs[0]
          ? getNormalizedRunApprovalStatus(runs[0], report, "SHARE")
          : "NOT_REQUIRED",
      },
      runs: {
        total: runs.length,
        byStatus: runStatusCounts,
        latestCreatedAt: runs[0]?.createdAt ?? null,
        latestCompletedAt:
          runs.find((run: any) => run.completedAt)?.completedAt ?? null,
      },
      deliveries: {
        total: deliveries.length,
        byStatus: deliveryStatusCounts,
        byMode: deliveryModeCounts,
        lastSentAt:
          deliveries.find((delivery: any) => delivery.sentAt)?.sentAt ?? null,
        recentFailureRecipients,
      },
      sharing: {
        totalAccesses: shareAccesses.length,
        lastAccessAt: shareAccesses[0]?.accessedAt ?? null,
        uniqueRecipients: Array.from(
          new Set(
            shareAccesses
              .map((entry: any) =>
                String(entry.recipientEmail ?? "")
                  .trim()
                  .toLowerCase(),
              )
              .filter((entry: string) => Boolean(entry)),
          ),
        ).length,
      },
    };
  },
  async sweepDueReports(session: RequestSession) {
    const result = await this.queueDueReportsForTenant({
      tenantId: session.tenant.id,
      actorId: session.user.id,
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "reports.schedule.sweep",
        entityType: "report_definition",
        entityId: result.items[0]?.reportId ?? "schedule-sweep",
        payload: JSON.stringify({
          queuedCount: result.queued,
          reportIds: result.reportIds,
        }),
      },
    });

    return result;
  },
  async queueDueReportsForTenant(input: {
    tenantId: string;
    actorId: string;
    autoDeliver?: boolean;
  }) {
    const reports = await db.reportDefinition.findMany({
      where: { tenantId: input.tenantId },
      select: {
        id: true,
        tenantId: true,
        name: true,
        format: true,
        schedule: true,
        scheduleEnabled: true,
        scheduleCadence: true,
        scheduleDayOfWeek: true,
        scheduleDayOfMonth: true,
        scheduleHour: true,
        scheduleMinute: true,
        scheduleTimezone: true,
        scheduleAutoDeliver: true,
        scheduleStartDate: true,
        scheduleEndDate: true,
        approvalRequiredForDelivery: true,
        approvalRequiredForPublicShare: true,
        lastGeneratedAt: true,
        createdBy: true,
      },
    });

    const dueReports = reports.filter(
      (report: any) => buildScheduleSummary(report).isDue,
    );
    const queued = [];
    const queuedReportIds: string[] = [];

    for (const report of dueReports as any[]) {
      const existingActiveRun = await db.reportRun.findFirst({
        where: {
          tenantId: input.tenantId,
          reportId: report.id,
          status: { in: ["QUEUED", "RUNNING"] },
        },
        select: { id: true },
      });

      if (existingActiveRun) {
        continue;
      }

      const run = await queueRunForTenant({
        tenantId: input.tenantId,
        actorId: input.actorId || report.createdBy,
        reportId: report.id,
        reportName: report.name,
        outputFormat: report.format,
        reason: "Queued from scheduled report sweep.",
        autoDeliver:
          typeof input.autoDeliver === "boolean"
            ? input.autoDeliver
            : Boolean(report.scheduleAutoDeliver),
        approvalRequiredForDelivery: Boolean(
          report.approvalRequiredForDelivery,
        ),
        approvalRequiredForPublicShare: Boolean(
          report.approvalRequiredForPublicShare,
        ),
      });
      queued.push(run);
      queuedReportIds.push(report.id);
    }

    return {
      checked: reports.length,
      queued: queued.length,
      items: queued,
      reportIds: queuedReportIds,
    };
  },
  async sweepAllDueReports() {
    const reports = await db.reportDefinition.findMany({
      select: {
        id: true,
        tenantId: true,
        name: true,
        format: true,
        schedule: true,
        scheduleEnabled: true,
        scheduleCadence: true,
        scheduleDayOfWeek: true,
        scheduleDayOfMonth: true,
        scheduleHour: true,
        scheduleMinute: true,
        scheduleTimezone: true,
        scheduleAutoDeliver: true,
        scheduleStartDate: true,
        scheduleEndDate: true,
        lastGeneratedAt: true,
        createdBy: true,
      },
    });

    const grouped = new Map<string, Array<any>>();
    for (const report of reports as any[]) {
      if (!buildScheduleSummary(report).isDue) {
        continue;
      }
      const bucket = grouped.get(report.tenantId) ?? [];
      bucket.push(report);
      grouped.set(report.tenantId, bucket);
    }

    const items: any[] = [];
    let checked = reports.length;
    let queued = 0;

    for (const [tenantId, tenantReports] of grouped.entries()) {
      for (const report of tenantReports) {
        const existingActiveRun = await db.reportRun.findFirst({
          where: {
            tenantId,
            reportId: report.id,
            status: { in: ["QUEUED", "RUNNING"] },
          },
          select: { id: true },
        });

        if (existingActiveRun) {
          continue;
        }

        const run = await queueRunForTenant({
          tenantId,
          actorId: report.createdBy,
          reportId: report.id,
          reportName: report.name,
          outputFormat: report.format,
          reason: "Queued automatically from recurring report scheduler.",
          autoDeliver: Boolean(report.scheduleAutoDeliver),
          approvalRequiredForDelivery: Boolean(
            report.approvalRequiredForDelivery,
          ),
          approvalRequiredForPublicShare: Boolean(
            report.approvalRequiredForPublicShare,
          ),
        });
        items.push(run);
        queued += 1;
      }
    }

    return {
      checked,
      queued,
      items,
    };
  },

  async createReportDefinition(
    session: RequestSession,
    input: CreateReportDefinitionInput,
  ) {
    const recipients = normalizeRecipientEmails(input.recipients ?? []);
    const allowedRecipientDomains = normalizeRecipientDomains(
      input.allowedRecipientDomains ?? [],
    );
    const approvalEscalationEmails = normalizeRecipientEmails(
      input.approvalEscalationEmails ?? [],
    );
    const publicShareAllowedViewerEmails = normalizeRecipientEmails(
      input.publicShareAllowedViewerEmails ?? [],
    );
    assertRecipientDomainsAllowed(recipients, allowedRecipientDomains);
    assertRecipientDomainsAllowed(
      publicShareAllowedViewerEmails,
      allowedRecipientDomains,
    );
    const scheduleData = buildSchedulePersistence(input);
    const created = await db.reportDefinition.create({
      data: {
        tenantId: session.tenant.id,
        name: input.name,
        category: input.category,
        format: input.format,
        ...scheduleData,
        approvalRequiredForDelivery: Boolean(input.approvalRequiredForDelivery),
        approvalRequiredForPublicShare: Boolean(
          input.approvalRequiredForPublicShare,
        ),
        approvalEscalationEmails,
        publicShareRequireRecipientMatch: Boolean(
          input.publicShareRequireRecipientMatch,
        ),
        publicShareAllowedViewerEmails,
        recipients,
        definition: input.definition,
        createdBy: session.user.id,
      },
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "reports.definition.create",
        entityType: "report_definition",
        entityId: created.id,
        payload: JSON.stringify({
          category: created.category,
          format: created.format,
          governance: normalizeReportGovernance(created),
        }),
      },
    });

    await atmaIngestService.addCompanyKnowledge(session, {
      sourceModule: "reports",
      sourceRef: created.id,
      title: `Report definition created: ${created.name}`,
      content: `Report ${created.name} in category ${created.category} is scheduled as ${scheduleData.schedule ?? "manual"} and defaults to ${created.format}.${scheduleData.scheduleAutoDeliver ? " Scheduled runs auto-deliver to recipients." : ""}${created.approvalRequiredForDelivery || created.approvalRequiredForPublicShare ? " Approval controls are enabled." : ""}`,
      tags: [
        "reports",
        created.category.toLowerCase(),
        created.format.toLowerCase(),
      ],
    });

    return created;
  },
  async listRecentRuns(
    session: RequestSession,
    input: ListReportRunsQueryInput,
  ) {
    const where: Record<string, unknown> = {
      tenantId: session.tenant.id,
    };

    if (input.status) {
      where.status = input.status;
    }

    if (input.reportId) {
      where.reportId = input.reportId;
    }

    const runs = await db.reportRun.findMany({
      where,
      include: {
        report: {
          select: {
            id: true,
            name: true,
            category: true,
          },
        },
        deliveries: {
          orderBy: { createdAt: "desc" },
          take: 5,
        },
      },
      orderBy: { createdAt: "desc" },
      take: input.limit,
    });

    return {
      items: runs,
      summary: {
        total: runs.length,
        queued: runs.filter(
          (run: any) => run.status === "QUEUED" || run.status === "RUNNING",
        ).length,
        failed: runs.filter((run: any) => run.status === "FAILED").length,
        succeeded: runs.filter((run: any) => run.status === "SUCCEEDED").length,
        missingStorage: runs.filter(
          (run: any) => run.status === "SUCCEEDED" && !run.storageUrl,
        ).length,
      },
    };
  },
  async updateRunSharing(
    session: RequestSession,
    runId: string,
    input: ShareReportRunInput,
  ) {
    const run = await db.reportRun.findFirst({
      where: { id: runId, tenantId: session.tenant.id },
      include: {
        report: {
          select: {
            id: true,
            name: true,
            recipients: true,
            allowedRecipientDomains: true,
            approvalRequiredForPublicShare: true,
            approvalEscalationEmails: true,
            publicShareRequireRecipientMatch: true,
            publicShareAllowedViewerEmails: true,
          },
        },
      },
    });

    if (!run) {
      throw new Error("Report run not found.");
    }

    if (run.status !== "SUCCEEDED" || !run.storageUrl) {
      throw new Error("Only completed stored report runs can be shared.");
    }

    await ensureRunActionApproved(session, run, "SHARE");

    const scopedRecipients = input.enabled
      ? assertRecipientDomainsAllowed(
          [
            ...(Array.isArray(input.recipients) ? input.recipients : []),
            ...readScopedRecipients(run.report?.recipients),
          ],
          readScopedRecipients(run.report?.allowedRecipientDomains),
        ).allowed
      : [];

    const updated = await db.reportRun.update({
      where: { id: run.id },
      data: {
        publicShareEnabled: input.enabled,
        publicShareToken: input.enabled
          ? (run.publicShareToken ?? randomUUID())
          : null,
        sharedAt: input.enabled ? new Date() : null,
        publicShareExpiresAt: input.enabled
          ? new Date(Date.now() + input.expiryHours * 60 * 60 * 1000)
          : null,
        shareApprovalStatus:
          getRunApprovalRequirement(run.report, "SHARE") && input.enabled
            ? "APPROVED"
            : run.shareApprovalStatus,
        generatedSummary:
          input.enabled && scopedRecipients.length
            ? `Public share restricted to ${scopedRecipients.length} configured recipient${scopedRecipients.length === 1 ? "" : "s"}.`
            : run.generatedSummary,
      },
      include: {
        report: {
          select: {
            id: true,
            name: true,
            approvalRequiredForDelivery: true,
            approvalRequiredForPublicShare: true,
          },
        },
      },
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: input.enabled
          ? "reports.run.share_enable"
          : "reports.run.share_disable",
        entityType: "report_run",
        entityId: updated.id,
        payload: JSON.stringify({
          reportId: updated.reportId,
          publicShareEnabled: updated.publicShareEnabled,
          publicShareExpiresAt: updated.publicShareExpiresAt,
          scopedRecipients,
        }),
      },
    });

    return updated;
  },
  async deliverRun(
    session: RequestSession,
    runId: string,
    input: DeliverReportRunInput,
  ) {
    const run = await db.reportRun.findFirst({
      where: { id: runId, tenantId: session.tenant.id },
      include: {
        report: true,
        deliveries: {
          orderBy: { createdAt: "desc" },
          take: 20,
        },
      },
    });

    if (!run) {
      throw new Error("Report run not found.");
    }

    if (run.status !== "SUCCEEDED" || !run.storageUrl) {
      throw new Error("Only completed stored report runs can be delivered.");
    }

    await ensureRunActionApproved(session, run, "DELIVERY");

    const recipientSet = new Set<string>(
      assertRecipientDomainsAllowed(
        [
          ...readScopedRecipients(run.report.recipients),
          ...(input.recipients ?? []),
        ],
        readScopedRecipients(run.report.allowedRecipientDomains),
      ).allowed,
    );

    if (!recipientSet.size) {
      throw new Error("No report recipients configured.");
    }

    return queueReportDeliveryJob({
      tenantId: session.tenant.id,
      actorId: session.user.id,
      runId: run.id,
      recipients: Array.from(recipientSet),
      deliveryMode: "DIRECT",
    });
  },
  async retryFailedDeliveries(session: RequestSession, runId: string) {
    const run = await db.reportRun.findFirst({
      where: { id: runId, tenantId: session.tenant.id },
      include: {
        report: true,
        deliveries: {
          where: { status: "FAILED" },
          orderBy: { createdAt: "desc" },
        },
      },
    });

    if (!run) {
      throw new Error("Report run not found.");
    }

    if (run.status !== "SUCCEEDED" || !run.storageUrl) {
      throw new Error("Only completed stored report runs can retry delivery.");
    }

    if (!run.deliveries.length) {
      throw new Error("No failed report deliveries to retry.");
    }

    const failedRecipients = normalizeRecipientEmails(
      (run.deliveries as any[]).map((delivery) => delivery.recipientEmail),
    );

    if (!failedRecipients.length) {
      throw new Error("No failed report deliveries to retry.");
    }

    return queueReportDeliveryJob({
      tenantId: session.tenant.id,
      actorId: session.user.id,
      runId: run.id,
      recipients: failedRecipients,
      deliveryMode: "DIRECT_RETRY",
    });
  },
  async retryDelivery(session: RequestSession, deliveryId: string) {
    const delivery = await db.reportRunDelivery.findFirst({
      where: { id: deliveryId, tenantId: session.tenant.id },
      include: {
        reportRun: {
          include: {
            report: true,
          },
        },
      },
    });

    if (!delivery) {
      throw new Error("Report delivery not found.");
    }

    if (delivery.status !== "FAILED") {
      throw new Error(
        "Only failed report deliveries can be retried individually.",
      );
    }

    if (
      delivery.reportRun?.status !== "SUCCEEDED" ||
      !delivery.reportRun?.storageUrl
    ) {
      throw new Error("Only completed stored report runs can retry delivery.");
    }

    const recipients = normalizeRecipientEmails([delivery.recipientEmail]);
    if (!recipients.length) {
      throw new Error("Report delivery recipient is missing.");
    }

    return queueReportDeliveryJob({
      tenantId: session.tenant.id,
      actorId: session.user.id,
      runId: delivery.reportRunId,
      recipients,
      deliveryMode: "DIRECT_RETRY_SINGLE",
    });
  },
  async retryRun(session: RequestSession, runId: string) {
    const run = await db.reportRun.findFirst({
      where: { id: runId, tenantId: session.tenant.id },
      include: {
        report: {
          select: {
            id: true,
            name: true,
          },
        },
      },
    });

    if (!run) {
      throw new Error("Report run not found.");
    }

    return this.queueRun(
      session,
      {
        id: run.report.id,
        name: run.report.name,
        approvalRequiredForDelivery: run.report.approvalRequiredForDelivery,
        approvalRequiredForPublicShare:
          run.report.approvalRequiredForPublicShare,
      },
      run.outputFormat,
    );
  },
  async approveRunAction(
    session: RequestSession,
    runId: string,
    action: ReportApprovalAction,
  ) {
    const run = await db.reportRun.findFirst({
      where: { id: runId, tenantId: session.tenant.id },
      include: {
        report: true,
      },
    });

    if (!run) {
      throw new Error("Report run not found.");
    }

    if (!getRunApprovalRequirement(run.report, action)) {
      return run;
    }

    const fields = getRunApprovalFieldNames(action);
    const updated = await db.reportRun.update({
      where: { id: run.id },
      data: {
        [fields.status]: "APPROVED",
        [fields.requestedAt]: run[fields.requestedAt] ?? new Date(),
        [fields.approvedAt]: new Date(),
        [fields.approvedBy]: session.user.id,
      },
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action:
          action === "DELIVERY"
            ? "reports.run.delivery_approval_approved"
            : "reports.run.share_approval_approved",
        entityType: "report_run",
        entityId: updated.id,
        payload: JSON.stringify({ reportId: updated.reportId }),
      },
    });

    return updated;
  },
  async escalateRunActionApproval(
    session: RequestSession,
    runId: string,
    action: ReportApprovalAction,
  ) {
    const run = await db.reportRun.findFirst({
      where: { id: runId, tenantId: session.tenant.id },
      include: {
        report: true,
      },
    });

    if (!run) {
      throw new Error("Report run not found.");
    }

    if (!getRunApprovalRequirement(run.report, action)) {
      return run;
    }

    const fields = getRunApprovalFieldNames(action);
    const escalationRecipients = normalizeReportGovernance(
      run.report,
    ).approvalEscalationEmails;
    const updated = await db.reportRun.update({
      where: { id: run.id },
      data: {
        [fields.status]: "PENDING",
        [fields.requestedAt]: run[fields.requestedAt] ?? new Date(),
        [fields.escalatedAt]: new Date(),
      },
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action:
          action === "DELIVERY"
            ? "reports.run.delivery_approval_escalated"
            : "reports.run.share_approval_escalated",
        entityType: "report_run",
        entityId: updated.id,
        payload: JSON.stringify({
          reportId: updated.reportId,
          escalationRecipients,
        }),
      },
    });

    return {
      ...updated,
      escalationRecipients,
    };
  },
  async revokeDeliveryShare(session: RequestSession, deliveryId: string) {
    const delivery = await db.reportRunDelivery.findFirst({
      where: { id: deliveryId, tenantId: session.tenant.id },
      include: {
        reportRun: {
          select: {
            id: true,
            reportId: true,
          },
        },
      },
    });

    if (!delivery) {
      throw new Error("Report delivery not found.");
    }

    if (!delivery.shareToken || !delivery.shareUrl) {
      throw new Error("Report delivery has no active share link.");
    }

    if (delivery.shareRevokedAt) {
      return delivery;
    }

    const updated = await db.reportRunDelivery.update({
      where: { id: delivery.id },
      data: {
        shareRevokedAt: new Date(),
      },
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "reports.delivery.share_revoke",
        entityType: "report_run_delivery",
        entityId: updated.id,
        payload: JSON.stringify({
          reportRunId: delivery.reportRunId,
          reportId: delivery.reportRun?.reportId ?? null,
          recipientEmail: delivery.recipientEmail,
        }),
      },
    });

    return updated;
  },
  async resetDeliveryVerification(session: RequestSession, deliveryId: string) {
    const delivery = await db.reportRunDelivery.findFirst({
      where: { id: deliveryId, tenantId: session.tenant.id },
      include: {
        reportRun: {
          select: {
            id: true,
            reportId: true,
          },
        },
      },
    });

    if (!delivery) {
      throw new Error("Report delivery not found.");
    }

    if (!delivery.shareToken || !delivery.shareUrl) {
      throw new Error("Report delivery has no active share link.");
    }

    const updated = await db.reportRunDelivery.update({
      where: { id: delivery.id },
      data: {
        shareVerificationAttempts: 0,
        shareVerificationLockedAt: null,
      },
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "reports.delivery.verification_reset",
        entityType: "report_run_delivery",
        entityId: updated.id,
        payload: JSON.stringify({
          reportRunId: delivery.reportRunId,
          reportId: delivery.reportRun?.reportId ?? null,
          recipientEmail: delivery.recipientEmail,
        }),
      },
    });

    return updated;
  },
  async resendDeliveryShare(session: RequestSession, deliveryId: string) {
    const delivery = await db.reportRunDelivery.findFirst({
      where: { id: deliveryId, tenantId: session.tenant.id },
      include: {
        reportRun: {
          include: {
            report: true,
          },
        },
      },
    });

    if (!delivery) {
      throw new Error("Report delivery not found.");
    }

    if (
      !delivery.reportRun?.report ||
      delivery.reportRun.status !== "SUCCEEDED" ||
      !delivery.reportRun.storageUrl
    ) {
      throw new Error(
        "Only completed stored report runs can resend recipient access.",
      );
    }

    const recipients = normalizeRecipientEmails([delivery.recipientEmail]);
    if (!recipients.length) {
      throw new Error("Report delivery recipient is missing.");
    }

    const resend = await issueRecipientDeliveryShare({
      tenantId: session.tenant.id,
      run: delivery.reportRun,
      recipientEmail: recipients[0]!,
      deliveryMode: "DIRECT_RECOVERY",
      existingDeliveryId: delivery.id,
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "reports.delivery.resend_access",
        entityType: "report_run_delivery",
        entityId: resend.delivery.id,
        payload: JSON.stringify({
          reportRunId: delivery.reportRunId,
          recipientEmail: delivery.recipientEmail,
          deliveryMode: "DIRECT_RECOVERY",
          sent: resend.transportResult.sent,
        }),
      },
    });

    return {
      sent: resend.transportResult.sent ? 1 : 0,
      failed: resend.transportResult.sent ? 0 : 1,
      queued: 0,
      shareUrl: resend.shareUrl,
    };
  },
  async getPublicSharedRun(
    shareToken: string,
    accessCode?: string | null,
    recipientEmail?: string | null,
    accessMeta?: {
      ipAddress?: string | null;
      userAgent?: string | null;
    },
  ) {
    const delivery = await db.reportRunDelivery.findFirst({
      where: {
        shareToken,
        status: "SENT",
      },
      include: {
        reportRun: {
          include: {
            report: {
              select: {
                id: true,
                name: true,
                category: true,
                allowedRecipientDomains: true,
                publicShareRequireRecipientMatch: true,
                publicShareAllowedViewerEmails: true,
                recipients: true,
              },
            },
          },
        },
        shareAccesses: {
          orderBy: { accessedAt: "desc" },
          take: 5,
        },
      },
    });

    if (delivery?.reportRun?.storageUrl) {
      let verifiedViewer = {
        recipientEmail:
          String(recipientEmail ?? "")
            .trim()
            .toLowerCase() || null,
      };
      if (
        delivery.shareExpiresAt &&
        new Date(delivery.shareExpiresAt).getTime() < Date.now()
      ) {
        throw new Error("Shared report link has expired.");
      }
      if (delivery.shareRevokedAt) {
        throw new Error("Shared report link has been revoked.");
      }
      if (delivery.shareAccessCodeHash) {
        if (delivery.shareVerificationLockedAt) {
          throw new Error("Shared report verification has been locked.");
        }
        if (!accessCode) {
          throw new Error("Shared report verification required.");
        }
        verifiedViewer = validatePublicShareViewer({
          recipientEmail,
          allowedRecipientDomains: readScopedRecipients(
            delivery.reportRun.report?.allowedRecipientDomains,
          ),
          requireRecipientMatch: true,
          configuredRecipients: [delivery.recipientEmail],
          allowedViewerEmails: [delivery.recipientEmail],
        });
        const providedHash = Buffer.from(hashShareAccessCode(accessCode));
        const expectedHash = Buffer.from(
          String(delivery.shareAccessCodeHash ?? ""),
        );
        if (
          providedHash.length !== expectedHash.length ||
          !timingSafeEqual(providedHash, expectedHash)
        ) {
          const nextAttempts =
            Number(delivery.shareVerificationAttempts ?? 0) + 1;
          await db.reportRunDelivery.update({
            where: { id: delivery.id },
            data: {
              shareVerificationAttempts: nextAttempts,
              shareVerificationLockedAt:
                nextAttempts >= REPORT_SHARE_MAX_VERIFICATION_ATTEMPTS
                  ? new Date()
                  : null,
            },
          });
          throw new Error("Invalid shared report verification code.");
        }

        if (delivery.shareVerificationAttempts) {
          await db.reportRunDelivery.update({
            where: { id: delivery.id },
            data: {
              shareVerificationAttempts: 0,
              shareVerificationLockedAt: null,
            },
          });
        }
      }

      await db.reportRunShareAccess.create({
        data: {
          tenantId: delivery.tenantId,
          reportRunId: delivery.reportRunId,
          reportRunDeliveryId: delivery.id,
          recipientEmail:
            verifiedViewer.recipientEmail ?? delivery.recipientEmail,
          ipAddress: accessMeta?.ipAddress
            ? String(accessMeta.ipAddress).slice(0, 128)
            : null,
          userAgent: accessMeta?.userAgent
            ? String(accessMeta.userAgent).slice(0, 512)
            : null,
        },
      });

      await prisma.auditLog.create({
        data: {
          tenantId: delivery.tenantId,
          actorId: null,
          action: "reports.run.delivery_share_access",
          entityType: "report_run_delivery",
          entityId: delivery.id,
          payload: JSON.stringify({
            reportRunId: delivery.reportRunId,
            recipientEmail:
              verifiedViewer.recipientEmail ?? delivery.recipientEmail,
            ipAddress: accessMeta?.ipAddress ?? null,
            userAgent: accessMeta?.userAgent ?? null,
          }),
        },
      });

      const accessEntries = [
        {
          accessedAt: new Date(),
          recipientEmail:
            verifiedViewer.recipientEmail ?? delivery.recipientEmail,
          ipAddress: accessMeta?.ipAddress
            ? String(accessMeta.ipAddress).slice(0, 128)
            : null,
          userAgent: accessMeta?.userAgent
            ? String(accessMeta.userAgent).slice(0, 512)
            : null,
        },
        ...(Array.isArray(delivery.shareAccesses)
          ? delivery.shareAccesses
          : []),
      ];

      return {
        id: delivery.reportRun.id,
        status: delivery.reportRun.status,
        outputFormat: delivery.reportRun.outputFormat,
        storageUrl: delivery.reportRun.storageUrl,
        storageKey: delivery.reportRun.storageKey,
        tenantId: delivery.tenantId,
        generatedSummary: delivery.reportRun.generatedSummary,
        createdAt: delivery.reportRun.createdAt,
        completedAt: delivery.reportRun.completedAt,
        sharedAt: delivery.sentAt ?? delivery.createdAt,
        publicShareExpiresAt: delivery.shareExpiresAt,
        shareRevokedAt: delivery.shareRevokedAt,
        shareAccessCount: accessEntries.length,
        latestShareAccessAt: accessEntries[0]?.accessedAt ?? null,
        recentShareAccesses: accessEntries.slice(0, 5),
        accessScope: "RECIPIENT",
        report: delivery.reportRun.report,
      };
    }

    const run = await db.reportRun.findFirst({
      where: {
        publicShareToken: shareToken,
        publicShareEnabled: true,
        status: "SUCCEEDED",
      },
      include: {
        report: {
          select: {
            id: true,
            name: true,
            category: true,
            recipients: true,
            allowedRecipientDomains: true,
            publicShareRequireRecipientMatch: true,
            publicShareAllowedViewerEmails: true,
          },
        },
        shareAccesses: {
          orderBy: { accessedAt: "desc" },
          take: 5,
        },
      },
    });

    if (!run || !run.storageUrl) {
      throw new Error("Shared report not found.");
    }

    if (
      run.publicShareExpiresAt &&
      new Date(run.publicShareExpiresAt).getTime() < Date.now()
    ) {
      throw new Error("Shared report link has expired.");
    }

    const verifiedViewer = validatePublicShareViewer({
      recipientEmail,
      allowedRecipientDomains: readScopedRecipients(
        run.report?.allowedRecipientDomains,
      ),
      requireRecipientMatch: Boolean(
        run.report?.publicShareRequireRecipientMatch,
      ),
      configuredRecipients: readScopedRecipients(run.report?.recipients),
      allowedViewerEmails: readScopedRecipients(
        run.report?.publicShareAllowedViewerEmails,
      ),
    });

    await db.reportRunShareAccess.create({
      data: {
        tenantId: run.tenantId,
        reportRunId: run.id,
        recipientEmail: verifiedViewer.recipientEmail,
        ipAddress: accessMeta?.ipAddress
          ? String(accessMeta.ipAddress).slice(0, 128)
          : null,
        userAgent: accessMeta?.userAgent
          ? String(accessMeta.userAgent).slice(0, 512)
          : null,
      },
    });

    await prisma.auditLog.create({
      data: {
        tenantId: run.tenantId,
        actorId: null,
        action: "reports.run.share_access",
        entityType: "report_run",
        entityId: run.id,
        payload: JSON.stringify({
          recipientEmail: verifiedViewer.recipientEmail,
          ipAddress: accessMeta?.ipAddress ?? null,
          userAgent: accessMeta?.userAgent ?? null,
        }),
      },
    });

    const accessEntries = [
      {
        accessedAt: new Date(),
        recipientEmail: verifiedViewer.recipientEmail,
        ipAddress: accessMeta?.ipAddress
          ? String(accessMeta.ipAddress).slice(0, 128)
          : null,
        userAgent: accessMeta?.userAgent
          ? String(accessMeta.userAgent).slice(0, 512)
          : null,
      },
      ...(Array.isArray(run.shareAccesses) ? run.shareAccesses : []),
    ];

    return {
      id: run.id,
      status: run.status,
      outputFormat: run.outputFormat,
      storageUrl: run.storageUrl,
      storageKey: run.storageKey,
      tenantId: run.tenantId,
      generatedSummary: run.generatedSummary,
      createdAt: run.createdAt,
      completedAt: run.completedAt,
      sharedAt: run.sharedAt,
      publicShareExpiresAt: run.publicShareExpiresAt,
      shareRevokedAt: null,
      shareAccessCount: accessEntries.length,
      latestShareAccessAt: accessEntries[0]?.accessedAt ?? null,
      recentShareAccesses: accessEntries.slice(0, 5),
      accessScope: "RUN",
      report: run.report,
    };
  },
  async createPublicSharedDownload(
    shareToken: string,
    accessCode?: string | null,
    recipientEmail?: string | null,
  ) {
    const shared = await this.getPublicSharedRun(
      shareToken,
      accessCode,
      recipientEmail,
    );

    if (!shared.storageKey) {
      return {
        downloadUrl: shared.storageUrl,
      };
    }

    const signed = await getSignedDownloadUrl(
      shared.tenantId,
      shared.storageKey,
      300,
    );
    return {
      downloadUrl: signed.downloadUrl,
    };
  },
  async updateReportDefinition(
    session: RequestSession,
    reportId: string,
    input: UpdateReportDefinitionInput,
  ) {
    const existing = await db.reportDefinition.findFirst({
      where: { id: reportId, tenantId: session.tenant.id },
    });

    if (!existing) {
      throw new Error("Report not found.");
    }

    const hasScheduleInput =
      input.schedule !== undefined ||
      input.scheduleEnabled !== undefined ||
      input.scheduleCadence !== undefined ||
      input.scheduleDayOfWeek !== undefined ||
      input.scheduleDayOfMonth !== undefined ||
      input.scheduleHour !== undefined ||
      input.scheduleMinute !== undefined ||
      input.scheduleTimezone !== undefined ||
      input.scheduleAutoDeliver !== undefined ||
      input.scheduleStartDate !== undefined ||
      input.scheduleEndDate !== undefined ||
      input.allowedRecipientDomains !== undefined;

    const recipients =
      input.recipients !== undefined
        ? normalizeRecipientEmails(input.recipients)
        : normalizeRecipientEmails(readScopedRecipients(existing.recipients));
    const allowedRecipientDomains =
      input.allowedRecipientDomains !== undefined
        ? normalizeRecipientDomains(input.allowedRecipientDomains)
        : normalizeRecipientDomains(
            readScopedRecipients(existing.allowedRecipientDomains),
          );
    const approvalEscalationEmails =
      input.approvalEscalationEmails !== undefined
        ? normalizeRecipientEmails(input.approvalEscalationEmails)
        : normalizeRecipientEmails(
            readScopedRecipients(existing.approvalEscalationEmails),
          );
    const publicShareAllowedViewerEmails =
      input.publicShareAllowedViewerEmails !== undefined
        ? normalizeRecipientEmails(input.publicShareAllowedViewerEmails)
        : normalizeRecipientEmails(
            readScopedRecipients(existing.publicShareAllowedViewerEmails),
          );

    assertRecipientDomainsAllowed(recipients, allowedRecipientDomains);
    assertRecipientDomainsAllowed(
      publicShareAllowedViewerEmails,
      allowedRecipientDomains,
    );

    const updated = await db.reportDefinition.update({
      where: { id: existing.id },
      data: {
        name: input.name,
        category: input.category,
        format: input.format,
        approvalRequiredForDelivery: input.approvalRequiredForDelivery,
        approvalRequiredForPublicShare: input.approvalRequiredForPublicShare,
        approvalEscalationEmails,
        publicShareRequireRecipientMatch:
          input.publicShareRequireRecipientMatch,
        publicShareAllowedViewerEmails,
        ...(hasScheduleInput
          ? buildSchedulePersistence({
              schedule: input.schedule ?? existing.schedule,
              scheduleEnabled:
                input.scheduleEnabled ?? existing.scheduleEnabled,
              scheduleCadence:
                input.scheduleCadence ?? existing.scheduleCadence,
              scheduleDayOfWeek:
                input.scheduleDayOfWeek ?? existing.scheduleDayOfWeek,
              scheduleDayOfMonth:
                input.scheduleDayOfMonth ?? existing.scheduleDayOfMonth,
              scheduleHour: input.scheduleHour ?? existing.scheduleHour,
              scheduleMinute: input.scheduleMinute ?? existing.scheduleMinute,
              scheduleTimezone:
                input.scheduleTimezone ?? existing.scheduleTimezone,
              scheduleAutoDeliver:
                input.scheduleAutoDeliver ?? existing.scheduleAutoDeliver,
              scheduleStartDate:
                input.scheduleStartDate ?? existing.scheduleStartDate,
              scheduleEndDate:
                input.scheduleEndDate ?? existing.scheduleEndDate,
              allowedRecipientDomains,
            })
          : {}),
        ...(hasScheduleInput ? {} : { allowedRecipientDomains }),
        recipients,
        definition: input.definition,
      },
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "reports.definition.update",
        entityType: "report_definition",
        entityId: updated.id,
        payload: JSON.stringify({ updatedFields: Object.keys(input) }),
      },
    });

    return updated;
  },

  async runReport(
    session: RequestSession,
    reportId: string,
    input: RunReportInput,
  ) {
    const report = await db.reportDefinition.findFirst({
      where: { id: reportId, tenantId: session.tenant.id },
    });

    if (!report) {
      throw new Error("Report not found.");
    }
    return this.queueRun(
      session,
      {
        id: report.id,
        name: report.name,
        approvalRequiredForDelivery: report.approvalRequiredForDelivery,
        approvalRequiredForPublicShare: report.approvalRequiredForPublicShare,
      },
      input.outputFormat,
    );
  },

  async exportReportNow(
    session: RequestSession,
    reportId: string,
    input: RunReportInput,
  ) {
    const report = await db.reportDefinition.findFirst({
      where: { id: reportId, tenantId: session.tenant.id },
    });

    if (!report) {
      throw new Error("Report not found.");
    }

    if (isQueueEnabled()) {
      const queued = await queueRunForTenant({
        tenantId: session.tenant.id,
        actorId: session.user.id,
        reportId: report.id,
        reportName: report.name,
        outputFormat: input.outputFormat,
        reason: "Queued for immediate export generation.",
        approvalRequiredForDelivery: Boolean(
          report.approvalRequiredForDelivery,
        ),
        approvalRequiredForPublicShare: Boolean(
          report.approvalRequiredForPublicShare,
        ),
      });

      await atmaIngestService.addPersonalMemory(session, {
        source: "DOC",
        title: `Report export queued: ${report.name}`,
        content: `Queued immediate ${queued.outputFormat} export generation for report ${report.name}.`,
        tags: [
          "reports",
          "queued",
          "export",
          queued.outputFormat.toLowerCase(),
        ],
      });

      return queued;
    }

    const created = await db.reportRun.create({
      data: {
        tenantId: session.tenant.id,
        reportId: report.id,
        status: "RUNNING",
        outputFormat: input.outputFormat,
        generatedSummary: "Generating report export now.",
        deliveryApprovalStatus: getRequiredApprovalStatus(
          Boolean(report.approvalRequiredForDelivery),
        ),
        shareApprovalStatus: getRequiredApprovalStatus(
          Boolean(report.approvalRequiredForPublicShare),
        ),
      },
    });

    return finalizeReportRun(
      session,
      created,
      report,
      session.user.id,
      "reports.run.export_now",
    );
  },

  async processQueuedRun(tenantId: string, runId: string, initiatedBy: string) {
    const session = createSystemSession(tenantId, initiatedBy);
    const run = await db.reportRun.findFirst({
      where: { id: runId, tenantId },
      include: {
        report: true,
      },
    });

    if (!run || !run.report) {
      throw new Error("Report run not found.");
    }

    return finalizeReportRun(
      session,
      run,
      run.report,
      initiatedBy,
      "reports.run.complete",
    );
  },

  async processQueuedDelivery(input: {
    tenantId: string;
    actorId: string;
    runId: string;
    recipients: string[];
    deliveryMode: string;
  }) {
    const run = await db.reportRun.findFirst({
      where: { id: input.runId, tenantId: input.tenantId },
      include: {
        report: true,
      },
    });

    if (!run || !run.report) {
      throw new Error("Report run not found.");
    }

    if (run.status !== "SUCCEEDED" || !run.storageUrl) {
      throw new Error("Only completed stored report runs can be delivered.");
    }

    const deliveries = [];
    const recipients = assertRecipientDomainsAllowed(
      input.recipients,
      readScopedRecipients(run.report.allowedRecipientDomains),
    ).allowed;

    for (const recipientEmail of recipients) {
      const result = await issueRecipientDeliveryShare({
        tenantId: input.tenantId,
        run,
        recipientEmail,
        deliveryMode: input.deliveryMode,
      });

      deliveries.push(result.delivery);
    }

    await prisma.auditLog.create({
      data: {
        tenantId: input.tenantId,
        actorId: input.actorId,
        action:
          input.deliveryMode === "AUTOMATIC"
            ? "reports.run.auto_deliver"
            : "reports.run.deliver",
        entityType: "report_run",
        entityId: run.id,
        payload: JSON.stringify({
          recipients: deliveries.map((item: any) => item.recipientEmail),
          sent: deliveries.filter((item: any) => item.status === "SENT").length,
          failed: deliveries.filter((item: any) => item.status === "FAILED")
            .length,
          deliveryMode: input.deliveryMode,
        }),
      },
    });

    return {
      sent: deliveries.filter((item: any) => item.status === "SENT").length,
      failed: deliveries.filter((item: any) => item.status === "FAILED").length,
      items: deliveries,
    };
  },
};
