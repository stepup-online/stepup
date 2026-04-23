"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { SiteFrame } from "../../../components/site-frame";
import { authorizedRequest } from "../../../lib/auth/api";
import { getAuthToken } from "../../../lib/auth/storage";

type Client = {
  id: string;
  clientCode: string;
  legalName: string;
  contactName: string | null;
  phone: string | null;
  email: string | null;
  gstin: string | null;
  status: string;
};

type Task = {
  id: string;
  taskRef: string;
  taskType: string;
  periodLabel: string;
  dueDate: string;
  assigneeName: string | null;
  status: "OPEN" | "IN_PROGRESS" | "FILED" | "BLOCKED" | "OVERDUE" | "CANCELLED";
  notes: string | null;
  client: Client;
};

type Summary = {
  totalClients: number;
  activeClients: number;
  openTasks: number;
  dueSoon: number;
  overdue: number;
};

type TaskReadiness = {
  task: {
    id: string;
    taskRef: string;
    status: string;
    taskType: string;
    periodLabel: string;
    dueDate: string;
    clientName: string | null;
  };
  blockers: string[];
  warnings: string[];
  recommendedAction: string;
  metrics: {
    daysToDue: number;
    hasClientContact: boolean;
    hasAssignee: boolean;
    hasNotes: boolean;
  };
};

type OpsQueue = {
  summary: { total: number; critical: number; high: number; medium: number };
  items: Array<{ id: string; kind: string; title: string; priority: string; reasons: string[]; recommendedAction: string; updatedAt: string }>;
};

export default function WorkspaceCAFirmPage() {
  const [clients, setClients] = useState<Client[]>([]);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [summary, setSummary] = useState<Summary | null>(null);
  const [opsQueue, setOpsQueue] = useState<OpsQueue | null>(null);
  const [activeTaskId, setActiveTaskId] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [readiness, setReadiness] = useState<TaskReadiness | null>(null);

  const activeTask = useMemo(
    () => tasks.find((task) => task.id === activeTaskId) ?? tasks[0] ?? null,
    [activeTaskId, tasks]
  );

  async function load() {
    const token = getAuthToken();
    if (!token) return;
    const [clientResult, taskResult, summaryResult, opsResult] = await Promise.all([
      authorizedRequest<Client[]>("/api/v1/ca-firm/clients", token),
      authorizedRequest<Task[]>("/api/v1/ca-firm/tasks", token),
      authorizedRequest<Summary>("/api/v1/ca-firm/summary", token),
      authorizedRequest<OpsQueue>("/api/v1/ca-firm/ops-queue", token)
    ]);
    setClients(clientResult);
    setTasks(taskResult);
    setSummary(summaryResult);
    setOpsQueue(opsResult);
    setActiveTaskId((current) => (taskResult.some((task) => task.id === current) ? current : taskResult[0]?.id ?? ""));
  }

  useEffect(() => { void load(); }, []);

  useEffect(() => {
    const token = getAuthToken();
    if (!token || !activeTask) {
      setReadiness(null);
      return;
    }
    void authorizedRequest<TaskReadiness>(`/api/v1/ca-firm/tasks/${activeTask.id}/readiness`, token)
      .then(setReadiness)
      .catch(() => setReadiness(null));
  }, [activeTask?.id]);

  async function handleCreateClient(formData: FormData) {
    const token = getAuthToken();
    if (!token) return;
    setMessage("Creating client...");
    await authorizedRequest("/api/v1/ca-firm/clients", token, {
      method: "POST",
      body: JSON.stringify({
        clientCode: String(formData.get("clientCode") ?? "").trim(),
        legalName: String(formData.get("legalName") ?? "").trim(),
        contactName: String(formData.get("contactName") ?? "").trim() || undefined,
        phone: String(formData.get("phone") ?? "").trim() || undefined,
        email: String(formData.get("email") ?? "").trim() || undefined,
        gstin: String(formData.get("gstin") ?? "").trim() || undefined
      })
    });
    setMessage("Client created.");
    await load();
  }

  async function handleCreateTask(formData: FormData) {
    const token = getAuthToken();
    if (!token) return;
    setMessage("Creating compliance task...");
    await authorizedRequest("/api/v1/ca-firm/tasks", token, {
      method: "POST",
      body: JSON.stringify({
        taskRef: String(formData.get("taskRef") ?? "").trim(),
        clientId: String(formData.get("clientId") ?? "").trim(),
        taskType: String(formData.get("taskType") ?? "").trim(),
        periodLabel: String(formData.get("periodLabel") ?? "").trim(),
        dueDate: new Date(String(formData.get("dueDate") ?? "")).toISOString(),
        assigneeName: String(formData.get("assigneeName") ?? "").trim() || undefined,
        notes: String(formData.get("notes") ?? "").trim() || undefined
      })
    });
    setMessage("Compliance task created.");
    await load();
  }

  async function handleStatus(status: Task["status"]) {
    const token = getAuthToken();
    if (!token || !activeTask) return;
    setMessage(`Updating ${activeTask.taskRef} to ${status}...`);
    await authorizedRequest(`/api/v1/ca-firm/tasks/${activeTask.id}/status`, token, {
      method: "PATCH",
      body: JSON.stringify({ status })
    });
    setMessage("Task updated.");
    await load();
  }

  return (
    <SiteFrame>
      <section className="page-hero compact-hero">
        <div className="page-copy">
          <div className="eyebrow">CA / Accounting Firm Management</div>
          <h1>Manage client compliance work, due dates, and filing readiness inside StepUp.</h1>
          <p>This first CA-firm slice adds client onboarding, compliance task planning, due-date tracking, readiness checks, and filing-state control.</p>
          <div className="hero-actions">
            <Link className="button button-primary" href="/workspace">Workspace</Link>
            <Link className="button button-secondary" href="/workspace/build">Open StepUp Build</Link>
          </div>
        </div>
      </section>

      <section className="section workspace-grid">
        <article className="panel auth-card">
          <div className="eyebrow">Summary</div>
          <h2>Compliance snapshot</h2>
          <div className="workspace-metrics">
            <div><strong>Clients</strong><p>{summary?.totalClients ?? 0}</p></div>
            <div><strong>Active</strong><p>{summary?.activeClients ?? 0}</p></div>
            <div><strong>Open tasks</strong><p>{summary?.openTasks ?? 0}</p></div>
            <div><strong>Due soon</strong><p>{summary?.dueSoon ?? 0}</p></div>
            <div><strong>Overdue</strong><p>{summary?.overdue ?? 0}</p></div>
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
          <div className="eyebrow">Client intake</div>
          <h2>Add client</h2>
          <form className="auth-form workspace-form" action={(fd) => void handleCreateClient(fd)}>
            <label className="field"><span>Client code</span><input name="clientCode" placeholder="CAF-001" required /></label>
            <label className="field"><span>Legal name</span><input name="legalName" placeholder="Acme Traders LLP" required /></label>
            <label className="field"><span>Contact name</span><input name="contactName" placeholder="Primary contact" /></label>
            <label className="field"><span>Phone</span><input name="phone" placeholder="+91 9999999999" /></label>
            <label className="field"><span>Email</span><input name="email" placeholder="finance@client.com" /></label>
            <label className="field"><span>GSTIN</span><input name="gstin" placeholder="29ABCDE1234F1Z5" /></label>
            {message ? <p className="muted">{message}</p> : null}
            <button className="button button-primary" type="submit">Create client</button>
          </form>
        </article>

        <article className="panel auth-card">
          <div className="eyebrow">Filing planner</div>
          <h2>Create compliance task</h2>
          <form className="auth-form workspace-form" action={(fd) => void handleCreateTask(fd)}>
            <label className="field"><span>Task ref</span><input name="taskRef" placeholder="GST-APR-001" required /></label>
            <label className="field"><span>Client</span><select name="clientId" defaultValue="" required><option value="" disabled>Select client</option>{clients.map((client) => <option key={client.id} value={client.id}>{client.legalName}</option>)}</select></label>
            <label className="field"><span>Task type</span><input name="taskType" placeholder="GSTR-3B Filing" required /></label>
            <label className="field"><span>Period label</span><input name="periodLabel" placeholder="Apr 2026" required /></label>
            <label className="field"><span>Due date</span><input name="dueDate" type="date" required /></label>
            <label className="field"><span>Assignee</span><input name="assigneeName" placeholder="Priya Jain" /></label>
            <label className="field"><span>Notes</span><textarea name="notes" rows={3} placeholder="Need purchase register before filing." /></label>
            <button className="button button-secondary" type="submit">Create task</button>
          </form>
        </article>

        <article className="panel auth-card workspace-wide">
          <div className="eyebrow">Task desk</div>
          <h2>{activeTask?.taskRef ?? "Choose a compliance task"}</h2>
          <div className="workspace-list">
            {tasks.length ? tasks.map((task) => (
              <button key={task.id} type="button" className={`workspace-list-item workspace-list-button${activeTask?.id === task.id ? " is-active" : ""}`} onClick={() => setActiveTaskId(task.id)}>
                <div>
                  <strong>{task.taskRef} | {task.client.legalName}</strong>
                  <p>{task.taskType} | {task.periodLabel} | Due {new Date(task.dueDate).toLocaleDateString()}</p>
                </div>
                <span>{task.status}</span>
              </button>
            )) : <p className="muted">No compliance tasks yet.</p>}
          </div>
          {activeTask ? (
            <>
              {readiness ? (
                <div className="stack-list">
                  <div className="stack-item">
                    <strong>
                      {readiness.blockers.length > 0
                        ? "Task readiness blocked"
                        : readiness.warnings.length > 0
                          ? "Task needs follow-up"
                          : "Task is healthy"}
                    </strong>
                    <p>Recommended action: {readiness.recommendedAction.replace(/_/g, " ")} | Days to due: {readiness.metrics.daysToDue}</p>
                    <p>Client contact: {readiness.metrics.hasClientContact ? "Yes" : "No"} | Assignee: {readiness.metrics.hasAssignee ? "Yes" : "No"} | Notes: {readiness.metrics.hasNotes ? "Yes" : "No"}</p>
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
                <button className="button button-primary" type="button" onClick={() => void handleStatus("IN_PROGRESS")}>Start</button>
                <button className="button button-secondary" type="button" onClick={() => void handleStatus("BLOCKED")}>Block</button>
                <button className="button button-secondary" type="button" onClick={() => void handleStatus("OVERDUE")}>Mark overdue</button>
                <button className="button button-secondary" type="button" onClick={() => void handleStatus("FILED")}>Mark filed</button>
              </div>
              <div className="workspace-list">
                <div className="workspace-list-item">
                  <div>
                    <strong>Client and assignee</strong>
                    <p>{activeTask.client.legalName} | {activeTask.assigneeName ?? "Unassigned"} | {activeTask.taskType}</p>
                  </div>
                  <span>{activeTask.periodLabel}</span>
                </div>
              </div>
            </>
          ) : null}
        </article>

        <article className="panel auth-card workspace-wide">
          <div className="eyebrow">CA ops</div>
          <h2>Client and filing issues that need follow-up</h2>
          <div className="workspace-list">
            {opsQueue?.items.length ? (
              opsQueue.items.map((item) => (
                <button
                  key={`${item.kind}-${item.id}`}
                  type="button"
                  className={`workspace-list-item workspace-list-button${activeTask?.id === item.id ? " is-active" : ""}`}
                  onClick={() => {
                    if (item.kind === "task") setActiveTaskId(item.id);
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
              <p className="muted">CA operations queue is healthy right now.</p>
            )}
          </div>
        </article>
      </section>
    </SiteFrame>
  );
}
