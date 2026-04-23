"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { SiteFrame } from "../../../components/site-frame";
import { authorizedRequest } from "../../../lib/auth/api";
import { getAuthToken } from "../../../lib/auth/storage";

type EntryWorkflow = {
  locked: boolean;
  canSubmit: boolean;
  canApprove: boolean;
  canReject: boolean;
  reviewOwner: string;
  blocker: string | null;
};

type PeriodWorkflow = {
  locked: boolean;
  canLock: boolean;
  canUnlock: boolean;
  canQueueReminder: boolean;
  canSyncPayroll: boolean;
  canSyncProjectBilling: boolean;
  blocker: string | null;
};

type TimesheetPeriod = {
  id: string;
  key: string;
  label: string;
  status: string;
  reminderState: string;
  reminderNote?: string | null;
  payrollSyncState: string;
  projectBillingSyncState: string;
  syncedAt?: string | null;
  lockedAt?: string | null;
  entryCount: number;
  submittedCount: number;
  approvedCount: number;
  totalHours: number;
  billableHours: number;
  workflow: PeriodWorkflow;
};

type TimesheetsPayload = {
  items: Array<{
    id: string;
    userId: string;
    workDate: string;
    hours: number;
    description: string;
    billable: boolean;
    status: string;
    approvedBy?: string | null;
    projectId?: string | null;
    periodKey?: string | null;
    payrollSyncStatus?: string | null;
    projectBillingSyncStatus?: string | null;
    period?: {
      id: string;
      key: string;
      status: string;
    } | null;
    project?: {
      id: string;
      name?: string | null;
      slug?: string | null;
      status?: string | null;
    } | null;
    user?: {
      fullName?: string | null;
      email?: string | null;
    } | null;
    approver?: {
      fullName?: string | null;
      email?: string | null;
    } | null;
    workflow?: EntryWorkflow;
  }>;
  meta: {
    total: number;
    totalHours: number;
    billableHours: number;
    submitted: number;
    approved: number;
    rejected: number;
    weeklySummary: Record<string, { hours: number; entries: number }>;
    teamSummary: Array<{
      userId: string;
      fullName: string;
      totalHours: number;
      billableHours: number;
      entries: number;
      approved: number;
      submitted: number;
      rejected: number;
    }>;
    projectSummary: Array<{
      projectId: string;
      name: string;
      slug: string;
      status: string;
      totalHours: number;
      billableHours: number;
      entries: number;
      approved: number;
      submitted: number;
    }>;
  };
};

type TimesheetReviewQueue = {
  items: Array<{
    id: string;
    userId: string;
    workDate: string;
    hours: number;
    description: string;
    status: string;
    periodKey?: string | null;
    projectId?: string | null;
    project?: {
      id: string;
      name?: string | null;
      slug?: string | null;
      status?: string | null;
    } | null;
    user?: {
      fullName?: string | null;
      email?: string | null;
    } | null;
    workflow?: EntryWorkflow;
  }>;
  meta: {
    total: number;
    totalHours: number;
    submittedUsers: number;
  };
};

type TimesheetReport = {
  totalEntries: number;
  totalHours: number;
  billableHours: number;
  byStatus: Record<string, number>;
  recentEntries: Array<{
    id: string;
    workDate: string;
    hours: number;
    description: string;
    status: string;
    user?: {
      fullName?: string | null;
    } | null;
  }>;
  teamSummary: Array<{
    userId: string;
    fullName: string;
    totalHours: number;
    billableHours: number;
    entries: number;
    approved: number;
    submitted: number;
    rejected: number;
  }>;
  projectSummary: Array<{
    projectId: string;
    name: string;
    slug: string;
    status: string;
    totalHours: number;
    billableHours: number;
    entries: number;
    approved: number;
    submitted: number;
  }>;
};

type PeriodsPayload = {
  items: TimesheetPeriod[];
  meta: {
    total: number;
    locked: number;
    queuedReminders: number;
    payrollSynced: number;
    projectBillingSynced: number;
  };
};

export default function WorkspaceTimesheetsPage() {
  const [data, setData] = useState<TimesheetsPayload | null>(null);
  const [report, setReport] = useState<TimesheetReport | null>(null);
  const [reviewQueue, setReviewQueue] = useState<TimesheetReviewQueue | null>(null);
  const [periods, setPeriods] = useState<PeriodsPayload | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [billableFilter, setBillableFilter] = useState("ALL");
  const [query, setQuery] = useState("");
  const [scope, setScope] = useState("self");

  async function load(
    nextStatus = statusFilter,
    nextBillable = billableFilter,
    nextQuery = query,
    nextScope = scope
  ) {
    const token = getAuthToken();
    if (!token) return;
    const params = new URLSearchParams();
    params.set("scope", nextScope);
    if (nextStatus !== "ALL") params.set("status", nextStatus);
    if (nextBillable !== "ALL") params.set("billable", nextBillable);
    if (nextQuery.trim()) params.set("q", nextQuery.trim());
    const suffix = params.toString() ? `?${params.toString()}` : "";
    const [entries, reportResult, queue, periodResult] = await Promise.all([
      authorizedRequest<TimesheetsPayload>(`/api/v1/timesheets/entries${suffix}`, token),
      authorizedRequest<TimesheetReport>(`/api/v1/timesheets/report?scope=${encodeURIComponent(nextScope)}`, token),
      authorizedRequest<TimesheetReviewQueue>("/api/v1/timesheets/review-queue", token),
      authorizedRequest<PeriodsPayload>("/api/v1/timesheets/periods", token)
    ]);
    setData(entries);
    setReport(reportResult);
    setReviewQueue(queue);
    setPeriods(periodResult);
  }

  useEffect(() => {
    void load();
  }, []);

  async function handleCreate(formData: FormData) {
    const token = getAuthToken();
    if (!token) return;
    setMessage("Logging time...");
    try {
      await authorizedRequest("/api/v1/timesheets/entries", token, {
        method: "POST",
        body: JSON.stringify({
          projectId: String(formData.get("projectId") ?? "").trim() || undefined,
          workDate: new Date(String(formData.get("workDate") ?? "")).toISOString(),
          hours: Number(formData.get("hours") ?? 0),
          description: String(formData.get("description") ?? "").trim(),
          billable: formData.get("billable") === "on"
        })
      });
      setMessage("Time logged.");
      await load();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Unable to log time.");
    }
  }

  async function handleCreatePeriod(formData: FormData) {
    const token = getAuthToken();
    if (!token) return;
    setMessage("Creating timesheet period...");
    try {
      await authorizedRequest("/api/v1/timesheets/periods", token, {
        method: "POST",
        body: JSON.stringify({
          key: String(formData.get("key") ?? "").trim()
        })
      });
      setMessage("Timesheet period created.");
      await load();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Unable to create timesheet period.");
    }
  }

  async function handleUpdateStatus(entryId: string, status: "SUBMITTED" | "APPROVED" | "REJECTED") {
    const token = getAuthToken();
    if (!token) return;
    setMessage(`Updating timesheet to ${status.toLowerCase()}...`);
    try {
      await authorizedRequest(`/api/v1/timesheets/entries/${entryId}`, token, {
        method: "PUT",
        body: JSON.stringify({ status })
      });
      setMessage("Timesheet status updated.");
      await load();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Unable to update timesheet status.");
    }
  }

  async function handlePeriodStatus(periodId: string, status: "OPEN" | "LOCKED") {
    const token = getAuthToken();
    if (!token) return;
    setMessage(`Updating period to ${status.toLowerCase()}...`);
    try {
      await authorizedRequest(`/api/v1/timesheets/periods/${periodId}/status`, token, {
        method: "PUT",
        body: JSON.stringify({ status })
      });
      setMessage("Period updated.");
      await load();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Unable to update period.");
    }
  }

  async function handleReminder(periodId: string) {
    const token = getAuthToken();
    if (!token) return;
    setMessage("Queueing reminder...");
    try {
      await authorizedRequest(`/api/v1/timesheets/periods/${periodId}/remind`, token, {
        method: "POST",
        body: JSON.stringify({})
      });
      setMessage("Reminder queued.");
      await load();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Unable to queue reminder.");
    }
  }

  async function handleSync(periodId: string, target: "PAYROLL" | "PROJECT_BILLING") {
    const token = getAuthToken();
    if (!token) return;
    setMessage(`Syncing ${target === "PAYROLL" ? "payroll" : "project billing"}...`);
    try {
      await authorizedRequest(`/api/v1/timesheets/periods/${periodId}/sync`, token, {
        method: "POST",
        body: JSON.stringify({ target })
      });
      setMessage("Period sync recorded.");
      await load();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Unable to sync period.");
    }
  }

  async function handleExport(format: "csv" | "json") {
    const token = getAuthToken();
    if (!token) return;
    const params = new URLSearchParams({
      format,
      scope
    });
    if (statusFilter !== "ALL") params.set("status", statusFilter);
    if (billableFilter !== "ALL") params.set("billable", billableFilter);
    if (query.trim()) params.set("q", query.trim());

    const response = await fetch(
      `${process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:4000"}/api/v1/timesheets/export?${params.toString()}`,
      {
        headers: {
          Authorization: `Bearer ${token}`
        }
      }
    );

    if (!response.ok) {
      const body = await response.json().catch(() => ({}));
      setMessage(body.message ?? "Unable to export timesheets.");
      return;
    }

    const blob = await response.blob();
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `stepup-timesheets.${format}`;
    anchor.click();
    URL.revokeObjectURL(url);
    setMessage(`Timesheets exported as ${format.toUpperCase()}.`);
  }

  return (
    <SiteFrame>
      <section className="page-hero compact-hero">
        <div className="page-copy">
          <div className="eyebrow">StepUp Timesheets</div>
          <h1>Track hours with locking periods, reminders, and payroll or project-billing sync posture.</h1>
          <p>Timesheets now carries a real period-control loop instead of stopping at entry approval.</p>
          <div className="hero-actions">
            <Link className="button button-primary" href="/workspace/projects">Open Projects</Link>
            <Link className="button button-secondary" href="/workspace">Back to workspace</Link>
          </div>
        </div>
      </section>
      <section className="section workspace-grid">
        <article className="panel auth-card">
          <div className="eyebrow">Summary</div>
          <h2>Time snapshot</h2>
          <div className="workspace-metrics">
            <div><strong>Entries</strong><p>{data?.meta.total ?? 0}</p></div>
            <div><strong>Total hours</strong><p>{data?.meta.totalHours ?? 0}</p></div>
            <div><strong>Billable</strong><p>{data?.meta.billableHours ?? 0}</p></div>
            <div><strong>Submitted</strong><p>{data?.meta.submitted ?? 0}</p></div>
            <div><strong>Approved</strong><p>{data?.meta.approved ?? 0}</p></div>
            <div><strong>Locked periods</strong><p>{periods?.meta.locked ?? 0}</p></div>
          </div>
          <div className="workspace-list">
            <div className="workspace-list-item">
              <div>
                <strong>Queued reminders</strong>
                <p>Periods awaiting staff follow-up</p>
              </div>
              <span>{periods?.meta.queuedReminders ?? 0}</span>
            </div>
            <div className="workspace-list-item">
              <div>
                <strong>Payroll synced</strong>
                <p>Periods posted to payroll posture</p>
              </div>
              <span>{periods?.meta.payrollSynced ?? 0}</span>
            </div>
            <div className="workspace-list-item">
              <div>
                <strong>Project billing synced</strong>
                <p>Periods pushed to billing posture</p>
              </div>
              <span>{periods?.meta.projectBillingSynced ?? 0}</span>
            </div>
          </div>
        </article>
        <article className="panel auth-card">
          <div className="eyebrow">Log time</div>
          <h2>Create entry</h2>
          <form className="auth-form workspace-form" action={(fd) => void handleCreate(fd)}>
            <label className="field"><span>Project ID</span><input name="projectId" placeholder="Optional project link" /></label>
            <label className="field"><span>Date</span><input name="workDate" type="date" required /></label>
            <label className="field"><span>Hours</span><input name="hours" type="number" step="0.25" defaultValue={1} required /></label>
            <label className="field"><span>Description</span><textarea name="description" rows={3} required /></label>
            <label className="checkbox-row"><input name="billable" type="checkbox" defaultChecked /><span>Billable time</span></label>
            {message ? <p className="muted">{message}</p> : null}
            <button className="button button-secondary" type="submit">Save entry</button>
          </form>

          <div className="eyebrow">Period control</div>
          <h2>Create period</h2>
          <form className="auth-form workspace-form" action={(fd) => void handleCreatePeriod(fd)}>
            <label className="field"><span>Week start key</span><input name="key" type="date" required /></label>
            <button className="button button-secondary" type="submit">Create period</button>
          </form>
        </article>
        <article className="panel auth-card workspace-wide">
          <div className="eyebrow">Entries</div>
          <h2>Timesheet queue</h2>
          <div className="workspace-inline-actions">
            <label className="field">
              <span>Search</span>
              <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Description or project ID" />
            </label>
            <label className="field">
              <span>Scope</span>
              <select value={scope} onChange={(event) => setScope(event.target.value)}>
                <option value="self">My entries</option>
                <option value="team">My team</option>
                <option value="all">All users</option>
              </select>
            </label>
            <label className="field">
              <span>Status</span>
              <select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}>
                <option value="ALL">All</option>
                <option value="SUBMITTED">Submitted</option>
                <option value="APPROVED">Approved</option>
                <option value="REJECTED">Rejected</option>
              </select>
            </label>
            <label className="field">
              <span>Billable</span>
              <select value={billableFilter} onChange={(event) => setBillableFilter(event.target.value)}>
                <option value="ALL">All</option>
                <option value="true">Billable</option>
                <option value="false">Internal</option>
              </select>
            </label>
            <button className="button button-secondary" type="button" onClick={() => void load(statusFilter, billableFilter, query, scope)}>Apply filters</button>
            <button className="button button-secondary" type="button" onClick={() => void handleExport("csv")}>Export CSV</button>
            <button className="button button-secondary" type="button" onClick={() => void handleExport("json")}>Export JSON</button>
          </div>
          <div className="workspace-list">
            {data?.items.length ? data.items.map((item) => (
              <div className="workspace-list-item" key={item.id}>
                <div>
                  <strong>{item.hours}h</strong>
                  <p>{item.description}</p>
                  <p>
                    {item.user?.fullName ? `${item.user.fullName} | ` : ""}
                    {new Date(item.workDate).toLocaleDateString()} | {item.billable ? "Billable" : "Internal"}
                    {item.project ? ` | ${item.project.name}` : item.projectId ? ` | Project ${item.projectId}` : ""}
                    {item.periodKey ? ` | Period ${item.periodKey}` : ""}
                  </p>
                  <p>Payroll sync: {item.payrollSyncStatus ?? "PENDING"} | Project billing sync: {item.projectBillingSyncStatus ?? "PENDING"}</p>
                  {item.workflow?.blocker ? <p>{item.workflow.blocker}</p> : null}
                </div>
                <div className="workspace-stack">
                  <span>{item.status}{item.workflow?.locked ? " | Locked" : ""}</span>
                  <div className="workspace-inline-actions">
                    <button className="button button-secondary" type="button" disabled={!item.workflow?.canSubmit} onClick={() => void handleUpdateStatus(item.id, "SUBMITTED")}>Submit</button>
                    <button className="button button-secondary" type="button" disabled={!item.workflow?.canApprove} onClick={() => void handleUpdateStatus(item.id, "APPROVED")}>Approve</button>
                    <button className="button button-secondary" type="button" disabled={!item.workflow?.canReject} onClick={() => void handleUpdateStatus(item.id, "REJECTED")}>Reject</button>
                  </div>
                </div>
              </div>
            )) : <p className="muted">No timesheet entries yet.</p>}
          </div>
        </article>
        <article className="panel auth-card workspace-wide">
          <div className="eyebrow">Periods</div>
          <h2>Locking and sync periods</h2>
          <div className="workspace-list">
            {periods?.items.length ? periods.items.map((period) => (
              <div className="workspace-list-item" key={period.id}>
                <div>
                  <strong>{period.label}</strong>
                  <p>{period.entryCount} entries | {period.totalHours}h total | {period.billableHours}h billable</p>
                  <p>{period.submittedCount} submitted | {period.approvedCount} approved | Payroll {period.payrollSyncState} | Project billing {period.projectBillingSyncState}</p>
                  {period.workflow.blocker ? <p>{period.workflow.blocker}</p> : null}
                </div>
                <div className="workspace-stack">
                  <span>{period.status}</span>
                  <div className="workspace-inline-actions">
                    <button className="button button-secondary" type="button" disabled={!period.workflow.canLock} onClick={() => void handlePeriodStatus(period.id, "LOCKED")}>Lock</button>
                    <button className="button button-secondary" type="button" disabled={!period.workflow.canUnlock} onClick={() => void handlePeriodStatus(period.id, "OPEN")}>Unlock</button>
                    <button className="button button-secondary" type="button" disabled={!period.workflow.canQueueReminder} onClick={() => void handleReminder(period.id)}>Queue reminder</button>
                    <button className="button button-secondary" type="button" disabled={!period.workflow.canSyncPayroll} onClick={() => void handleSync(period.id, "PAYROLL")}>Sync payroll</button>
                    <button className="button button-secondary" type="button" disabled={!period.workflow.canSyncProjectBilling} onClick={() => void handleSync(period.id, "PROJECT_BILLING")}>Sync billing</button>
                  </div>
                </div>
              </div>
            )) : <p className="muted">No timesheet periods created yet.</p>}
          </div>
        </article>
        <article className="panel auth-card workspace-wide">
          <div className="eyebrow">Review</div>
          <h2>Manager review queue</h2>
          <div className="workspace-metrics">
            <div><strong>Submitted entries</strong><p>{reviewQueue?.meta.total ?? 0}</p></div>
            <div><strong>Queued hours</strong><p>{reviewQueue?.meta.totalHours ?? 0}</p></div>
            <div><strong>Users waiting</strong><p>{reviewQueue?.meta.submittedUsers ?? 0}</p></div>
          </div>
          <div className="workspace-list">
            {reviewQueue?.items.length ? reviewQueue.items.map((item) => (
              <div className="workspace-list-item" key={item.id}>
                <div>
                  <strong>{item.user?.fullName ?? item.userId}</strong>
                  <p>{new Date(item.workDate).toLocaleDateString()} | {item.hours}h{item.project ? ` | ${item.project.name}` : item.projectId ? ` | Project ${item.projectId}` : ""}</p>
                  <p>{item.description}</p>
                  {item.periodKey ? <p>Period {item.periodKey}</p> : null}
                  {item.workflow?.blocker ? <p>{item.workflow.blocker}</p> : null}
                </div>
                <div className="workspace-stack">
                  <span>{item.status}</span>
                  <div className="workspace-inline-actions">
                    <button className="button button-secondary" type="button" disabled={!item.workflow?.canApprove} onClick={() => void handleUpdateStatus(item.id, "APPROVED")}>Approve</button>
                    <button className="button button-secondary" type="button" disabled={!item.workflow?.canReject} onClick={() => void handleUpdateStatus(item.id, "REJECTED")}>Reject</button>
                  </div>
                </div>
              </div>
            )) : <p className="muted">No submitted entries are waiting for your review.</p>}
          </div>
        </article>
      </section>
    </SiteFrame>
  );
}
