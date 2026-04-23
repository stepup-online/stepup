"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { SiteFrame } from "../../../components/site-frame";
import { apiBase, authorizedRequest } from "../../../lib/auth/api";
import { getAuthToken } from "../../../lib/auth/storage";

type ReviewWorkflow = {
  hasNarrative: boolean;
  hasGoals: boolean;
  hasGoalOutcomes: boolean;
  hasRubric: boolean;
  compensationRecommended: boolean;
  isReadyForCalibration: boolean;
  isLinkedToPayroll: boolean;
  canComplete: boolean;
  blocker: string | null;
};

type Review = {
  id: string;
  employeeName: string;
  reviewerName: string;
  rating: number;
  status: string;
  strengths?: string | null;
  improvements?: string | null;
  goals?: string[];
  goalOutcomes?: string[];
  goalCompletionPct?: number | null;
  rubric?: {
    execution: number;
    collaboration: number;
    ownership: number;
    growth: number;
  } | null;
  rubricAverage?: number | null;
  compensationChangePct?: number | null;
  compensationAction?: string | null;
  compensationNote?: string | null;
  compensationEffectiveMonth?: string | null;
  payrollSyncStatus?: string | null;
  recommendedBand?: string | null;
  calibrationNote?: string | null;
  calibrationStatus?: string | null;
  workflow?: ReviewWorkflow;
};

type Cycle = {
  id: string;
  name: string;
  reviewPeriod: string;
  status: string;
  reviews: Review[];
};

type AppraisalsPayload = {
  items: Cycle[];
  meta: {
    cycles: number;
    reviews: number;
    completedReviews: number;
    readyForCalibration: number;
    payrollLinkedRecommendations: number;
  };
};

type CycleReport = {
  cycle: {
    id: string;
    name: string;
    reviewPeriod: string;
    status: string;
  };
  totals: {
    reviews: number;
    pendingReviews: number;
    inReview: number;
    completedReviews: number;
    averageRating: number;
    averageRubric: number;
    completionRate: number;
    averageGoalCompletionPct: number;
    compensationRecommendations: number;
    recommendedChangePct: number;
    payrollLinkedRecommendations: number;
    readyForPayrollSync: number;
    calibratedReviews: number;
    readyForCalibration: number;
  };
  ratingMix: Record<string, number>;
  bandMix: Record<string, number>;
  rubricAverages: Record<string, number>;
  calibrationMix: Record<string, number>;
  payrollSyncMix: Record<string, number>;
  reviews: Review[];
};

type CalibrationQueue = {
  items: Array<
    Review & {
      cycle: {
        id: string;
        name: string;
        reviewPeriod: string;
      };
    }
  >;
  meta: {
    total: number;
    pending: number;
    readyToComplete: number;
    readyForCalibration: number;
    withCompRecommendation: number;
    readyForPayrollSync: number;
  };
};

const cycleStatuses = ["ALL", "DRAFT", "ACTIVE", "COMPLETED"] as const;

function parseList(value: FormDataEntryValue | null) {
  return String(value ?? "")
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
}

function parseOptionalNumber(value: FormDataEntryValue | null) {
  const normalized = String(value ?? "").trim();
  if (!normalized) {
    return undefined;
  }
  const parsed = Number(normalized);
  return Number.isFinite(parsed) ? parsed : undefined;
}

function metricEntries(mix: Record<string, number>) {
  return Object.entries(mix).sort(([left], [right]) => left.localeCompare(right));
}

export default function WorkspaceAppraisalsPage() {
  const [data, setData] = useState<AppraisalsPayload | null>(null);
  const [report, setReport] = useState<CycleReport | null>(null);
  const [calibrationQueue, setCalibrationQueue] = useState<CalibrationQueue | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [activeCycleId, setActiveCycleId] = useState("");

  const activeCycle = data?.items.find((cycle) => cycle.id === activeCycleId) ?? data?.items[0] ?? null;

  async function load(nextStatus = statusFilter) {
    const token = getAuthToken();
    if (!token) return;
    const suffix = nextStatus !== "ALL" ? `?status=${encodeURIComponent(nextStatus)}` : "";
    const result = await authorizedRequest<AppraisalsPayload>(`/api/v1/appraisals${suffix}`, token);
    setData(result);
    setCalibrationQueue(await authorizedRequest<CalibrationQueue>("/api/v1/appraisals/calibration-queue", token));
    setActiveCycleId((current) =>
      current && result.items.some((cycle) => cycle.id === current) ? current : result.items[0]?.id ?? ""
    );
  }

  useEffect(() => {
    void load();
  }, []);

  useEffect(() => {
    const token = getAuthToken();
    if (!token || !activeCycle) {
      setReport(null);
      return;
    }

    void authorizedRequest<CycleReport>(`/api/v1/appraisals/cycles/${activeCycle.id}/report`, token)
      .then(setReport)
      .catch(() => setReport(null));
  }, [activeCycle?.id]);

  async function handleCreateCycle(formData: FormData) {
    const token = getAuthToken();
    if (!token) return;
    setMessage("Creating appraisal cycle...");
    try {
      await authorizedRequest("/api/v1/appraisals/cycles", token, {
        method: "POST",
        body: JSON.stringify({
          name: String(formData.get("name") ?? "").trim(),
          reviewPeriod: String(formData.get("reviewPeriod") ?? "").trim()
        })
      });
      setMessage("Appraisal cycle created.");
      await load();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Unable to create appraisal cycle.");
    }
  }

  async function handleCreateReview(formData: FormData) {
    const token = getAuthToken();
    if (!token) return;
    setMessage("Creating review...");
    try {
      await authorizedRequest("/api/v1/appraisals/reviews", token, {
        method: "POST",
        body: JSON.stringify({
          cycleId: String(formData.get("cycleId") ?? "").trim(),
          employeeName: String(formData.get("employeeName") ?? "").trim(),
          reviewerName: String(formData.get("reviewerName") ?? "").trim(),
          rating: Number(formData.get("rating") ?? 3),
          goals: parseList(formData.get("goals")),
          rubric: {
            execution: Number(formData.get("rubricExecution") ?? 3),
            collaboration: Number(formData.get("rubricCollaboration") ?? 3),
            ownership: Number(formData.get("rubricOwnership") ?? 3),
            growth: Number(formData.get("rubricGrowth") ?? 3)
          }
        })
      });
      setMessage("Review created.");
      await load();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Unable to create review.");
    }
  }

  async function handleReviewStatus(reviewId: string, status: string) {
    const token = getAuthToken();
    if (!token) return;
    setMessage("Updating review...");
    try {
      await authorizedRequest(`/api/v1/appraisals/reviews/${reviewId}`, token, {
        method: "PUT",
        body: JSON.stringify({ status })
      });
      setMessage("Review updated.");
      await load();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Unable to update review.");
    }
  }

  async function handleReviewUpdate(reviewId: string, formData: FormData) {
    const token = getAuthToken();
    if (!token) return;
    setMessage("Saving review...");
    try {
      await authorizedRequest(`/api/v1/appraisals/reviews/${reviewId}`, token, {
        method: "PUT",
        body: JSON.stringify({
          status: String(formData.get("status") ?? "IN_REVIEW"),
          rating: Number(formData.get("rating") ?? 3),
          strengths: String(formData.get("strengths") ?? "").trim() || undefined,
          improvements: String(formData.get("improvements") ?? "").trim() || undefined,
          goals: parseList(formData.get("goals")),
          goalOutcomes: parseList(formData.get("goalOutcomes")),
          goalCompletionPct: parseOptionalNumber(formData.get("goalCompletionPct")),
          rubric: {
            execution: Number(formData.get("rubricExecution") ?? 3),
            collaboration: Number(formData.get("rubricCollaboration") ?? 3),
            ownership: Number(formData.get("rubricOwnership") ?? 3),
            growth: Number(formData.get("rubricGrowth") ?? 3)
          },
          compensationChangePct: parseOptionalNumber(formData.get("compensationChangePct")),
          compensationAction: String(formData.get("compensationAction") ?? "").trim() || undefined,
          compensationNote: String(formData.get("compensationNote") ?? "").trim() || undefined,
          compensationEffectiveMonth:
            String(formData.get("compensationEffectiveMonth") ?? "").trim() || undefined,
          payrollSyncStatus: String(formData.get("payrollSyncStatus") ?? "").trim() || undefined,
          recommendedBand: String(formData.get("recommendedBand") ?? "").trim() || undefined,
          calibrationNote: String(formData.get("calibrationNote") ?? "").trim() || undefined,
          calibrationStatus: String(formData.get("calibrationStatus") ?? "").trim() || undefined
        })
      });
      setMessage("Review saved.");
      await load();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Unable to save review.");
    }
  }

  async function handleCycleStatus(cycleId: string, status: string) {
    const token = getAuthToken();
    if (!token) return;
    setMessage("Updating cycle...");
    try {
      await authorizedRequest(`/api/v1/appraisals/cycles/${cycleId}/status`, token, {
        method: "PUT",
        body: JSON.stringify({ status })
      });
      setMessage("Cycle updated.");
      await load();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Unable to update cycle.");
    }
  }

  async function handleUpdateCycle(formData: FormData) {
    const token = getAuthToken();
    if (!token || !activeCycle) return;
    setMessage("Saving cycle details...");
    try {
      await authorizedRequest(`/api/v1/appraisals/cycles/${activeCycle.id}`, token, {
        method: "PUT",
        body: JSON.stringify({
          name: String(formData.get("name") ?? activeCycle.name).trim(),
          reviewPeriod: String(formData.get("reviewPeriod") ?? activeCycle.reviewPeriod).trim()
        })
      });
      setMessage("Cycle details updated.");
      await load();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Unable to update cycle.");
    }
  }

  async function handleDuplicateCycle(cycleId: string) {
    const token = getAuthToken();
    if (!token) return;
    setMessage("Duplicating cycle...");
    try {
      await authorizedRequest(`/api/v1/appraisals/cycles/${cycleId}/duplicate`, token, { method: "POST" });
      setMessage("Cycle duplicated.");
      await load();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Unable to duplicate cycle.");
    }
  }

  async function handleDeleteCycle(cycleId: string) {
    const token = getAuthToken();
    if (!token) return;
    setMessage("Deleting cycle...");
    try {
      await authorizedRequest(`/api/v1/appraisals/cycles/${cycleId}`, token, { method: "DELETE" });
      setMessage("Cycle deleted.");
      await load();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Unable to delete cycle.");
    }
  }

  async function handleDeleteReview(reviewId: string) {
    const token = getAuthToken();
    if (!token) return;
    setMessage("Deleting review...");
    try {
      await authorizedRequest(`/api/v1/appraisals/reviews/${reviewId}`, token, { method: "DELETE" });
      setMessage("Review deleted.");
      await load();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Unable to delete review.");
    }
  }

  async function handleExportCycle(format: "json" | "txt" | "csv") {
    const token = getAuthToken();
    if (!token || !activeCycle) return;
    setMessage(`Exporting ${format.toUpperCase()}...`);
    try {
      const response = await fetch(`${apiBase}/api/v1/appraisals/cycles/${activeCycle.id}/export?format=${format}`, {
        headers: {
          Authorization: `Bearer ${token}`
        }
      });
      if (!response.ok) {
        const body = await response.json().catch(() => ({}));
        throw new Error(body.message ?? "Unable to export cycle.");
      }
      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = `appraisal-cycle.${format}`;
      anchor.click();
      URL.revokeObjectURL(url);
      setMessage(`Exported ${format.toUpperCase()}.`);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Unable to export cycle.");
    }
  }

  return (
    <SiteFrame>
      <section className="page-hero compact-hero">
        <div className="page-copy">
          <div className="eyebrow">StepUp Appraisals</div>
          <h1>Run reviews with goals, rubric scoring, calibration posture, and compensation linkage.</h1>
          <p>This workspace now keeps appraisal analytics, calibration readiness, and payroll-linkage posture in one operator loop.</p>
          <div className="hero-actions">
            <Link className="button button-primary" href="/workspace/hr">Open HR</Link>
            <Link className="button button-secondary" href="/workspace">Back to workspace</Link>
          </div>
        </div>
      </section>

      <section className="section workspace-grid">
        <article className="panel auth-card">
          <div className="eyebrow">Summary</div>
          <h2>Review cycles</h2>
          <div className="workspace-metrics">
            <div><strong>Cycles</strong><p>{data?.meta.cycles ?? 0}</p></div>
            <div><strong>Reviews</strong><p>{data?.meta.reviews ?? 0}</p></div>
            <div><strong>Completed</strong><p>{data?.meta.completedReviews ?? 0}</p></div>
            <div><strong>Ready for calibration</strong><p>{data?.meta.readyForCalibration ?? 0}</p></div>
            <div><strong>Payroll linked</strong><p>{data?.meta.payrollLinkedRecommendations ?? 0}</p></div>
          </div>
        </article>

        <article className="panel auth-card">
          <div className="eyebrow">New cycle</div>
          <h2>Create cycle</h2>
          <form className="auth-form workspace-form" action={(fd) => void handleCreateCycle(fd)}>
            <label className="field"><span>Name</span><input name="name" required /></label>
            <label className="field"><span>Review period</span><input name="reviewPeriod" placeholder="2026 H1" required /></label>
            {message ? <p className="muted">{message}</p> : null}
            <button className="button button-secondary" type="submit">Create cycle</button>
          </form>

          <div className="eyebrow">New review</div>
          <h2>Create review</h2>
          <form className="auth-form workspace-form" action={(fd) => void handleCreateReview(fd)}>
            <label className="field">
              <span>Cycle</span>
              <select name="cycleId" defaultValue="">
                <option value="" disabled>Select a cycle</option>
                {data?.items.map((cycle) => <option key={cycle.id} value={cycle.id}>{cycle.name}</option>)}
              </select>
            </label>
            <label className="field"><span>Employee</span><input name="employeeName" required /></label>
            <label className="field"><span>Reviewer</span><input name="reviewerName" required /></label>
            <label className="field"><span>Rating</span><input name="rating" type="number" min="1" max="5" defaultValue={3} /></label>
            <label className="field"><span>Goals</span><input name="goals" placeholder="Quota, mentoring, delivery" /></label>
            <label className="field"><span>Execution</span><input name="rubricExecution" type="number" min="1" max="5" defaultValue={3} /></label>
            <label className="field"><span>Collaboration</span><input name="rubricCollaboration" type="number" min="1" max="5" defaultValue={3} /></label>
            <label className="field"><span>Ownership</span><input name="rubricOwnership" type="number" min="1" max="5" defaultValue={3} /></label>
            <label className="field"><span>Growth</span><input name="rubricGrowth" type="number" min="1" max="5" defaultValue={3} /></label>
            <button className="button button-secondary" type="submit">Create review</button>
          </form>
        </article>

        <article className="panel auth-card">
          <div className="eyebrow">Reports</div>
          <h2>{activeCycle ? activeCycle.name : "Select a cycle"}</h2>
          {activeCycle ? (
            <form className="auth-form workspace-form" action={(fd) => void handleUpdateCycle(fd)}>
              <label className="field"><span>Cycle name</span><input name="name" defaultValue={activeCycle.name} required /></label>
              <label className="field"><span>Review period</span><input name="reviewPeriod" defaultValue={activeCycle.reviewPeriod} required /></label>
              <button className="button button-secondary" type="submit">Save details</button>
            </form>
          ) : null}
          {report ? (
            <>
              <div className="workspace-metrics">
                <div><strong>Reviews</strong><p>{report.totals.reviews}</p></div>
                <div><strong>Completed</strong><p>{report.totals.completedReviews}</p></div>
                <div><strong>Avg rating</strong><p>{report.totals.averageRating}</p></div>
                <div><strong>Avg rubric</strong><p>{report.totals.averageRubric}</p></div>
                <div><strong>Goal completion</strong><p>{report.totals.averageGoalCompletionPct}%</p></div>
                <div><strong>Comp recommendations</strong><p>{report.totals.compensationRecommendations}</p></div>
                <div><strong>Ready for payroll sync</strong><p>{report.totals.readyForPayrollSync}</p></div>
                <div><strong>Calibrated</strong><p>{report.totals.calibratedReviews}</p></div>
              </div>
              <div className="workspace-list">
                {metricEntries(report.rubricAverages).map(([label, value]) => (
                  <div className="workspace-list-item" key={label}>
                    <div>
                      <strong>{label}</strong>
                      <p>Average rubric score</p>
                    </div>
                    <span>{value}</span>
                  </div>
                ))}
                {metricEntries(report.calibrationMix).map(([label, value]) => (
                  <div className="workspace-list-item" key={`cal-${label}`}>
                    <div>
                      <strong>{label}</strong>
                      <p>Calibration mix</p>
                    </div>
                    <span>{value}</span>
                  </div>
                ))}
                {metricEntries(report.payrollSyncMix).map(([label, value]) => (
                  <div className="workspace-list-item" key={`pay-${label}`}>
                    <div>
                      <strong>{label}</strong>
                      <p>Payroll sync mix</p>
                    </div>
                    <span>{value}</span>
                  </div>
                ))}
              </div>
            </>
          ) : (
            <p className="muted">Select a cycle to load its report.</p>
          )}
          <div className="hero-actions">
            <button className="button button-secondary" type="button" onClick={() => void handleExportCycle("json")}>Export JSON</button>
            <button className="button button-secondary" type="button" onClick={() => void handleExportCycle("csv")}>Export CSV</button>
            <button className="button button-secondary" type="button" onClick={() => void handleExportCycle("txt")}>Export TXT</button>
            {activeCycle ? (
              <>
                <button className="button button-secondary" type="button" onClick={() => void handleCycleStatus(activeCycle.id, activeCycle.status === "COMPLETED" ? "ACTIVE" : "COMPLETED")}>
                  {activeCycle.status === "COMPLETED" ? "Reopen" : "Complete"}
                </button>
                <button className="button button-secondary" type="button" onClick={() => void handleDuplicateCycle(activeCycle.id)}>Duplicate</button>
                <button className="button button-secondary" type="button" onClick={() => void handleDeleteCycle(activeCycle.id)}>Delete</button>
              </>
            ) : null}
          </div>
          {report ? (
            <div className="workspace-list">
              {report.reviews.map((review) => (
                <div className="workspace-list-item" key={review.id}>
                  <div>
                    <strong>{review.employeeName}</strong>
                    <p>{review.reviewerName} | Rating {review.rating} | {review.status}</p>
                    <p>Goals: {(review.goals ?? []).join(", ") || "Not set"}</p>
                    <p>Outcomes: {(review.goalOutcomes ?? []).join(", ") || "Not set"}</p>
                    <p>Rubric avg: {review.rubricAverage ?? 0} | Calibration: {review.calibrationStatus ?? "PENDING"} | Payroll: {review.payrollSyncStatus ?? "NOT_REQUIRED"}</p>
                    {review.workflow?.blocker ? <p>{review.workflow.blocker}</p> : null}
                  </div>
                  <div className="workspace-stack">
                    <form className="auth-form workspace-form" action={(fd) => void handleReviewUpdate(review.id, fd)}>
                      <label className="field">
                        <span>Status</span>
                        <select name="status" defaultValue={review.status}>
                          <option value="PENDING">Pending</option>
                          <option value="IN_REVIEW">In review</option>
                          <option value="COMPLETED">Completed</option>
                        </select>
                      </label>
                      <label className="field"><span>Rating</span><input name="rating" type="number" min="1" max="5" defaultValue={review.rating} /></label>
                      <label className="field"><span>Strengths</span><textarea name="strengths" defaultValue={review.strengths ?? ""} rows={2} /></label>
                      <label className="field"><span>Improvements</span><textarea name="improvements" defaultValue={review.improvements ?? ""} rows={2} /></label>
                      <label className="field"><span>Goals</span><input name="goals" defaultValue={(review.goals ?? []).join(", ")} /></label>
                      <label className="field"><span>Goal outcomes</span><input name="goalOutcomes" defaultValue={(review.goalOutcomes ?? []).join(", ")} /></label>
                      <label className="field"><span>Goal completion %</span><input name="goalCompletionPct" type="number" min="0" max="100" defaultValue={review.goalCompletionPct ?? ""} /></label>
                      <label className="field"><span>Execution</span><input name="rubricExecution" type="number" min="1" max="5" defaultValue={review.rubric?.execution ?? 3} /></label>
                      <label className="field"><span>Collaboration</span><input name="rubricCollaboration" type="number" min="1" max="5" defaultValue={review.rubric?.collaboration ?? 3} /></label>
                      <label className="field"><span>Ownership</span><input name="rubricOwnership" type="number" min="1" max="5" defaultValue={review.rubric?.ownership ?? 3} /></label>
                      <label className="field"><span>Growth</span><input name="rubricGrowth" type="number" min="1" max="5" defaultValue={review.rubric?.growth ?? 3} /></label>
                      <label className="field">
                        <span>Comp action</span>
                        <select name="compensationAction" defaultValue={review.compensationAction ?? ""}>
                          <option value="">None</option>
                          <option value="HOLD">Hold</option>
                          <option value="RAISE">Raise</option>
                          <option value="BONUS">Bonus</option>
                          <option value="PROMOTION">Promotion</option>
                        </select>
                      </label>
                      <label className="field"><span>Comp change %</span><input name="compensationChangePct" type="number" min="-100" max="100" defaultValue={review.compensationChangePct ?? ""} /></label>
                      <label className="field"><span>Effective month</span><input name="compensationEffectiveMonth" defaultValue={review.compensationEffectiveMonth ?? ""} placeholder="2026-07" /></label>
                      <label className="field">
                        <span>Payroll sync</span>
                        <select name="payrollSyncStatus" defaultValue={review.payrollSyncStatus ?? "NOT_REQUIRED"}>
                          <option value="NOT_REQUIRED">Not required</option>
                          <option value="READY">Ready</option>
                          <option value="SYNCED">Synced</option>
                        </select>
                      </label>
                      <label className="field"><span>Recommended band</span><input name="recommendedBand" defaultValue={review.recommendedBand ?? ""} /></label>
                      <label className="field">
                        <span>Calibration status</span>
                        <select name="calibrationStatus" defaultValue={review.calibrationStatus ?? "PENDING"}>
                          <option value="PENDING">Pending</option>
                          <option value="READY">Ready</option>
                          <option value="CALIBRATED">Calibrated</option>
                        </select>
                      </label>
                      <label className="field"><span>Comp note</span><textarea name="compensationNote" defaultValue={review.compensationNote ?? ""} rows={2} /></label>
                      <label className="field"><span>Calibration note</span><textarea name="calibrationNote" defaultValue={review.calibrationNote ?? ""} rows={2} /></label>
                      <button className="button button-secondary" type="submit">Save review</button>
                    </form>
                    <div className="workspace-inline-actions">
                      <button className="button button-secondary" type="button" onClick={() => void handleReviewStatus(review.id, "PENDING")}>Pending</button>
                      <button className="button button-secondary" type="button" onClick={() => void handleReviewStatus(review.id, "IN_REVIEW")}>Start</button>
                      <button className="button button-secondary" type="button" disabled={!review.workflow?.canComplete} onClick={() => void handleReviewStatus(review.id, "COMPLETED")}>Complete</button>
                      <button className="button button-secondary" type="button" onClick={() => void handleDeleteReview(review.id)}>Delete</button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ) : null}
        </article>

        <article className="panel auth-card workspace-wide">
          <div className="eyebrow">Calibration</div>
          <h2>Manager review queue</h2>
          <div className="workspace-metrics">
            <div><strong>Total queued</strong><p>{calibrationQueue?.meta.total ?? 0}</p></div>
            <div><strong>Pending</strong><p>{calibrationQueue?.meta.pending ?? 0}</p></div>
            <div><strong>Ready to complete</strong><p>{calibrationQueue?.meta.readyToComplete ?? 0}</p></div>
            <div><strong>Ready for calibration</strong><p>{calibrationQueue?.meta.readyForCalibration ?? 0}</p></div>
            <div><strong>Comp recommendations</strong><p>{calibrationQueue?.meta.withCompRecommendation ?? 0}</p></div>
            <div><strong>Ready for payroll sync</strong><p>{calibrationQueue?.meta.readyForPayrollSync ?? 0}</p></div>
          </div>
          <div className="workspace-list">
            {calibrationQueue?.items.length ? calibrationQueue.items.map((review) => (
              <div className="workspace-list-item" key={review.id}>
                <div>
                  <strong>{review.employeeName}</strong>
                  <p>{review.cycle.name} | {review.reviewerName} | {review.status}</p>
                  <p>Calibration: {review.calibrationStatus ?? "PENDING"} | Payroll: {review.payrollSyncStatus ?? "NOT_REQUIRED"}</p>
                  {review.workflow?.blocker ? <p>{review.workflow.blocker}</p> : null}
                </div>
                <div className="workspace-inline-actions">
                  <button className="button button-secondary" type="button" onClick={() => void handleReviewStatus(review.id, "IN_REVIEW")}>Start</button>
                  <button className="button button-secondary" type="button" disabled={!review.workflow?.canComplete} onClick={() => void handleReviewStatus(review.id, "COMPLETED")}>Complete</button>
                </div>
              </div>
            )) : <p className="muted">No reviews are currently waiting for calibration.</p>}
          </div>
        </article>

        <article className="panel auth-card workspace-wide">
          <div className="eyebrow">Cycles</div>
          <h2>Appraisal cycles</h2>
          <form className="auth-form workspace-form" action={(fd) => { const nextStatus = String(fd.get("status") ?? "ALL"); setStatusFilter(nextStatus); void load(nextStatus); }}>
            <label className="field">
              <span>Status</span>
              <select name="status" value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}>
                {cycleStatuses.map((status) => <option key={status} value={status}>{status}</option>)}
              </select>
            </label>
            <button className="button button-secondary" type="submit">Apply filter</button>
          </form>
          <div className="workspace-list">
            {data?.items.length ? data.items.map((item) => (
              <button
                key={item.id}
                type="button"
                className={`workspace-list-item workspace-list-button${activeCycle?.id === item.id ? " is-active" : ""}`}
                onClick={() => setActiveCycleId(item.id)}
              >
                <div>
                  <strong>{item.name}</strong>
                  <p>{item.reviewPeriod} | {item.reviews.length} reviews</p>
                </div>
                <span>{item.status}</span>
              </button>
            )) : <p className="muted">No appraisal cycles yet.</p>}
          </div>
        </article>
      </section>
    </SiteFrame>
  );
}
