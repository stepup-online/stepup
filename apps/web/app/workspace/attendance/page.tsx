"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { SiteFrame } from "../../../components/site-frame";
import { apiBase, authorizedRequest } from "../../../lib/auth/api";
import { getAuthToken } from "../../../lib/auth/storage";

type AttendanceShift = {
  id: string;
  name: string;
  startTime: string;
  endTime: string;
  graceMinutes: number;
  payrollSyncState: string;
  summary?: string;
  geofenceSummary?: string | null;
  _count?: {
    attendanceRecords: number;
    regularizations: number;
  };
};

type AttendanceRecord = {
  id: string;
  employeeName: string;
  employeeId: string;
  workDate: string;
  status: string;
  source: string;
  checkInAt?: string | null;
  checkOutAt?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  geofenceStatus?: string;
  geofenceDistanceMeters?: number | null;
  geofenceCheckedAt?: string | null;
  shift?: AttendanceShift | null;
  regularizationStatus?: string;
  regularizationNote?: string | null;
  payrollSyncStatus?: string;
  payrollSyncAt?: string | null;
  leaveRequest?: {
    id: string;
    status: string;
  } | null;
  workflow?: {
    hasException: boolean;
    hasMissingCheckIn: boolean;
    hasMissingCheckOut: boolean;
    requiresLeaveFollowUp: boolean;
    needsRegularization: boolean;
    payrollReady: boolean;
    blockers: string[];
  };
};

type AttendanceRegularization = {
  id: string;
  employeeName: string;
  employeeId: string;
  requestedStatus: string;
  reason?: string | null;
  status: string;
  decisionNote?: string | null;
  requestedCheckInAt?: string | null;
  requestedCheckOutAt?: string | null;
  shift?: {
    id: string;
    name: string;
    summary: string;
  } | null;
  record: AttendanceRecord;
  workflow?: {
    isActionable: boolean;
    isApproved: boolean;
    isRejected: boolean;
    isEscalated: boolean;
    blockers: string[];
  };
};

type AttendancePayload = {
  items: AttendanceRecord[];
  meta: {
    total: number;
    present: number;
    absent: number;
    late: number;
    halfDay: number;
    regularizationRequests: number;
    payrollReady: number;
    inGeofence: number;
    outOfGeofence: number;
  };
};

type AttendanceReport = AttendancePayload & {
  sourceMix: Record<string, number>;
  shiftMix: Record<string, number>;
  regularizationMix: Record<string, number>;
  geofenceMix: Record<string, number>;
  recentRecords: AttendanceRecord[];
};

type AttendanceExceptionQueue = {
  items: AttendanceRecord[];
  meta: {
    total: number;
    missingCheckIn: number;
    missingCheckOut: number;
    leaveFollowUps: number;
    regularizationPending: number;
  };
};

type AttendanceShiftsPayload = {
  items: AttendanceShift[];
  meta: {
    total: number;
    readyForPayrollSync: number;
  };
};

type AttendanceRegularizationsPayload = {
  items: AttendanceRegularization[];
  meta: {
    total: number;
    pending: number;
    approved: number;
    rejected: number;
    escalated: number;
  };
};

type AttendancePayrollSync = {
  items: Array<{
    period: string;
    payrollRun: null | {
      id: string;
      status: string;
      disbursementStatus: string;
      paidAt: string | null;
      processedAt: string | null;
    };
    totalRecords: number;
    payrollReady: number;
    unresolvedExceptions: number;
    payrollSynced: number;
    linked: boolean;
    syncState: string;
  }>;
  meta: {
    periods: number;
    linked: number;
    payrollReady: number;
    unresolvedExceptions: number;
  };
};

const attendanceStatuses = ["ALL", "PRESENT", "ABSENT", "LATE", "HALF_DAY", "WFH"] as const;

function parseDateTime(value: FormDataEntryValue | null) {
  const raw = String(value ?? "").trim();
  if (!raw) return undefined;
  return new Date(raw).toISOString();
}

function parseDate(value: FormDataEntryValue | null) {
  const raw = String(value ?? "").trim();
  if (!raw) return undefined;
  return new Date(raw).toISOString();
}

export default function WorkspaceAttendancePage() {
  const [data, setData] = useState<AttendancePayload | null>(null);
  const [report, setReport] = useState<AttendanceReport | null>(null);
  const [exceptionQueue, setExceptionQueue] = useState<AttendanceExceptionQueue | null>(null);
  const [shifts, setShifts] = useState<AttendanceShiftsPayload | null>(null);
  const [regularizations, setRegularizations] = useState<AttendanceRegularizationsPayload | null>(null);
  const [payrollSync, setPayrollSync] = useState<AttendancePayrollSync | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("ALL");

  async function load(nextQuery = query, nextStatus = statusFilter) {
    const token = getAuthToken();
    if (!token) return;
    const params = new URLSearchParams();
    if (nextQuery.trim()) params.set("q", nextQuery.trim());
    if (nextStatus !== "ALL") params.set("status", nextStatus);
    const suffix = params.toString() ? `?${params.toString()}` : "";
    setData(await authorizedRequest<AttendancePayload>(`/api/v1/attendance/records${suffix}`, token));
    setReport(await authorizedRequest<AttendanceReport>(`/api/v1/attendance/report${suffix}`, token));
    setExceptionQueue(await authorizedRequest<AttendanceExceptionQueue>("/api/v1/attendance/exception-queue", token));
    setShifts(await authorizedRequest<AttendanceShiftsPayload>("/api/v1/attendance/shifts", token));
    setRegularizations(await authorizedRequest<AttendanceRegularizationsPayload>("/api/v1/attendance/regularizations", token));
    setPayrollSync(await authorizedRequest<AttendancePayrollSync>("/api/v1/attendance/payroll-sync", token));
  }

  useEffect(() => {
    void load();
  }, []);

  async function downloadExport(format: "json" | "txt" | "csv") {
    const token = getAuthToken();
    if (!token) return;
    try {
      const params = new URLSearchParams();
      if (query.trim()) params.set("q", query.trim());
      if (statusFilter !== "ALL") params.set("status", statusFilter);
      params.set("format", format);
      const response = await fetch(`${apiBase}/api/v1/attendance/export?${params.toString()}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (!response.ok) {
        const payload = (await response.json().catch(() => null)) as { message?: string } | null;
        throw new Error(payload?.message ?? "Unable to export attendance.");
      }
      const blob = await response.blob();
      const objectUrl = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = objectUrl;
      anchor.download = `stepup-attendance.${format}`;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(objectUrl);
      setMessage(`Downloaded stepup-attendance.${format}.`);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Unable to export attendance.");
    }
  }

  async function handleCreate(formData: FormData) {
    const token = getAuthToken();
    if (!token) return;
    setMessage("Marking attendance...");
    try {
      await authorizedRequest("/api/v1/attendance/records", token, {
        method: "POST",
          body: JSON.stringify({
            employeeId: String(formData.get("employeeId") ?? "").trim(),
            employeeName: String(formData.get("employeeName") ?? "").trim(),
            workDate: parseDate(formData.get("workDate")),
            checkInAt: parseDateTime(formData.get("checkInAt")),
            checkOutAt: parseDateTime(formData.get("checkOutAt")),
            shiftId: String(formData.get("shiftId") ?? "").trim() || undefined,
            latitude: String(formData.get("latitude") ?? "").trim() ? Number(formData.get("latitude")) : undefined,
            longitude: String(formData.get("longitude") ?? "").trim() ? Number(formData.get("longitude")) : undefined,
            status: String(formData.get("status") ?? "PRESENT"),
            source: String(formData.get("source") ?? "WEB")
          })
      });
      setMessage("Attendance marked.");
      await load();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Unable to mark attendance.");
    }
  }

  async function handleShiftCreate(formData: FormData) {
    const token = getAuthToken();
    if (!token) return;
    setMessage("Creating shift...");
    try {
      await authorizedRequest("/api/v1/attendance/shifts", token, {
        method: "POST",
        body: JSON.stringify({
          name: String(formData.get("name") ?? "").trim(),
          startTime: String(formData.get("startTime") ?? "").trim(),
          endTime: String(formData.get("endTime") ?? "").trim(),
          graceMinutes: Number(formData.get("graceMinutes") ?? 0),
          geofenceLabel: String(formData.get("geofenceLabel") ?? "").trim() || undefined,
          geofenceLatitude: String(formData.get("geofenceLatitude") ?? "").trim() ? Number(formData.get("geofenceLatitude")) : undefined,
          geofenceLongitude: String(formData.get("geofenceLongitude") ?? "").trim() ? Number(formData.get("geofenceLongitude")) : undefined,
          geofenceRadiusMeters: String(formData.get("geofenceRadiusMeters") ?? "").trim() ? Number(formData.get("geofenceRadiusMeters")) : undefined
        })
      });
      setMessage("Shift created.");
      await load();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Unable to create shift.");
    }
  }

  async function handleShiftDelete(shiftId: string) {
    const token = getAuthToken();
    if (!token) return;
    setMessage("Deleting shift...");
    try {
      await authorizedRequest(`/api/v1/attendance/shifts/${shiftId}`, token, { method: "DELETE" });
      setMessage("Shift deleted.");
      await load();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Unable to delete shift.");
    }
  }

  async function handleStatus(recordId: string, status: string, options?: { checkInAt?: string | null; checkOutAt?: string | null; shiftId?: string | null }) {
    const token = getAuthToken();
    if (!token) return;
    setMessage("Updating attendance...");
    try {
      await authorizedRequest(`/api/v1/attendance/records/${recordId}`, token, {
        method: "PUT",
        body: JSON.stringify({
          status,
          checkInAt: options?.checkInAt || undefined,
          checkOutAt: options?.checkOutAt || undefined,
          shiftId: options?.shiftId || undefined,
          latitude: undefined,
          longitude: undefined
        })
      });
      setMessage("Attendance updated.");
      await load();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Unable to update attendance.");
    }
  }

  async function handleDelete(recordId: string) {
    const token = getAuthToken();
    if (!token) return;
    setMessage("Deleting attendance record...");
    try {
      await authorizedRequest(`/api/v1/attendance/records/${recordId}`, token, {
        method: "DELETE"
      });
      setMessage("Attendance record deleted.");
      await load();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Unable to delete attendance record.");
    }
  }

  async function handleCorrection(recordId: string, formData: FormData) {
    const token = getAuthToken();
    if (!token) return;
    setMessage("Saving attendance correction...");
    try {
      await authorizedRequest(`/api/v1/attendance/records/${recordId}`, token, {
        method: "PUT",
        body: JSON.stringify({
          status: String(formData.get("status") ?? "PRESENT"),
          checkInAt: parseDateTime(formData.get("checkInAt")),
          checkOutAt: parseDateTime(formData.get("checkOutAt")),
          shiftId: String(formData.get("shiftId") ?? "").trim() || undefined,
          latitude: String(formData.get("latitude") ?? "").trim() ? Number(formData.get("latitude")) : undefined,
          longitude: String(formData.get("longitude") ?? "").trim() ? Number(formData.get("longitude")) : undefined
        })
      });
      setMessage("Attendance correction saved.");
      await load();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Unable to save attendance correction.");
    }
  }

  async function handleRegularizationCreate(recordId: string, formData: FormData) {
    const token = getAuthToken();
    if (!token) return;
    setMessage("Creating regularization...");
    try {
      await authorizedRequest("/api/v1/attendance/regularizations", token, {
        method: "POST",
        body: JSON.stringify({
          recordId,
          requestedStatus: String(formData.get("requestedStatus") ?? "PRESENT"),
          requestedCheckInAt: parseDateTime(formData.get("requestedCheckInAt")),
          requestedCheckOutAt: parseDateTime(formData.get("requestedCheckOutAt")),
          reason: String(formData.get("reason") ?? "").trim()
        })
      });
      setMessage("Regularization requested.");
      await load();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Unable to request regularization.");
    }
  }

  async function handleRegularizationUpdate(regularizationId: string, status: string) {
    const token = getAuthToken();
    if (!token) return;
    setMessage("Updating regularization...");
    try {
      await authorizedRequest(`/api/v1/attendance/regularizations/${regularizationId}`, token, {
        method: "PUT",
        body: JSON.stringify({
          status,
          decisionNote: status === "APPROVED" ? "Approved for payroll sync." : status === "REJECTED" ? "Rejected after review." : "Escalated for manual handling."
        })
      });
      setMessage("Regularization updated.");
      await load();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Unable to update regularization.");
    }
  }

  return (
    <SiteFrame>
      <section className="page-hero compact-hero">
        <div className="page-copy">
          <div className="eyebrow">StepUp Attendance</div>
          <h1>Track attendance, shifts, regularizations, and payroll sync posture.</h1>
          <p>This module now includes shift policies, regularization review, and payroll linkage visibility alongside daily attendance.</p>
          <div className="hero-actions">
            <Link className="button button-primary" href="/workspace/leave">Open Leave</Link>
            <Link className="button button-secondary" href="/workspace">Back to workspace</Link>
          </div>
        </div>
      </section>
      <section className="section workspace-grid">
        <article className="panel auth-card">
          <div className="eyebrow">Summary</div>
          <h2>Attendance snapshot</h2>
          <div className="workspace-metrics">
            <div><strong>Total</strong><p>{data?.meta.total ?? 0}</p></div>
            <div><strong>Present</strong><p>{data?.meta.present ?? 0}</p></div>
            <div><strong>Absent</strong><p>{data?.meta.absent ?? 0}</p></div>
            <div><strong>Late</strong><p>{data?.meta.late ?? 0}</p></div>
            <div><strong>Payroll ready</strong><p>{data?.meta.payrollReady ?? 0}</p></div>
            <div><strong>In geofence</strong><p>{data?.meta.inGeofence ?? 0}</p></div>
            <div><strong>Out of geofence</strong><p>{data?.meta.outOfGeofence ?? 0}</p></div>
          </div>
          <p className="muted">Half-day records: {data?.meta.halfDay ?? 0}</p>
          {report ? (
            <>
              <p className="muted">Source, shift, and regularization mix are available in the report.</p>
              <div className="workspace-list">
                {Object.entries(report.sourceMix).map(([sourceName, count]) => (
                  <div className="workspace-list-item" key={sourceName}>
                    <div>
                      <strong>{sourceName}</strong>
                      <p>Source mix</p>
                    </div>
                    <span>{count}</span>
                  </div>
                ))}
                {Object.entries(report.shiftMix).map(([shiftName, count]) => (
                  <div className="workspace-list-item" key={shiftName}>
                    <div>
                      <strong>{shiftName}</strong>
                      <p>Shift mix</p>
                    </div>
                    <span>{count}</span>
                  </div>
                ))}
                {Object.entries(report.regularizationMix).map(([regularizationStatus, count]) => (
                  <div className="workspace-list-item" key={regularizationStatus}>
                    <div>
                      <strong>{regularizationStatus}</strong>
                      <p>Regularization mix</p>
                    </div>
                    <span>{count}</span>
                  </div>
                ))}
                {Object.entries(report.geofenceMix).map(([geofenceStatus, count]) => (
                  <div className="workspace-list-item" key={geofenceStatus}>
                    <div>
                      <strong>{geofenceStatus}</strong>
                      <p>Geofence posture</p>
                    </div>
                    <span>{count}</span>
                  </div>
                ))}
              </div>
            </>
          ) : null}
          <div className="hero-actions">
            <button className="button button-secondary" type="button" onClick={() => void downloadExport("txt")}>Export TXT</button>
            <button className="button button-secondary" type="button" onClick={() => void downloadExport("json")}>Export JSON</button>
            <button className="button button-secondary" type="button" onClick={() => void downloadExport("csv")}>Export CSV</button>
          </div>
        </article>
        <article className="panel auth-card">
          <div className="eyebrow">Shifts</div>
          <h2>Add shift policy</h2>
          <form className="auth-form workspace-form" action={(fd) => void handleShiftCreate(fd)}>
            <label className="field"><span>Name</span><input name="name" required /></label>
            <label className="field"><span>Start time</span><input name="startTime" placeholder="09:30" required /></label>
            <label className="field"><span>End time</span><input name="endTime" placeholder="18:30" required /></label>
            <label className="field"><span>Grace minutes</span><input name="graceMinutes" type="number" min="0" max="240" defaultValue={0} /></label>
            <label className="field"><span>Geofence label</span><input name="geofenceLabel" placeholder="HQ gate" /></label>
            <label className="field"><span>Geofence latitude</span><input name="geofenceLatitude" type="number" step="0.000001" /></label>
            <label className="field"><span>Geofence longitude</span><input name="geofenceLongitude" type="number" step="0.000001" /></label>
            <label className="field"><span>Radius meters</span><input name="geofenceRadiusMeters" type="number" min="10" max="10000" /></label>
            <button className="button button-secondary" type="submit">Create shift</button>
          </form>
          <div className="workspace-list">
            {shifts?.items.length ? shifts.items.map((shift) => (
              <div className="workspace-list-item" key={shift.id}>
                <div>
                  <strong>{shift.name}</strong>
                  <p>{shift.summary}</p>
                  <p>{shift.geofenceSummary ?? "No geofence configured."}</p>
                  <p>Records: {shift._count?.attendanceRecords ?? 0} | Regularizations: {shift._count?.regularizations ?? 0}</p>
                </div>
                <div className="workspace-inline-actions">
                  <span>{shift.payrollSyncState}</span>
                  <button className="button button-secondary" type="button" onClick={() => void handleShiftDelete(shift.id)}>Delete</button>
                </div>
              </div>
            )) : <p className="muted">No shifts yet.</p>}
          </div>
        </article>
        <article className="panel auth-card">
          <div className="eyebrow">Mark</div>
          <h2>Add attendance</h2>
          <form className="auth-form workspace-form" action={(fd) => void handleCreate(fd)}>
            <label className="field"><span>Employee ID</span><input name="employeeId" required /></label>
            <label className="field"><span>Employee name</span><input name="employeeName" required /></label>
            <label className="field"><span>Date</span><input name="workDate" type="date" required /></label>
            <label className="field"><span>Check in</span><input name="checkInAt" type="datetime-local" /></label>
            <label className="field"><span>Check out</span><input name="checkOutAt" type="datetime-local" /></label>
            <label className="field"><span>Latitude</span><input name="latitude" type="number" step="0.000001" /></label>
            <label className="field"><span>Longitude</span><input name="longitude" type="number" step="0.000001" /></label>
            <label className="field">
              <span>Shift</span>
              <select name="shiftId" defaultValue="">
                <option value="">No shift</option>
                {shifts?.items.map((shift) => <option key={shift.id} value={shift.id}>{shift.name}</option>)}
              </select>
            </label>
            <label className="field">
              <span>Status</span>
              <select name="status" defaultValue="PRESENT">
                <option value="PRESENT">Present</option>
                <option value="ABSENT">Absent</option>
                <option value="LATE">Late</option>
                <option value="HALF_DAY">Half day</option>
                <option value="WFH">WFH</option>
              </select>
            </label>
            <label className="field">
              <span>Source</span>
              <select name="source" defaultValue="WEB">
                <option value="WEB">Web</option>
                <option value="MOBILE">Mobile</option>
                <option value="QR">QR</option>
                <option value="BIOMETRIC">Biometric</option>
              </select>
            </label>
            {message ? <p className="muted">{message}</p> : null}
            <button className="button button-secondary" type="submit">Save attendance</button>
          </form>
        </article>
        <article className="panel auth-card workspace-wide">
          <div className="eyebrow">Records</div>
          <h2>Attendance log</h2>
          <form
            className="auth-form workspace-form"
            action={(fd) => {
              const nextQuery = String(fd.get("q") ?? "").trim();
              const nextStatus = String(fd.get("status") ?? "ALL");
              setQuery(nextQuery);
              setStatusFilter(nextStatus);
              void load(nextQuery, nextStatus);
            }}
          >
            <label className="field"><span>Search</span><input name="q" defaultValue={query} placeholder="Employee name or ID" /></label>
            <label className="field">
              <span>Status</span>
              <select name="status" value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}>
                {attendanceStatuses.map((status) => <option key={status} value={status}>{status}</option>)}
              </select>
            </label>
            <button className="button button-secondary" type="submit">Apply filters</button>
          </form>
          <div className="workspace-list">
            {data?.items.length ? data.items.map((item) => (
              <div className="workspace-list-item" key={item.id}>
                <div>
                  <strong>{item.employeeName}</strong>
                  <p>{item.employeeId} | {new Date(item.workDate).toLocaleDateString()} | {item.source}</p>
                  <p>
                    Shift {item.shift?.name ?? "Unassigned"} | Payroll {item.payrollSyncStatus ?? "PENDING"} | Reg {item.regularizationStatus ?? "NONE"}
                  </p>
                  <p>
                    Geofence {item.geofenceStatus ?? "UNKNOWN"}{item.geofenceDistanceMeters != null ? ` | ${Math.round(item.geofenceDistanceMeters)}m` : ""}
                  </p>
                  <p>
                    In {item.checkInAt ? new Date(item.checkInAt).toLocaleString() : "--"} | Out {item.checkOutAt ? new Date(item.checkOutAt).toLocaleString() : "--"}
                  </p>
                  {item.workflow?.blockers.length ? <p>{item.workflow.blockers.join(" ")}</p> : null}
                </div>
                <div className="workspace-stack">
                  <span>{item.status}</span>
                  <form className="auth-form workspace-form" action={(fd) => void handleCorrection(item.id, fd)}>
                    <label className="field"><span>Status</span><select name="status" defaultValue={item.status}>
                      <option value="PRESENT">Present</option>
                      <option value="ABSENT">Absent</option>
                      <option value="LATE">Late</option>
                      <option value="HALF_DAY">Half day</option>
                      <option value="WFH">WFH</option>
                    </select></label>
                    <label className="field"><span>Shift</span><select name="shiftId" defaultValue={item.shift?.id ?? ""}>
                      <option value="">No shift</option>
                      {shifts?.items.map((shift) => <option key={shift.id} value={shift.id}>{shift.name}</option>)}
                    </select></label>
                    <label className="field"><span>Latitude</span><input name="latitude" type="number" step="0.000001" defaultValue={item.latitude ?? ""} /></label>
                    <label className="field"><span>Longitude</span><input name="longitude" type="number" step="0.000001" defaultValue={item.longitude ?? ""} /></label>
                    <label className="field"><span>Check in</span><input name="checkInAt" type="datetime-local" defaultValue={item.checkInAt ? new Date(new Date(item.checkInAt).getTime() - new Date(item.checkInAt).getTimezoneOffset() * 60000).toISOString().slice(0, 16) : ""} /></label>
                    <label className="field"><span>Check out</span><input name="checkOutAt" type="datetime-local" defaultValue={item.checkOutAt ? new Date(new Date(item.checkOutAt).getTime() - new Date(item.checkOutAt).getTimezoneOffset() * 60000).toISOString().slice(0, 16) : ""} /></label>
                    <button className="button button-secondary" type="submit">Save correction</button>
                  </form>
                  <div className="workspace-inline-actions">
                    {item.status !== "PRESENT" ? <button className="button button-secondary" type="button" onClick={() => void handleStatus(item.id, "PRESENT", { checkInAt: item.checkInAt, checkOutAt: item.checkOutAt, shiftId: item.shift?.id ?? null })}>Mark present</button> : null}
                    {item.status !== "WFH" ? <button className="button button-secondary" type="button" onClick={() => void handleStatus(item.id, "WFH", { checkInAt: item.checkInAt, checkOutAt: item.checkOutAt, shiftId: item.shift?.id ?? null })}>Mark WFH</button> : null}
                    {item.status !== "ABSENT" ? <button className="button button-secondary" type="button" onClick={() => void handleStatus(item.id, "ABSENT", { checkInAt: item.checkInAt, checkOutAt: item.checkOutAt, shiftId: item.shift?.id ?? null })}>Mark absent</button> : null}
                    <button className="button button-secondary" type="button" onClick={() => void handleDelete(item.id)}>Delete</button>
                  </div>
                  {item.workflow?.needsRegularization ? (
                    <form className="auth-form workspace-form" action={(fd) => void handleRegularizationCreate(item.id, fd)}>
                      <label className="field">
                        <span>Requested status</span>
                        <select name="requestedStatus" defaultValue={item.status}>
                          <option value="PRESENT">Present</option>
                          <option value="ABSENT">Absent</option>
                          <option value="LATE">Late</option>
                          <option value="HALF_DAY">Half day</option>
                          <option value="WFH">WFH</option>
                        </select>
                      </label>
                      <label className="field"><span>Requested check in</span><input name="requestedCheckInAt" type="datetime-local" /></label>
                      <label className="field"><span>Requested check out</span><input name="requestedCheckOutAt" type="datetime-local" /></label>
                      <label className="field"><span>Reason</span><textarea name="reason" rows={2} placeholder="Explain the correction" /></label>
                      <button className="button button-secondary" type="submit">Request regularization</button>
                    </form>
                  ) : null}
                </div>
              </div>
            )) : <p className="muted">No attendance records yet.</p>}
          </div>
          {report ? (
            <div className="workspace-list">
              {report.recentRecords.map((item) => (
                <div className="workspace-list-item" key={item.id}>
                  <div>
                    <strong>{item.employeeName}</strong>
                    <p>Recent: {item.employeeId}</p>
                    <p>{item.shift?.name ?? "Unassigned"} | {item.regularizationStatus ?? "NONE"} | {item.payrollSyncStatus ?? "PENDING"}</p>
                  </div>
                  <span>{item.status}</span>
                </div>
              ))}
            </div>
          ) : null}
        </article>
        <article className="panel auth-card workspace-wide">
          <div className="eyebrow">Regularizations</div>
          <h2>Review queue</h2>
          <div className="workspace-metrics">
            <div><strong>Total</strong><p>{regularizations?.meta.total ?? 0}</p></div>
            <div><strong>Pending</strong><p>{regularizations?.meta.pending ?? 0}</p></div>
            <div><strong>Approved</strong><p>{regularizations?.meta.approved ?? 0}</p></div>
            <div><strong>Escalated</strong><p>{regularizations?.meta.escalated ?? 0}</p></div>
          </div>
          <div className="workspace-list">
            {regularizations?.items.length ? regularizations.items.map((item) => (
              <div className="workspace-list-item" key={item.id}>
                <div>
                  <strong>{item.employeeName}</strong>
                  <p>{item.record.employeeId} | {item.requestedStatus} | {item.status}</p>
                  <p>{item.shift?.summary ?? "No shift"} | {item.reason ?? "No reason"}</p>
                  {item.workflow?.blockers.length ? <p>{item.workflow.blockers.join(" ")}</p> : null}
                </div>
                <div className="workspace-stack">
                  <span>{item.status}</span>
                  <div className="workspace-inline-actions">
                    <button className="button button-secondary" type="button" disabled={item.status !== "PENDING"} onClick={() => void handleRegularizationUpdate(item.id, "APPROVED")}>Approve</button>
                    <button className="button button-secondary" type="button" disabled={item.status !== "PENDING"} onClick={() => void handleRegularizationUpdate(item.id, "REJECTED")}>Reject</button>
                    <button className="button button-secondary" type="button" disabled={item.status !== "PENDING"} onClick={() => void handleRegularizationUpdate(item.id, "ESCALATED")}>Escalate</button>
                  </div>
                </div>
              </div>
            )) : <p className="muted">No regularizations waiting for review.</p>}
          </div>
        </article>
        <article className="panel auth-card workspace-wide">
          <div className="eyebrow">Payroll</div>
          <h2>Attendance sync posture</h2>
          <div className="workspace-metrics">
            <div><strong>Periods</strong><p>{payrollSync?.meta.periods ?? 0}</p></div>
            <div><strong>Linked</strong><p>{payrollSync?.meta.linked ?? 0}</p></div>
            <div><strong>Payroll ready</strong><p>{payrollSync?.meta.payrollReady ?? 0}</p></div>
            <div><strong>Unresolved</strong><p>{payrollSync?.meta.unresolvedExceptions ?? 0}</p></div>
          </div>
          <div className="workspace-list">
            {payrollSync?.items.length ? payrollSync.items.map((item) => (
              <div className="workspace-list-item" key={item.period}>
                <div>
                  <strong>{item.period}</strong>
                  <p>{item.syncState} | Payroll ready {item.payrollReady} | Exceptions {item.unresolvedExceptions}</p>
                  <p>{item.linked ? `Linked to ${item.payrollRun?.status ?? "run"}` : "No payroll run linked."}</p>
                </div>
                <span>{item.totalRecords}</span>
              </div>
            )) : <p className="muted">No payroll sync data yet.</p>}
          </div>
        </article>
      </section>
    </SiteFrame>
  );
}
