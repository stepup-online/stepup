"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { SiteFrame } from "../../../components/site-frame";
import { authorizedRequest } from "../../../lib/auth/api";
import { getAuthToken } from "../../../lib/auth/storage";

type DirectoryItem = {
  id: string;
  fullName: string;
  email: string;
  role: string;
  isActive: boolean;
  department: string | null;
  title: string | null;
  phone: string | null;
  managerId: string | null;
  lastLoginAt: string | null;
  manager: {
    id: string;
    fullName: string;
    email: string;
  } | null;
  tenantRoles: Array<{
    id: string;
    key: string;
    name: string;
  }>;
};

type OrgNode = {
  id: string;
  fullName: string;
  title: string | null;
  department: string | null;
  manager: {
    id: string;
    fullName: string;
    email: string;
  } | null;
  reports: Array<{
    id: string;
    fullName: string;
    title: string | null;
    department: string | null;
  }>;
};

type DirectoryPayload = {
  items: DirectoryItem[];
  meta: {
    total: number;
    departments: string[];
  };
  orgChart: OrgNode[];
};

type DirectoryReport = {
  totals: {
    people: number;
    activeUsers: number;
    inactiveUsers: number;
    departments: number;
    managers: number;
  };
  departmentMix: Record<string, number>;
  roleMix: Record<string, number>;
  newestMembers: Array<{
    id: string;
    fullName: string;
    department: string | null;
    title: string | null;
    createdAt: string;
  }>;
};

type DirectoryExportResponse = {
  format: "json" | "csv";
  filename: string;
  content: string;
  summary: {
    generatedAt: string;
    tenantId: string;
    filters: {
      q: string | null;
      department: string | null;
      role: string | null;
    };
    totals: {
      people: number;
      activeUsers: number;
      inactiveUsers: number;
      departments: number;
      managers: number;
    };
  };
};

function downloadFile(filename: string, content: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

export default function WorkspaceDirectoryPage() {
  const [data, setData] = useState<DirectoryPayload | null>(null);
  const [report, setReport] = useState<DirectoryReport | null>(null);
  const [query, setQuery] = useState("");
  const [department, setDepartment] = useState("");
  const [role, setRole] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  async function loadDirectory() {
    const token = getAuthToken();

    if (!token) {
      setError("Sign in first to open StepUp Directory.");
      return;
    }

    try {
      const params = new URLSearchParams();
      if (query.trim()) params.set("q", query.trim());
      if (department.trim()) params.set("department", department.trim());
      if (role.trim()) params.set("role", role.trim());

      const [payload, reportPayload] = await Promise.all([
        authorizedRequest<DirectoryPayload>(
          `/api/v1/directory${params.toString() ? `?${params.toString()}` : ""}`,
          token
        ),
        authorizedRequest<DirectoryReport>(
          `/api/v1/directory/report${params.toString() ? `?${params.toString()}` : ""}`,
          token
        )
      ]);
      setData(payload);
      setReport(reportPayload);
      setError(null);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Unable to load directory.");
    }
  }

  useEffect(() => {
    void loadDirectory();
  }, [department, role]);

  const topLeads = useMemo(
    () => (data?.orgChart ?? []).filter((item) => !item.manager),
    [data]
  );

  async function handleExport(format: "json" | "csv") {
    const token = getAuthToken();

    if (!token) {
      setError("Sign in first to export the directory.");
      return;
    }

    const params = new URLSearchParams();
    params.set("format", format);
    if (query.trim()) params.set("q", query.trim());
    if (department.trim()) params.set("department", department.trim());
    if (role.trim()) params.set("role", role.trim());

    try {
      const payload = await authorizedRequest<DirectoryExportResponse>(
        `/api/v1/directory/export?${params.toString()}`,
        token
      );
      downloadFile(
        payload.filename,
        payload.content,
        format === "json" ? "application/json" : "text/csv;charset=utf-8"
      );
      setMessage("Directory export downloaded.");
      setError(null);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Unable to export directory.");
    }
  }

  return (
    <SiteFrame>
      <section className="page-hero compact-hero">
        <div className="page-copy">
          <div className="eyebrow">StepUp Directory</div>
          <h1>Search people, departments, and reporting lines from one directory.</h1>
          <p>
            This directory now supports org browsing, reporting, and structured export so admins can
            audit team shape, activity, and reporting lines from one place.
          </p>
          <div className="hero-actions">
            <Link className="button button-secondary" href="/workspace/settings">
              Open Settings
            </Link>
            <button className="button button-primary" type="button" onClick={() => void handleExport("json")}>
              Export JSON
            </button>
            <button className="button button-secondary" type="button" onClick={() => void handleExport("csv")}>
              Export CSV
            </button>
          </div>
        </div>
      </section>

      <section className="section workspace-grid">
        <article className="panel auth-card">
          <div className="eyebrow">Filters</div>
          <h2>Search directory</h2>
          <div className="auth-form workspace-form">
            <label className="field"><span>Search</span><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Name, email, title, department" /></label>
            <label className="field">
              <span>Department</span>
              <select value={department} onChange={(event) => setDepartment(event.target.value)}>
                <option value="">All departments</option>
                {(data?.meta.departments ?? []).map((item) => (
                  <option key={item} value={item}>{item}</option>
                ))}
              </select>
            </label>
            <label className="field">
              <span>Role</span>
              <select value={role} onChange={(event) => setRole(event.target.value)}>
                <option value="">All roles</option>
                <option value="OWNER">OWNER</option>
                <option value="ADMIN">ADMIN</option>
                <option value="USER">USER</option>
              </select>
            </label>
            <button className="button button-primary" type="button" onClick={() => void loadDirectory()}>
              Search
            </button>
            {error ? <p className="form-error">{error}</p> : null}
            {message ? <p className="muted">{message}</p> : null}
          </div>
          <div className="workspace-metrics">
            <div><strong>People</strong><p>{data?.meta.total ?? 0}</p></div>
            <div><strong>Departments</strong><p>{data?.meta.departments.length ?? 0}</p></div>
            <div><strong>Active</strong><p>{report?.totals.activeUsers ?? 0}</p></div>
            <div><strong>Managers</strong><p>{report?.totals.managers ?? 0}</p></div>
          </div>
        </article>

        <article className="panel auth-card workspace-wide">
          <div className="eyebrow">Directory report</div>
          <h2>Coverage and team mix</h2>
          <div className="workspace-metrics">
            <div><strong>Inactive</strong><p>{report?.totals.inactiveUsers ?? 0}</p></div>
            <div><strong>Role types</strong><p>{report ? Object.keys(report.roleMix).length : 0}</p></div>
            <div><strong>New hires</strong><p>{report?.newestMembers.length ?? 0}</p></div>
            <div><strong>Departments</strong><p>{report?.totals.departments ?? 0}</p></div>
          </div>
          <div className="workspace-list">
            {report ? (
              Object.entries(report.departmentMix).map(([name, count]) => (
                <div className="workspace-list-item" key={name}>
                  <div>
                    <strong>{name}</strong>
                    <p>Department mix</p>
                  </div>
                  <span>{count}</span>
                </div>
              ))
            ) : (
              <p className="muted">No directory report yet.</p>
            )}
          </div>
        </article>

        <article className="panel auth-card workspace-wide">
          <div className="eyebrow">Directory</div>
          <h2>People list</h2>
          <div className="table-shell">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Department</th>
                  <th>Role</th>
                  <th>Manager</th>
                  <th>Contact</th>
                </tr>
              </thead>
              <tbody>
                {data?.items.length ? (
                  data.items.map((item) => (
                    <tr key={item.id}>
                      <td>
                        <strong>{item.fullName}</strong>
                        <p>{item.title ?? "No title set"}</p>
                        <p>{item.tenantRoles.map((roleItem) => roleItem.name).join(", ") || "No tenant roles"}</p>
                      </td>
                      <td>{item.department ?? "-"}</td>
                      <td>{item.role}</td>
                      <td>{item.manager?.fullName ?? "Top-level"}</td>
                      <td>
                        <p>{item.email}</p>
                        <p>{item.phone ?? "-"}</p>
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={5}>No directory members found for the current filters.</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </article>

        <article className="panel auth-card workspace-wide">
          <div className="eyebrow">Org chart</div>
          <h2>Reporting structure</h2>
          <div className="review-band">
            {topLeads.length ? (
              topLeads.map((lead) => (
                <div className="review-card" key={lead.id}>
                  <strong>{lead.fullName}</strong>
                  <p>{lead.title ?? "No title set"}</p>
                  <p>{lead.department ?? "No department"}</p>
                  <p>{lead.reports.length} direct reports</p>
                </div>
              ))
            ) : (
              <p className="muted">No org chart data yet. Update user profiles with manager and department data.</p>
            )}
          </div>
          {report?.newestMembers.length ? (
            <div className="workspace-list" style={{ marginTop: "1rem" }}>
              {report.newestMembers.map((member) => (
                <div className="workspace-list-item" key={member.id}>
                  <div>
                    <strong>{member.fullName}</strong>
                    <p>{member.title ?? "No title set"}</p>
                    <p>{member.department ?? "No department"}</p>
                  </div>
                  <span>{new Date(member.createdAt).toLocaleDateString("en-IN")}</span>
                </div>
              ))}
            </div>
          ) : null}
        </article>
      </section>
    </SiteFrame>
  );
}
