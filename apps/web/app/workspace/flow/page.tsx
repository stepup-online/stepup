"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { SiteFrame } from "../../../components/site-frame";
import { authorizedRequest } from "../../../lib/auth/api";
import { getAuthToken } from "../../../lib/auth/storage";

type Connection = { id: string; name: string; source: string; target: string; trigger: string; action: string; status: string };
type Execution = {
  id: string;
  flowConnectionId?: string;
  status: string;
  createdAt: string;
  completedAt?: string | null;
  error?: string | null;
  jobId?: string | null;
  output?: { actionType?: string; status?: number; todoItemId?: string } | null;
  stepLogs?: Array<{ status: string; message: string; at?: string }>;
};
type FlowTemplate = {
  id: string;
  name: string;
  source: string;
  target: string;
  trigger: string;
  action: string;
  actionConfig?: Record<string, unknown>;
};

type FlowSummary = {
  totalConnections: number;
  activeConnections: number;
  pausedConnections: number;
  totalExecutions: number;
  queuedExecutions: number;
  runningExecutions: number;
  succeededExecutions: number;
  failedExecutions: number;
  successRate: number;
  connectionsWithExecutions: number;
};

type FlowExportResponse = {
  format: "csv" | "json";
  generatedAt: string;
  data: string | Record<string, unknown>;
};

type FlowConnectionReadiness = {
  connection: {
    id: string;
    name: string;
    source: string;
    target: string;
    status: string;
    trigger: string;
    action: string;
  };
  blockers: string[];
  warnings: string[];
  metrics: {
    queuedOrRunningExecutions: number;
    failedExecutions: number;
    totalExecutions: number;
    lastExecutionStatus: string | null;
    actionType: string | null;
  };
};

type FlowOpsQueue = {
  counts: {
    total: number;
    critical: number;
    high: number;
    medium: number;
  };
  items: Array<{
    id: string;
    type: string;
    priority: "critical" | "high" | "medium";
    title: string;
    summary: string;
    reasons: string[];
    actionLabel: string;
    connection: {
      id: string;
      name: string;
      status: string;
      source: string;
      target: string;
    };
  }>;
};

function downloadFile(filename: string, content: string, type: string) {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

export default function WorkspaceFlowPage() {
  const [connections, setConnections] = useState<Connection[]>([]);
  const [executions, setExecutions] = useState<Execution[]>([]);
  const [templates, setTemplates] = useState<FlowTemplate[]>([]);
  const [activeConnectionId, setActiveConnectionId] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [summary, setSummary] = useState<FlowSummary | null>(null);
  const [connectionReadiness, setConnectionReadiness] = useState<FlowConnectionReadiness | null>(null);
  const [opsQueue, setOpsQueue] = useState<FlowOpsQueue>({
    counts: { total: 0, critical: 0, high: 0, medium: 0 },
    items: []
  });

  const activeConnection =
    connections.find((connection) => connection.id === activeConnectionId) ?? connections[0] ?? null;

  async function loadConnections() {
    const token = getAuthToken();
    if (!token) return;
    const [connectionResult, executionResult, summaryResult, opsResult] = await Promise.all([
      authorizedRequest<Connection[]>("/api/v1/flow/connections", token),
      authorizedRequest<Execution[]>("/api/v1/flow/executions", token),
      authorizedRequest<FlowSummary>("/api/v1/flow/summary", token),
      authorizedRequest<FlowOpsQueue>("/api/v1/flow/ops-queue", token).catch(() => ({
        counts: { total: 0, critical: 0, high: 0, medium: 0 },
        items: []
      }))
    ]);
    const templateResult = await authorizedRequest<FlowTemplate[]>("/api/v1/flow/templates", token);
    setConnections(connectionResult);
    setExecutions(executionResult);
    setTemplates(templateResult);
    setSummary(summaryResult);
    setOpsQueue(opsResult);
    if (!activeConnectionId && connectionResult[0]?.id) {
      setActiveConnectionId(connectionResult[0].id);
    }
  }
  useEffect(() => { void loadConnections(); }, []);
  useEffect(() => {
    const token = getAuthToken();
    if (!token || !activeConnection) {
      setConnectionReadiness(null);
      return;
    }

    void Promise.all([
      authorizedRequest<FlowConnectionReadiness>(`/api/v1/flow/connections/${activeConnection.id}/readiness`, token).catch(() => null),
      authorizedRequest<FlowOpsQueue>(`/api/v1/flow/ops-queue?connectionId=${activeConnection.id}`, token).catch(() => ({
        counts: { total: 0, critical: 0, high: 0, medium: 0 },
        items: []
      }))
    ]).then(([readinessResult, opsResult]) => {
      setConnectionReadiness(readinessResult);
      setOpsQueue(opsResult);
    });
  }, [activeConnection?.id]);
  async function createConnection(fd: FormData) {
    const token = getAuthToken();
    if (!token) return;
    await authorizedRequest("/api/v1/flow/connections", token, { method: "POST", body: JSON.stringify({ name: String(fd.get("name") ?? ""), source: String(fd.get("source") ?? ""), target: String(fd.get("target") ?? ""), trigger: String(fd.get("trigger") ?? ""), action: String(fd.get("action") ?? ""), actionConfig: { actionType: String(fd.get("actionType") ?? ""), url: String(fd.get("url") ?? "") || undefined, method: String(fd.get("method") ?? "") || undefined, listName: String(fd.get("listName") ?? "") || undefined, title: String(fd.get("taskTitle") ?? "") || undefined } }) });
    await loadConnections();
  }
  async function triggerConnection(connectionId: string) {
    const token = getAuthToken();
    if (!token) return;
    setMessage("Queueing flow execution...");
    try {
      await authorizedRequest(`/api/v1/flow/connections/${connectionId}/webhook`, token, { method: "POST", body: JSON.stringify({ payload: { title: "Follow up from flow webhook", receivedAt: new Date().toISOString() } }) });
      setMessage("Flow execution queued.");
      await loadConnections();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Unable to queue flow execution.");
    }
  }
  async function createFromTemplate(template: FlowTemplate) {
    const token = getAuthToken();
    if (!token) return;
    await authorizedRequest("/api/v1/flow/connections", token, {
      method: "POST",
      body: JSON.stringify({
        name: template.name,
        source: template.source,
        target: template.target,
        trigger: template.trigger,
        action: template.action,
        actionConfig: template.actionConfig ?? {}
      })
    });
    await loadConnections();
  }
  async function exportFlow(format: "csv" | "json") {
    const token = getAuthToken();
    if (!token) return;
    setMessage(`Exporting flow ${format.toUpperCase()}...`);
    try {
      const response = await authorizedRequest<FlowExportResponse>(`/api/v1/flow/export?format=${format}`, token);
      const content = format === "json" ? JSON.stringify(response.data, null, 2) : String(response.data ?? "");
      downloadFile(
        `flow-export-${new Date(response.generatedAt).toISOString().slice(0, 10)}.${format}`,
        content,
        format === "json" ? "application/json;charset=utf-8" : "text/csv;charset=utf-8"
      );
      setMessage(`Exported flow ${format.toUpperCase()}.`);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Unable to export flow data.");
    }
  }
  async function updateConnectionStatus(id: string, status: "ACTIVE" | "PAUSED" | "ARCHIVED") {
    const token = getAuthToken();
    if (!token) return;
    setMessage(`Updating flow connection to ${status.toLowerCase()}...`);
    try {
      await authorizedRequest(`/api/v1/flow/connections/${id}`, token, {
        method: "PATCH",
        body: JSON.stringify({ status })
      });
      setMessage(`Flow connection marked ${status.toLowerCase()}.`);
      await loadConnections();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Unable to update flow connection.");
    }
  }
  async function retryExecution(executionId: string) {
    const token = getAuthToken();
    if (!token) return;
    setMessage("Retrying failed flow execution...");
    try {
      await authorizedRequest(`/api/v1/flow/executions/${executionId}/retry`, token, { method: "POST" });
      setMessage("Retry queued.");
      await loadConnections();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Unable to retry flow execution.");
    }
  }
  function focusConnection(connectionId: string) {
    setActiveConnectionId(connectionId);
    if (typeof window !== "undefined") {
      window.requestAnimationFrame(() => {
        document.getElementById("flow-connection-detail")?.scrollIntoView({ behavior: "smooth", block: "start" });
      });
    }
  }
  return (
    <SiteFrame>
      <section className="page-hero compact-hero"><div className="page-copy"><div className="eyebrow">StepUp Flow</div><h1>Run lightweight trigger-action integrations across your stack.</h1><p>This first slice supports connection setup for no-code sync recipes, separate from the heavier node-based Automate builder.</p><div className="hero-actions"><Link className="button button-primary" href="/workspace">Workspace</Link><Link className="button button-secondary" href="/workspace/automate">Open StepUp Automate</Link></div></div><div className="page-visual page-image-card"><Image src="/assets/generated/Ai_orchestration_core_controlling_dozens_of_busine_6e573a09e9.jpeg" alt="StepUp Flow" width={960} height={720} /></div></section>
      <section className="section workspace-grid">
        <article className="panel auth-card"><div className="eyebrow">Create flow</div><h2>Trigger-action connection</h2><div className="workspace-metrics"><div><strong>Connections</strong><p>{summary?.totalConnections ?? 0}</p></div><div><strong>Active</strong><p>{summary?.activeConnections ?? 0}</p></div><div><strong>Executions</strong><p>{summary?.totalExecutions ?? 0}</p></div><div><strong>Queued</strong><p>{summary?.queuedExecutions ?? 0}</p></div><div><strong>Succeeded</strong><p>{summary?.succeededExecutions ?? 0}</p></div><div><strong>Failed</strong><p>{summary?.failedExecutions ?? 0}</p></div><div><strong>Success rate</strong><p>{summary?.successRate ?? 0}%</p></div><div><strong>With history</strong><p>{summary?.connectionsWithExecutions ?? 0}</p></div></div><div className="workspace-metrics"><div><strong>Ops queue</strong><p>{opsQueue.counts.total}</p></div><div><strong>Critical</strong><p>{opsQueue.counts.critical}</p></div><div><strong>High</strong><p>{opsQueue.counts.high}</p></div><div><strong>Medium</strong><p>{opsQueue.counts.medium}</p></div></div><div className="hero-actions"><button className="button button-secondary" type="button" onClick={() => void exportFlow("csv")}>Export CSV</button><button className="button button-secondary" type="button" onClick={() => void exportFlow("json")}>Export JSON</button></div><form className="auth-form workspace-form" action={(fd) => void createConnection(fd)}><label className="field"><span>Name</span><input name="name" placeholder="Shopify order to StepUp invoice" required /></label><label className="field"><span>Source</span><input name="source" placeholder="Shopify" required /></label><label className="field"><span>Target</span><input name="target" placeholder="StepUp Invoicing" required /></label><label className="field"><span>Trigger</span><input name="trigger" placeholder="Order created" required /></label><label className="field"><span>Action label</span><input name="action" placeholder="Create task" required /></label><label className="field"><span>Action type</span><select name="actionType" defaultValue="create-task"><option value="create-task">Create task</option><option value="http">HTTP action</option></select></label><label className="field"><span>HTTP URL</span><input name="url" placeholder="https://example.com/webhooks/orders" /></label><label className="field"><span>HTTP method</span><input name="method" placeholder="POST" defaultValue="POST" /></label><label className="field"><span>Task list name</span><input name="listName" placeholder="Flow Tasks" defaultValue="Flow Tasks" /></label><label className="field"><span>Task title fallback</span><input name="taskTitle" placeholder="Follow up new order" /></label>{message ? <p className="muted">{message}</p> : null}<button className="button button-secondary" type="submit">Create flow</button></form><div className="workspace-list" style={{ marginTop: "1rem" }}>{opsQueue.items.length ? opsQueue.items.slice(0, 4).map((item) => <div key={item.id} className="workspace-list-item"><div><strong>{item.title}</strong><p>{item.summary}</p>{item.reasons.length ? <p>{item.reasons.join(" | ")}</p> : null}</div><div className="workspace-inline-actions"><span>{item.priority.toUpperCase()}</span><button className="button button-secondary" type="button" onClick={() => focusConnection(item.connection.id)}>{item.actionLabel}</button></div></div>) : null}{templates.map((template) => <div key={template.id} className="workspace-list-item"><div><strong>{template.name}</strong><p>{template.source} {"->"} {template.target}</p></div><button className="button button-secondary" type="button" onClick={() => void createFromTemplate(template)}>Use template</button></div>)}</div></article>
        <article className="panel auth-card workspace-wide" id="flow-connection-detail"><div className="eyebrow">Connections</div><h2>{activeConnection?.name ?? "Flow library"}</h2><div className="workspace-list">{connections.length ? connections.map((connection) => <div key={connection.id} className={`workspace-list-item${activeConnection?.id === connection.id ? " is-active" : ""}`}><button type="button" className="workspace-list-button" onClick={() => setActiveConnectionId(connection.id)}><div><strong>{connection.name}</strong><p>{connection.source} {"->"} {connection.target}</p><p>{connection.trigger} / {connection.action}</p></div><span>{connection.status}</span></button><div className="hero-actions"><button className="button button-secondary" type="button" disabled={connection.status !== "ACTIVE"} onClick={() => void triggerConnection(connection.id)}>Trigger webhook</button></div></div>) : <p className="muted">No flow connections yet.</p>}</div>{activeConnection ? <><div className="stack-item"><strong>{connectionReadiness?.blockers.length ? "Connection blocked" : connectionReadiness?.warnings.length ? "Connection needs attention" : "Connection ready"}</strong><div className="workspace-metrics"><div><strong>Queued/running</strong><p>{connectionReadiness?.metrics.queuedOrRunningExecutions ?? 0}</p></div><div><strong>Failed</strong><p>{connectionReadiness?.metrics.failedExecutions ?? 0}</p></div><div><strong>Total execs</strong><p>{connectionReadiness?.metrics.totalExecutions ?? 0}</p></div><div><strong>Action type</strong><p>{connectionReadiness?.metrics.actionType ?? "--"}</p></div></div><div className="hero-actions">{activeConnection.status !== "ACTIVE" ? <button className="button button-primary" type="button" onClick={() => void updateConnectionStatus(activeConnection.id, "ACTIVE")}>Activate</button> : <button className="button button-secondary" type="button" onClick={() => void updateConnectionStatus(activeConnection.id, "PAUSED")}>Pause</button>}<button className="button button-secondary" type="button" onClick={() => void updateConnectionStatus(activeConnection.id, "ARCHIVED")}>Archive</button></div>{connectionReadiness?.blockers.length ? <div className="workspace-list">{connectionReadiness.blockers.map((blocker) => <div key={blocker} className="workspace-list-item"><div><strong>Blocker</strong><p>{blocker}</p></div><span>Fix now</span></div>)}</div> : null}{connectionReadiness?.warnings.length ? <div className="workspace-list">{connectionReadiness.warnings.map((warning) => <div key={warning} className="workspace-list-item"><div><strong>Watch item</strong><p>{warning}</p></div><span>Review</span></div>)}</div> : null}</div><div className="workspace-list">{executions.filter((execution) => execution.flowConnectionId === activeConnection.id).slice(0, 6).map((execution) => <div key={execution.id} className="workspace-list-item"><div><strong>{execution.status}</strong><p>{new Date(execution.createdAt).toLocaleString()}</p>{execution.stepLogs?.slice(-3).map((step, index) => <p key={`${execution.id}-${index}`}>{step.status}: {step.message}</p>)}{execution.error ? <p>{execution.error}</p> : null}</div><div className="workspace-inline-actions"><span>{execution.output?.actionType ?? execution.completedAt ? new Date(execution.completedAt ?? execution.createdAt).toLocaleString() : "--"}</span>{execution.status === "FAILED" ? <button className="button button-secondary" type="button" onClick={() => void retryExecution(execution.id)}>Retry</button> : null}</div></div>)}</div></> : null}</article>
      </section>
    </SiteFrame>
  );
}
