"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { SiteFrame } from "../../../components/site-frame";
import { apiBase, authorizedRequest } from "../../../lib/auth/api";
import { getAuthToken } from "../../../lib/auth/storage";

type Employee = {
  id: string;
  employeeCode: string;
  fullName: string;
  email: string;
  department: string;
  title: string;
  status: string;
  managerName?: string | null;
  employmentType?: string;
  location?: string | null;
  phone?: string | null;
  workflow?: {
    onboardingReady: boolean;
    blockers: string[];
  };
};

type HrPayload = {
  items: Employee[];
  meta: { total: number; active: number; departments: number; onboarding: number; onLeave: number };
};

type HrOrgChart = {
  totalEmployees: number;
  managerGroups: Array<{
    managerName: string;
    directReports: number;
    departments: string[];
  }>;
  locationMix: Array<{
    location: string;
    count: number;
  }>;
  recentJoiners: Employee[];
};

type HrReport = {
  totals: {
    employees: number;
    active: number;
    onboarding: number;
    onLeave: number;
    exited: number;
    documentReady: number;
  };
  employmentMix: Record<string, number>;
  statusMix: Record<string, number>;
  recentEmployees: Employee[];
};

type HrDirectorySync = {
  totals: {
    employees: number;
    users: number;
    matched: number;
    missingUsers: number;
  };
  items: Array<{
    employeeId: string;
    fullName: string;
    email: string;
    department: string;
    status: string;
    userId: string | null;
    userRole: string | null;
    userActive: boolean | null;
    syncState: "MATCHED" | "MISSING_USER";
  }>;
};

type HrLifecycleFeed = Array<{
  id: string;
  action: string;
  note: string | null;
  createdAt: string;
  employee: {
    id: string;
    fullName: string;
    department: string;
    status: string;
  } | null;
  actor: {
    id: string;
    fullName: string;
    email: string;
  } | null;
}>;

type HrReadinessQueue = {
  items: Employee[];
  meta: {
    total: number;
    onboarding: number;
    missingManager: number;
    missingLocation: number;
  };
};

const employeeStatuses = ["ALL", "ACTIVE", "ONBOARDING", "ON_LEAVE", "EXITED"] as const;

export default function WorkspaceHrPage() {
  const [data, setData] = useState<HrPayload | null>(null);
  const [orgChart, setOrgChart] = useState<HrOrgChart | null>(null);
  const [report, setReport] = useState<HrReport | null>(null);
  const [directorySync, setDirectorySync] = useState<HrDirectorySync | null>(null);
  const [lifecycleFeed, setLifecycleFeed] = useState<HrLifecycleFeed>([]);
  const [readinessQueue, setReadinessQueue] = useState<HrReadinessQueue | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [departmentFilter, setDepartmentFilter] = useState("");

  async function load(nextQuery = query, nextStatus = statusFilter, nextDepartment = departmentFilter) {
    const token = getAuthToken();
    if (!token) return;
    const params = new URLSearchParams();
    if (nextQuery.trim()) params.set("q", nextQuery.trim());
    if (nextStatus !== "ALL") params.set("status", nextStatus);
    if (nextDepartment.trim()) params.set("department", nextDepartment.trim());
    const suffix = params.toString() ? `?${params.toString()}` : "";
    const [employeesPayload, orgChartPayload, reportPayload, directorySyncPayload, lifecyclePayload] = await Promise.all([
      authorizedRequest<HrPayload>(`/api/v1/hr/employees${suffix}`, token),
      authorizedRequest<HrOrgChart>("/api/v1/hr/org-chart", token),
      authorizedRequest<HrReport>("/api/v1/hr/report", token),
      authorizedRequest<HrDirectorySync>("/api/v1/hr/directory-sync", token),
      authorizedRequest<HrLifecycleFeed>("/api/v1/hr/lifecycle-feed", token)
    ]);
    const readinessPayload = await authorizedRequest<HrReadinessQueue>("/api/v1/hr/readiness-queue", token);
    setData(employeesPayload);
    setOrgChart(orgChartPayload);
    setReport(reportPayload);
    setDirectorySync(directorySyncPayload);
    setLifecycleFeed(lifecyclePayload);
    setReadinessQueue(readinessPayload);
  }

  useEffect(() => {
    void load();
  }, []);

  async function handleCreate(formData: FormData) {
    const token = getAuthToken();
    if (!token) return;
    setMessage("Adding employee...");
    try {
      await authorizedRequest("/api/v1/hr/employees", token, {
        method: "POST",
        body: JSON.stringify({
          employeeCode: String(formData.get("employeeCode") ?? "").trim(),
          fullName: String(formData.get("fullName") ?? "").trim(),
          email: String(formData.get("email") ?? "").trim(),
          department: String(formData.get("department") ?? "").trim(),
          title: String(formData.get("title") ?? "").trim(),
          phone: String(formData.get("phone") ?? "").trim() || undefined,
          personalEmail: String(formData.get("personalEmail") ?? "").trim() || undefined,
          managerName: String(formData.get("managerName") ?? "").trim() || undefined,
          location: String(formData.get("location") ?? "").trim() || undefined,
          emergencyContactName: String(formData.get("emergencyContactName") ?? "").trim() || undefined,
          emergencyContactPhone: String(formData.get("emergencyContactPhone") ?? "").trim() || undefined,
          documents: String(formData.get("documents") ?? "").split(",").map((item) => item.trim()).filter(Boolean),
          lifecycleNote: String(formData.get("lifecycleNote") ?? "").trim() || undefined,
          employmentType: String(formData.get("employmentType") ?? "FULL_TIME"),
          joinDate: new Date(String(formData.get("joinDate") ?? "")).toISOString()
        })
      });
      setMessage("Employee added.");
      await load();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Unable to add employee.");
    }
  }

  async function handleStatus(employeeId: string, status: string) {
    const token = getAuthToken();
    if (!token) return;
    setMessage("Updating employee status...");
    try {
      await authorizedRequest(`/api/v1/hr/employees/${employeeId}`, token, {
        method: "PATCH",
        body: JSON.stringify({ status })
      });
      setMessage("Employee updated.");
      await load();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Unable to update employee.");
    }
  }

  async function exportRoster() {
    const token = getAuthToken();
    if (!token) return;
    setMessage("Preparing roster export...");
    try {
      const response = await fetch(`${apiBase}/api/v1/hr/employees/export`, {
        headers: {
          Authorization: `Bearer ${token}`
        }
      });
      if (!response.ok) {
        const payload = (await response.json().catch(() => null)) as { message?: string } | null;
        throw new Error(payload?.message ?? "Unable to export roster.");
      }
      const blob = await response.blob();
      const objectUrl = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = objectUrl;
      anchor.download = "stepup-hr-roster.csv";
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(objectUrl);
      setMessage("Roster export downloaded.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Unable to export roster.");
    }
  }

  async function handleDeleteEmployee(employeeId: string) {
    const token = getAuthToken();
    if (!token) return;
    setMessage("Deleting employee...");
    try {
      await authorizedRequest(`/api/v1/hr/employees/${employeeId}`, token, {
        method: "DELETE"
      });
      setMessage("Employee deleted.");
      await load();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Unable to delete employee.");
    }
  }

  return (
    <SiteFrame>
      <section className="page-hero compact-hero">
        <div className="page-copy">
          <div className="eyebrow">StepUp HR Core</div>
          <h1>Manage employee records, lifecycle status, and org visibility.</h1>
          <p>This slice now covers search, status control, and richer employee onboarding details.</p>
          <div className="hero-actions">
            <Link className="button button-primary" href="/workspace/recruit">Open Recruit</Link>
            <Link className="button button-secondary" href="/workspace">Back to workspace</Link>
          </div>
        </div>
      </section>
      <section className="section workspace-grid">
        <article className="panel auth-card">
          <div className="eyebrow">Summary</div>
          <h2>People snapshot</h2>
          <div className="workspace-metrics">
            <div><strong>Total</strong><p>{data?.meta.total ?? 0}</p></div>
            <div><strong>Active</strong><p>{data?.meta.active ?? 0}</p></div>
            <div><strong>Onboarding</strong><p>{data?.meta.onboarding ?? 0}</p></div>
            <div><strong>On leave</strong><p>{data?.meta.onLeave ?? 0}</p></div>
          </div>
          {report ? (
            <div className="workspace-metrics">
              <div><strong>Exited</strong><p>{report.totals.exited}</p></div>
              <div><strong>Docs ready</strong><p>{report.totals.documentReady}</p></div>
              <div><strong>Status types</strong><p>{Object.keys(report.statusMix).length}</p></div>
              <div><strong>Employment types</strong><p>{Object.keys(report.employmentMix).length}</p></div>
              <div><strong>Recent records</strong><p>{report.recentEmployees.length}</p></div>
            </div>
          ) : null}
          <p className="muted">{data?.meta.departments ?? 0} departments currently represented.</p>
          <button className="button button-secondary" type="button" onClick={() => void exportRoster()}>
            Export roster CSV
          </button>
        </article>
        <article className="panel auth-card">
          <div className="eyebrow">New employee</div>
          <h2>Add employee</h2>
          <form className="auth-form workspace-form" action={(fd) => void handleCreate(fd)}>
            <label className="field"><span>Employee code</span><input name="employeeCode" required /></label>
            <label className="field"><span>Full name</span><input name="fullName" required /></label>
            <label className="field"><span>Email</span><input name="email" type="email" required /></label>
            <label className="field"><span>Phone</span><input name="phone" /></label>
            <label className="field"><span>Personal email</span><input name="personalEmail" type="email" /></label>
            <label className="field"><span>Department</span><input name="department" required /></label>
            <label className="field"><span>Title</span><input name="title" required /></label>
            <label className="field"><span>Manager</span><input name="managerName" /></label>
            <label className="field"><span>Location</span><input name="location" /></label>
            <label className="field"><span>Emergency contact</span><input name="emergencyContactName" /></label>
            <label className="field"><span>Emergency phone</span><input name="emergencyContactPhone" /></label>
            <label className="field"><span>Documents</span><input name="documents" placeholder="Offer letter, ID proof, bank details" /></label>
            <label className="field"><span>Lifecycle note</span><textarea name="lifecycleNote" rows={3} placeholder="Onboarding context or approval note" /></label>
            <label className="field">
              <span>Employment type</span>
              <select name="employmentType" defaultValue="FULL_TIME">
                <option value="FULL_TIME">Full time</option>
                <option value="PART_TIME">Part time</option>
                <option value="CONTRACT">Contract</option>
                <option value="INTERN">Intern</option>
              </select>
            </label>
            <label className="field"><span>Join date</span><input name="joinDate" type="date" required /></label>
            {message ? <p className="muted">{message}</p> : null}
            <button className="button button-secondary" type="submit">Add employee</button>
          </form>
        </article>
        <article className="panel auth-card workspace-wide">
          <div className="eyebrow">Org view</div>
          <h2>Managers and locations</h2>
          <div className="workspace-list">
            {orgChart?.managerGroups.length ? orgChart.managerGroups.map((group) => (
              <div className="workspace-list-item" key={group.managerName}>
                <div>
                  <strong>{group.managerName}</strong>
                  <p>{group.departments.join(", ") || "No linked departments"}</p>
                </div>
                <span>{group.directReports} reports</span>
              </div>
            )) : <p className="muted">No manager structure yet.</p>}
          </div>
          <div className="workspace-list">
            {orgChart?.locationMix.length ? orgChart.locationMix.map((location) => (
              <div className="workspace-list-item" key={location.location}>
                <div>
                  <strong>{location.location}</strong>
                  <p>Location mix</p>
                </div>
                <span>{location.count}</span>
              </div>
            )) : null}
          </div>
        </article>
        <article className="panel auth-card workspace-wide">
          <div className="eyebrow">Roster</div>
          <h2>Employees</h2>
          <form className="auth-form workspace-form" action={(fd) => {
            const nextQuery = String(fd.get("q") ?? "").trim();
            const nextStatus = String(fd.get("status") ?? "ALL");
            const nextDepartment = String(fd.get("department") ?? "").trim();
            setQuery(nextQuery);
            setStatusFilter(nextStatus);
            setDepartmentFilter(nextDepartment);
            void load(nextQuery, nextStatus, nextDepartment);
          }}>
            <label className="field"><span>Search</span><input name="q" defaultValue={query} placeholder="Name, code, email, title" /></label>
            <label className="field">
              <span>Status</span>
              <select name="status" value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}>
                {employeeStatuses.map((status) => <option key={status} value={status}>{status}</option>)}
              </select>
            </label>
            <label className="field"><span>Department</span><input name="department" defaultValue={departmentFilter} placeholder="Engineering" /></label>
            <button className="button button-secondary" type="submit">Apply filters</button>
          </form>
          <div className="workspace-list">
            {data?.items.length ? data.items.map((item) => (
              <div className="workspace-list-item" key={item.id}>
                <div>
                  <strong>{item.fullName}</strong>
                  <p>{item.employeeCode} | {item.department} | {item.title}</p>
                  <p>{item.email} | {item.managerName ?? "No manager"} | {item.employmentType ?? "FULL_TIME"}</p>
                  <p>{item.location ?? "No location"} | {item.phone ?? "No phone"}</p>
                  {item.workflow?.blockers.length ? <p>{item.workflow.blockers.join(" ")}</p> : null}
                </div>
                <div className="workspace-inline-actions">
                  <span>{item.status}</span>
                  {item.status !== "ACTIVE" ? <button className="button button-secondary" type="button" onClick={() => void handleStatus(item.id, "ACTIVE")}>Mark active</button> : null}
                  {item.status !== "ON_LEAVE" ? <button className="button button-secondary" type="button" onClick={() => void handleStatus(item.id, "ON_LEAVE")}>On leave</button> : null}
                  {item.status !== "EXITED" ? <button className="button button-secondary" type="button" onClick={() => void handleStatus(item.id, "EXITED")}>Exit</button> : null}
                  <button className="button button-secondary" type="button" onClick={() => void handleDeleteEmployee(item.id)}>Delete</button>
                </div>
              </div>
            )) : <p className="muted">No employees yet.</p>}
          </div>
        </article>
        <article className="panel auth-card workspace-wide">
          <div className="eyebrow">Directory sync</div>
          <h2>Identity coverage</h2>
          <div className="workspace-metrics">
            <div><strong>Matched</strong><p>{directorySync?.totals.matched ?? 0}</p></div>
            <div><strong>Missing users</strong><p>{directorySync?.totals.missingUsers ?? 0}</p></div>
            <div><strong>Employees</strong><p>{directorySync?.totals.employees ?? 0}</p></div>
            <div><strong>Users</strong><p>{directorySync?.totals.users ?? 0}</p></div>
          </div>
          <div className="workspace-list">
            {directorySync?.items.length ? directorySync.items.slice(0, 8).map((item) => (
              <div className="workspace-list-item" key={item.employeeId}>
                <div>
                  <strong>{item.fullName}</strong>
                  <p>{item.email} | {item.department} | {item.status}</p>
                  <p>{item.userRole ? `User role ${item.userRole}` : "No user account match"}</p>
                </div>
                <span>{item.syncState}</span>
              </div>
            )) : <p className="muted">No directory sync data yet.</p>}
          </div>
        </article>
        <article className="panel auth-card workspace-wide">
          <div className="eyebrow">Readiness</div>
          <h2>Onboarding and profile readiness queue</h2>
          <div className="workspace-metrics">
            <div><strong>Total queued</strong><p>{readinessQueue?.meta.total ?? 0}</p></div>
            <div><strong>Onboarding</strong><p>{readinessQueue?.meta.onboarding ?? 0}</p></div>
            <div><strong>Missing manager</strong><p>{readinessQueue?.meta.missingManager ?? 0}</p></div>
            <div><strong>Missing location</strong><p>{readinessQueue?.meta.missingLocation ?? 0}</p></div>
          </div>
          <div className="workspace-list">
            {readinessQueue?.items.length ? readinessQueue.items.map((item) => (
              <div className="workspace-list-item" key={item.id}>
                <div>
                  <strong>{item.fullName}</strong>
                  <p>{item.department} | {item.title} | {item.status}</p>
                  {item.workflow?.blockers.length ? <p>{item.workflow.blockers.join(" ")}</p> : <p>Ready for activation.</p>}
                </div>
                <div className="workspace-inline-actions">
                  <button className="button button-secondary" type="button" onClick={() => void handleStatus(item.id, "ACTIVE")}>Mark active</button>
                  <button className="button button-secondary" type="button" onClick={() => void handleStatus(item.id, "ON_LEAVE")}>On leave</button>
                </div>
              </div>
            )) : <p className="muted">No employees currently need readiness follow-up.</p>}
          </div>
        </article>
        <article className="panel auth-card workspace-wide">
          <div className="eyebrow">Lifecycle</div>
          <h2>Recent people changes</h2>
          <div className="workspace-list">
            {lifecycleFeed.length ? lifecycleFeed.map((item) => (
              <div className="workspace-list-item" key={item.id}>
                <div>
                  <strong>{item.employee?.fullName ?? "Employee removed"}</strong>
                  <p>{item.action} | {item.employee?.department ?? "No department"} | {item.employee?.status ?? "Deleted"}</p>
                  <p>{item.note ?? "No note recorded."}</p>
                </div>
                <span>{item.actor?.fullName ?? "System"} | {new Date(item.createdAt).toLocaleString()}</span>
              </div>
            )) : <p className="muted">No lifecycle activity yet.</p>}
          </div>
        </article>
      </section>
    </SiteFrame>
  );
}
