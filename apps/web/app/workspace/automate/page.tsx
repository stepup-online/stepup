"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { SiteFrame } from "../../../components/site-frame";
import { authorizedRequest } from "../../../lib/auth/api";
import { getAuthToken } from "../../../lib/auth/storage";

type Workflow = {
  id: string;
  name: string;
  triggerType: string;
  status: string;
  runs: Array<{
    id: string;
    status: string;
    createdAt: string;
    completedAt?: string | null;
    error?: string | null;
    jobId?: string | null;
    output?: {
      steps?: Array<{ status: string; message: string; at?: string }>;
    } | null;
  }>;
};
type WorkflowTemplate = {
  id: string;
  name: string;
  triggerType: string;
  definition: {
    nodes: Array<{ id: string; type: string; label: string }>;
    edges: Array<{ from: string; to: string }>;
  };
};

const platformCapabilities = [
  "Visual workflow builder with node-based authoring",
  "Triggers, actions, conditions, retries, and error handling",
  "Execution history, templates, webhooks, and app connectors",
  "Human approvals, AI-assisted authoring, and team governance",
];

const foundationRoadmap = [
  {
    label: "Builder ambition",
    value: "n8n/Zapier class",
    note: "StepUp Automate should read as a serious orchestration product, not a lightweight helper."
  },
  {
    label: "Current slice",
    value: "Foundation",
    note: "Workflow creation, definitions, tenant runs, and run refreshes are present today."
  },
  {
    label: "Next layer",
    value: "Visual canvas",
    note: "Branching, retries, approvals, templates, and connector-level controls belong in the next product passes."
  }
];

type AutomateSummary = {
  totalWorkflows: number;
  activeWorkflows: number;
  pausedWorkflows: number;
  totalRuns: number;
  queuedRuns: number;
  runningRuns: number;
  succeededRuns: number;
  failedRuns: number;
  successRate: number;
  workflowsWithRuns: number;
};

type AutomateExportResponse = {
  format: "csv" | "json";
  generatedAt: string;
  data: string | Record<string, unknown>;
};

type WorkflowReadiness = {
  workflow: {
    id: string;
    name: string;
    status: string;
    triggerType: string;
  };
  blockers: string[];
  warnings: string[];
  metrics: {
    nodeCount: number;
    edgeCount: number;
    triggerCount: number;
    actionCount: number;
    queuedOrRunningRuns: number;
    failedRuns: number;
    lastRunStatus: string | null;
  };
};

type AutomateOpsQueue = {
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
    workflow: {
      id: string;
      name: string;
      status: string;
      triggerType: string;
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

export default function WorkspaceAutomatePage() {
  const [workflows, setWorkflows] = useState<Workflow[]>([]);
  const [templates, setTemplates] = useState<WorkflowTemplate[]>([]);
  const [activeWorkflowId, setActiveWorkflowId] = useState("");
  const [summary, setSummary] = useState<AutomateSummary | null>(null);
  const [workflowReadiness, setWorkflowReadiness] = useState<WorkflowReadiness | null>(null);
  const [opsQueue, setOpsQueue] = useState<AutomateOpsQueue>({
    counts: { total: 0, critical: 0, high: 0, medium: 0 },
    items: []
  });
  const [message, setMessage] = useState<string | null>(null);

  const activeWorkflow =
    workflows.find((workflow) => workflow.id === activeWorkflowId) ?? workflows[0] ?? null;

  async function loadWorkflows() {
    const token = getAuthToken();
    if (!token) {
      return;
    }

    const [result, templateResult, summaryResult, opsResult] = await Promise.all([
      authorizedRequest<Workflow[]>("/api/v1/automate/workflows", token),
      authorizedRequest<WorkflowTemplate[]>("/api/v1/automate/templates", token),
      authorizedRequest<AutomateSummary>("/api/v1/automate/summary", token),
      authorizedRequest<AutomateOpsQueue>("/api/v1/automate/ops-queue", token).catch(() => ({
        counts: { total: 0, critical: 0, high: 0, medium: 0 },
        items: []
      }))
    ]);
    setWorkflows(result);
    setTemplates(templateResult);
    setSummary(summaryResult);
    setOpsQueue(opsResult);
    if (!activeWorkflowId && result[0]?.id) {
      setActiveWorkflowId(result[0].id);
    }
  }

  useEffect(() => {
    void loadWorkflows();
  }, []);

  useEffect(() => {
    const token = getAuthToken();
    if (!token || !activeWorkflow) {
      setWorkflowReadiness(null);
      return;
    }

    void Promise.all([
      authorizedRequest<WorkflowReadiness>(`/api/v1/automate/workflows/${activeWorkflow.id}/readiness`, token).catch(() => null),
      authorizedRequest<AutomateOpsQueue>(`/api/v1/automate/ops-queue?workflowId=${activeWorkflow.id}`, token).catch(() => ({
        counts: { total: 0, critical: 0, high: 0, medium: 0 },
        items: []
      }))
    ]).then(([readinessResult, opsResult]) => {
      setWorkflowReadiness(readinessResult);
      setOpsQueue(opsResult);
    });
  }, [activeWorkflow?.id]);

  async function createWorkflow(fd: FormData) {
    const token = getAuthToken();
    if (!token) {
      return;
    }

    const triggerType = String(fd.get("triggerType") ?? "");

    await authorizedRequest("/api/v1/automate/workflows", token, {
      method: "POST",
      body: JSON.stringify({
        name: String(fd.get("name") ?? ""),
        triggerType,
        definition: {
          nodes: [
            { id: "start", type: "trigger", label: triggerType },
            { id: "condition", type: "condition", label: "Check account state" },
            { id: "action", type: "action", label: "Send notification" }
          ],
          edges: [
            { from: "start", to: "condition" },
            { from: "condition", to: "action" }
          ]
        }
      })
    });

    await loadWorkflows();
  }

  async function createFromTemplate(template: WorkflowTemplate) {
    const token = getAuthToken();
    if (!token) return;

    await authorizedRequest("/api/v1/automate/workflows", token, {
      method: "POST",
      body: JSON.stringify({
        name: template.name,
        triggerType: template.triggerType,
        definition: template.definition
      })
    });

    await loadWorkflows();
  }

  async function runWorkflow(id: string) {
    const token = getAuthToken();
    if (!token) {
      return;
    }

    setMessage("Queueing workflow run...");
    try {
      await authorizedRequest(`/api/v1/automate/workflows/${id}/run`, token, {
        method: "POST",
        body: JSON.stringify({ input: { source: "manual" } })
      });

      setMessage("Workflow queued.");
      await loadWorkflows();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Unable to run workflow.");
    }
  }

  async function updateWorkflowStatus(id: string, status: "ACTIVE" | "PAUSED" | "ARCHIVED") {
    const token = getAuthToken();
    if (!token) {
      return;
    }

    setMessage(`Updating workflow to ${status.toLowerCase()}...`);
    try {
      await authorizedRequest(`/api/v1/automate/workflows/${id}`, token, {
        method: "PATCH",
        body: JSON.stringify({ status })
      });
      setMessage(`Workflow marked ${status.toLowerCase()}.`);
      await loadWorkflows();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Unable to update workflow.");
    }
  }

  async function retryRun(runId: string) {
    const token = getAuthToken();
    if (!token) {
      return;
    }

    setMessage("Retrying failed run...");
    try {
      await authorizedRequest(`/api/v1/automate/runs/${runId}/retry`, token, {
        method: "POST"
      });
      setMessage("Retry queued.");
      await loadWorkflows();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Unable to retry run.");
    }
  }

  function focusWorkflow(workflowId: string) {
    setActiveWorkflowId(workflowId);
    if (typeof window !== "undefined") {
      window.requestAnimationFrame(() => {
        document.getElementById("automate-workflow-detail")?.scrollIntoView({ behavior: "smooth", block: "start" });
      });
    }
  }

  async function exportAutomate(format: "csv" | "json") {
    const token = getAuthToken();
    if (!token) return;
    setMessage(`Exporting automate ${format.toUpperCase()}...`);
    try {
      const response = await authorizedRequest<AutomateExportResponse>(`/api/v1/automate/export?format=${format}`, token);
      const content = format === "json" ? JSON.stringify(response.data, null, 2) : String(response.data ?? "");
      downloadFile(
        `automate-export-${new Date(response.generatedAt).toISOString().slice(0, 10)}.${format}`,
        content,
        format === "json" ? "application/json;charset=utf-8" : "text/csv;charset=utf-8"
      );
      setMessage(`Exported automate ${format.toUpperCase()}.`);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Unable to export automate data.");
    }
  }

  return (
    <SiteFrame>
      <section className="page-hero">
        <div className="page-copy">
          <div className="eyebrow">StepUp Automate</div>
          <h1>Build workflow orchestration with the ambition to compete directly with n8n and Zapier.</h1>
          <p>
            This foundation slice already supports workflow definitions, tenant-scoped execution, and run history refresh.
            The product direction is intentionally larger: a visual builder, branching logic, retries, templates, webhooks,
            connectors, human-in-the-loop steps, AI-assisted authoring, and workspace governance.
          </p>
          <div className="hero-actions">
            <Link className="button button-primary" href="/workspace">
              Workspace
            </Link>
            <Link className="button button-secondary" href="/workspace/flow">
              Open StepUp Flow
            </Link>
            <Link className="button button-secondary" href="/workspace/music">
              Open StepUp Music
            </Link>
          </div>
        </div>
        <div className="page-visual panel page-image-card">
          <Image
            src="/assets/generated/Aipowered_workflow_automation_builder_with_nodes_i_8ac4a7eb34.jpeg"
            alt="StepUp Automate workflow builder concept"
            width={960}
            height={720}
          />
        </div>
      </section>

      <section className="section workspace-grid">
        <article className="panel auth-card">
          <div className="eyebrow">Builder posture</div>
          <h2>Product ambition</h2>
          <div className="workspace-metrics">
            <div><strong>Workflows</strong><p>{summary?.totalWorkflows ?? 0}</p></div>
            <div><strong>Active</strong><p>{summary?.activeWorkflows ?? 0}</p></div>
            <div><strong>Runs</strong><p>{summary?.totalRuns ?? 0}</p></div>
            <div><strong>Queued</strong><p>{summary?.queuedRuns ?? 0}</p></div>
            <div><strong>Succeeded</strong><p>{summary?.succeededRuns ?? 0}</p></div>
            <div><strong>Failed</strong><p>{summary?.failedRuns ?? 0}</p></div>
            <div><strong>Success rate</strong><p>{summary?.successRate ?? 0}%</p></div>
            <div><strong>Active history</strong><p>{summary?.workflowsWithRuns ?? 0}</p></div>
          </div>
          <div className="workspace-metrics">
            <div><strong>Ops queue</strong><p>{opsQueue.counts.total}</p></div>
            <div><strong>Critical</strong><p>{opsQueue.counts.critical}</p></div>
            <div><strong>High</strong><p>{opsQueue.counts.high}</p></div>
            <div><strong>Medium</strong><p>{opsQueue.counts.medium}</p></div>
          </div>
          <div className="hero-actions">
            <button className="button button-secondary" type="button" onClick={() => void exportAutomate("csv")}>Export CSV</button>
            <button className="button button-secondary" type="button" onClick={() => void exportAutomate("json")}>Export JSON</button>
          </div>
          {message ? <p className="muted">{message}</p> : null}
          <div className="workspace-list">
            {opsQueue.items.length ? (
              opsQueue.items.slice(0, 4).map((item) => (
                <div key={item.id} className="workspace-list-item">
                  <div>
                    <strong>{item.title}</strong>
                    <p>{item.summary}</p>
                    {item.reasons.length ? <p>{item.reasons.join(" | ")}</p> : null}
                  </div>
                  <div className="workspace-inline-actions">
                    <span>{item.priority.toUpperCase()}</span>
                    <button className="button button-secondary" type="button" onClick={() => focusWorkflow(item.workflow.id)}>
                      {item.actionLabel}
                    </button>
                  </div>
                </div>
              ))
            ) : (
              <p className="muted">No automate ops items right now.</p>
            )}
          </div>
          <div className="stack-list">
            {foundationRoadmap.map((item) => (
              <div className="stack-item" key={item.label}>
                <strong>{item.label}: {item.value}</strong>
                <p>{item.note}</p>
              </div>
            ))}
          </div>
        </article>

        <article className="panel auth-card">
          <div className="eyebrow">New workflow</div>
          <h2>Create automation</h2>
          <form className="auth-form workspace-form" action={(fd) => void createWorkflow(fd)}>
            <label className="field">
              <span>Name</span>
              <input name="name" placeholder="Invoice follow-up automation" required />
            </label>
            <label className="field">
              <span>Trigger</span>
              <input name="triggerType" placeholder="invoice.created" required />
            </label>
            <button className="button button-secondary" type="submit">
              Create workflow
            </button>
          </form>
          <div className="workspace-list" style={{ marginTop: "1rem" }}>
            {templates.map((template) => (
              <div key={template.id} className="workspace-list-item">
                <div>
                  <strong>{template.name}</strong>
                  <p>{template.triggerType}</p>
                </div>
                <button className="button button-secondary" type="button" onClick={() => void createFromTemplate(template)}>
                  Use template
                </button>
              </div>
            ))}
          </div>
        </article>

        <article className="panel auth-card workspace-wide" id="automate-workflow-detail">
          <div className="eyebrow">Platform scope</div>
          <h2>What this product direction includes</h2>
          <div className="automation-pill-grid">
            {platformCapabilities.map((capability) => (
              <div className="automation-pill" key={capability}>
                {capability}
              </div>
            ))}
          </div>
          <div className="automation-canvas">
            <div className="automation-node">
              <strong>Trigger</strong>
              <p>Webhook, app event, schedule, or manual start.</p>
            </div>
            <div className="automation-node">
              <strong>Condition</strong>
              <p>Branch by data, workspace policy, or human approval.</p>
            </div>
            <div className="automation-node">
              <strong>Action</strong>
              <p>Call connectors, update StepUp data, notify teams, or hand off to AI.</p>
            </div>
          </div>
        </article>

        <article className="panel auth-card workspace-wide">
          <div className="eyebrow">Workflow list</div>
          <h2>{activeWorkflow?.name ?? "Automations"}</h2>
          <div className="workspace-list">
            {workflows.length ? (
              workflows.map((workflow) => (
                <button
                  key={workflow.id}
                  type="button"
                  className={`workspace-list-item workspace-list-button${activeWorkflow?.id === workflow.id ? " is-active" : ""}`}
                  onClick={() => setActiveWorkflowId(workflow.id)}
                >
                  <div>
                    <strong>{workflow.name}</strong>
                    <p>{workflow.triggerType} | {workflow.runs.length} runs</p>
                    <p>Latest execution: {workflow.runs[0]?.status ?? "No runs yet"}</p>
                  </div>
                  <div className="hero-actions">
                    <span>{workflow.status}</span>
                    <button
                      className="button button-secondary"
                      type="button"
                      disabled={workflow.status !== "ACTIVE"}
                      onClick={() => void runWorkflow(workflow.id)}
                    >
                      Run now
                    </button>
                  </div>
                </button>
              ))
            ) : (
              <p className="muted">No workflows yet.</p>
            )}
          </div>
          {activeWorkflow ? (
            <>
              {workflowReadiness ? (
                <div className="stack-item">
                  <strong>
                    {workflowReadiness.blockers.length
                      ? "Workflow blocked"
                      : workflowReadiness.warnings.length
                        ? "Workflow needs attention"
                        : "Workflow ready"}
                  </strong>
                  <div className="workspace-metrics">
                    <div><strong>Nodes</strong><p>{workflowReadiness.metrics.nodeCount}</p></div>
                    <div><strong>Edges</strong><p>{workflowReadiness.metrics.edgeCount}</p></div>
                    <div><strong>Triggers</strong><p>{workflowReadiness.metrics.triggerCount}</p></div>
                    <div><strong>Actions</strong><p>{workflowReadiness.metrics.actionCount}</p></div>
                    <div><strong>Queued/running</strong><p>{workflowReadiness.metrics.queuedOrRunningRuns}</p></div>
                    <div><strong>Failed</strong><p>{workflowReadiness.metrics.failedRuns}</p></div>
                  </div>
                  <div className="hero-actions">
                    {activeWorkflow.status !== "ACTIVE" ? (
                      <button className="button button-primary" type="button" onClick={() => void updateWorkflowStatus(activeWorkflow.id, "ACTIVE")}>
                        Activate
                      </button>
                    ) : (
                      <button className="button button-secondary" type="button" onClick={() => void updateWorkflowStatus(activeWorkflow.id, "PAUSED")}>
                        Pause
                      </button>
                    )}
                    <button className="button button-secondary" type="button" onClick={() => void updateWorkflowStatus(activeWorkflow.id, "ARCHIVED")}>
                      Archive
                    </button>
                  </div>
                  {workflowReadiness.blockers.length ? (
                    <div className="workspace-list">
                      {workflowReadiness.blockers.map((blocker) => (
                        <div key={blocker} className="workspace-list-item">
                          <div><strong>Blocker</strong><p>{blocker}</p></div>
                          <span>Fix now</span>
                        </div>
                      ))}
                    </div>
                  ) : null}
                  {workflowReadiness.warnings.length ? (
                    <div className="workspace-list">
                      {workflowReadiness.warnings.map((warning) => (
                        <div key={warning} className="workspace-list-item">
                          <div><strong>Watch item</strong><p>{warning}</p></div>
                          <span>Review</span>
                        </div>
                      ))}
                    </div>
                  ) : null}
                </div>
              ) : null}
              <div className="workspace-list">
                {activeWorkflow.runs.length ? (
                  activeWorkflow.runs.slice(0, 5).map((run) => (
                    <div key={run.id} className="workspace-list-item">
                      <div>
                        <strong>{run.status}</strong>
                        <p>{new Date(run.createdAt).toLocaleString()}</p>
                        {run.output?.steps?.slice(-3).map((step, index) => (
                          <p key={`${run.id}-${index}`}>{step.status}: {step.message}</p>
                        ))}
                        {run.error ? <p>{run.error}</p> : null}
                      </div>
                      <div className="workspace-inline-actions">
                        <span>{run.completedAt ? new Date(run.completedAt).toLocaleString() : "In progress"}</span>
                        {run.status === "FAILED" ? (
                          <button className="button button-secondary" type="button" onClick={() => void retryRun(run.id)}>
                            Retry run
                          </button>
                        ) : null}
                      </div>
                    </div>
                  ))
                ) : (
                  <p className="muted">No run history yet.</p>
                )}
              </div>
            </>
          ) : null}
        </article>
      </section>
    </SiteFrame>
  );
}
