"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { SiteFrame } from "../../../components/site-frame";
import { authorizedRequest } from "../../../lib/auth/api";
import { getAuthToken } from "../../../lib/auth/storage";

type PulseQuestion = {
  id: string;
  prompt: string;
  type: "MOOD" | "RATING" | "NPS" | "MULTIPLE_CHOICE" | "TEXT";
  options: string[] | null;
  orderIndex: number;
};

type PulseSurvey = {
  id: string;
  title: string;
  description: string | null;
  type: string;
  isAnonymous: boolean;
  isActive: boolean;
  scheduledFor: string | null;
  createdAt: string;
  questions: PulseQuestion[];
  _count?: {
    responses: number;
  };
};

type PulseTemplate = {
  key: string;
  title: string;
  description: string;
  cadenceLabel: string;
  recommendedType: string;
  isAnonymous: boolean;
  questions: Array<{
    prompt: string;
    type: PulseQuestion["type"];
  }>;
};

type PulseAnalytics = {
  totalSurveys: number;
  totalResponses: number;
  averageEngagement: number | null;
  enpsEstimate: number | null;
  responseWindowDays: number;
  scheduleHealth: {
    scheduled: number;
    overdue: number;
    launchingSoon: number;
  };
  surveySummaries: Array<{
    id: string;
    title: string;
    type: string;
    responseCount: number;
    averageScore: number | null;
    questionCount: number;
    keyThemes: string[];
    scheduleState: string;
  }>;
  upcomingSurveys: Array<{
    id: string;
    title: string;
    scheduledFor: string | null;
    type: string;
  }>;
  textHighlights: string[];
  textAiSummary: string | null;
  managerBenchmarks: Array<{
    managerId: string;
    managerName: string;
    averageScore: number | null;
    directReports: number;
    varianceFromOrg: number | null;
  }>;
  questionInsights: Array<{
    surveyId: string;
    surveyTitle: string;
    questions: Array<{
      questionId: string;
      prompt: string;
      type: string;
      responseCount: number;
      averageScore: number | null;
      highlights: string[];
    }>;
  }>;
  actionRecommendations: Array<{
    managerId: string;
    managerName: string;
    severity: string;
    recommendedOwner: string;
    summary: string;
    actions: string[];
  }>;
  recommendedTemplates: PulseTemplate[];
};

type PulseSurveyReport = {
  survey: {
    id: string;
    title: string;
    type: string;
    isAnonymous: boolean;
    isActive: boolean;
    scheduledFor: string | null;
    questionCount: number;
  };
  totals: {
    responses: number;
    scoredResponses: number;
    averageScore: number | null;
    textResponses: number;
    recentResponses: number;
  };
  questionInsights: Array<{
    questionId: string;
    prompt: string;
    type: string;
    responseCount: number;
    averageScore: number | null;
    topAnswers: string[];
  }>;
  responseHighlights: Array<{
    id: string;
    createdAt: string;
    score: number | null;
    preview: string;
  }>;
};

type PulseExportResponse = {
  format: "json" | "csv";
  generatedAt: string;
  data: string | Record<string, unknown>;
};

type PulseReadiness = {
  survey: {
    id: string;
    title: string;
    type: string;
    isActive: boolean;
    scheduledFor: string | null;
  };
  blockers: string[];
  warnings: string[];
  metrics: {
    questionCount: number;
    responseCount: number;
    lowScoreCount: number;
    averageScore: number | null;
    lastResponseDays: number | null;
  };
};

type PulseOpsQueue = {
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
      type: string;
      isActive: boolean;
    };
  }>;
};

const pulseHero =
  "/assets/generated/Employee_engagement_dashboard_with_pulse_survey_re_c21a3fadd7.jpeg";

function formatVariance(value: number | null) {
  if (value === null) {
    return "No benchmark variance yet";
  }

  return value >= 0 ? `+${value.toFixed(1)} vs org average` : `${value.toFixed(1)} vs org average`;
}

function downloadFile(filename: string, content: string, type: string) {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

export default function WorkspacePulsePage() {
  const [surveys, setSurveys] = useState<PulseSurvey[]>([]);
  const [templates, setTemplates] = useState<PulseTemplate[]>([]);
  const [analytics, setAnalytics] = useState<PulseAnalytics | null>(null);
  const [report, setReport] = useState<PulseSurveyReport | null>(null);
  const [readiness, setReadiness] = useState<PulseReadiness | null>(null);
  const [opsQueue, setOpsQueue] = useState<PulseOpsQueue>({
    counts: { total: 0, critical: 0, high: 0, medium: 0 },
    items: []
  });
  const [activeSurveyId, setActiveSurveyId] = useState("");
  const [createMessage, setCreateMessage] = useState<string | null>(null);
  const [responseMessage, setResponseMessage] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const activeSurvey = useMemo(
    () => surveys.find((survey) => survey.id === activeSurveyId) ?? surveys[0] ?? null,
    [activeSurveyId, surveys]
  );
  const topManager = analytics?.managerBenchmarks[0] ?? null;
  const atRiskManagers = useMemo(
    () =>
      (analytics?.managerBenchmarks ?? [])
        .filter((manager) => (manager.varianceFromOrg ?? 0) < 0)
        .slice(0, 3),
    [analytics]
  );
  const activeQuestionInsights = useMemo(
    () =>
      analytics?.questionInsights.find((survey) => survey.surveyId === activeSurvey?.id)?.questions ?? [],
    [activeSurvey?.id, analytics]
  );
  const activeOpsItems = useMemo(
    () => opsQueue.items.filter((item) => !activeSurvey || item.survey.id === activeSurvey.id),
    [activeSurvey, opsQueue.items]
  );

  async function loadPulse() {
    const token = getAuthToken();

    if (!token) {
      setError("Sign in first to open StepUp Pulse.");
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const [surveyResult, analyticsResult, templateResult, opsResult] = await Promise.all([
        authorizedRequest<PulseSurvey[]>("/api/v1/pulse/surveys", token),
        authorizedRequest<PulseAnalytics>("/api/v1/pulse/analytics", token),
        authorizedRequest<PulseTemplate[]>("/api/v1/pulse/templates", token),
        authorizedRequest<PulseOpsQueue>("/api/v1/pulse/ops-queue", token).catch(() => ({
          counts: { total: 0, critical: 0, high: 0, medium: 0 },
          items: []
        }))
      ]);

      setSurveys(surveyResult);
      setAnalytics(analyticsResult);
      setTemplates(templateResult);
      setOpsQueue(opsResult);
      if (!activeSurveyId && surveyResult[0]?.id) {
        setActiveSurveyId(surveyResult[0].id);
      }
    } catch (requestError) {
      setError(
        requestError instanceof Error ? requestError.message : "Unable to load StepUp Pulse."
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadPulse();
  }, []);

  useEffect(() => {
    const token = getAuthToken();

    if (!token || !activeSurvey?.id) {
      setReport(null);
      return;
    }

    void Promise.all([
      authorizedRequest<PulseSurveyReport>(`/api/v1/pulse/surveys/${activeSurvey.id}/report`, token),
      authorizedRequest<PulseReadiness>(`/api/v1/pulse/surveys/${activeSurvey.id}/readiness`, token).catch(
        () => null
      ),
      authorizedRequest<PulseOpsQueue>(`/api/v1/pulse/ops-queue?surveyId=${activeSurvey.id}`, token).catch(() => ({
        counts: { total: 0, critical: 0, high: 0, medium: 0 },
        items: []
      }))
    ])
      .then(([reportResult, readinessResult, opsResult]) => {
        setReport(reportResult);
        setReadiness(readinessResult);
        setOpsQueue(opsResult);
      })
      .catch(() => {
        setReport(null);
        setReadiness(null);
      });
  }, [activeSurvey?.id]);

  async function handleCreateSurvey(formData: FormData) {
    const token = getAuthToken();

    if (!token) {
      setCreateMessage("Sign in again to create surveys.");
      return;
    }

    const firstQuestion = String(formData.get("question1") ?? "").trim();
    const secondQuestion = String(formData.get("question2") ?? "").trim();
    const thirdQuestion = String(formData.get("question3") ?? "").trim();

    setCreateMessage("Creating pulse survey...");

    try {
      await authorizedRequest("/api/v1/pulse/surveys", token, {
        method: "POST",
        body: JSON.stringify({
          title: String(formData.get("title") ?? "").trim(),
          description: String(formData.get("description") ?? "").trim() || undefined,
          type: String(formData.get("type") ?? "PULSE"),
          isAnonymous: String(formData.get("isAnonymous") ?? "") === "on",
          scheduledFor: String(formData.get("scheduledFor") ?? "").trim() || undefined,
          questions: [
            firstQuestion ? { prompt: firstQuestion, type: String(formData.get("question1Type") ?? "MOOD") } : null,
            secondQuestion ? { prompt: secondQuestion, type: String(formData.get("question2Type") ?? "RATING") } : null,
            thirdQuestion ? { prompt: thirdQuestion, type: String(formData.get("question3Type") ?? "TEXT") } : null
          ].filter(Boolean)
        })
      });

      setCreateMessage("Survey created.");
      await loadPulse();
    } catch (requestError) {
      setCreateMessage(
        requestError instanceof Error ? requestError.message : "Unable to create survey."
      );
    }
  }

  async function handleLaunchTemplate(template: PulseTemplate) {
    const token = getAuthToken();

    if (!token) {
      setCreateMessage("Sign in again to launch survey templates.");
      return;
    }

    setCreateMessage(`Launching ${template.title}...`);

    try {
      await authorizedRequest("/api/v1/pulse/surveys", token, {
        method: "POST",
        body: JSON.stringify({
          title: template.title,
          description: template.description,
          type: template.recommendedType,
          isAnonymous: template.isAnonymous,
          questions: template.questions
        })
      });

      setCreateMessage(`${template.title} launched.`);
      await loadPulse();
    } catch (requestError) {
      setCreateMessage(
        requestError instanceof Error ? requestError.message : "Unable to launch template."
      );
    }
  }

  async function handleSubmitResponse(formData: FormData) {
    const token = getAuthToken();

    if (!token || !activeSurvey) {
      setResponseMessage("Choose a survey first.");
      return;
    }

    setResponseMessage("Submitting response...");

    const answers = activeSurvey.questions.map((question) => {
      const key = `question-${question.id}`;

      if (question.type === "RATING" || question.type === "NPS") {
        return {
          questionId: question.id,
          value: Number(formData.get(key) ?? 0)
        };
      }

      return {
        questionId: question.id,
        value: String(formData.get(key) ?? "")
      };
    });

    try {
      await authorizedRequest(`/api/v1/pulse/surveys/${activeSurvey.id}/responses`, token, {
        method: "POST",
        body: JSON.stringify({ answers })
      });

      setResponseMessage("Response submitted.");
      await loadPulse();
    } catch (requestError) {
      setResponseMessage(
        requestError instanceof Error ? requestError.message : "Unable to submit response."
      );
    }
  }

  async function handleExportPulse(format: "json" | "csv") {
    const token = getAuthToken();

    if (!token) {
      return;
    }

    setCreateMessage(`Exporting pulse ${format.toUpperCase()}...`);

    try {
      const response = await authorizedRequest<PulseExportResponse>(`/api/v1/pulse/export?format=${format}`, token);
      const content = format === "json" ? JSON.stringify(response.data, null, 2) : String(response.data ?? "");
      downloadFile(
        `pulse-export-${new Date(response.generatedAt).toISOString().slice(0, 10)}.${format}`,
        content,
        format === "json" ? "application/json;charset=utf-8" : "text/csv;charset=utf-8"
      );
      setCreateMessage(`Pulse ${format.toUpperCase()} exported.`);
    } catch (requestError) {
      setCreateMessage(requestError instanceof Error ? requestError.message : "Unable to export pulse data.");
    }
  }

  function focusOpsItem(item: PulseOpsQueue["items"][number]) {
    setActiveSurveyId(item.survey.id);

    if (typeof window !== "undefined") {
      window.requestAnimationFrame(() => {
        document.getElementById("pulse-respond")?.scrollIntoView({ behavior: "smooth", block: "start" });
      });
    }
  }

  return (
    <SiteFrame>
      <section className="page-hero compact-hero">
        <div className="page-copy">
          <div className="eyebrow">StepUp Pulse</div>
          <h1>Run pulse checks, eNPS, and engagement loops inside the same workspace.</h1>
          <p>
            Pulse now tracks schedule health, template-driven launches, manager risk, and
            follow-up actions so feedback can move into real people ops workflows.
          </p>
          <div className="hero-actions">
            <Link className="button button-primary" href="/workspace">
              Workspace
            </Link>
            <Link className="button button-secondary" href="/workspace/space">
              Open StepUp Space
            </Link>
          </div>
        </div>
        <div className="page-visual page-image-card">
          <Image src={pulseHero} alt="StepUp Pulse analytics visual" width={960} height={720} />
        </div>
      </section>

      <section className="section workspace-grid">
        <article className="panel auth-card">
          <div className="eyebrow">Analytics</div>
          <h2>Engagement snapshot</h2>
          <div className="workspace-metrics">
            <div>
              <strong>Total surveys</strong>
              <p>{analytics?.totalSurveys ?? 0}</p>
            </div>
            <div>
              <strong>Responses</strong>
              <p>{analytics?.totalResponses ?? 0}</p>
            </div>
            <div>
              <strong>Avg engagement</strong>
              <p>
                {analytics?.averageEngagement !== null && analytics?.averageEngagement !== undefined
                  ? analytics.averageEngagement.toFixed(1)
                  : "N/A"}
              </p>
            </div>
            <div>
              <strong>eNPS estimate</strong>
              <p>
                {analytics?.enpsEstimate !== null && analytics?.enpsEstimate !== undefined
                  ? analytics.enpsEstimate.toFixed(0)
                  : "N/A"}
              </p>
            </div>
          </div>
          <div className="hero-actions">
            <button className="button button-secondary" type="button" onClick={() => void handleExportPulse("json")}>
              Export JSON
            </button>
            <button className="button button-secondary" type="button" onClick={() => void handleExportPulse("csv")}>
              Export CSV
            </button>
          </div>
          <div className="workspace-list">
            <div className="workspace-list-item">
              <div>
                <strong>Scheduled launches</strong>
                <p>Surveys queued in the next {analytics?.responseWindowDays ?? 30} days.</p>
              </div>
              <span>{analytics?.scheduleHealth.scheduled ?? 0}</span>
            </div>
            <div className="workspace-list-item">
              <div>
                <strong>Launching soon</strong>
                <p>Surveys due within the next 7 days.</p>
              </div>
              <span>{analytics?.scheduleHealth.launchingSoon ?? 0}</span>
            </div>
            <div className="workspace-list-item">
              <div>
                <strong>Overdue planning</strong>
                <p>Inactive surveys whose scheduled time has already passed.</p>
              </div>
              <span>{analytics?.scheduleHealth.overdue ?? 0}</span>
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
          {analytics?.managerBenchmarks.length ? (
            <div className="workspace-list">
              {analytics.managerBenchmarks.map((manager) => (
                <div className="workspace-list-item" key={manager.managerId}>
                  <div>
                    <strong>{manager.managerName}</strong>
                    <p>{manager.directReports} scored responses</p>
                    <p>{formatVariance(manager.varianceFromOrg)}</p>
                  </div>
                  <span>
                    {manager.averageScore !== null ? manager.averageScore.toFixed(1) : "N/A"}
                  </span>
                </div>
              ))}
            </div>
          ) : null}
          {topManager ? (
            <div className="stack-item">
              <strong>Manager spotlight</strong>
              <p>
                {topManager.managerName} is currently leading sentiment at{" "}
                {topManager.averageScore !== null ? topManager.averageScore.toFixed(1) : "N/A"}.
              </p>
            </div>
          ) : null}
          {atRiskManagers.length ? (
            <div className="stack-item">
              <strong>Managers needing follow-up</strong>
              <div className="workspace-list">
                {atRiskManagers.map((manager) => (
                  <div className="workspace-list-item" key={manager.managerId}>
                    <div>
                      <strong>{manager.managerName}</strong>
                      <p>{formatVariance(manager.varianceFromOrg)}</p>
                    </div>
                    <span>{manager.directReports} replies</span>
                  </div>
                ))}
              </div>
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
              <p className="muted">No pulse ops items right now.</p>
            )}
          </div>
        </article>

        <article className="panel auth-card">
          <div className="eyebrow">Templates</div>
          <h2>Launch a guided pulse</h2>
          <div className="workspace-list">
            {(templates.length ? templates : analytics?.recommendedTemplates ?? []).map((template) => (
              <div className="workspace-list-item" key={template.key}>
                <div>
                  <strong>{template.title}</strong>
                  <p>{template.description}</p>
                  <p>{template.cadenceLabel}</p>
                </div>
                <button
                  className="button button-secondary"
                  type="button"
                  onClick={() => void handleLaunchTemplate(template)}
                >
                  Launch
                </button>
              </div>
            ))}
          </div>
          <form
            className="auth-form workspace-form"
            action={(formData) => void handleCreateSurvey(formData)}
          >
            <label className="field">
              <span>Survey title</span>
              <input name="title" placeholder="Weekly team pulse" required />
            </label>
            <label className="field">
              <span>Description</span>
              <textarea
                name="description"
                rows={3}
                placeholder="A short weekly check-in for the team."
              />
            </label>
            <label className="field">
              <span>Survey type</span>
              <select name="type" defaultValue="PULSE">
                <option value="PULSE">Pulse</option>
                <option value="ENPS">eNPS</option>
                <option value="ENGAGEMENT">Engagement</option>
                <option value="FEEDBACK_360">360 Feedback</option>
              </select>
            </label>
            <label className="field">
              <span>Question 1 type</span>
              <select name="question1Type" defaultValue="MOOD">
                <option value="MOOD">Mood</option>
                <option value="RATING">Rating</option>
                <option value="NPS">NPS</option>
                <option value="TEXT">Text</option>
              </select>
            </label>
            <label className="field">
              <span>Question 1</span>
              <input name="question1" placeholder="How are you feeling this week?" required />
            </label>
            <label className="field">
              <span>Question 2 type</span>
              <select name="question2Type" defaultValue="RATING">
                <option value="RATING">Rating</option>
                <option value="MOOD">Mood</option>
                <option value="NPS">NPS</option>
                <option value="TEXT">Text</option>
              </select>
            </label>
            <label className="field">
              <span>Question 2</span>
              <input name="question2" placeholder="How manageable was your workload?" />
            </label>
            <label className="field">
              <span>Question 3 type</span>
              <select name="question3Type" defaultValue="TEXT">
                <option value="TEXT">Text</option>
                <option value="RATING">Rating</option>
                <option value="MOOD">Mood</option>
                <option value="NPS">NPS</option>
              </select>
            </label>
            <label className="field">
              <span>Question 3</span>
              <input name="question3" placeholder="What should we improve next week?" />
            </label>
            <label className="field">
              <span>Schedule for</span>
              <input name="scheduledFor" type="datetime-local" />
            </label>
            <label className="checkbox-row">
              <input name="isAnonymous" type="checkbox" />
              <span>Collect responses anonymously</span>
            </label>
            {createMessage ? <p className="muted">{createMessage}</p> : null}
            <button className="button button-secondary" type="submit">
              Launch survey
            </button>
          </form>
        </article>

        <article className="panel auth-card">
          <div className="eyebrow">Survey list</div>
          <h2>Recent surveys</h2>
          <div className="workspace-list">
            {surveys.length ? (
              surveys.map((survey) => (
                <button
                  className={`workspace-list-item workspace-list-button${
                    activeSurvey?.id === survey.id ? " is-active" : ""
                  }`}
                  key={survey.id}
                  type="button"
                  onClick={() => setActiveSurveyId(survey.id)}
                >
                  <div>
                    <strong>{survey.title}</strong>
                    <p>
                      {survey.type} | {survey.questions.length} questions
                    </p>
                    <p>
                      {survey.scheduledFor
                        ? `Scheduled ${new Date(survey.scheduledFor).toLocaleString()}`
                        : survey.isActive
                          ? "Live now"
                          : "Not scheduled"}
                    </p>
                  </div>
                  <span>{survey._count?.responses ?? 0} responses</span>
                </button>
              ))
            ) : (
              <p className="muted">{loading ? "Loading surveys..." : "No surveys yet."}</p>
            )}
          </div>
        </article>

        <article className="panel auth-card workspace-wide" id="pulse-respond">
          <div className="eyebrow">Respond</div>
          <h2>{activeSurvey?.title ?? "Choose a survey"}</h2>
          <p className="muted">
            {activeSurvey?.description ?? "Select a survey to preview and submit a response."}
          </p>
          {report ? (
            <div className="stack-item">
              <strong>Survey report</strong>
              <div className="workspace-metrics">
                <div>
                  <strong>Responses</strong>
                  <p>{report.totals.responses}</p>
                </div>
                <div>
                  <strong>Avg score</strong>
                  <p>{report.totals.averageScore !== null ? report.totals.averageScore.toFixed(1) : "N/A"}</p>
                </div>
                <div>
                  <strong>Text answers</strong>
                  <p>{report.totals.textResponses}</p>
                </div>
                <div>
                  <strong>Recent 7d</strong>
                  <p>{report.totals.recentResponses}</p>
                </div>
              </div>
              {report.responseHighlights.length ? (
                <div className="workspace-list">
                  {report.responseHighlights.map((item) => (
                    <div className="workspace-list-item" key={item.id}>
                      <div>
                        <strong>{new Date(item.createdAt).toLocaleString()}</strong>
                        <p>{item.preview || "No text preview captured."}</p>
                      </div>
                      <span>{item.score !== null ? item.score.toFixed(1) : "N/A"}</span>
                    </div>
                  ))}
                </div>
              ) : null}
            </div>
          ) : null}
          {readiness ? (
            <div className="stack-item">
              <strong>Pulse readiness</strong>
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
                <p className="muted">No critical pulse blockers right now.</p>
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
          {activeSurvey ? (
            <form
              className="auth-form workspace-form"
              action={(formData) => void handleSubmitResponse(formData)}
            >
              {activeSurvey.questions.map((question) => {
                const name = `question-${question.id}`;

                if (question.type === "MOOD") {
                  return (
                    <label className="field" key={question.id}>
                      <span>{question.prompt}</span>
                      <select name={name} defaultValue="happy">
                        <option value="happy">Happy</option>
                        <option value="neutral">Neutral</option>
                        <option value="sad">Sad</option>
                      </select>
                    </label>
                  );
                }

                if (question.type === "RATING" || question.type === "NPS") {
                  return (
                    <label className="field" key={question.id}>
                      <span>{question.prompt}</span>
                      <input name={name} type="number" min={1} max={10} defaultValue={8} />
                    </label>
                  );
                }

                return (
                  <label className="field" key={question.id}>
                    <span>{question.prompt}</span>
                    <textarea name={name} rows={3} placeholder="Share your feedback" />
                  </label>
                );
              })}
              {responseMessage ? <p className="muted">{responseMessage}</p> : null}
              <button className="button button-primary" type="submit">
                Submit response
              </button>
            </form>
          ) : (
            <p className="muted">No survey selected.</p>
          )}
        </article>

        <article className="panel auth-card workspace-wide">
          <div className="eyebrow">Themes</div>
          <h2>Recent survey summaries</h2>
          {analytics?.upcomingSurveys.length ? (
            <div className="workspace-list">
              {analytics.upcomingSurveys.map((survey) => (
                <div className="workspace-list-item" key={survey.id}>
                  <div>
                    <strong>{survey.title}</strong>
                    <p>{survey.type}</p>
                  </div>
                  <span>
                    {survey.scheduledFor
                      ? new Date(survey.scheduledFor).toLocaleString()
                      : "Pending schedule"}
                  </span>
                </div>
              ))}
            </div>
          ) : null}
          <div className="workspace-list">
            {analytics?.surveySummaries.length ? (
              analytics.surveySummaries.map((summary) => (
                <div className="workspace-list-item" key={summary.id}>
                  <div>
                    <strong>{summary.title}</strong>
                    <p>
                      {summary.responseCount} responses | Avg score{" "}
                      {summary.averageScore !== null ? summary.averageScore.toFixed(1) : "N/A"}
                    </p>
                    <p>{summary.scheduleState}</p>
                    {summary.keyThemes.length ? (
                      <p>{summary.keyThemes.join(" | ")}</p>
                    ) : (
                      <p>No open-text themes captured yet.</p>
                    )}
                  </div>
                  <span>{summary.type}</span>
                </div>
              ))
            ) : (
              <p className="muted">{loading ? "Loading analytics..." : "No survey analytics yet."}</p>
            )}
          </div>
          {analytics?.actionRecommendations.length ? (
            <div className="stack-item">
              <strong>Follow-up actions</strong>
              <div className="workspace-list">
                {analytics.actionRecommendations.map((item) => (
                  <div className="workspace-list-item" key={item.managerId}>
                    <div>
                      <strong>{item.managerName}</strong>
                      <p>{item.summary}</p>
                      <p>{item.recommendedOwner}</p>
                      <p>{item.actions.join(" ")}</p>
                    </div>
                    <span>{item.severity}</span>
                  </div>
                ))}
              </div>
              <div className="workspace-inline-actions">
                <Link className="button button-secondary" href="/workspace/survey">
                  Open StepUp Survey
                </Link>
                <Link className="button button-secondary" href="/workspace/hr">
                  Open HR workspace
                </Link>
              </div>
            </div>
          ) : null}
          {activeQuestionInsights.length ? (
            <div className="stack-item">
              <strong>Question insights</strong>
              <div className="workspace-list">
                {(report?.questionInsights.length ? report.questionInsights : activeQuestionInsights).map((question) => (
                  <div className="workspace-list-item" key={question.questionId}>
                    <div>
                      <strong>{question.prompt}</strong>
                      <p>{question.type} | {question.responseCount} responses</p>
                      {"topAnswers" in question
                        ? question.topAnswers.length
                          ? <p>{question.topAnswers.join(" | ")}</p>
                          : null
                        : question.highlights.length
                          ? <p>{question.highlights.join(" | ")}</p>
                          : null}
                    </div>
                    <span>
                      {question.averageScore !== null ? question.averageScore.toFixed(1) : "Text"}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          ) : null}
          {analytics?.textHighlights.length ? (
            <div className="stack-item">
              <strong>Open-text highlights</strong>
              {analytics.textAiSummary ? <p>{analytics.textAiSummary}</p> : null}
              <p>{analytics.textHighlights.join(" | ")}</p>
            </div>
          ) : null}
          {error ? <p className="form-error">{error}</p> : null}
        </article>
      </section>
    </SiteFrame>
  );
}
