"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { SiteFrame } from "../../../components/site-frame";
import { authorizedRequest } from "../../../lib/auth/api";
import { getAuthToken } from "../../../lib/auth/storage";

type Project = {
  id: string;
  projectCode: string;
  name: string;
  siteLocation: string;
  clientName: string | null;
  contractValue: number;
  status: string;
};

type BOQLine = {
  id: string;
  itemCode: string;
  description: string;
  quantity: number;
  unit: string;
  budgetAmount: number;
  status: string;
  project: Project;
};

type SiteUpdate = {
  id: string;
  updateRef: string;
  reportedBy: string | null;
  progressPct: number;
  status: "REPORTED" | "REVIEWED" | "ACTION_NEEDED" | "CLOSED";
  notes: string | null;
  reportedAt: string;
  project: Project;
};

type Summary = {
  totalProjects: number;
  activeProjects: number;
  boqLines: number;
  inProgressBOQ: number;
  openUpdates: number;
};

type UpdateReadiness = {
  update: {
    id: string;
    updateRef: string;
    status: string;
    reportedAt: string;
    projectName: string | null;
    progressPct: number;
  };
  blockers: string[];
  warnings: string[];
  recommendedAction: string;
  metrics: {
    progressPct: number;
    hasReporter: boolean;
    hasNotes: boolean;
    hasClient: boolean;
  };
};

type OpsQueue = {
  summary: { total: number; critical: number; high: number; medium: number };
  items: Array<{ id: string; kind: string; title: string; priority: string; reasons: string[]; recommendedAction: string; updatedAt: string }>;
};

export default function WorkspaceConstructionPage() {
  const [projects, setProjects] = useState<Project[]>([]);
  const [boqLines, setBoqLines] = useState<BOQLine[]>([]);
  const [updates, setUpdates] = useState<SiteUpdate[]>([]);
  const [summary, setSummary] = useState<Summary | null>(null);
  const [opsQueue, setOpsQueue] = useState<OpsQueue | null>(null);
  const [activeUpdateId, setActiveUpdateId] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [readiness, setReadiness] = useState<UpdateReadiness | null>(null);

  const activeUpdate = useMemo(
    () => updates.find((update) => update.id === activeUpdateId) ?? updates[0] ?? null,
    [activeUpdateId, updates]
  );

  async function load() {
    const token = getAuthToken();
    if (!token) return;
    const [projectResult, boqResult, updateResult, summaryResult, opsResult] = await Promise.all([
      authorizedRequest<Project[]>("/api/v1/construction/projects", token),
      authorizedRequest<BOQLine[]>("/api/v1/construction/boq", token),
      authorizedRequest<SiteUpdate[]>("/api/v1/construction/updates", token),
      authorizedRequest<Summary>("/api/v1/construction/summary", token),
      authorizedRequest<OpsQueue>("/api/v1/construction/ops-queue", token)
    ]);
    setProjects(projectResult);
    setBoqLines(boqResult);
    setUpdates(updateResult);
    setSummary(summaryResult);
    setOpsQueue(opsResult);
    setActiveUpdateId((current) => (updateResult.some((update) => update.id === current) ? current : updateResult[0]?.id ?? ""));
  }

  useEffect(() => { void load(); }, []);

  useEffect(() => {
    const token = getAuthToken();
    if (!token || !activeUpdate) {
      setReadiness(null);
      return;
    }
    void authorizedRequest<UpdateReadiness>(`/api/v1/construction/updates/${activeUpdate.id}/readiness`, token)
      .then(setReadiness)
      .catch(() => setReadiness(null));
  }, [activeUpdate?.id]);

  async function handleCreateProject(formData: FormData) {
    const token = getAuthToken();
    if (!token) return;
    setMessage("Creating project...");
    await authorizedRequest("/api/v1/construction/projects", token, {
      method: "POST",
      body: JSON.stringify({
        projectCode: String(formData.get("projectCode") ?? "").trim(),
        name: String(formData.get("name") ?? "").trim(),
        siteLocation: String(formData.get("siteLocation") ?? "").trim(),
        clientName: String(formData.get("clientName") ?? "").trim() || undefined,
        contractValue: Number(formData.get("contractValue") ?? 0)
      })
    });
    setMessage("Project created.");
    await load();
  }

  async function handleCreateBOQ(formData: FormData) {
    const token = getAuthToken();
    if (!token) return;
    setMessage("Creating BOQ line...");
    await authorizedRequest("/api/v1/construction/boq", token, {
      method: "POST",
      body: JSON.stringify({
        projectId: String(formData.get("projectId") ?? "").trim(),
        itemCode: String(formData.get("itemCode") ?? "").trim(),
        description: String(formData.get("description") ?? "").trim(),
        quantity: Number(formData.get("quantity") ?? 0),
        unit: String(formData.get("unit") ?? "").trim(),
        budgetAmount: Number(formData.get("budgetAmount") ?? 0)
      })
    });
    setMessage("BOQ line created.");
    await load();
  }

  async function handleCreateUpdate(formData: FormData) {
    const token = getAuthToken();
    if (!token) return;
    setMessage("Creating site update...");
    await authorizedRequest("/api/v1/construction/updates", token, {
      method: "POST",
      body: JSON.stringify({
        updateRef: String(formData.get("updateRef") ?? "").trim(),
        projectId: String(formData.get("projectId") ?? "").trim(),
        reportedBy: String(formData.get("reportedBy") ?? "").trim() || undefined,
        progressPct: Number(formData.get("progressPct") ?? 0),
        reportedAt: new Date(String(formData.get("reportedAt") ?? "")).toISOString(),
        notes: String(formData.get("notes") ?? "").trim() || undefined
      })
    });
    setMessage("Site update created.");
    await load();
  }

  async function handleStatus(status: SiteUpdate["status"]) {
    const token = getAuthToken();
    if (!token || !activeUpdate) return;
    setMessage(`Updating ${activeUpdate.updateRef} to ${status}...`);
    await authorizedRequest(`/api/v1/construction/updates/${activeUpdate.id}/status`, token, {
      method: "PATCH",
      body: JSON.stringify({ status })
    });
    setMessage("Site update updated.");
    await load();
  }

  return (
    <SiteFrame>
      <section className="page-hero compact-hero">
        <div className="page-copy">
          <div className="eyebrow">Construction Project Management</div>
          <h1>Manage projects, BOQ lines, and site updates inside StepUp.</h1>
          <p>This first construction slice adds project setup, BOQ tracking, site-progress updates, readiness checks, and field-status control.</p>
          <div className="hero-actions">
            <Link className="button button-primary" href="/workspace">Workspace</Link>
            <Link className="button button-secondary" href="/workspace/build">Open StepUp Build</Link>
          </div>
        </div>
      </section>

      <section className="section workspace-grid">
        <article className="panel auth-card">
          <div className="eyebrow">Summary</div>
          <h2>Project snapshot</h2>
          <div className="workspace-metrics">
            <div><strong>Projects</strong><p>{summary?.totalProjects ?? 0}</p></div>
            <div><strong>Active projects</strong><p>{summary?.activeProjects ?? 0}</p></div>
            <div><strong>BOQ lines</strong><p>{summary?.boqLines ?? 0}</p></div>
            <div><strong>Active BOQ</strong><p>{summary?.inProgressBOQ ?? 0}</p></div>
            <div><strong>Open updates</strong><p>{summary?.openUpdates ?? 0}</p></div>
          </div>
          {opsQueue ? (
            <div className="workspace-metrics">
              <div><strong>Ops items</strong><p>{opsQueue.summary.total}</p></div>
              <div><strong>Critical</strong><p>{opsQueue.summary.critical}</p></div>
              <div><strong>High</strong><p>{opsQueue.summary.high}</p></div>
              <div><strong>Medium</strong><p>{opsQueue.summary.medium}</p></div>
            </div>
          ) : null}
        </article>

        <article className="panel auth-card">
          <div className="eyebrow">Project setup</div>
          <h2>Add project</h2>
          <form className="auth-form workspace-form" action={(fd) => void handleCreateProject(fd)}>
            <label className="field"><span>Project code</span><input name="projectCode" placeholder="CON-001" required /></label>
            <label className="field"><span>Name</span><input name="name" placeholder="Tower A fitout" required /></label>
            <label className="field"><span>Site location</span><input name="siteLocation" placeholder="Whitefield" required /></label>
            <label className="field"><span>Client name</span><input name="clientName" placeholder="ABC Developers" /></label>
            <label className="field"><span>Contract value</span><input name="contractValue" type="number" defaultValue={0} /></label>
            {message ? <p className="muted">{message}</p> : null}
            <button className="button button-primary" type="submit">Create project</button>
          </form>
        </article>

        <article className="panel auth-card">
          <div className="eyebrow">BOQ control</div>
          <h2>Add BOQ line</h2>
          <form className="auth-form workspace-form" action={(fd) => void handleCreateBOQ(fd)}>
            <label className="field"><span>Project</span><select name="projectId" defaultValue="" required><option value="" disabled>Select project</option>{projects.map((project) => <option key={project.id} value={project.id}>{project.name}</option>)}</select></label>
            <label className="field"><span>Item code</span><input name="itemCode" placeholder="BOQ-001" required /></label>
            <label className="field"><span>Description</span><input name="description" placeholder="Structural steel" required /></label>
            <label className="field"><span>Quantity</span><input name="quantity" type="number" defaultValue={0} /></label>
            <label className="field"><span>Unit</span><input name="unit" placeholder="MT" required /></label>
            <label className="field"><span>Budget amount</span><input name="budgetAmount" type="number" defaultValue={0} /></label>
            <button className="button button-secondary" type="submit">Create BOQ line</button>
          </form>
        </article>

        <article className="panel auth-card">
          <div className="eyebrow">Site reporting</div>
          <h2>Add site update</h2>
          <form className="auth-form workspace-form" action={(fd) => void handleCreateUpdate(fd)}>
            <label className="field"><span>Update ref</span><input name="updateRef" placeholder="UPD-001" required /></label>
            <label className="field"><span>Project</span><select name="projectId" defaultValue="" required><option value="" disabled>Select project</option>{projects.map((project) => <option key={project.id} value={project.id}>{project.name}</option>)}</select></label>
            <label className="field"><span>Reported by</span><input name="reportedBy" placeholder="Site engineer" /></label>
            <label className="field"><span>Progress %</span><input name="progressPct" type="number" defaultValue={0} /></label>
            <label className="field"><span>Reported at</span><input name="reportedAt" type="datetime-local" required /></label>
            <label className="field"><span>Notes</span><textarea name="notes" rows={3} placeholder="Blockwork completed for level 2." /></label>
            <button className="button button-secondary" type="submit">Create update</button>
          </form>
        </article>

        <article className="panel auth-card workspace-wide">
          <div className="eyebrow">Site desk</div>
          <h2>{activeUpdate?.updateRef ?? "Choose a site update"}</h2>
          <div className="workspace-list">
            {updates.length ? updates.map((update) => (
              <button key={update.id} type="button" className={`workspace-list-item workspace-list-button${activeUpdate?.id === update.id ? " is-active" : ""}`} onClick={() => setActiveUpdateId(update.id)}>
                <div>
                  <strong>{update.updateRef} | {update.project.name}</strong>
                  <p>{new Date(update.reportedAt).toLocaleString()} | {update.reportedBy ?? "Unknown reporter"} | {update.progressPct}%</p>
                </div>
                <span>{update.status}</span>
              </button>
            )) : <p className="muted">No site updates yet.</p>}
          </div>
          {activeUpdate ? (
            <>
              {readiness ? (
                <div className="stack-list">
                  <div className="stack-item">
                    <strong>
                      {readiness.blockers.length > 0
                        ? "Site update readiness blocked"
                        : readiness.warnings.length > 0
                          ? "Site update needs follow-up"
                          : "Site update is healthy"}
                    </strong>
                    <p>Recommended action: {readiness.recommendedAction.replace(/_/g, " ")} | Progress: {readiness.metrics.progressPct}%</p>
                    <p>Reporter: {readiness.metrics.hasReporter ? "Yes" : "No"} | Notes: {readiness.metrics.hasNotes ? "Yes" : "No"} | Client: {readiness.metrics.hasClient ? "Yes" : "No"}</p>
                  </div>
                  {readiness.blockers.map((blocker) => (
                    <div className="stack-item" key={`blocker-${blocker}`}>
                      <strong>Blocker</strong>
                      <p>{blocker}</p>
                    </div>
                  ))}
                  {readiness.warnings.map((warning) => (
                    <div className="stack-item" key={`warning-${warning}`}>
                      <strong>Warning</strong>
                      <p>{warning}</p>
                    </div>
                  ))}
                </div>
              ) : null}
              <div className="hero-actions">
                <button className="button button-primary" type="button" onClick={() => void handleStatus("REVIEWED")}>Mark reviewed</button>
                <button className="button button-secondary" type="button" onClick={() => void handleStatus("ACTION_NEEDED")}>Action needed</button>
                <button className="button button-secondary" type="button" onClick={() => void handleStatus("CLOSED")}>Close update</button>
              </div>
              <div className="workspace-list">
                <div className="workspace-list-item">
                  <div>
                    <strong>Project context</strong>
                    <p>{activeUpdate.project.name} | {activeUpdate.project.siteLocation} | {activeUpdate.project.clientName ?? "No client"}</p>
                  </div>
                  <span>{activeUpdate.progressPct}%</span>
                </div>
              </div>
            </>
          ) : null}
        </article>

        <article className="panel auth-card workspace-wide">
          <div className="eyebrow">Construction ops</div>
          <h2>Project, BOQ, and site issues that need follow-up</h2>
          <div className="workspace-list">
            {opsQueue?.items.length ? (
              opsQueue.items.map((item) => (
                <button
                  key={`${item.kind}-${item.id}`}
                  type="button"
                  className={`workspace-list-item workspace-list-button${activeUpdate?.id === item.id ? " is-active" : ""}`}
                  onClick={() => {
                    if (item.kind === "update") setActiveUpdateId(item.id);
                  }}
                >
                  <div>
                    <strong>{item.title}</strong>
                    <p>{item.kind.toUpperCase()} | {item.priority.toUpperCase()}</p>
                    <p>{item.reasons[0]}</p>
                  </div>
                  <span>{item.recommendedAction.replace(/_/g, " ")}</span>
                </button>
              ))
            ) : (
              <p className="muted">Construction queue is healthy right now.</p>
            )}
          </div>
        </article>
      </section>
    </SiteFrame>
  );
}
