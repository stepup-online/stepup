"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { SiteFrame } from "../../../components/site-frame";
import { authorizedRequest } from "../../../lib/auth/api";
import { getAuthToken } from "../../../lib/auth/storage";

type Agent = {
  id: string;
  name: string;
  slug: string;
  description?: string;
  role: string;
  skills: string[];
  model: string;
  temperature: number;
  maxConcurrency: number;
  autoSpawn: boolean;
  status: string;
  pendingTasks: number;
  runningTasks: number;
  completedTasks: number;
};

type AgentTask = {
  id: string;
  agentId: string;
  title: string;
  description?: string;
  priority: string;
  skillRequired?: string;
  status: string;
  output?: string;
  errorMessage?: string;
  createdAt: string;
};

type SwarmRun = {
  id: string;
  name: string;
  goal: string;
  taskCount: number;
  status: string;
  progress: number;
  createdAt: string;
};

export default function WorkspaceAgentsPage() {
  const [agents, setAgents] = useState<Agent[]>([]);
  const [tasks, setTasks] = useState<AgentTask[]>([]);
  const [swarms, setSwarms] = useState<SwarmRun[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [selectedAgent, setSelectedAgent] = useState<string>("");

  async function loadData() {
    const token = getAuthToken();
    if (!token) { setError("Sign in first."); setLoading(false); return; }
    setLoading(true); setError(null);
    try {
      const [a, t, s] = await Promise.all([
        authorizedRequest<{ agents: Agent[] }>("/api/v1/agents", token),
        authorizedRequest<{ tasks: AgentTask[] }>("/api/v1/agents/tasks", token),
        authorizedRequest<{ swarms: SwarmRun[] }>("/api/v1/agents/swarm", token)
      ]);
      setAgents(a.agents ?? []);
      setTasks(t.tasks ?? []);
      setSwarms(s.swarms ?? []);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unable to load agents.");
    } finally { setLoading(false); }
  }

  useEffect(() => { void loadData(); }, []);

  async function createAgent(formData: FormData) {
    const token = getAuthToken();
    if (!token) return;
    setStatus("Creating agent...");
    try {
      await authorizedRequest("/api/v1/agents", token, {
        method: "POST",
        body: JSON.stringify({
          name: String(formData.get("name") ?? "").trim(),
          slug: String(formData.get("slug") ?? "").trim().toLowerCase().replace(/\s+/g, "-"),
          description: String(formData.get("description") ?? "").trim() || undefined,
          role: String(formData.get("role") ?? "WORKER"),
          skills: String(formData.get("skills") ?? "").split(",").map(s => s.trim()).filter(Boolean),
          model: String(formData.get("model") ?? "llama3.2"),
          temperature: Number(formData.get("temperature") ?? 0.3),
          maxConcurrency: Number(formData.get("maxConcurrency") ?? 5),
          autoSpawn: String(formData.get("autoSpawn") ?? "") === "on"
        })
      });
      setStatus("Agent created.");
      await loadData();
    } catch (e) {
      setStatus(e instanceof Error ? e.message : "Failed to create agent.");
    }
  }

  async function createTask(formData: FormData) {
    const token = getAuthToken();
    if (!token || !selectedAgent) return;
    setStatus("Creating task...");
    try {
      await authorizedRequest("/api/v1/agents/tasks", token, {
        method: "POST",
        body: JSON.stringify({
          agentId: selectedAgent,
          title: String(formData.get("title") ?? "").trim(),
          description: String(formData.get("description") ?? "").trim() || undefined,
          priority: String(formData.get("priority") ?? "MEDIUM"),
          skillRequired: String(formData.get("skillRequired") ?? "").trim() || undefined
        })
      });
      setStatus("Task created.");
      await loadData();
    } catch (e) {
      setStatus(e instanceof Error ? e.message : "Failed to create task.");
    }
  }

  async function executeTask(taskId: string) {
    const token = getAuthToken();
    if (!token) return;
    setStatus("Executing task...");
    try {
      await authorizedRequest(`/api/v1/agents/tasks/${taskId}/execute`, token, { method: "POST" });
      setStatus("Task executed.");
      await loadData();
    } catch (e) {
      setStatus(e instanceof Error ? e.message : "Execution failed.");
    }
  }

  async function createSwarm(formData: FormData) {
    const token = getAuthToken();
    if (!token) return;
    setStatus("Creating swarm...");
    try {
      const agentIds = agents.filter(a => a.status === "ACTIVE").map(a => a.id).slice(0, 10);
      await authorizedRequest("/api/v1/agents/swarm", token, {
        method: "POST",
        body: JSON.stringify({
          name: String(formData.get("name") ?? "").trim(),
          description: String(formData.get("description") ?? "").trim() || undefined,
          taskCount: Number(formData.get("taskCount") ?? 10),
          agents: agentIds,
          skills: String(formData.get("skills") ?? "").split(",").map(s => s.trim()).filter(Boolean),
          goal: String(formData.get("goal") ?? "").trim()
        })
      });
      setStatus("Swarm launched.");
      await loadData();
    } catch (e) {
      setStatus(e instanceof Error ? e.message : "Swarm creation failed.");
    }
  }

  return (
    <SiteFrame>
      <section className="page-hero compact-hero">
        <div className="page-copy">
          <div className="eyebrow">Agent Swarm</div>
          <h1>Deploy autonomous agents to complete work in parallel.</h1>
          <div className="hero-actions">
            <Link className="button button-primary" href="/workspace">Back to workspace</Link>
            <Link className="button button-secondary" href="/workspace/skills">Skills</Link>
          </div>
        </div>
      </section>

      <section className="section workspace-grid">
        <article className="panel auth-card">
          <div className="eyebrow">Create Agent</div>
          <form className="auth-form workspace-form" action={(d) => void createAgent(d)}>
            <label className="field"><span>Name</span><input name="name" required /></label>
            <label className="field"><span>Slug</span><input name="slug" required pattern="[a-z0-9-]+" /></label>
            <label className="field"><span>Description</span><input name="description" /></label>
            <label className="field"><span>Role</span>
              <select name="role"><option>WORKER</option><option>COORDINATOR</option><option>SPECIALIST</option><option>REVIEWER</option></select>
            </label>
            <label className="field"><span>Skills (comma-separated)</span><input name="skills" placeholder="seo, design, testing" /></label>
            <label className="field"><span>Model</span><input name="model" defaultValue="llama3.2" /></label>
            <label className="field"><span>Temperature</span><input name="temperature" type="number" step="0.1" defaultValue="0.3" /></label>
            <label className="field"><span>Max Concurrency</span><input name="maxConcurrency" type="number" defaultValue="5" /></label>
            <label className="checkbox-row"><input type="checkbox" name="autoSpawn" /> Auto-spawn tasks</label>
            <button className="button button-primary" type="submit">Create Agent</button>
          </form>
        </article>

        <article className="panel auth-card">
          <div className="eyebrow">Agents ({agents.length})</div>
          {loading ? <p className="muted">Loading...</p> : null}
          <div className="workspace-list">
            {agents.map(agent => (
              <div className="workspace-list-item" key={agent.id}>
                <div>
                  <strong>{agent.name}</strong>
                  <p>{agent.role} | {agent.model} | tasks: {agent.pendingTasks}/{agent.runningTasks}/{agent.completedTasks}</p>
                </div>
                <span className={agent.status === "ACTIVE" ? "success" : "muted"}>{agent.status}</span>
              </div>
            ))}
          </div>
        </article>

        <article className="panel auth-card">
          <div className="eyebrow">Assign Task</div>
          <form className="auth-form workspace-form" action={(d) => void createTask(d)}>
            <label className="field"><span>Agent</span>
              <select name="agentId" value={selectedAgent} onChange={e => setSelectedAgent(e.target.value)} required>
                <option value="">Select agent</option>
                {agents.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}
              </select>
            </label>
            <label className="field"><span>Title</span><input name="title" required /></label>
            <label className="field"><span>Description</span><textarea name="description" rows={3} /></label>
            <label className="field"><span>Priority</span>
              <select name="priority"><option>LOW</option><option>MEDIUM</option><option>HIGH</option><option>CRITICAL</option></select>
            </label>
            <label className="field"><span>Skill Required</span><input name="skillRequired" placeholder="seo-analyze" /></label>
            <button className="button button-primary" type="submit">Assign Task</button>
          </form>
        </article>

        <article className="panel auth-card workspace-wide">
          <div className="eyebrow">Tasks</div>
          <div className="workspace-list">
            {tasks.map(task => (
              <div className="workspace-list-item" key={task.id}>
                <div>
                  <strong>{task.title}</strong>
                  <p>{task.description || "No description"} | {task.priority} | {task.status}</p>
                  {task.output ? <p className="muted">{task.output.slice(0, 200)}</p> : null}
                  {task.errorMessage ? <p className="form-error">{task.errorMessage}</p> : null}
                </div>
                <div>
                  {task.status === "PENDING" || task.status === "RUNNING" ? (
                    <button className="button button-small" type="button" onClick={() => executeTask(task.id)}>Execute</button>
                  ) : null}
                  <span>{new Date(task.createdAt).toLocaleString()}</span>
                </div>
              </div>
            ))}
            {tasks.length === 0 && !loading ? <p className="muted">No tasks yet.</p> : null}
          </div>
        </article>

        <article className="panel auth-card">
          <div className="eyebrow">Launch Swarm</div>
          <form className="auth-form workspace-form" action={(d) => void createSwarm(d)}>
            <label className="field"><span>Name</span><input name="name" required /></label>
            <label className="field"><span>Description</span><input name="description" /></label>
            <label className="field"><span>Task Count</span><input name="taskCount" type="number" defaultValue={10} /></label>
            <label className="field"><span>Skills</span><input name="skills" placeholder="seo-analyze, bug-finder, test-generator" /></label>
            <label className="field"><span>Goal</span><textarea name="goal" rows={3} required /></label>
            <button className="button button-primary" type="submit">Launch Swarm</button>
          </form>
        </article>

        <article className="panel auth-card workspace-wide">
          <div className="eyebrow">Swarm Runs</div>
          <div className="workspace-list">
            {swarms.map(swarm => (
              <div className="workspace-list-item" key={swarm.id}>
                <div>
                  <strong>{swarm.name}</strong>
                  <p>{swarm.goal}</p>
                  <div className="progress-bar" style={{ background: "#e5e7eb", borderRadius: 4, height: 8, marginTop: 4 }}>
                    <div style={{ width: `${swarm.progress}%`, background: swarm.status === "COMPLETED" ? "#22c55e" : swarm.status === "FAILED" ? "#ef4444" : "#3b82f6", height: 8, borderRadius: 4 }} />
                  </div>
                </div>
                <span>{swarm.status} ({swarm.progress}%)</span>
              </div>
            ))}
            {swarms.length === 0 && !loading ? <p className="muted">No swarm runs yet.</p> : null}
          </div>
        </article>
      </section>
      {status ? <p className="muted" style={{ padding: 16 }}>{status}</p> : null}
      {error ? <p className="form-error" style={{ padding: 16 }}>{error}</p> : null}
    </SiteFrame>
  );
}
