"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { SiteFrame } from "../../../components/site-frame";
import { authorizedRequest } from "../../../lib/auth/api";
import { getAuthToken } from "../../../lib/auth/storage";

type SurveyQuestion = {
  id: string;
  prompt: string;
  type: "TEXT" | "RATING" | "MCQ" | "NPS";
  options: string[] | null;
  orderNo: number;
  required: boolean;
};

type SurveyResponse = {
  id: string;
  responderId: string | null;
  responderRef: string | null;
  answers: Record<string, string | number | string[]>;
  score: number | null;
  submittedAt: string;
};

type SurveyItem = {
  id: string;
  publicToken: string | null;
  title: string;
  description: string | null;
  category: "CUSTOMER" | "EMPLOYEE";
  status: "DRAFT" | "LIVE" | "CLOSED";
  isAnonymous: boolean;
  questions: SurveyQuestion[];
  responses: SurveyResponse[];
  createdAt: string;
};

type SurveyEmbedPayload = {
  publicUrl: string;
  embedUrl: string;
  shareCopy: string;
  distributionTips: string[];
  iframeHtml: string;
  inlineLinkHtml: string;
};

type SurveyAnalytics = {
  surveyId: string;
  averageScore: number | null;
  responseCount: number;
  lowScoreCount: number;
  latestResponseAt: string | null;
  responseWindowDays: number;
  namedResponseCount: number;
  textHighlights: string[];
  questionInsights: Array<{
    questionId: string;
    prompt: string;
    type: string;
    responseCount: number;
    averageScore: number | null;
    highlights: string[];
    optionBreakdown: Array<{ label: string; count: number }>;
  }>;
  followUpGuidance: {
    priority: string;
    owner: string;
    summary: string;
    actions: string[];
    suggestedMessage: string;
    responseCount: number;
  };
};

type SurveyFollowUpTicketResult = {
  surveyId: string;
  responseId: string | null;
  ticketId: string;
  ticketTitle: string;
  inbox: string;
  priority: string;
};

type SurveyTemplate = {
  key: string;
  title: string;
  description: string;
  category: "CUSTOMER" | "EMPLOYEE";
  status: "DRAFT" | "LIVE" | "CLOSED";
  isAnonymous: boolean;
  launchGuidance: string;
  questions: Array<{
    prompt: string;
    type: "TEXT" | "RATING" | "MCQ" | "NPS";
    orderNo: number;
    required: boolean;
  }>;
};

type SurveyPayload = {
  items: SurveyItem[];
  templates: SurveyTemplate[];
  meta: {
    total: number;
    live: number;
    responses: number;
    averageScore: number | null;
    attentionRequired: number;
  };
};

type SurveyExportResponse = {
  format: "json" | "csv";
  generatedAt: string;
  data: string | Record<string, unknown>;
};

type SurveyReadinessPayload = {
  survey: {
    id: string;
    title: string;
    category: "CUSTOMER" | "EMPLOYEE";
    status: "DRAFT" | "LIVE" | "CLOSED";
    isAnonymous: boolean;
  };
  blockers: string[];
  warnings: string[];
  metrics: {
    questionCount: number;
    responseCount: number;
    lowScoreCount: number;
    namedResponseCount: number;
    averageScore: number | null;
    lastResponseDays: number | null;
  };
};

type SurveyOpsQueuePayload = {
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
    survey: {
      id: string;
      title: string;
      category: string;
      status: string;
    };
  }>;
};

const questionTypeOptions = ["TEXT", "RATING", "MCQ", "NPS"] as const;

function downloadFile(filename: string, content: string, type: string) {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

export default function WorkspaceSurveyPage() {
  const [payload, setPayload] = useState<SurveyPayload | null>(null);
  const [activeId, setActiveId] = useState("");
  const [analytics, setAnalytics] = useState<SurveyAnalytics | null>(null);
  const [readiness, setReadiness] = useState<SurveyReadinessPayload | null>(null);
  const [opsQueue, setOpsQueue] = useState<SurveyOpsQueuePayload>({
    counts: { total: 0, critical: 0, high: 0, medium: 0 },
    items: []
  });
  const [createMessage, setCreateMessage] = useState<string | null>(null);
  const [responseMessage, setResponseMessage] = useState<string | null>(null);
  const [shareMessage, setShareMessage] = useState<string | null>(null);
  const [editMessage, setEditMessage] = useState<string | null>(null);
  const [embedMessage, setEmbedMessage] = useState<string | null>(null);
  const [followUpMessage, setFollowUpMessage] = useState<string | null>(null);
  const [embedConfig, setEmbedConfig] = useState<SurveyEmbedPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const activeSurvey = useMemo(
    () => payload?.items.find((item) => item.id === activeId) ?? payload?.items[0] ?? null,
    [activeId, payload]
  );
  const namedResponses = useMemo(
    () => activeSurvey?.responses.filter((response) => Boolean(response.responderRef)).slice(0, 4) ?? [],
    [activeSurvey]
  );
  const activeOpsItems = useMemo(
    () => opsQueue.items.filter((item) => !activeSurvey || item.survey.id === activeSurvey.id),
    [activeSurvey, opsQueue.items]
  );

  async function loadSurveys(nextActiveId?: string) {
    const token = getAuthToken();

    if (!token) {
      setError("Sign in first to open StepUp Survey.");
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const result = await authorizedRequest<SurveyPayload>("/api/v1/survey", token);
      const opsResult = await authorizedRequest<SurveyOpsQueuePayload>("/api/v1/survey/ops-queue", token).catch(() => ({
        counts: { total: 0, critical: 0, high: 0, medium: 0 },
        items: []
      }));
      setPayload(result);
      setOpsQueue(opsResult);
      const selectedId = nextActiveId || activeId;
      setActiveId(result.items.some((item) => item.id === selectedId) ? selectedId : result.items[0]?.id ?? "");
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Unable to load StepUp Survey.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadSurveys();
  }, []);

  useEffect(() => {
    const token = getAuthToken();

    if (!token || !activeSurvey?.id) {
      setEmbedConfig(null);
      setAnalytics(null);
      return;
    }

    void Promise.all([
      authorizedRequest<SurveyEmbedPayload>(`/api/v1/survey/${activeSurvey.id}/embed`, token),
      authorizedRequest<SurveyAnalytics>(`/api/v1/survey/${activeSurvey.id}/analytics`, token),
      authorizedRequest<SurveyReadinessPayload>(`/api/v1/survey/${activeSurvey.id}/readiness`, token).catch(() => null),
      authorizedRequest<SurveyOpsQueuePayload>(`/api/v1/survey/ops-queue?surveyId=${activeSurvey.id}`, token).catch(() => ({
        counts: { total: 0, critical: 0, high: 0, medium: 0 },
        items: []
      }))
    ])
      .then(([embedResult, analyticsResult, readinessResult, opsResult]) => {
        setEmbedConfig(embedResult);
        setAnalytics(analyticsResult);
        setReadiness(readinessResult);
        setOpsQueue(opsResult);
      })
      .catch(() => {
        setEmbedConfig(null);
        setAnalytics(null);
        setReadiness(null);
      });
  }, [activeSurvey?.id]);

  async function handleCreateSurvey(formData: FormData) {
    const token = getAuthToken();

    if (!token) {
      setCreateMessage("Sign in again to create surveys.");
      return;
    }

    const questionOne = String(formData.get("questionOne") ?? "").trim();
    const questionTwo = String(formData.get("questionTwo") ?? "").trim();
    const questionThree = String(formData.get("questionThree") ?? "").trim();
    const questionTwoType = String(formData.get("questionTwoType") ?? "RATING");
    const questionThreeType = String(formData.get("questionThreeType") ?? "TEXT");
    const optionsRaw = String(formData.get("questionThreeOptions") ?? "").trim();

    setCreateMessage("Creating survey...");

    try {
      await authorizedRequest("/api/v1/survey", token, {
        method: "POST",
        body: JSON.stringify({
          title: String(formData.get("title") ?? "").trim(),
          description: String(formData.get("description") ?? "").trim() || undefined,
          category: String(formData.get("category") ?? "CUSTOMER"),
          status: String(formData.get("status") ?? "DRAFT"),
          isAnonymous: String(formData.get("isAnonymous") ?? "") === "on",
          questions: [
            questionOne
              ? {
                  prompt: questionOne,
                  type: "TEXT",
                  orderNo: 0,
                  required: true
                }
              : null,
            questionTwo
              ? {
                  prompt: questionTwo,
                  type: questionTwoType,
                  orderNo: 1,
                  required: true
                }
              : null,
            questionThree
              ? {
                  prompt: questionThree,
                  type: questionThreeType,
                  options:
                    questionThreeType === "MCQ"
                      ? optionsRaw
                          .split(",")
                          .map((value) => value.trim())
                          .filter(Boolean)
                      : undefined,
                  orderNo: 2,
                  required: false
                }
              : null
          ].filter(Boolean)
        })
      });

      setCreateMessage("Survey created.");
      await loadSurveys();
    } catch (requestError) {
      setCreateMessage(
        requestError instanceof Error ? requestError.message : "Unable to create survey."
      );
    }
  }

  async function handleLaunchTemplate(template: SurveyTemplate) {
    const token = getAuthToken();

    if (!token) {
      setCreateMessage("Sign in again to launch survey templates.");
      return;
    }

    setCreateMessage(`Launching ${template.title}...`);

    try {
      await authorizedRequest("/api/v1/survey", token, {
        method: "POST",
        body: JSON.stringify({
          title: template.title,
          description: template.description,
          category: template.category,
          status: template.status,
          isAnonymous: template.isAnonymous,
          questions: template.questions
        })
      });

      setCreateMessage(`${template.title} launched.`);
      await loadSurveys();
    } catch (requestError) {
      setCreateMessage(requestError instanceof Error ? requestError.message : "Unable to launch survey template.");
    }
  }

  function focusOpsItem(item: SurveyOpsQueuePayload["items"][number]) {
    setActiveId(item.survey.id);

    if (typeof window !== "undefined") {
      window.requestAnimationFrame(() => {
        document.getElementById("survey-detail")?.scrollIntoView({ behavior: "smooth", block: "start" });
      });
    }
  }

  async function handleSubmitResponse(formData: FormData) {
    const token = getAuthToken();

    if (!token || !activeSurvey) {
      setResponseMessage("Choose a survey first.");
      return;
    }

    setResponseMessage("Submitting response...");

    const answers = Object.fromEntries(
      activeSurvey.questions.map((question) => {
        const rawValue = formData.get(`question-${question.id}`);

        if (question.type === "RATING" || question.type === "NPS") {
          return [question.id, Number(rawValue ?? 0)];
        }

        return [question.id, String(rawValue ?? "")];
      })
    );

    try {
      await authorizedRequest(`/api/v1/survey/${activeSurvey.id}/responses`, token, {
        method: "POST",
        body: JSON.stringify({
          responderRef: String(formData.get("responderRef") ?? "").trim() || undefined,
          answers
        })
      });

      setResponseMessage("Response submitted.");
      await loadSurveys(activeSurvey.id);
    } catch (requestError) {
      setResponseMessage(
        requestError instanceof Error
          ? requestError.message
          : "Unable to submit survey response."
      );
    }
  }

  async function handleUpdateSurvey(formData: FormData) {
    const token = getAuthToken();

    if (!token || !activeSurvey) {
      setEditMessage("Choose a survey first.");
      return;
    }

    const questionOne = String(formData.get("editQuestionOne") ?? "").trim();
    const questionTwo = String(formData.get("editQuestionTwo") ?? "").trim();
    const questionThree = String(formData.get("editQuestionThree") ?? "").trim();
    const questionTwoType = String(formData.get("editQuestionTwoType") ?? "RATING");
    const questionThreeType = String(formData.get("editQuestionThreeType") ?? "TEXT");
    const optionsRaw = String(formData.get("editQuestionThreeOptions") ?? "").trim();

    setEditMessage("Saving survey changes...");

    try {
      await authorizedRequest(`/api/v1/survey/${activeSurvey.id}`, token, {
        method: "PUT",
        body: JSON.stringify({
          title: String(formData.get("editTitle") ?? "").trim(),
          description: String(formData.get("editDescription") ?? "").trim() || undefined,
          category: String(formData.get("editCategory") ?? activeSurvey.category),
          status: String(formData.get("editStatus") ?? activeSurvey.status),
          isAnonymous: String(formData.get("editIsAnonymous") ?? "") === "on",
          publicToken: activeSurvey.publicToken ?? undefined,
          questions: [
            questionOne
              ? { prompt: questionOne, type: "TEXT", orderNo: 0, required: true }
              : null,
            questionTwo
              ? { prompt: questionTwo, type: questionTwoType, orderNo: 1, required: true }
              : null,
            questionThree
              ? {
                  prompt: questionThree,
                  type: questionThreeType,
                  options:
                    questionThreeType === "MCQ"
                      ? optionsRaw
                          .split(",")
                          .map((value) => value.trim())
                          .filter(Boolean)
                      : undefined,
                  orderNo: 2,
                  required: false
                }
              : null
          ].filter(Boolean)
        })
      });

      setEditMessage("Survey updated.");
      await loadSurveys(activeSurvey.id);
    } catch (requestError) {
      setEditMessage(requestError instanceof Error ? requestError.message : "Unable to update survey.");
    }
  }

  async function handleCopyText(value: string, message: string, setter: (message: string) => void) {
    if (typeof window === "undefined") {
      return;
    }

    await navigator.clipboard.writeText(value);
    setter(message);
  }

  async function handleCreateFollowUpTicket(responseId?: string) {
    const token = getAuthToken();

    if (!token || !activeSurvey) {
      setFollowUpMessage("Choose a survey first.");
      return;
    }

    setFollowUpMessage("Creating Desk follow-up ticket...");

    try {
      const result = await authorizedRequest<SurveyFollowUpTicketResult>(
        `/api/v1/survey/${activeSurvey.id}/follow-up-ticket`,
        token,
        {
          method: "POST",
          body: JSON.stringify({
            responseId,
            inbox: activeSurvey.category === "EMPLOYEE" ? "People Ops" : "Customer Feedback",
            note: analytics?.followUpGuidance?.summary
          })
        }
      );

      setFollowUpMessage(
        `Desk follow-up created in ${result.inbox} with ${result.priority} priority. Ticket: ${result.ticketTitle}.`
      );
    } catch (requestError) {
      setFollowUpMessage(
        requestError instanceof Error ? requestError.message : "Unable to create follow-up ticket."
      );
    }
  }

  async function handleExportSurvey(format: "json" | "csv") {
    const token = getAuthToken();

    if (!token || !activeSurvey) {
      setShareMessage("Choose a survey first.");
      return;
    }

    setShareMessage(`Exporting survey ${format.toUpperCase()}...`);

    try {
      const response = await authorizedRequest<SurveyExportResponse>(
        `/api/v1/survey/${activeSurvey.id}/export?format=${format}`,
        token
      );
      const content = format === "json" ? JSON.stringify(response.data, null, 2) : String(response.data ?? "");
      downloadFile(
        `survey-${activeSurvey.id}-${new Date(response.generatedAt).toISOString().slice(0, 10)}.${format}`,
        content,
        format === "json" ? "application/json;charset=utf-8" : "text/csv;charset=utf-8"
      );
      setShareMessage(`Survey ${format.toUpperCase()} exported.`);
    } catch (requestError) {
      setShareMessage(requestError instanceof Error ? requestError.message : "Unable to export survey.");
    }
  }

  return (
    <SiteFrame>
      <section className="page-hero compact-hero">
        <div className="page-copy">
          <div className="eyebrow">StepUp Survey</div>
          <h1>Capture customer and employee feedback in a dedicated survey workspace.</h1>
          <p>
            Survey now includes API-backed templates, question-level analytics, public/embed
            distribution support, and stronger support or HR follow-up guidance.
          </p>
          <div className="hero-actions">
            <Link className="button button-primary" href="/workspace">
              Workspace
            </Link>
            <Link className="button button-secondary" href="/workspace/pulse">
              Open StepUp Pulse
            </Link>
          </div>
        </div>
      </section>

      <section className="section workspace-grid">
        <article className="panel auth-card">
          <div className="eyebrow">Survey metrics</div>
          <h2>Feedback pipeline</h2>
          <div className="workspace-metrics">
            <div>
              <strong>Total surveys</strong>
              <p>{payload?.meta.total ?? 0}</p>
            </div>
            <div>
              <strong>Live surveys</strong>
              <p>{payload?.meta.live ?? 0}</p>
            </div>
            <div>
              <strong>Responses</strong>
              <p>{payload?.meta.responses ?? 0}</p>
            </div>
            <div>
              <strong>Avg score</strong>
              <p>
                {payload?.meta.averageScore !== null && payload?.meta.averageScore !== undefined
                  ? payload.meta.averageScore.toFixed(1)
                  : "N/A"}
              </p>
            </div>
          </div>
          <div className="workspace-list">
            <div className="workspace-list-item">
              <div>
                <strong>Attention needed</strong>
                <p>Surveys with low-score response patterns.</p>
              </div>
              <span>{payload?.meta.attentionRequired ?? 0}</span>
            </div>
            <div className="workspace-list-item">
              <div>
                <strong>Named replies</strong>
                <p>Direct follow-up candidates for support or HR.</p>
              </div>
              <span>{analytics?.namedResponseCount ?? 0}</span>
            </div>
          </div>
          <div className="workspace-metrics">
            <div>
              <strong>Ops queue</strong>
              <p>{opsQueue.counts.total}</p>
            </div>
            <div>
              <strong>Critical</strong>
              <p>{opsQueue.counts.critical}</p>
            </div>
            <div>
              <strong>High</strong>
              <p>{opsQueue.counts.high}</p>
            </div>
            <div>
              <strong>Medium</strong>
              <p>{opsQueue.counts.medium}</p>
            </div>
          </div>
          {analytics?.followUpGuidance ? (
            <div className="stack-item">
              <strong>Follow-up playbook</strong>
              <p>{analytics.followUpGuidance.summary}</p>
              <p>Owner: {analytics.followUpGuidance.owner}</p>
              <p>Priority: {analytics.followUpGuidance.priority}</p>
              <p>{analytics.followUpGuidance.actions.join(" ")}</p>
              <div className="workspace-inline-actions">
                <button
                  className="button button-secondary"
                  type="button"
                  onClick={() => void handleCreateFollowUpTicket()}
                >
                  Create Desk follow-up
                </button>
              </div>
              {followUpMessage ? <p className="muted">{followUpMessage}</p> : null}
            </div>
          ) : null}
          <div className="workspace-list">
            {activeOpsItems.length ? (
              activeOpsItems.slice(0, 4).map((item) => (
                <div className="workspace-list-item" key={item.id}>
                  <div>
                    <strong>{item.title}</strong>
                    <p>{item.summary}</p>
                    {item.reasons.length ? <p>{item.reasons.join(" | ")}</p> : null}
                  </div>
                  <div className="workspace-inline-actions">
                    <span>{item.priority.toUpperCase()}</span>
                    <button className="button button-secondary" type="button" onClick={() => focusOpsItem(item)}>
                      {item.actionLabel}
                    </button>
                  </div>
                </div>
              ))
            ) : (
              <p className="muted">No active survey ops items right now.</p>
            )}
          </div>
        </article>

        <article className="panel auth-card">
          <div className="eyebrow">Create survey</div>
          <h2>Launch a feedback loop</h2>
          <div className="hero-actions">
            {(payload?.templates ?? []).map((template) => (
              <button key={template.key} className="button button-secondary" type="button" onClick={() => void handleLaunchTemplate(template)}>
                {template.title}
              </button>
            ))}
          </div>
          {(payload?.templates ?? []).length ? (
            <div className="workspace-list">
              {payload?.templates.map((template) => (
                <div className="workspace-list-item" key={template.key}>
                  <div>
                    <strong>{template.title}</strong>
                    <p>{template.description}</p>
                    <p>{template.launchGuidance}</p>
                  </div>
                  <span>{template.status}</span>
                </div>
              ))}
            </div>
          ) : null}
          <form className="auth-form workspace-form" action={(formData) => void handleCreateSurvey(formData)}>
            <label className="field">
              <span>Title</span>
              <input name="title" placeholder="Installation quality review" required />
            </label>
            <label className="field">
              <span>Description</span>
              <textarea name="description" rows={3} placeholder="Why are we collecting this feedback?" />
            </label>
            <label className="field">
              <span>Category</span>
              <select name="category" defaultValue="CUSTOMER">
                <option value="CUSTOMER">Customer</option>
                <option value="EMPLOYEE">Employee</option>
              </select>
            </label>
            <label className="field">
              <span>Status</span>
              <select name="status" defaultValue="DRAFT">
                <option value="DRAFT">Draft</option>
                <option value="LIVE">Live</option>
                <option value="CLOSED">Closed</option>
              </select>
            </label>
            <label className="field">
              <span>Question 1</span>
              <input name="questionOne" placeholder="What went well today?" required />
            </label>
            <label className="field">
              <span>Question 2 type</span>
              <select name="questionTwoType" defaultValue="RATING">
                {questionTypeOptions.filter((type) => type !== "TEXT").map((type) => (
                  <option key={type} value={type}>
                    {type}
                  </option>
                ))}
              </select>
            </label>
            <label className="field">
              <span>Question 2</span>
              <input name="questionTwo" placeholder="How would you rate the technician visit?" />
            </label>
            <label className="field">
              <span>Question 3 type</span>
              <select name="questionThreeType" defaultValue="TEXT">
                {questionTypeOptions.map((type) => (
                  <option key={type} value={type}>
                    {type}
                  </option>
                ))}
              </select>
            </label>
            <label className="field">
              <span>Question 3</span>
              <input name="questionThree" placeholder="Any other comments or follow-up needed?" />
            </label>
            <label className="field">
              <span>Question 3 options</span>
              <input
                name="questionThreeOptions"
                placeholder="Only for MCQ: Excellent, Good, Average"
              />
            </label>
            <label className="checkbox-row">
              <input name="isAnonymous" type="checkbox" />
              <span>Collect anonymous responses</span>
            </label>
            {createMessage ? <p className="muted">{createMessage}</p> : null}
            <button className="button button-secondary" type="submit">
              Create survey
            </button>
          </form>
        </article>

        <article className="panel auth-card">
          <div className="eyebrow">Survey list</div>
          <h2>Recent surveys</h2>
          <div className="workspace-list">
            {payload?.items.length ? (
              payload.items.map((item) => (
                <button
                  className={`workspace-list-item workspace-list-button${
                    activeSurvey?.id === item.id ? " is-active" : ""
                  }`}
                  key={item.id}
                  type="button"
                  onClick={() => setActiveId(item.id)}
                >
                  <div>
                    <strong>{item.title}</strong>
                    <p>{item.category} survey</p>
                    <p>{item.questions.length} questions | {item.responses.length} responses</p>
                  </div>
                  <span>{item.status}</span>
                </button>
              ))
            ) : (
              <p className="muted">{loading ? "Loading surveys..." : "No surveys yet."}</p>
            )}
          </div>
        </article>

        <article className="panel auth-card workspace-wide" id="survey-detail">
          <div className="eyebrow">Survey detail</div>
          <h2>{activeSurvey?.title ?? "Choose a survey"}</h2>
          <p className="muted">
            {activeSurvey?.description ?? "Select a survey to review its questions and collect a response."}
          </p>
          {activeSurvey ? (
            <>
              <div className="build-runtime-grid">
                <div className="workspace-list-item">
                  <div>
                    <strong>Category</strong>
                    <p>{activeSurvey.category}</p>
                  </div>
                  <span>{activeSurvey.status}</span>
                </div>
                <div className="workspace-list-item">
                  <div>
                    <strong>Responses</strong>
                    <p>{activeSurvey.responses.length}</p>
                  </div>
                  <span>{activeSurvey.isAnonymous ? "Anonymous" : "Named"}</span>
                </div>
                <div className="workspace-list-item">
                  <div>
                    <strong>Average score</strong>
                    <p>
                      {analytics?.averageScore !== null && analytics?.averageScore !== undefined
                        ? analytics.averageScore.toFixed(1)
                        : "N/A"}
                    </p>
                  </div>
                  <span>{analytics?.lowScoreCount ?? 0} low-score replies</span>
                </div>
                <div className="workspace-list-item">
                  <div>
                    <strong>Text answers</strong>
                    <p>
                      {activeSurvey.responses.reduce((count, response) => {
                        return count + Object.values(response.answers).filter((value) => typeof value === "string" && value.trim().length > 0).length;
                      }, 0)}
                    </p>
                  </div>
                  <span>Open-text signals</span>
                </div>
                <div className="workspace-list-item">
                  <div>
                    <strong>Public response link</strong>
                    <p>{activeSurvey.status === "LIVE" ? "Ready to share externally." : "Only live surveys should be shared."}</p>
                  </div>
                  <div className="workspace-inline-actions">
                    {embedConfig ? (
                      <>
                        <Link className="button button-secondary" href={embedConfig.publicUrl} target="_blank">
                          Open public page
                        </Link>
                        <button
                          className="button button-secondary"
                          type="button"
                          onClick={() =>
                            void handleCopyText(embedConfig.publicUrl, "Copied public survey link.", setShareMessage)
                          }
                        >
                          Copy public link
                        </button>
                      </>
                    ) : (
                      <span>Pending</span>
                    )}
                  </div>
                </div>
              </div>
              {shareMessage ? <p className="muted">{shareMessage}</p> : null}

              {readiness ? (
                <div className="stack-item">
                  <strong>Survey readiness</strong>
                  <div className="workspace-metrics">
                    <div>
                      <strong>Questions</strong>
                      <p>{readiness.metrics.questionCount}</p>
                    </div>
                    <div>
                      <strong>Responses</strong>
                      <p>{readiness.metrics.responseCount}</p>
                    </div>
                    <div>
                      <strong>Low-score</strong>
                      <p>{readiness.metrics.lowScoreCount}</p>
                    </div>
                    <div>
                      <strong>Last response</strong>
                      <p>{readiness.metrics.lastResponseDays !== null ? `${readiness.metrics.lastResponseDays}d` : "N/A"}</p>
                    </div>
                  </div>
                  {readiness.blockers.length ? (
                    <div className="workspace-list">
                      {readiness.blockers.map((blocker) => (
                        <div className="workspace-list-item" key={blocker}>
                          <div>
                            <strong>Blocker</strong>
                            <p>{blocker}</p>
                          </div>
                          <span>Fix now</span>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="muted">No critical survey blockers right now.</p>
                  )}
                  {readiness.warnings.length ? (
                    <div className="workspace-list">
                      {readiness.warnings.map((warning) => (
                        <div className="workspace-list-item" key={warning}>
                          <div>
                            <strong>Watch item</strong>
                            <p>{warning}</p>
                          </div>
                          <span>Monitor</span>
                        </div>
                      ))}
                    </div>
                  ) : null}
                </div>
              ) : null}

              <div className="workspace-list">
                <div className="workspace-list-item">
                  <div>
                    <strong>Recent response refs</strong>
                    <p>
                      {activeSurvey.responses
                        .slice(0, 3)
                        .map((response) => response.responderRef ?? response.responderId ?? "Anonymous")
                        .join(", ") || "No response references yet."}
                    </p>
                  </div>
                </div>
              </div>
              <div className="hero-actions">
                <button className="button button-secondary" type="button" onClick={() => void handleExportSurvey("json")}>
                  Export JSON
                </button>
                <button className="button button-secondary" type="button" onClick={() => void handleExportSurvey("csv")}>
                  Export CSV
                </button>
              </div>
              <div className="stack-item">
                <strong>Operator follow-up</strong>
                <p>
                  {analytics?.followUpGuidance?.suggestedMessage ??
                    (activeSurvey.category === "CUSTOMER"
                      ? "Route low-score customer responses into Desk or Field Service, then keep the survey link in the case follow-up."
                      : "Use Pulse and HR follow-up flows to turn employee survey themes into manager coaching or onboarding actions.")}
                </p>
                <div className="workspace-inline-actions">
                  <Link className="button button-secondary" href={activeSurvey.category === "CUSTOMER" ? "/workspace/desk" : "/workspace/pulse"}>
                    Open {activeSurvey.category === "CUSTOMER" ? "StepUp Desk" : "StepUp Pulse"}
                  </Link>
                  <Link className="button button-secondary" href={activeSurvey.category === "CUSTOMER" ? "/workspace/field-service" : "/workspace/hr"}>
                    Open {activeSurvey.category === "CUSTOMER" ? "Field Service" : "HR workspace"}
                  </Link>
                </div>
                {namedResponses.length ? (
                  <div className="workspace-list">
                    {namedResponses.map((response) => (
                      <div className="workspace-list-item" key={response.id}>
                        <div>
                          <strong>{response.responderRef ?? "Anonymous responder"}</strong>
                          <p>{new Date(response.submittedAt).toLocaleString()}</p>
                        </div>
                        <div className="workspace-inline-actions">
                          <span>{response.score !== null ? response.score.toFixed(1) : "N/A"}</span>
                          <button
                            className="button button-secondary"
                            type="button"
                            onClick={() => void handleCreateFollowUpTicket(response.id)}
                          >
                            Send to Desk
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : null}
              </div>

              <div className="build-runtime-grid">
                <article className="workspace-list-item">
                  <div>
                    <strong>Embed anywhere</strong>
                    <p>{embedConfig?.embedUrl ?? "Public embed URL will appear here."}</p>
                  </div>
                  <div className="workspace-inline-actions">
                    {embedConfig ? (
                      <button
                        className="button button-secondary"
                        type="button"
                        onClick={() =>
                          void handleCopyText(embedConfig.iframeHtml, "Copied survey embed code.", setEmbedMessage)
                        }
                      >
                        Copy iframe
                      </button>
                    ) : (
                      <span>Unavailable</span>
                    )}
                  </div>
                </article>
                <article className="workspace-list-item">
                  <div>
                    <strong>Inline link HTML</strong>
                    <p>Reusable in emails, help pages, or chat macros.</p>
                  </div>
                  <div className="workspace-inline-actions">
                    {embedConfig ? (
                      <button
                        className="button button-secondary"
                        type="button"
                        onClick={() =>
                          void handleCopyText(embedConfig.inlineLinkHtml, "Copied survey link HTML.", setEmbedMessage)
                        }
                      >
                        Copy link HTML
                      </button>
                    ) : (
                      <span>Unavailable</span>
                    )}
                  </div>
                </article>
              </div>
              {embedMessage ? <p className="muted">{embedMessage}</p> : null}

              {embedConfig ? (
                <>
                  <label className="field">
                    <span>Embed code</span>
                    <textarea readOnly rows={4} value={embedConfig.iframeHtml} />
                  </label>
                  <div className="stack-item">
                    <strong>Distribution guidance</strong>
                    <p>{embedConfig.shareCopy}</p>
                    <p>{embedConfig.distributionTips.join(" ")}</p>
                  </div>
                </>
              ) : null}

              <div className="workspace-list">
                {activeSurvey.questions.map((question) => (
                  <div className="workspace-list-item" key={question.id}>
                    <div>
                      <strong>{question.prompt}</strong>
                      <p>{question.type} | {question.required ? "Required" : "Optional"}</p>
                      {question.options?.length ? <p>{question.options.join(", ")}</p> : null}
                    </div>
                    <span>Q{question.orderNo + 1}</span>
                  </div>
                ))}
              </div>

              <form className="auth-form workspace-form" action={(formData) => void handleSubmitResponse(formData)}>
                <label className="field">
                  <span>Responder reference</span>
                  <input name="responderRef" placeholder="Customer ID, employee code, or email" />
                </label>
                {activeSurvey.questions.map((question) => {
                  const fieldName = `question-${question.id}`;

                  if (question.type === "RATING" || question.type === "NPS") {
                    return (
                      <label className="field" key={question.id}>
                        <span>{question.prompt}</span>
                        <input
                          name={fieldName}
                          type="number"
                          min={1}
                          max={10}
                          defaultValue={8}
                          required={question.required}
                        />
                      </label>
                    );
                  }

                  if (question.type === "MCQ") {
                    return (
                      <label className="field" key={question.id}>
                        <span>{question.prompt}</span>
                        <select name={fieldName} defaultValue="" required={question.required}>
                          <option value="" disabled>
                            Select one
                          </option>
                          {(question.options ?? []).map((option) => (
                            <option key={option} value={option}>
                              {option}
                            </option>
                          ))}
                        </select>
                      </label>
                    );
                  }

                  return (
                    <label className="field" key={question.id}>
                      <span>{question.prompt}</span>
                      <textarea
                        name={fieldName}
                        rows={3}
                        placeholder="Share your response"
                        required={question.required}
                      />
                    </label>
                  );
                })}
                {responseMessage ? <p className="muted">{responseMessage}</p> : null}
                <button className="button button-primary" type="submit">
                  Submit response
                </button>
              </form>

              {analytics ? (
                <div className="stack-item">
                  <strong>Question insights</strong>
                  <div className="workspace-metrics">
                    <div>
                      <strong>Responses</strong>
                      <p>{analytics.responseCount}</p>
                    </div>
                    <div>
                      <strong>Latest response</strong>
                      <p>{analytics.latestResponseAt ? new Date(analytics.latestResponseAt).toLocaleDateString() : "N/A"}</p>
                    </div>
                    <div>
                      <strong>Review window</strong>
                      <p>{analytics.responseWindowDays} days</p>
                    </div>
                  </div>
                  <div className="workspace-list">
                    {analytics.questionInsights.map((question) => (
                      <div className="workspace-list-item" key={question.questionId}>
                        <div>
                          <strong>{question.prompt}</strong>
                          <p>{question.type} | {question.responseCount} responses</p>
                          {question.highlights.length ? <p>{question.highlights.join(" | ")}</p> : null}
                          {question.optionBreakdown.length ? (
                            <p>{question.optionBreakdown.map((item) => `${item.label}: ${item.count}`).join(" | ")}</p>
                          ) : null}
                        </div>
                        <span>
                          {question.averageScore !== null ? question.averageScore.toFixed(1) : "Text"}
                        </span>
                      </div>
                    ))}
                  </div>
                  {analytics.textHighlights.length ? <p>{analytics.textHighlights.join(" | ")}</p> : null}
                </div>
              ) : null}

              <form className="auth-form workspace-form" action={(formData) => void handleUpdateSurvey(formData)}>
                <div className="eyebrow">Edit survey</div>
                <label className="field">
                  <span>Title</span>
                  <input name="editTitle" defaultValue={activeSurvey.title} required />
                </label>
                <label className="field">
                  <span>Description</span>
                  <textarea name="editDescription" rows={3} defaultValue={activeSurvey.description ?? ""} />
                </label>
                <label className="field">
                  <span>Category</span>
                  <select name="editCategory" defaultValue={activeSurvey.category}>
                    <option value="CUSTOMER">Customer</option>
                    <option value="EMPLOYEE">Employee</option>
                  </select>
                </label>
                <label className="field">
                  <span>Status</span>
                  <select name="editStatus" defaultValue={activeSurvey.status}>
                    <option value="DRAFT">Draft</option>
                    <option value="LIVE">Live</option>
                    <option value="CLOSED">Closed</option>
                  </select>
                </label>
                <label className="field">
                  <span>Question 1</span>
                  <input name="editQuestionOne" defaultValue={activeSurvey.questions[0]?.prompt ?? ""} required />
                </label>
                <label className="field">
                  <span>Question 2 type</span>
                  <select name="editQuestionTwoType" defaultValue={activeSurvey.questions[1]?.type ?? "RATING"}>
                    {questionTypeOptions.filter((type) => type !== "TEXT").map((type) => (
                      <option key={type} value={type}>
                        {type}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="field">
                  <span>Question 2</span>
                  <input name="editQuestionTwo" defaultValue={activeSurvey.questions[1]?.prompt ?? ""} />
                </label>
                <label className="field">
                  <span>Question 3 type</span>
                  <select name="editQuestionThreeType" defaultValue={activeSurvey.questions[2]?.type ?? "TEXT"}>
                    {questionTypeOptions.map((type) => (
                      <option key={type} value={type}>
                        {type}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="field">
                  <span>Question 3</span>
                  <input name="editQuestionThree" defaultValue={activeSurvey.questions[2]?.prompt ?? ""} />
                </label>
                <label className="field">
                  <span>Question 3 options</span>
                  <input
                    name="editQuestionThreeOptions"
                    defaultValue={Array.isArray(activeSurvey.questions[2]?.options) ? activeSurvey.questions[2]?.options?.join(", ") : ""}
                    placeholder="Only for MCQ: Excellent, Good, Average"
                  />
                </label>
                <label className="checkbox-row">
                  <input name="editIsAnonymous" type="checkbox" defaultChecked={activeSurvey.isAnonymous} />
                  <span>Collect anonymous responses</span>
                </label>
                {editMessage ? <p className="muted">{editMessage}</p> : null}
                <button className="button button-secondary" type="submit">
                  Save survey
                </button>
              </form>
            </>
          ) : (
            <p className="muted">No survey selected.</p>
          )}
          {error ? <p className="form-error">{error}</p> : null}
        </article>
      </section>
    </SiteFrame>
  );
}
