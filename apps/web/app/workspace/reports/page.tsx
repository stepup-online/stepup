"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { SiteFrame } from "../../../components/site-frame";
import { authorizedRequest } from "../../../lib/auth/api";
import { getAuthToken } from "../../../lib/auth/storage";

const REPORT_WEEKDAY_OPTIONS = [
  { value: 0, label: "Sunday" },
  { value: 1, label: "Monday" },
  { value: 2, label: "Tuesday" },
  { value: 3, label: "Wednesday" },
  { value: 4, label: "Thursday" },
  { value: 5, label: "Friday" },
  { value: 6, label: "Saturday" }
] as const;
type ReportScheduleCadence = "MANUAL" | "DAILY" | "WEEKLY" | "MONTHLY";

type ReportRun = {
  id: string;
  status: string;
  outputFormat: string;
  storageUrl: string | null;
  generatedSummary: string | null;
  createdAt: string;
  completedAt?: string | null;
  error?: string | null;
  publicShareToken?: string | null;
  publicShareEnabled?: boolean;
  publicShareExpiresAt?: string | null;
  sharedAt?: string | null;
  deliveryApprovalStatus?: "NOT_REQUIRED" | "PENDING" | "APPROVED";
  deliveryApprovalRequestedAt?: string | null;
  deliveryApprovedAt?: string | null;
  deliveryApprovedBy?: string | null;
  deliveryApprovalEscalatedAt?: string | null;
  shareApprovalStatus?: "NOT_REQUIRED" | "PENDING" | "APPROVED";
  shareApprovalRequestedAt?: string | null;
  shareApprovedAt?: string | null;
  shareApprovedBy?: string | null;
  shareApprovalEscalatedAt?: string | null;
  shareAccesses?: Array<{
    id?: string;
    accessedAt: string;
    ipAddress?: string | null;
    userAgent?: string | null;
  }>;
  report?: {
    id: string;
    name: string;
    category: string;
  };
  deliveries?: Array<{
    id: string;
    recipientEmail: string;
    status: string;
    deliveryMode: string;
    shareVerificationAttempts?: number;
    shareVerificationLockedAt?: string | null;
    shareToken?: string | null;
    shareUrl?: string | null;
    shareExpiresAt?: string | null;
    shareRevokedAt?: string | null;
    error?: string | null;
    sentAt?: string | null;
    createdAt: string;
  }>;
};

type ReportDefinition = {
  id: string;
  name: string;
  category: string;
  format: string;
  schedule: string | null;
  scheduleEnabled?: boolean;
  scheduleCadence?: ReportScheduleCadence | null;
  scheduleDayOfWeek?: number | null;
  scheduleDayOfMonth?: number | null;
  scheduleHour?: number | null;
  scheduleMinute?: number | null;
  scheduleTimezone?: string | null;
  scheduleAutoDeliver?: boolean;
  scheduleStartDate?: string | null;
  scheduleEndDate?: string | null;
  allowedRecipientDomains?: string[];
  approvalRequiredForDelivery?: boolean;
  approvalRequiredForPublicShare?: boolean;
  approvalEscalationEmails?: string[];
  publicShareRequireRecipientMatch?: boolean;
  publicShareAllowedViewerEmails?: string[];
  recipients?: string[];
  lastGeneratedAt: string | null;
  runs: ReportRun[];
  governance?: {
    approvalRequiredForDelivery: boolean;
    approvalRequiredForPublicShare: boolean;
    approvalEscalationEmails: string[];
    publicShareRequireRecipientMatch: boolean;
    publicShareAllowedViewerEmails: string[];
  };
  runSummary?: {
    totalRuns: number;
    succeededRuns: number;
    failedRuns: number;
    queuedRuns: number;
    latestRunStatus: string | null;
    latestRunAt: string | null;
    latestStorageUrl: string | null;
    storageHealthyRuns: number;
  };
  scheduleSummary?: {
    enabled: boolean;
    cadence: string;
    label?: string;
    isDue: boolean;
    dueReason: string;
    autoDeliver?: boolean;
    windowStatus?: "ACTIVE" | "BEFORE_START" | "ENDED" | "MANUAL";
    windowStartDate?: string | null;
    windowEndDate?: string | null;
    nextRunAt?: string | null;
    lastScheduledAt?: string | null;
  };
};
type ReportTemplate = {
  id: string;
  name: string;
  category: string;
  format: string;
  schedule: string;
  scheduleEnabled?: boolean;
  scheduleCadence?: ReportScheduleCadence | null;
  scheduleDayOfWeek?: number | null;
  scheduleDayOfMonth?: number | null;
  scheduleHour?: number | null;
  scheduleMinute?: number | null;
  scheduleTimezone?: string | null;
  recipients: string[];
  definition: Record<string, unknown>;
  scheduleSummary?: {
    enabled: boolean;
    cadence: string;
    label?: string;
    isDue: boolean;
    dueReason: string;
    autoDeliver?: boolean;
    windowStatus?: "ACTIVE" | "BEFORE_START" | "ENDED" | "MANUAL";
    windowStartDate?: string | null;
    windowEndDate?: string | null;
    nextRunAt?: string | null;
    lastScheduledAt?: string | null;
  };
};
type ReportsSchedulerStatus = {
  enabled: boolean;
  queueEnabled: boolean;
  schedulerConfigured: boolean;
  intervalSeconds: number;
  mode: string;
  reason: string;
};

type ReportOpsItem = {
  id: string;
  name: string;
  category: string;
  priority: "CRITICAL" | "HIGH" | "MEDIUM";
  reasons: string[];
  latestRunStatus: string | null;
  latestRunAt: string | null;
  nextRunAt: string | null;
};

type ReportOpsQueue = {
  items: ReportOpsItem[];
  total: number;
  critical: number;
  high: number;
  medium: number;
};

type ReportDrilldown = {
  reportId: string;
  governance: {
    approvalRequiredForDelivery: boolean;
    approvalRequiredForPublicShare: boolean;
    approvalEscalationEmails: string[];
    publicShareRequireRecipientMatch: boolean;
    publicShareAllowedViewerEmails: string[];
  };
  approvals: {
    pendingDeliveryRuns: number;
    pendingShareRuns: number;
    latestDeliveryApprovalStatus: string;
    latestShareApprovalStatus: string;
  };
  runs: {
    total: number;
    byStatus: Record<string, number>;
    latestCreatedAt: string | null;
    latestCompletedAt: string | null;
  };
  deliveries: {
    total: number;
    byStatus: Record<string, number>;
    byMode: Record<string, number>;
    lastSentAt: string | null;
    recentFailureRecipients: Array<{
      recipientEmail: string;
      error: string | null;
      createdAt: string;
    }>;
  };
  sharing: {
    totalAccesses: number;
    lastAccessAt: string | null;
    uniqueRecipients: number;
  };
};

function parseCommaSeparatedValues(value: FormDataEntryValue | null) {
  return String(value ?? "")
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
}

export default function WorkspaceReportsPage() {
  const [reports, setReports] = useState<ReportDefinition[]>([]);
  const [templates, setTemplates] = useState<ReportTemplate[]>([]);
  const [recentRuns, setRecentRuns] = useState<ReportRun[]>([]);
  const [schedulerStatus, setSchedulerStatus] = useState<ReportsSchedulerStatus | null>(null);
  const [opsQueue, setOpsQueue] = useState<ReportOpsQueue | null>(null);
  const [drilldown, setDrilldown] = useState<ReportDrilldown | null>(null);
  const [runFilter, setRunFilter] = useState("ALL");
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeReportId, setActiveReportId] = useState("");

  const activeReport = reports.find((report) => report.id === activeReportId) ?? reports[0] ?? null;

  async function loadReports() {
    const token = getAuthToken();
    if (!token) {
      setError("Sign in first to open StepUp Reports.");
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const [result, templatesResult, schedulerResult, opsResult] = await Promise.all([
        authorizedRequest<ReportDefinition[]>("/api/v1/reports", token),
        authorizedRequest<ReportTemplate[]>("/api/v1/reports/templates", token),
        authorizedRequest<ReportsSchedulerStatus>("/api/v1/reports/scheduler-status", token),
        authorizedRequest<ReportOpsQueue>("/api/v1/reports/ops-queue", token)
      ]);
      setReports(result);
      setTemplates(templatesResult);
      setSchedulerStatus(schedulerResult);
      setOpsQueue(opsResult);
      const runParams = new URLSearchParams({
        limit: "12",
        ...(runFilter !== "ALL" ? { status: runFilter } : {})
      });
      const runsResult = await authorizedRequest<{ items: ReportRun[] }>(`/api/v1/reports/runs?${runParams.toString()}`, token);
      setRecentRuns(runsResult.items);
      if (!activeReportId && result[0]?.id) {
        setActiveReportId(result[0].id);
      }
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Unable to load reports.");
    } finally {
      setLoading(false);
    }
  }

  async function loadReportDrilldown(reportId: string) {
    const token = getAuthToken();
    if (!token) return;
    try {
      const result = await authorizedRequest<ReportDrilldown>(`/api/v1/reports/${reportId}/drilldown`, token);
      setDrilldown(result);
    } catch {
      setDrilldown(null);
    }
  }

  useEffect(() => {
    void loadReports();
  }, [runFilter]);

  useEffect(() => {
    if (activeReport?.id) {
      void loadReportDrilldown(activeReport.id);
    } else {
      setDrilldown(null);
    }
  }, [activeReport?.id]);

  function parseSchedulePayload(formData: FormData) {
    const cadence = String(formData.get("scheduleCadence") ?? "MANUAL").trim().toUpperCase() as ReportScheduleCadence;
    const enabled = cadence !== "MANUAL";
    const dayOfWeek = Number(formData.get("scheduleDayOfWeek") ?? 1);
    const dayOfMonth = Number(formData.get("scheduleDayOfMonth") ?? 1);
    const hour = Number(formData.get("scheduleHour") ?? 9);
    const minute = Number(formData.get("scheduleMinute") ?? 0);
    const timezone = String(formData.get("scheduleTimezone") ?? "Asia/Calcutta").trim() || "Asia/Calcutta";
    const startDate = String(formData.get("scheduleStartDate") ?? "").trim();
    const endDate = String(formData.get("scheduleEndDate") ?? "").trim();

    return {
      scheduleEnabled: enabled,
      scheduleCadence: cadence,
      scheduleDayOfWeek: cadence === "WEEKLY" ? dayOfWeek : undefined,
      scheduleDayOfMonth: cadence === "MONTHLY" ? dayOfMonth : undefined,
      scheduleHour: enabled ? hour : undefined,
      scheduleMinute: enabled ? minute : undefined,
      scheduleTimezone: enabled ? timezone : undefined,
      scheduleAutoDeliver: enabled ? String(formData.get("scheduleAutoDeliver") ?? "false") === "true" : false,
      scheduleStartDate: enabled && startDate ? startDate : undefined,
      scheduleEndDate: enabled && endDate ? endDate : undefined,
      allowedRecipientDomains: parseCommaSeparatedValues(formData.get("allowedRecipientDomains"))
    };
  }

  async function handleCreateReport(formData: FormData) {
    const token = getAuthToken();
    if (!token) return;

    setMessage("Creating report definition...");

    try {
      await authorizedRequest("/api/v1/reports", token, {
        method: "POST",
        body: JSON.stringify({
          name: String(formData.get("name") ?? "").trim(),
          category: String(formData.get("category") ?? "").trim() || "OPERATIONS",
          format: String(formData.get("format") ?? "PDF").trim(),
          ...parseSchedulePayload(formData),
          recipients: parseCommaSeparatedValues(formData.get("recipients")),
          approvalRequiredForDelivery: String(formData.get("approvalRequiredForDelivery") ?? "false") === "true",
          approvalRequiredForPublicShare: String(formData.get("approvalRequiredForPublicShare") ?? "false") === "true",
          approvalEscalationEmails: parseCommaSeparatedValues(formData.get("approvalEscalationEmails")),
          publicShareRequireRecipientMatch: String(formData.get("publicShareRequireRecipientMatch") ?? "false") === "true",
          publicShareAllowedViewerEmails: parseCommaSeparatedValues(formData.get("publicShareAllowedViewerEmails")),
          definition: {
            source: String(formData.get("source") ?? "stepup"),
            filters: []
          }
        })
      });
      setMessage("Report definition created.");
      await loadReports();
    } catch (requestError) {
      setMessage(requestError instanceof Error ? requestError.message : "Unable to create report.");
    }
  }

  async function handleCreateFromTemplate(template: ReportTemplate) {
    const token = getAuthToken();
    if (!token) return;

    setMessage(`Creating report from ${template.name}...`);

    try {
      await authorizedRequest("/api/v1/reports", token, {
        method: "POST",
        body: JSON.stringify({
          name: template.name,
          category: template.category,
          format: template.format,
          scheduleEnabled: template.scheduleEnabled ?? false,
          scheduleCadence: template.scheduleCadence ?? "MANUAL",
          scheduleDayOfWeek: template.scheduleDayOfWeek ?? undefined,
          scheduleDayOfMonth: template.scheduleDayOfMonth ?? undefined,
          scheduleHour: template.scheduleHour ?? undefined,
          scheduleMinute: template.scheduleMinute ?? undefined,
          scheduleTimezone: template.scheduleTimezone ?? undefined,
          recipients: template.recipients,
          definition: template.definition
        })
      });
      setMessage(`Created report from ${template.name}.`);
      await loadReports();
    } catch (requestError) {
      setMessage(requestError instanceof Error ? requestError.message : "Unable to create report from template.");
    }
  }

  async function handleSweepDueReports() {
    const token = getAuthToken();
    if (!token) return;

    setMessage("Checking for due scheduled reports...");

    try {
      const result = await authorizedRequest<{ checked: number; queued: number }>("/api/v1/reports/sweep-due", token, {
        method: "POST"
      });
      setMessage(`Checked ${result.checked} reports and queued ${result.queued} due runs.`);
      await loadReports();
    } catch (requestError) {
      setMessage(requestError instanceof Error ? requestError.message : "Unable to sweep due reports.");
    }
  }

  async function handleRunReport(outputFormat: string) {
    const token = getAuthToken();
    if (!token || !activeReport) return;

    setMessage("Running report...");

    try {
      await authorizedRequest(`/api/v1/reports/${activeReport.id}/runs`, token, {
        method: "POST",
        body: JSON.stringify({ outputFormat })
      });
      setMessage(`Generated ${outputFormat} report.`);
      await loadReports();
    } catch (requestError) {
      setMessage(requestError instanceof Error ? requestError.message : "Unable to run report.");
    }
  }

  async function handleExportNow(outputFormat: string) {
    const token = getAuthToken();
    if (!token || !activeReport) return;

    setMessage("Generating export now...");

    try {
      const run = await authorizedRequest<ReportRun>(`/api/v1/reports/${activeReport.id}/export-now`, token, {
        method: "POST",
        body: JSON.stringify({ outputFormat })
      });
      setMessage(
        run.status === "QUEUED"
          ? `${outputFormat} export queued for background generation.`
          : run.storageUrl
            ? `Generated ${outputFormat} export.`
            : `Finished ${outputFormat} export.`
      );
      await loadReports();
    } catch (requestError) {
      setMessage(requestError instanceof Error ? requestError.message : "Unable to export report now.");
    }
  }

  async function handleUpdateReport(formData: FormData) {
    const token = getAuthToken();
    if (!token || !activeReport) return;

    setMessage("Updating report definition...");

    try {
      await authorizedRequest(`/api/v1/reports/${activeReport.id}`, token, {
        method: "PATCH",
        body: JSON.stringify({
          name: String(formData.get("name") ?? "").trim(),
          category: String(formData.get("category") ?? "").trim() || undefined,
          format: String(formData.get("format") ?? "").trim() || undefined,
          ...parseSchedulePayload(formData),
          recipients: parseCommaSeparatedValues(formData.get("recipients")),
          approvalRequiredForDelivery: String(formData.get("approvalRequiredForDelivery") ?? "false") === "true",
          approvalRequiredForPublicShare: String(formData.get("approvalRequiredForPublicShare") ?? "false") === "true",
          approvalEscalationEmails: parseCommaSeparatedValues(formData.get("approvalEscalationEmails")),
          publicShareRequireRecipientMatch: String(formData.get("publicShareRequireRecipientMatch") ?? "false") === "true",
          publicShareAllowedViewerEmails: parseCommaSeparatedValues(formData.get("publicShareAllowedViewerEmails"))
        })
      });
      setMessage("Report definition updated.");
      await loadReports();
    } catch (requestError) {
      setMessage(requestError instanceof Error ? requestError.message : "Unable to update report.");
    }
  }

  async function handleShareRun(runId: string, enabled: boolean) {
    const token = getAuthToken();
    if (!token) return;

    setMessage(enabled ? "Enabling public run-wide share..." : "Disabling public run-wide share...");

    try {
      const updated = await authorizedRequest<ReportRun>(`/api/v1/reports/runs/${runId}/share`, token, {
        method: "POST",
        body: JSON.stringify({ enabled, expiryHours: 24 * 7 })
      });
      if (enabled && updated.publicShareToken) {
        const shareUrl = `${window.location.origin}/reports/shared/${updated.publicShareToken}`;
        await navigator.clipboard.writeText(shareUrl).catch(() => undefined);
        setMessage("Public run-wide share link created for 7 days and copied. Delivery links stay recipient-scoped.");
      } else {
        setMessage("Public run-wide share link disabled.");
      }
      await loadReports();
    } catch (requestError) {
      setMessage(requestError instanceof Error ? requestError.message : "Unable to update sharing.");
    }
  }

  async function handleDeliverRun(runId: string) {
    const token = getAuthToken();
    if (!token) return;

    setMessage("Sending report to configured recipients...");

    try {
      const result = await authorizedRequest<{ sent?: number; failed?: number; queued?: number }>(`/api/v1/reports/runs/${runId}/deliver`, token, {
        method: "POST",
        body: JSON.stringify({})
      });
      setMessage(
        result.queued
          ? `Report delivery queued for ${result.queued} recipients.`
          : `Report delivery finished: ${result.sent ?? 0} sent, ${result.failed ?? 0} failed.`
      );
      await loadReports();
    } catch (requestError) {
      setMessage(requestError instanceof Error ? requestError.message : "Unable to deliver report.");
    }
  }

  async function handleRetryRun(runId: string) {
    const token = getAuthToken();
    if (!token) return;

    setMessage("Re-queueing report run...");

    try {
      await authorizedRequest(`/api/v1/reports/runs/${runId}/retry`, token, {
        method: "POST"
      });
      setMessage("Report run re-queued.");
      await loadReports();
    } catch (requestError) {
      setMessage(requestError instanceof Error ? requestError.message : "Unable to re-queue report run.");
    }
  }

  async function handleRetryFailedDeliveries(runId: string) {
    const token = getAuthToken();
    if (!token) return;

    setMessage("Retrying failed report deliveries...");

    try {
      const result = await authorizedRequest<{ sent?: number; failed?: number; queued?: number }>(`/api/v1/reports/runs/${runId}/deliveries/retry`, token, {
        method: "POST"
      });
      setMessage(
        result.queued
          ? `Delivery retry queued for ${result.queued} recipients.`
          : `Delivery retry finished: ${result.sent ?? 0} sent, ${result.failed ?? 0} failed.`
      );
      await loadReports();
    } catch (requestError) {
      setMessage(requestError instanceof Error ? requestError.message : "Unable to retry failed report deliveries.");
    }
  }

  async function handleRevokeDeliveryLink(deliveryId: string) {
    const token = getAuthToken();
    if (!token) return;

    setMessage("Revoking recipient delivery link...");

    try {
      await authorizedRequest(`/api/v1/reports/deliveries/${deliveryId}/revoke`, token, {
        method: "POST"
      });
      setMessage("Recipient-scoped delivery link revoked.");
      await loadReports();
    } catch (requestError) {
      setMessage(requestError instanceof Error ? requestError.message : "Unable to revoke recipient delivery link.");
    }
  }

  async function handleRetryDelivery(deliveryId: string) {
    const token = getAuthToken();
    if (!token) return;

    setMessage("Retrying recipient delivery...");

    try {
      const result = await authorizedRequest<{ sent?: number; failed?: number; queued?: number }>(
        `/api/v1/reports/deliveries/${deliveryId}/retry`,
        token,
        {
          method: "POST"
        }
      );
      setMessage(
        result.queued
          ? `Recipient delivery retry queued for ${result.queued} recipient.`
          : `Recipient delivery retry finished: ${result.sent ?? 0} sent, ${result.failed ?? 0} failed.`
      );
      await loadReports();
    } catch (requestError) {
      setMessage(requestError instanceof Error ? requestError.message : "Unable to retry recipient delivery.");
    }
  }

  async function handleResetDeliveryVerification(deliveryId: string) {
    const token = getAuthToken();
    if (!token) return;

    setMessage("Resetting recipient verification lock...");

    try {
      await authorizedRequest(`/api/v1/reports/deliveries/${deliveryId}/reset-verification`, token, {
        method: "POST"
      });
      setMessage("Recipient verification state reset.");
      await loadReports();
    } catch (requestError) {
      setMessage(requestError instanceof Error ? requestError.message : "Unable to reset recipient verification.");
    }
  }

  async function handleResendDeliveryShare(deliveryId: string) {
    const token = getAuthToken();
    if (!token) return;

    setMessage("Reissuing recipient access link and code...");

    try {
      const result = await authorizedRequest<{ sent?: number; failed?: number; shareUrl?: string }>(
        `/api/v1/reports/deliveries/${deliveryId}/resend-share`,
        token,
        {
          method: "POST"
        }
      );
      setMessage(
        result.sent
          ? "Recipient access link reissued."
          : `Recipient access resend failed.${result.failed ? ` Failed: ${result.failed}.` : ""}`
      );
      await loadReports();
    } catch (requestError) {
      setMessage(requestError instanceof Error ? requestError.message : "Unable to resend recipient access.");
    }
  }

  async function handleApproveRunAction(runId: string, action: "delivery" | "share") {
    const token = getAuthToken();
    if (!token) return;
    setMessage(`Approving ${action} action...`);
    try {
      await authorizedRequest(`/api/v1/reports/runs/${runId}/approvals/${action}/approve`, token, {
        method: "POST"
      });
      setMessage(`${action === "delivery" ? "Delivery" : "Public share"} approval recorded.`);
      await loadReports();
      if (activeReport?.id) {
        await loadReportDrilldown(activeReport.id);
      }
    } catch (requestError) {
      setMessage(requestError instanceof Error ? requestError.message : "Unable to approve report action.");
    }
  }

  async function handleEscalateRunAction(runId: string, action: "delivery" | "share") {
    const token = getAuthToken();
    if (!token) return;
    setMessage(`Escalating ${action} approval...`);
    try {
      await authorizedRequest(`/api/v1/reports/runs/${runId}/approvals/${action}/escalate`, token, {
        method: "POST"
      });
      setMessage(`${action === "delivery" ? "Delivery" : "Public share"} approval escalated.`);
      await loadReports();
      if (activeReport?.id) {
        await loadReportDrilldown(activeReport.id);
      }
    } catch (requestError) {
      setMessage(requestError instanceof Error ? requestError.message : "Unable to escalate report action.");
    }
  }

  return (
    <SiteFrame>
      <section className="page-hero compact-hero">
        <div className="page-copy">
          <div className="eyebrow">StepUp Reports</div>
          <h1>Define recurring reports and generate tenant-ready outputs.</h1>
          <p>
            StepUp Reports now supports queued and immediate exports for PDF, CSV,
            and XLSX outputs, with recurring scheduled sweeps, stored run summaries, delivery history,
            storage-link health, and ATMA memory capture.
          </p>
          {schedulerStatus ? (
            <p className="muted">
              Scheduler: {schedulerStatus.mode} | every {schedulerStatus.intervalSeconds} seconds | {schedulerStatus.reason}
            </p>
          ) : null}
          <p className="muted">
            Queued exports retry automatically up to 3 times, and queued deliveries retry up to 4 times with backoff.
          </p>
          <div className="hero-actions">
            <Link className="button button-primary" href="/workspace/analytics">
              Open Analytics
            </Link>
            <Link className="button button-secondary" href="/workspace">
              Back to workspace
            </Link>
          </div>
        </div>
        <div className="page-visual page-image-card">
          <Image src="/assets/generated/Documentation_and_architecture_overview_visual_for_dda1f3702f.jpeg" alt="StepUp Reports" width={960} height={720} />
        </div>
      </section>

      <section className="section workspace-grid">
        <article className="panel auth-card">
          <div className="eyebrow">Report definition</div>
          <h2>Create report</h2>
          <form className="auth-form workspace-form" action={(fd) => void handleCreateReport(fd)}>
            <label className="field"><span>Name</span><input name="name" placeholder="Weekly operations summary" required /></label>
            <label className="field"><span>Category</span><input name="category" defaultValue="OPERATIONS" /></label>
            <label className="field"><span>Default format</span><select name="format" defaultValue="PDF"><option value="PDF">PDF</option><option value="CSV">CSV</option><option value="XLSX">XLSX</option></select></label>
            <label className="field">
              <span>Cadence</span>
              <select name="scheduleCadence" defaultValue="MANUAL">
                <option value="MANUAL">Manual only</option>
                <option value="DAILY">Daily</option>
                <option value="WEEKLY">Weekly</option>
                <option value="MONTHLY">Monthly</option>
              </select>
            </label>
            <label className="field">
              <span>Weekday</span>
              <select name="scheduleDayOfWeek" defaultValue="1">
                {REPORT_WEEKDAY_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>{option.label}</option>
                ))}
              </select>
            </label>
            <label className="field"><span>Month day</span><input name="scheduleDayOfMonth" type="number" min="1" max="31" defaultValue="1" /></label>
            <label className="field"><span>Hour</span><input name="scheduleHour" type="number" min="0" max="23" defaultValue="9" /></label>
            <label className="field"><span>Minute</span><input name="scheduleMinute" type="number" min="0" max="59" defaultValue="0" /></label>
            <label className="field"><span>Timezone</span><input name="scheduleTimezone" defaultValue="Asia/Calcutta" /></label>
            <label className="field">
              <span>Scheduled delivery</span>
              <select name="scheduleAutoDeliver" defaultValue="false">
                <option value="false">Generate only</option>
                <option value="true">Generate and auto-deliver</option>
              </select>
            </label>
            <label className="field"><span>Window start</span><input name="scheduleStartDate" type="date" /></label>
            <label className="field"><span>Window end</span><input name="scheduleEndDate" type="date" /></label>
            <label className="field"><span>Recipients</span><input name="recipients" placeholder="ops@company.com, founder@company.com" /></label>
            <label className="field"><span>Allowed recipient domains</span><input name="allowedRecipientDomains" placeholder="company.com, partner.org" /></label>
            <label className="field"><span>Delivery approval</span><select name="approvalRequiredForDelivery" defaultValue="false"><option value="false">Not required</option><option value="true">Required</option></select></label>
            <label className="field"><span>Public share approval</span><select name="approvalRequiredForPublicShare" defaultValue="false"><option value="false">Not required</option><option value="true">Required</option></select></label>
            <label className="field"><span>Approval escalation emails</span><input name="approvalEscalationEmails" placeholder="manager@company.com, finance-head@company.com" /></label>
            <label className="field"><span>Public share viewer match</span><select name="publicShareRequireRecipientMatch" defaultValue="false"><option value="false">Open link policy</option><option value="true">Require viewer email match</option></select></label>
            <label className="field"><span>Public share viewer emails</span><input name="publicShareAllowedViewerEmails" placeholder="board@company.com, founder@company.com" /></label>
            <label className="field"><span>Source</span><input name="source" defaultValue="stepup" /></label>
            {message ? <p className="muted">{message}</p> : null}
            <button className="button button-secondary" type="submit">Create report</button>
          </form>
        </article>

        <article className="panel auth-card">
          <div className="eyebrow">Templates</div>
          <h2>Starter report packs</h2>
          {schedulerStatus ? (
            <p className="muted">
              Automatic scheduled execution is {schedulerStatus.enabled ? "active" : "not active"}.
            </p>
          ) : null}
          <div className="workspace-list">
            {templates.length ? templates.map((template) => (
              <div key={template.id} className="workspace-list-item">
                <div>
                  <strong>{template.name}</strong>
                  <p>{template.category} | {template.format} | {template.scheduleSummary?.label ?? template.schedule}</p>
                  <p>{template.recipients.join(", ")}</p>
                </div>
                <button className="button button-secondary" type="button" onClick={() => void handleCreateFromTemplate(template)}>
                  Use template
                </button>
              </div>
            )) : <p className="muted">No templates available yet.</p>}
          </div>
        </article>

        <article className="panel auth-card">
          <div className="eyebrow">Reports</div>
          <h2>Definitions</h2>
          <div className="hero-actions">
            <button className="button button-secondary" type="button" onClick={() => void handleSweepDueReports()}>
              Queue due reports
            </button>
          </div>
          <div className="workspace-list">
            {reports.length ? reports.map((report) => (
              <button
                key={report.id}
                type="button"
                className={`workspace-list-item workspace-list-button${activeReport?.id === report.id ? " is-active" : ""}`}
                onClick={() => setActiveReportId(report.id)}
              >
                <div>
                  <strong>{report.name}</strong>
                  <p>{report.category} | {report.scheduleSummary?.label ?? report.schedule ?? "Manual"}</p>
                  <p>
                    {report.scheduleSummary?.enabled
                      ? `${report.scheduleSummary.cadence} | ${report.scheduleSummary.isDue ? "Due now" : "Not due"}`
                      : "Manual only"}
                  </p>
                  <p>{report.scheduleSummary?.dueReason ?? "Run manually when needed."}</p>
                  {report.scheduleSummary?.enabled ? (
                    <p>
                      {report.scheduleSummary.autoDeliver ? "Auto-deliver scheduled runs" : "Scheduled runs generate only"}
                      {report.scheduleSummary.windowStartDate ? ` | Starts ${report.scheduleSummary.windowStartDate}` : ""}
                      {report.scheduleSummary.windowEndDate ? ` | Ends ${report.scheduleSummary.windowEndDate}` : ""}
                    </p>
                  ) : null}
                  {report.scheduleSummary?.nextRunAt ? (
                    <p>{`Next run ${new Date(report.scheduleSummary.nextRunAt).toLocaleString()}`}</p>
                  ) : null}
                  <p>
                    {report.runSummary?.succeededRuns ?? report.runs.filter((run) => run.status === "SUCCEEDED").length} succeeded |
                    {" "}
                    {report.runSummary?.failedRuns ?? report.runs.filter((run) => run.status === "FAILED").length} failed
                  </p>
                </div>
                <span>{report.runSummary?.totalRuns ?? report.runs.length} runs</span>
              </button>
            )) : <p className="muted">{loading ? "Loading reports..." : "No reports yet."}</p>}
          </div>
        </article>

        <article className="panel auth-card">
          <div className="eyebrow">Operator queue</div>
          <h2>Recent runs</h2>
          <div className="workspace-list">
            <div className="workspace-list-item">
              <div>
                <strong>Report ops queue</strong>
                <p>Scheduled reports that are due, failed, missing recipients, or have delivery risk.</p>
              </div>
              <span>{opsQueue?.critical ?? 0} / {opsQueue?.high ?? 0}</span>
            </div>
          </div>
          <label className="field">
            <span>Status filter</span>
            <select value={runFilter} onChange={(event) => setRunFilter(event.target.value)}>
              <option value="ALL">All</option>
              <option value="QUEUED">Queued</option>
              <option value="RUNNING">Running</option>
              <option value="SUCCEEDED">Succeeded</option>
              <option value="FAILED">Failed</option>
            </select>
          </label>
          <div className="workspace-list">
            {recentRuns.length ? recentRuns.map((run) => (
              <div key={run.id} className="workspace-list-item">
                <div>
                  <strong>{run.report?.name ?? "Report"} | {run.outputFormat}</strong>
                  <p>{run.status} | {new Date(run.createdAt).toLocaleString()}</p>
                  <p>{run.generatedSummary ?? run.error ?? "No summary yet."}</p>
                </div>
                <div className="hero-actions">
                  {run.storageUrl ? (
                    <a className="button button-secondary" href={run.storageUrl} target="_blank" rel="noreferrer">
                      Open file
                    </a>
                  ) : null}
                  <button className="button button-secondary" type="button" onClick={() => void handleRetryRun(run.id)}>
                    Re-run
                  </button>
                </div>
              </div>
            )) : <p className="muted">No matching report runs yet.</p>}
          </div>
        </article>

        <article className="panel auth-card workspace-wide">
          <div className="eyebrow">Run history</div>
          <h2>{activeReport?.name ?? "Choose a report"}</h2>
          {activeReport ? (
            <>
              <div className="workspace-metrics">
                <div>
                  <strong>Total runs</strong>
                  <p>{activeReport.runSummary?.totalRuns ?? activeReport.runs.length}</p>
                </div>
                <div>
                  <strong>Queued or running</strong>
                  <p>{activeReport.runSummary?.queuedRuns ?? activeReport.runs.filter((run) => run.status === "QUEUED" || run.status === "RUNNING").length}</p>
                </div>
                <div>
                  <strong>Failed runs</strong>
                  <p>{activeReport.runSummary?.failedRuns ?? activeReport.runs.filter((run) => run.status === "FAILED").length}</p>
                </div>
                <div>
                  <strong>Storage healthy</strong>
                  <p>{activeReport.runSummary?.storageHealthyRuns ?? activeReport.runs.filter((run) => run.status === "SUCCEEDED" && run.storageUrl).length}</p>
                </div>
                <div>
                  <strong>Next scheduled run</strong>
                  <p>{activeReport.scheduleSummary?.nextRunAt ? new Date(activeReport.scheduleSummary.nextRunAt).toLocaleString() : "Manual"}</p>
                </div>
                <div>
                  <strong>Schedule policy</strong>
                  <p>{activeReport.scheduleSummary?.autoDeliver ? "Auto-deliver" : "Generate only"}</p>
                </div>
              </div>
              <form key={activeReport.id} className="auth-form workspace-form" action={(fd) => void handleUpdateReport(fd)}>
                <label className="field"><span>Name</span><input name="name" defaultValue={activeReport.name} required /></label>
                <label className="field"><span>Category</span><input name="category" defaultValue={activeReport.category} /></label>
                <label className="field"><span>Default format</span><select name="format" defaultValue={activeReport.format}><option value="PDF">PDF</option><option value="CSV">CSV</option><option value="XLSX">XLSX</option></select></label>
                <label className="field">
                  <span>Cadence</span>
                  <select name="scheduleCadence" defaultValue={activeReport.scheduleCadence ?? "MANUAL"}>
                    <option value="MANUAL">Manual only</option>
                    <option value="DAILY">Daily</option>
                    <option value="WEEKLY">Weekly</option>
                    <option value="MONTHLY">Monthly</option>
                  </select>
                </label>
                <label className="field">
                  <span>Weekday</span>
                  <select name="scheduleDayOfWeek" defaultValue={String(activeReport.scheduleDayOfWeek ?? 1)}>
                    {REPORT_WEEKDAY_OPTIONS.map((option) => (
                      <option key={option.value} value={option.value}>{option.label}</option>
                    ))}
                  </select>
                </label>
                <label className="field"><span>Month day</span><input name="scheduleDayOfMonth" type="number" min="1" max="31" defaultValue={activeReport.scheduleDayOfMonth ?? 1} /></label>
                <label className="field"><span>Hour</span><input name="scheduleHour" type="number" min="0" max="23" defaultValue={activeReport.scheduleHour ?? 9} /></label>
                <label className="field"><span>Minute</span><input name="scheduleMinute" type="number" min="0" max="59" defaultValue={activeReport.scheduleMinute ?? 0} /></label>
                <label className="field"><span>Timezone</span><input name="scheduleTimezone" defaultValue={activeReport.scheduleTimezone ?? "Asia/Calcutta"} /></label>
                <label className="field">
                  <span>Scheduled delivery</span>
                  <select name="scheduleAutoDeliver" defaultValue={activeReport.scheduleAutoDeliver ? "true" : "false"}>
                    <option value="false">Generate only</option>
                    <option value="true">Generate and auto-deliver</option>
                  </select>
                </label>
                <label className="field"><span>Window start</span><input name="scheduleStartDate" type="date" defaultValue={activeReport.scheduleStartDate ? activeReport.scheduleStartDate.slice(0, 10) : ""} /></label>
                <label className="field"><span>Window end</span><input name="scheduleEndDate" type="date" defaultValue={activeReport.scheduleEndDate ? activeReport.scheduleEndDate.slice(0, 10) : ""} /></label>
                <label className="field"><span>Recipients</span><input name="recipients" placeholder="ops@company.com, founder@company.com" defaultValue={(activeReport.recipients ?? []).join(", ")} /></label>
                <label className="field"><span>Allowed recipient domains</span><input name="allowedRecipientDomains" placeholder="company.com, partner.org" defaultValue={(activeReport.allowedRecipientDomains ?? []).join(", ")} /></label>
                <label className="field"><span>Delivery approval</span><select name="approvalRequiredForDelivery" defaultValue={activeReport.approvalRequiredForDelivery ? "true" : "false"}><option value="false">Not required</option><option value="true">Required</option></select></label>
                <label className="field"><span>Public share approval</span><select name="approvalRequiredForPublicShare" defaultValue={activeReport.approvalRequiredForPublicShare ? "true" : "false"}><option value="false">Not required</option><option value="true">Required</option></select></label>
                <label className="field"><span>Approval escalation emails</span><input name="approvalEscalationEmails" placeholder="manager@company.com, finance-head@company.com" defaultValue={(activeReport.approvalEscalationEmails ?? []).join(", ")} /></label>
                <label className="field"><span>Public share viewer match</span><select name="publicShareRequireRecipientMatch" defaultValue={activeReport.publicShareRequireRecipientMatch ? "true" : "false"}><option value="false">Open link policy</option><option value="true">Require viewer email match</option></select></label>
                <label className="field"><span>Public share viewer emails</span><input name="publicShareAllowedViewerEmails" placeholder="board@company.com, founder@company.com" defaultValue={(activeReport.publicShareAllowedViewerEmails ?? []).join(", ")} /></label>
                <button className="button button-secondary" type="submit">Save definition</button>
              </form>
              {activeReport.scheduleSummary?.windowStartDate || activeReport.scheduleSummary?.windowEndDate ? (
                <p className="muted">
                  Active window:
                  {" "}
                  {activeReport.scheduleSummary.windowStartDate ?? "immediate"}
                  {" "}
                  to
                  {" "}
                  {activeReport.scheduleSummary.windowEndDate ?? "open-ended"}.
                </p>
              ) : null}
              {activeReport.allowedRecipientDomains?.length ? (
                <p className="muted">Recipient policy: {activeReport.allowedRecipientDomains.join(", ")}</p>
              ) : null}
              {activeReport.approvalRequiredForDelivery || activeReport.approvalRequiredForPublicShare ? (
                <p className="muted">
                  Approval policy:
                  {activeReport.approvalRequiredForDelivery ? " delivery" : ""}
                  {activeReport.approvalRequiredForDelivery && activeReport.approvalRequiredForPublicShare ? " and" : ""}
                  {activeReport.approvalRequiredForPublicShare ? " public share" : ""}
                  {" "}
                  {activeReport.approvalEscalationEmails?.length ? `| Escalate to ${activeReport.approvalEscalationEmails.join(", ")}` : ""}
                </p>
              ) : null}
              {activeReport.publicShareRequireRecipientMatch ? (
                <p className="muted">
                  Public share identity: viewer email match required
                  {activeReport.publicShareAllowedViewerEmails?.length ? ` | ${activeReport.publicShareAllowedViewerEmails.join(", ")}` : ""}
                </p>
              ) : null}
              <div className="hero-actions">
                <button className="button button-primary" type="button" onClick={() => void handleRunReport("PDF")}>Run PDF</button>
                <button className="button button-secondary" type="button" onClick={() => void handleRunReport("CSV")}>Run CSV</button>
                <button className="button button-secondary" type="button" onClick={() => void handleRunReport("XLSX")}>Run XLSX</button>
                <button className="button button-secondary" type="button" onClick={() => void handleExportNow("PDF")}>Export now</button>
              </div>
              {drilldown ? (
                <div className="workspace-metrics">
                  <div>
                    <strong>Pending delivery approvals</strong>
                    <p>{drilldown.approvals.pendingDeliveryRuns}</p>
                  </div>
                  <div>
                    <strong>Pending share approvals</strong>
                    <p>{drilldown.approvals.pendingShareRuns}</p>
                  </div>
                  <div>
                    <strong>Total share accesses</strong>
                    <p>{drilldown.sharing.totalAccesses}</p>
                  </div>
                  <div>
                    <strong>Unique share viewers</strong>
                    <p>{drilldown.sharing.uniqueRecipients}</p>
                  </div>
                  <div>
                    <strong>Delivered</strong>
                    <p>{drilldown.deliveries.byStatus.SENT ?? 0}</p>
                  </div>
                  <div>
                    <strong>Failed deliveries</strong>
                    <p>{drilldown.deliveries.byStatus.FAILED ?? 0}</p>
                  </div>
                </div>
              ) : null}
              {drilldown?.deliveries.recentFailureRecipients.length ? (
                <div className="workspace-list">
                  {drilldown.deliveries.recentFailureRecipients.map((item) => (
                    <div className="workspace-list-item" key={`${item.recipientEmail}-${item.createdAt}`}>
                      <div>
                        <strong>{item.recipientEmail}</strong>
                        <p>{item.error ?? "Delivery failed."}</p>
                      </div>
                      <span>{new Date(item.createdAt).toLocaleString()}</span>
                    </div>
                  ))}
                </div>
              ) : null}
              <div className="workspace-list">
                <div className="workspace-list-item">
                  <div>
                    <strong>Scheduler control queue</strong>
                    <p>Definitions needing schedule, recipient, or run attention.</p>
                  </div>
                  <span>{opsQueue?.total ?? 0}</span>
                </div>
                {opsQueue?.items.length ? opsQueue.items.map((item) => (
                  <div className="workspace-list-item" key={`ops-${item.id}`}>
                    <div>
                      <strong>{item.name}</strong>
                      <p>{item.category} | Latest run {item.latestRunStatus ?? "none"}</p>
                      <p>{item.reasons.join(" ")}</p>
                      <p>{item.nextRunAt ? `Next run ${new Date(item.nextRunAt).toLocaleString()}` : "Manual schedule"}</p>
                    </div>
                    <div className="hero-actions">
                      <span>{item.priority}</span>
                      <button
                        className="button button-secondary"
                        type="button"
                        onClick={() => setActiveReportId(item.id)}
                      >
                        Focus
                      </button>
                    </div>
                  </div>
                )) : <p className="muted">No report ops issues right now.</p>}
              </div>
              <div className="workspace-list">
                {activeReport.runs.length ? activeReport.runs.map((run) => (
                  <div className="workspace-list-item" key={run.id}>
                    <div>
                      <strong>{run.outputFormat} | {run.status}</strong>
                      <p>{run.generatedSummary ?? "Generated output."}</p>
                      <p>{run.storageUrl ?? "No storage URL yet."}</p>
                      {run.publicShareEnabled && run.publicShareToken ? (
                        <p>{`/reports/shared/${run.publicShareToken}`}</p>
                      ) : null}
                      {run.publicShareEnabled && run.publicShareExpiresAt ? (
                        <p>{`Expires ${new Date(run.publicShareExpiresAt).toLocaleString()}`}</p>
                      ) : null}
                      {run.deliveryApprovalStatus && run.deliveryApprovalStatus !== "NOT_REQUIRED" ? (
                        <p>{`Delivery approval ${run.deliveryApprovalStatus.toLowerCase()}`}</p>
                      ) : null}
                      {run.shareApprovalStatus && run.shareApprovalStatus !== "NOT_REQUIRED" ? (
                        <p>{`Public share approval ${run.shareApprovalStatus.toLowerCase()}`}</p>
                      ) : null}
                      {run.shareAccesses?.length ? (
                        <p>{`Latest share access ${new Date(run.shareAccesses[0].accessedAt).toLocaleString()}`}</p>
                      ) : null}
                    </div>
                    <div className="hero-actions">
                      <span>{new Date(run.createdAt).toLocaleString()}</span>
                      {run.storageUrl ? (
                        <a className="button button-secondary" href={run.storageUrl} target="_blank" rel="noreferrer">
                          Open file
                        </a>
                      ) : null}
                      {run.status === "SUCCEEDED" && run.storageUrl ? (
                        <button
                          className="button button-secondary"
                          type="button"
                          onClick={() => void handleShareRun(run.id, !run.publicShareEnabled)}
                        >
                          {run.publicShareEnabled ? "Disable public share" : "Create public run link"}
                        </button>
                      ) : null}
                      {run.status === "SUCCEEDED" && run.storageUrl ? (
                        <button
                          className="button button-secondary"
                          type="button"
                          onClick={() => void handleDeliverRun(run.id)}
                        >
                          Deliver to recipients
                        </button>
                      ) : null}
                      {run.shareApprovalStatus === "PENDING" ? (
                        <>
                          <button className="button button-secondary" type="button" onClick={() => void handleApproveRunAction(run.id, "share")}>
                            Approve share
                          </button>
                          <button className="button button-secondary" type="button" onClick={() => void handleEscalateRunAction(run.id, "share")}>
                            Escalate share
                          </button>
                        </>
                      ) : null}
                      {run.deliveryApprovalStatus === "PENDING" ? (
                        <>
                          <button className="button button-secondary" type="button" onClick={() => void handleApproveRunAction(run.id, "delivery")}>
                            Approve delivery
                          </button>
                          <button className="button button-secondary" type="button" onClick={() => void handleEscalateRunAction(run.id, "delivery")}>
                            Escalate delivery
                          </button>
                        </>
                      ) : null}
                      <button
                        className="button button-secondary"
                        type="button"
                        onClick={() => void handleRetryRun(run.id)}
                      >
                        Re-run
                      </button>
                      {run.deliveries?.some((delivery) => delivery.status === "FAILED") ? (
                        <button
                          className="button button-secondary"
                          type="button"
                          onClick={() => void handleRetryFailedDeliveries(run.id)}
                        >
                          Retry failed deliveries
                        </button>
                      ) : null}
                    </div>
                    {run.deliveries?.length ? (
                      <div className="workspace-note-grid">
                        {run.deliveries.map((delivery) => (
                          <div key={delivery.id} className="workspace-list-item">
                            <div>
                              <strong>{delivery.recipientEmail}</strong>
                              <p>{delivery.status}{delivery.sentAt ? ` at ${new Date(delivery.sentAt).toLocaleString()}` : ""}</p>
                              <p>{delivery.deliveryMode}</p>
                              {delivery.shareUrl ? <p>{delivery.shareUrl}</p> : null}
                              {delivery.shareExpiresAt ? <p>{`Expires ${new Date(delivery.shareExpiresAt).toLocaleString()}`}</p> : null}
                              {delivery.shareRevokedAt ? <p>{`Revoked ${new Date(delivery.shareRevokedAt).toLocaleString()}`}</p> : null}
                              {typeof delivery.shareVerificationAttempts === "number" && delivery.shareVerificationAttempts > 0 ? (
                                <p>{`Verification attempts ${delivery.shareVerificationAttempts}`}</p>
                              ) : null}
                              {delivery.shareVerificationLockedAt ? (
                                <p>{`Verification locked ${new Date(delivery.shareVerificationLockedAt).toLocaleString()}`}</p>
                              ) : null}
                              {delivery.error ? <p>{delivery.error}</p> : null}
                            </div>
                            <div className="hero-actions">
                              {delivery.status === "FAILED" ? (
                                <button
                                  className="button button-secondary"
                                  type="button"
                                  onClick={() => void handleRetryDelivery(delivery.id)}
                                >
                                  Retry recipient
                                </button>
                              ) : null}
                              {delivery.shareUrl && !delivery.shareRevokedAt ? (
                                <button
                                  className="button button-secondary"
                                  type="button"
                                  onClick={() => void handleResendDeliveryShare(delivery.id)}
                                >
                                  Reissue access
                                </button>
                              ) : null}
                              {delivery.shareVerificationLockedAt || (delivery.shareVerificationAttempts ?? 0) > 0 ? (
                                <button
                                  className="button button-secondary"
                                  type="button"
                                  onClick={() => void handleResetDeliveryVerification(delivery.id)}
                                >
                                  Reset verification
                                </button>
                              ) : null}
                            </div>
                          </div>
                        ))}
                      </div>
                    ) : null}
                    {run.deliveries?.some((delivery) => delivery.shareUrl && !delivery.shareRevokedAt) ? (
                      <div className="hero-actions">
                        {run.deliveries
                          .filter((delivery) => delivery.shareUrl && !delivery.shareRevokedAt)
                          .map((delivery) => (
                            <button
                              key={`${delivery.id}-revoke`}
                              className="button button-secondary"
                              type="button"
                              onClick={() => void handleRevokeDeliveryLink(delivery.id)}
                            >
                              {`Revoke ${delivery.recipientEmail} link`}
                            </button>
                          ))}
                      </div>
                    ) : null}
                    {run.shareAccesses?.length ? (
                      <div className="workspace-note-grid">
                        {run.shareAccesses.map((entry, index) => (
                          <p key={`${run.id}-share-${index}`}>
                            <strong>Share access</strong>: {new Date(entry.accessedAt).toLocaleString()}
                            {entry.ipAddress ? ` | ${entry.ipAddress}` : ""}
                          </p>
                        ))}
                      </div>
                    ) : null}
                  </div>
                )) : <p className="muted">No report runs yet.</p>}
              </div>
            </>
          ) : null}
          {error ? <p className="form-error">{error}</p> : null}
        </article>
      </section>
    </SiteFrame>
  );
}
