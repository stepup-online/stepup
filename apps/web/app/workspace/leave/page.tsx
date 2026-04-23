"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { SiteFrame } from "../../../components/site-frame";
import { apiBase, authorizedRequest } from "../../../lib/auth/api";
import { getAuthToken } from "../../../lib/auth/storage";

type LeaveRequestItem = {
  id: string;
  employeeId: string;
  employeeName: string;
  fromDate: string;
  toDate: string;
  status: string;
  decisionNote?: string | null;
  approver?: { fullName?: string | null } | null;
  workflow?: {
    canReview: boolean;
    canCancel: boolean;
    locked: boolean;
    blocker: string | null;
  };
};

type LeavePayload = {
  policies: Array<{ id: string; name: string; category: string; annualDays: number }>;
  holidays: Array<{ id: string; name: string; holidayDate: string; location?: string | null }>;
  balances: Array<{
    employeeId: string;
    employeeName: string;
    policies: Array<{
      policyId: string;
      policyName: string;
      annualDays: number;
      approvedDays: number;
      pendingDays: number;
      remainingDays: number;
    }>;
  }>;
  requests: LeaveRequestItem[];
  meta: {
    totalPolicies: number;
    totalHolidays?: number;
    pending: number;
    approved: number;
    rejected: number;
    cancelled: number;
    annualCapacity: number;
  };
};

type LeaveReport = LeavePayload & {
  statusMix: Record<string, number>;
  latestRequests: LeaveRequestItem[];
};

type LeavePendingQueue = {
  items: LeaveRequestItem[];
  meta: {
    total: number;
    employees: number;
    totalDays: number;
  };
};

type LeaveBalances = {
  items: LeavePayload["balances"];
  meta: {
    employees: number;
    policies: number;
    approvedDays: number;
    pendingDays: number;
  };
};

type LeavePayrollSync = {
  items: Array<{
    period: string;
    approvedDays: number;
    employeeCount: number;
    payrollLinked: boolean;
    workflow?: { blocker: string | null };
  }>;
  meta: {
    total: number;
    linked: number;
    pending: number;
  };
};

const leaveStatuses = ["ALL", "PENDING", "APPROVED", "REJECTED", "CANCELLED"] as const;

export default function WorkspaceLeavePage() {
  const [data, setData] = useState<LeavePayload | null>(null);
  const [report, setReport] = useState<LeaveReport | null>(null);
  const [pendingQueue, setPendingQueue] = useState<LeavePendingQueue | null>(null);
  const [balances, setBalances] = useState<LeaveBalances | null>(null);
  const [payrollSync, setPayrollSync] = useState<LeavePayrollSync | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<string>("ALL");

  async function load(nextStatus = statusFilter) {
    const token = getAuthToken();
    if (!token) return;
    const suffix = nextStatus !== "ALL" ? `?status=${encodeURIComponent(nextStatus)}` : "";
    const result = await authorizedRequest<LeavePayload>(`/api/v1/leave${suffix}`, token);
    setData(result);
    setReport(await authorizedRequest<LeaveReport>(`/api/v1/leave/report${suffix}`, token));
    setPendingQueue(await authorizedRequest<LeavePendingQueue>("/api/v1/leave/pending-queue", token));
    setBalances(await authorizedRequest<LeaveBalances>("/api/v1/leave/balances", token));
    setPayrollSync(await authorizedRequest<LeavePayrollSync>("/api/v1/leave/payroll-sync", token));
  }

  useEffect(() => {
    void load();
  }, []);

  async function downloadExport(format: "json" | "txt") {
    const token = getAuthToken();
    if (!token) return;
    try {
      const params = new URLSearchParams();
      if (statusFilter !== "ALL") params.set("status", statusFilter);
      params.set("format", format);
      const response = await fetch(`${apiBase}/api/v1/leave/export?${params.toString()}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (!response.ok) {
        const payload = (await response.json().catch(() => null)) as { message?: string } | null;
        throw new Error(payload?.message ?? "Unable to export leave.");
      }
      const blob = await response.blob();
      const objectUrl = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = objectUrl;
      anchor.download = `stepup-leave.${format}`;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(objectUrl);
      setMessage(`Downloaded stepup-leave.${format}.`);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Unable to export leave.");
    }
  }

  async function handleCreatePolicy(formData: FormData) {
    const token = getAuthToken();
    if (!token) return;
    setMessage("Creating leave policy...");
    try {
      await authorizedRequest("/api/v1/leave/policies", token, {
        method: "POST",
        body: JSON.stringify({
          name: String(formData.get("name") ?? "").trim(),
          category: String(formData.get("category") ?? "").trim(),
          annualDays: Number(formData.get("annualDays") ?? 0)
        })
      });
      setMessage("Policy created.");
      await load();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Unable to create policy.");
    }
  }

  async function handleCreateHoliday(formData: FormData) {
    const token = getAuthToken();
    if (!token) return;
    setMessage("Creating holiday...");
    try {
      await authorizedRequest("/api/v1/leave/holidays", token, {
        method: "POST",
        body: JSON.stringify({
          name: String(formData.get("name") ?? "").trim(),
          holidayDate: new Date(String(formData.get("holidayDate") ?? "")).toISOString(),
          location: String(formData.get("location") ?? "").trim() || undefined
        })
      });
      setMessage("Holiday created.");
      await load();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Unable to create holiday.");
    }
  }

  async function handleCreateRequest(formData: FormData) {
    const token = getAuthToken();
    if (!token) return;
    setMessage("Creating leave request...");
    try {
      await authorizedRequest("/api/v1/leave/requests", token, {
        method: "POST",
        body: JSON.stringify({
          employeeId: String(formData.get("employeeId") ?? "").trim(),
          employeeName: String(formData.get("employeeName") ?? "").trim(),
          policyId: String(formData.get("policyId") ?? "").trim() || undefined,
          fromDate: new Date(String(formData.get("fromDate") ?? "")).toISOString(),
          toDate: new Date(String(formData.get("toDate") ?? "")).toISOString(),
          reason: String(formData.get("reason") ?? "").trim() || undefined
        })
      });
      setMessage("Leave request created.");
      await load();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Unable to create leave request.");
    }
  }

  async function handleDecision(
    requestId: string,
    status: "APPROVED" | "REJECTED" | "CANCELLED",
    decisionNote?: string
  ) {
    const token = getAuthToken();
    if (!token) return;
    setMessage(`${status === "APPROVED" ? "Approving" : status === "REJECTED" ? "Rejecting" : "Cancelling"} leave request...`);
    try {
      await authorizedRequest(`/api/v1/leave/requests/${requestId}`, token, {
        method: "PUT",
        body: JSON.stringify({
          status,
          decisionNote:
            decisionNote?.trim() ||
            (status === "APPROVED"
              ? "Approved by manager."
              : status === "REJECTED"
                ? "Rejected by manager."
                : "Cancelled from workspace.")
        })
      });
      setMessage(`Request ${status.toLowerCase()}.`);
      await load();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Unable to update leave request.");
    }
  }

  async function handleDecisionForm(requestId: string, formData: FormData) {
    const status = String(formData.get("status") ?? "APPROVED") as "APPROVED" | "REJECTED" | "CANCELLED";
    const decisionNote = String(formData.get("decisionNote") ?? "").trim();
    await handleDecision(requestId, status, decisionNote);
  }

  async function handleDeleteRequest(requestId: string) {
    const token = getAuthToken();
    if (!token) return;
    setMessage("Deleting leave request...");
    try {
      await authorizedRequest(`/api/v1/leave/requests/${requestId}`, token, { method: "DELETE" });
      setMessage("Leave request deleted.");
      await load();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Unable to delete leave request.");
    }
  }

  async function handleDeletePolicy(policyId: string) {
    const token = getAuthToken();
    if (!token) return;
    setMessage("Deleting leave policy...");
    try {
      await authorizedRequest(`/api/v1/leave/policies/${policyId}`, token, { method: "DELETE" });
      setMessage("Leave policy deleted.");
      await load();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Unable to delete leave policy.");
    }
  }

  async function handleDeleteHoliday(holidayId: string) {
    const token = getAuthToken();
    if (!token) return;
    setMessage("Deleting holiday...");
    try {
      await authorizedRequest(`/api/v1/leave/holidays/${holidayId}`, token, { method: "DELETE" });
      setMessage("Holiday deleted.");
      await load();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Unable to delete holiday.");
    }
  }

  return (
    <SiteFrame>
      <section className="page-hero compact-hero">
        <div className="page-copy">
          <div className="eyebrow">StepUp Leave</div>
          <h1>Manage leave policies, balances, approval queues, and payroll sync posture.</h1>
          <p>This workspace now covers holiday calendars, balance visibility, and payroll-linked leave oversight.</p>
          <div className="hero-actions">
            <Link className="button button-primary" href="/workspace/attendance">Open Attendance</Link>
            <Link className="button button-secondary" href="/workspace">Back to workspace</Link>
          </div>
        </div>
      </section>
      <section className="section workspace-grid">
        <article className="panel auth-card">
          <div className="eyebrow">Summary</div>
          <h2>Leave snapshot</h2>
          <div className="workspace-metrics">
            <div><strong>Policies</strong><p>{data?.meta.totalPolicies ?? 0}</p></div>
            <div><strong>Pending</strong><p>{data?.meta.pending ?? 0}</p></div>
            <div><strong>Approved</strong><p>{data?.meta.approved ?? 0}</p></div>
            <div><strong>Rejected</strong><p>{data?.meta.rejected ?? 0}</p></div>
            <div><strong>Cancelled</strong><p>{data?.meta.cancelled ?? 0}</p></div>
            <div><strong>Capacity</strong><p>{data?.meta.annualCapacity ?? 0}</p></div>
            <div><strong>Holidays</strong><p>{data?.meta.totalHolidays ?? 0}</p></div>
          </div>
          <div className="hero-actions">
            <button className="button button-secondary" type="button" onClick={() => void downloadExport("txt")}>Export TXT</button>
            <button className="button button-secondary" type="button" onClick={() => void downloadExport("json")}>Export JSON</button>
          </div>
          {report ? (
            <div className="workspace-list">
              {Object.entries(report.statusMix).map(([status, count]) => (
                <div className="workspace-list-item" key={status}>
                  <div>
                    <strong>{status}</strong>
                    <p>Request mix</p>
                  </div>
                  <span>{count}</span>
                </div>
              ))}
            </div>
          ) : null}
        </article>

        <article className="panel auth-card">
          <div className="eyebrow">New policy</div>
          <h2>Create leave policy</h2>
          <form className="auth-form workspace-form" action={(fd) => void handleCreatePolicy(fd)}>
            <label className="field"><span>Name</span><input name="name" required /></label>
            <label className="field"><span>Category</span><input name="category" required /></label>
            <label className="field"><span>Annual days</span><input name="annualDays" type="number" defaultValue={12} /></label>
            {message ? <p className="muted">{message}</p> : null}
            <button className="button button-secondary" type="submit">Create policy</button>
          </form>

          <div className="eyebrow">Holiday calendar</div>
          <h2>Add holiday</h2>
          <form className="auth-form workspace-form" action={(fd) => void handleCreateHoliday(fd)}>
            <label className="field"><span>Name</span><input name="name" required /></label>
            <label className="field"><span>Date</span><input name="holidayDate" type="date" required /></label>
            <label className="field"><span>Location</span><input name="location" /></label>
            <button className="button button-secondary" type="submit">Create holiday</button>
          </form>

          <div className="eyebrow">New request</div>
          <h2>Create leave request</h2>
          <form className="auth-form workspace-form" action={(fd) => void handleCreateRequest(fd)}>
            <label className="field"><span>Employee ID</span><input name="employeeId" required /></label>
            <label className="field"><span>Employee name</span><input name="employeeName" required /></label>
            <label className="field">
              <span>Policy</span>
              <select name="policyId" defaultValue="">
                <option value="">No linked policy</option>
                {data?.policies.map((policy) => <option key={policy.id} value={policy.id}>{policy.name}</option>)}
              </select>
            </label>
            <label className="field"><span>From</span><input name="fromDate" type="date" required /></label>
            <label className="field"><span>To</span><input name="toDate" type="date" required /></label>
            <label className="field"><span>Reason</span><textarea name="reason" rows={2} /></label>
            <button className="button button-secondary" type="submit">Create request</button>
          </form>
        </article>

        <article className="panel auth-card workspace-wide">
          <div className="eyebrow">Requests</div>
          <h2>Leave requests</h2>
          <form
            className="auth-form workspace-form"
            action={(fd) => {
              const nextStatus = String(fd.get("status") ?? "ALL");
              setStatusFilter(nextStatus);
              void load(nextStatus);
            }}
          >
            <label className="field">
              <span>Status</span>
              <select name="status" value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}>
                {leaveStatuses.map((status) => <option key={status} value={status}>{status}</option>)}
              </select>
            </label>
            <button className="button button-secondary" type="submit">Apply filter</button>
          </form>

          <div className="workspace-list">
            {data?.policies.length ? data.policies.map((policy) => (
              <div className="workspace-list-item" key={policy.id}>
                <div>
                  <strong>{policy.name}</strong>
                  <p>{policy.category} | {policy.annualDays} days</p>
                </div>
                <div className="workspace-inline-actions">
                  <button className="button button-secondary" type="button" onClick={() => void handleDeletePolicy(policy.id)}>Delete policy</button>
                </div>
              </div>
            )) : <p className="muted">No leave policies yet.</p>}
          </div>

          <div className="workspace-list">
            {data?.holidays.length ? data.holidays.map((holiday) => (
              <div className="workspace-list-item" key={holiday.id}>
                <div>
                  <strong>{holiday.name}</strong>
                  <p>{new Date(holiday.holidayDate).toLocaleDateString()}{holiday.location ? ` | ${holiday.location}` : ""}</p>
                </div>
                <div className="workspace-inline-actions">
                  <button className="button button-secondary" type="button" onClick={() => void handleDeleteHoliday(holiday.id)}>Delete holiday</button>
                </div>
              </div>
            )) : <p className="muted">No holidays yet.</p>}
          </div>

          <div className="workspace-list">
            {data?.requests.length ? data.requests.map((item) => (
              <div className="workspace-list-item" key={item.id}>
                <div>
                  <strong>{item.employeeName}</strong>
                  <p>{item.employeeId} | {new Date(item.fromDate).toLocaleDateString()} to {new Date(item.toDate).toLocaleDateString()}</p>
                  <p>{item.decisionNote ?? "Awaiting manager decision."}</p>
                  {item.approver?.fullName ? <p>Approved by {item.approver.fullName}</p> : null}
                  {item.workflow?.blocker ? <p>{item.workflow.blocker}</p> : null}
                </div>
                <div className="workspace-stack">
                  <span>{item.status}</span>
                  <form className="auth-form workspace-form" action={(fd) => void handleDecisionForm(item.id, fd)}>
                    <label className="field">
                      <span>Decision</span>
                      <select name="status" defaultValue={item.status === "PENDING" ? "APPROVED" : "CANCELLED"}>
                        <option value="APPROVED">Approve</option>
                        <option value="REJECTED">Reject</option>
                        <option value="CANCELLED">Cancel</option>
                      </select>
                    </label>
                    <label className="field">
                      <span>Decision note</span>
                      <input name="decisionNote" defaultValue={item.decisionNote ?? ""} placeholder="Reason or approval note" />
                    </label>
                    <button className="button button-secondary" type="submit">Save decision</button>
                  </form>
                  <div className="workspace-inline-actions">
                    {item.workflow?.canReview ? <button className="button button-secondary" type="button" onClick={() => void handleDecision(item.id, "APPROVED")}>Approve</button> : null}
                    {item.workflow?.canReview ? <button className="button button-secondary" type="button" onClick={() => void handleDecision(item.id, "REJECTED", "Rejected by manager.")}>Reject</button> : null}
                    {item.workflow?.canCancel ? <button className="button button-secondary" type="button" onClick={() => void handleDecision(item.id, "CANCELLED", "Cancelled from workspace.")}>Cancel</button> : null}
                  </div>
                  <button className="button button-secondary" type="button" onClick={() => void handleDeleteRequest(item.id)}>Delete</button>
                </div>
              </div>
            )) : <p className="muted">No leave requests yet.</p>}
          </div>
        </article>

        <article className="panel auth-card workspace-wide">
          <div className="eyebrow">Balances</div>
          <h2>Leave balance posture</h2>
          <div className="workspace-metrics">
            <div><strong>Employees</strong><p>{balances?.meta.employees ?? 0}</p></div>
            <div><strong>Policies</strong><p>{balances?.meta.policies ?? 0}</p></div>
            <div><strong>Approved days</strong><p>{balances?.meta.approvedDays ?? 0}</p></div>
            <div><strong>Pending days</strong><p>{balances?.meta.pendingDays ?? 0}</p></div>
          </div>
          <div className="workspace-list">
            {balances?.items.length ? balances.items.map((item) => (
              <div className="workspace-list-item" key={item.employeeId}>
                <div>
                  <strong>{item.employeeName}</strong>
                  <p>{item.employeeId}</p>
                  <p>
                    {item.policies.map((policy) => `${policy.policyName}: ${policy.remainingDays} left (${policy.approvedDays} approved / ${policy.pendingDays} pending)`).join(" | ")}
                  </p>
                </div>
              </div>
            )) : <p className="muted">No leave balances to show yet.</p>}
          </div>
        </article>

        <article className="panel auth-card workspace-wide">
          <div className="eyebrow">Review</div>
          <h2>Pending leave queue</h2>
          <div className="workspace-metrics">
            <div><strong>Pending requests</strong><p>{pendingQueue?.meta.total ?? 0}</p></div>
            <div><strong>Employees waiting</strong><p>{pendingQueue?.meta.employees ?? 0}</p></div>
            <div><strong>Queued leave days</strong><p>{pendingQueue?.meta.totalDays ?? 0}</p></div>
          </div>
          <div className="workspace-list">
            {pendingQueue?.items.length ? pendingQueue.items.map((item) => (
              <div className="workspace-list-item" key={item.id}>
                <div>
                  <strong>{item.employeeName}</strong>
                  <p>{new Date(item.fromDate).toLocaleDateString()} to {new Date(item.toDate).toLocaleDateString()}</p>
                  <p>{item.decisionNote ?? "Decision pending."}</p>
                </div>
                <div className="workspace-inline-actions">
                  <span>{item.status}</span>
                  <button className="button button-secondary" type="button" disabled={!item.workflow?.canReview} onClick={() => void handleDecision(item.id, "APPROVED")}>Approve</button>
                  <button className="button button-secondary" type="button" disabled={!item.workflow?.canReview} onClick={() => void handleDecision(item.id, "REJECTED", "Rejected by manager.")}>Reject</button>
                </div>
              </div>
            )) : <p className="muted">No pending leave requests are waiting for your review.</p>}
          </div>
        </article>

        <article className="panel auth-card workspace-wide">
          <div className="eyebrow">Payroll sync</div>
          <h2>Approved leave vs payroll periods</h2>
          <div className="workspace-metrics">
            <div><strong>Tracked periods</strong><p>{payrollSync?.meta.total ?? 0}</p></div>
            <div><strong>Linked</strong><p>{payrollSync?.meta.linked ?? 0}</p></div>
            <div><strong>Pending payroll run</strong><p>{payrollSync?.meta.pending ?? 0}</p></div>
          </div>
          <div className="workspace-list">
            {payrollSync?.items.length ? payrollSync.items.map((item) => (
              <div className="workspace-list-item" key={item.period}>
                <div>
                  <strong>{item.period}</strong>
                  <p>{item.approvedDays} approved leave days | {item.employeeCount} employees</p>
                  {item.workflow?.blocker ? <p>{item.workflow.blocker}</p> : <p>Payroll run exists for this leave period.</p>}
                </div>
                <span>{item.payrollLinked ? "SYNCED" : "PENDING"}</span>
              </div>
            )) : <p className="muted">No approved leave periods yet.</p>}
          </div>
        </article>
      </section>
    </SiteFrame>
  );
}
