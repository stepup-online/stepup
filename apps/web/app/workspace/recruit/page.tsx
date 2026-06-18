"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { SiteFrame } from "../../../components/site-frame";
import { apiBase, authorizedRequest } from "../../../lib/auth/api";
import { getAuthToken } from "../../../lib/auth/storage";

type Candidate = {
  id: string;
  fullName: string;
  stage: string;
  email: string;
  resumeSummary?: string | null;
  parsedResumeSkills?: string[];
  scorecardAverage?: number | null;
  offerStatus?: string | null;
  offerCompensation?: string | null;
  sourceSyncState?: string | null;
  interviewAt?: string | null;
  interviewerName?: string | null;
  interviewMode?: string | null;
  workflow?: {
    hasInterview: boolean;
    hasResumeSignals: boolean;
    hasScorecard: boolean;
    offerStatus: string | null;
    canOffer: boolean;
    canHire: boolean;
    blocker: string | null;
  };
};

type RecruitPayload = {
  items: Array<{
    id: string;
    title: string;
    department: string;
    status: string;
    candidates: Candidate[];
  }>;
  meta: {
    jobs: number;
    candidates: number;
    openJobs: number;
    interviewing: number;
  };
};

type RecruitJobReport = {
  job: {
    id: string;
    title: string;
    department: string;
    status: string;
    location: string | null;
    sourceChannels?: string[];
    sourceSyncState?: string;
    lastSourceSyncAt?: string | null;
    sourceSyncNote?: string | null;
  };
  totals: {
    candidates: number;
    interviewing: number;
    offered: number;
    hired: number;
    rejected: number;
    acceptedOffers?: number;
  };
  stageMix: Record<string, number>;
  latestCandidates: Candidate[];
  upcomingInterviews?: Candidate[];
};

type RecruitHiringQueue = {
  items: Array<
    Candidate & {
      job: {
        id: string;
        title: string;
        department: string;
      };
    }
  >;
  meta: {
    total: number;
    offerReady: number;
    offers: number;
    acceptedOffers?: number;
  };
};

const jobStatuses = ["ALL", "OPEN", "PAUSED", "CLOSED"] as const;
const candidateStages = [
  "ALL",
  "APPLIED",
  "SCREENING",
  "INTERVIEW",
  "OFFER",
  "HIRED",
  "REJECTED",
] as const;

export default function WorkspaceRecruitPage() {
  const [data, setData] = useState<RecruitPayload | null>(null);
  const [report, setReport] = useState<RecruitJobReport | null>(null);
  const [hiringQueue, setHiringQueue] = useState<RecruitHiringQueue | null>(
    null,
  );
  const [message, setMessage] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [stageFilter, setStageFilter] = useState<string>("ALL");
  const [activeJobId, setActiveJobId] = useState("");

  async function load(
    nextQuery = query,
    nextStatus = statusFilter,
    nextStage = stageFilter,
  ) {
    const token = getAuthToken();
    if (!token) return;
    const params = new URLSearchParams();
    if (nextQuery.trim()) params.set("q", nextQuery.trim());
    if (nextStatus !== "ALL") params.set("status", nextStatus);
    if (nextStage !== "ALL") params.set("stage", nextStage);
    const suffix = params.toString() ? `?${params.toString()}` : "";
    const result = await authorizedRequest<RecruitPayload>(
      `/api/v1/recruit/pipeline${suffix}`,
      token,
    );
    const queue = await authorizedRequest<RecruitHiringQueue>(
      "/api/v1/recruit/hiring-queue",
      token,
    );
    setData(result);
    setHiringQueue(queue);
    setActiveJobId((current) => {
      if (current && result.items.some((job) => job.id === current)) {
        return current;
      }
      return result.items[0]?.id ?? "";
    });
  }

  useEffect(() => {
    void load();
  }, []);

  useEffect(() => {
    const token = getAuthToken();
    if (!token || !activeJobId) {
      setReport(null);
      return;
    }

    void authorizedRequest<RecruitJobReport>(
      `/api/v1/recruit/jobs/${activeJobId}/report`,
      token,
    )
      .then(setReport)
      .catch(() => setReport(null));
  }, [activeJobId]);

  async function handleCreateJob(formData: FormData) {
    const token = getAuthToken();
    if (!token) return;
    setMessage("Creating job...");
    try {
      await authorizedRequest("/api/v1/recruit/jobs", token, {
        method: "POST",
        body: JSON.stringify({
          title: String(formData.get("title") ?? "").trim(),
          department: String(formData.get("department") ?? "").trim(),
          location: String(formData.get("location") ?? "").trim() || undefined,
        }),
      });
      setMessage("Job created.");
      await load();
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : "Unable to create job.",
      );
    }
  }

  async function handleCreateCandidate(formData: FormData) {
    const token = getAuthToken();
    if (!token) return;
    setMessage("Adding candidate...");
    try {
      await authorizedRequest("/api/v1/recruit/candidates", token, {
        method: "POST",
        body: JSON.stringify({
          jobId: String(formData.get("jobId") ?? "").trim(),
          fullName: String(formData.get("fullName") ?? "").trim(),
          email: String(formData.get("email") ?? "").trim(),
          phone: String(formData.get("phone") ?? "").trim() || undefined,
          source: String(formData.get("source") ?? "DIRECT"),
          resumeText:
            String(formData.get("resumeText") ?? "").trim() || undefined,
        }),
      });
      setMessage("Candidate added.");
      await load();
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : "Unable to add candidate.",
      );
    }
  }

  async function handleScheduleInterview(candidateId: string) {
    const token = getAuthToken();
    if (!token) return;
    setMessage("Scheduling interview...");
    try {
      const nextInterviewAt = new Date(
        Date.now() + 24 * 60 * 60 * 1000,
      ).toISOString();
      await authorizedRequest(
        `/api/v1/recruit/candidates/${candidateId}/interview`,
        token,
        {
          method: "PUT",
          body: JSON.stringify({
            interviewAt: nextInterviewAt,
            interviewMode: "VIDEO",
            interviewerName: "Hiring Manager",
            interviewNotes: "Auto-scheduled from recruitment workspace.",
          }),
        },
      );
      setMessage("Interview scheduled.");
      await load();
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : "Unable to schedule interview.",
      );
    }
  }

  async function handleAdvanceStage(candidateId: string, stage: string) {
    const token = getAuthToken();
    if (!token) return;
    setMessage("Updating candidate stage...");
    try {
      await authorizedRequest(
        `/api/v1/recruit/candidates/${candidateId}/stage`,
        token,
        {
          method: "PUT",
          body: JSON.stringify({
            stage,
            notes: `Moved to ${stage.toLowerCase()} from workspace.`,
          }),
        },
      );
      setMessage("Candidate stage updated.");
      await load();
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : "Unable to update candidate stage.",
      );
    }
  }

  async function handleParseResume(candidateId: string) {
    const token = getAuthToken();
    if (!token) return;
    setMessage("Parsing resume...");
    try {
      await authorizedRequest(
        `/api/v1/recruit/candidates/${candidateId}/resume`,
        token,
        {
          method: "PUT",
          body: JSON.stringify({}),
        },
      );
      setMessage("Resume parsed.");
      await load();
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : "Unable to parse resume.",
      );
    }
  }

  async function handleScorecard(candidateId: string) {
    const token = getAuthToken();
    if (!token) return;
    setMessage("Saving scorecard...");
    try {
      await authorizedRequest(
        `/api/v1/recruit/candidates/${candidateId}/scorecard`,
        token,
        {
          method: "PUT",
          body: JSON.stringify({
            communication: 4,
            technical: 4,
            ownership: 4,
            culture: 4,
            recommendation: "YES",
            notes: "Captured from workspace quick scorecard.",
          }),
        },
      );
      setMessage("Scorecard saved.");
      await load();
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : "Unable to save scorecard.",
      );
    }
  }

  async function handleOffer(
    candidateId: string,
    status: "DRAFT" | "SENT" | "ACCEPTED" | "DECLINED",
  ) {
    const token = getAuthToken();
    if (!token) return;
    setMessage(`Updating offer to ${status.toLowerCase()}...`);
    try {
      await authorizedRequest(
        `/api/v1/recruit/candidates/${candidateId}/offer`,
        token,
        {
          method: "PUT",
          body: JSON.stringify({
            status,
            compensation: status === "DRAFT" ? "18 LPA" : undefined,
            notes: `Offer ${status.toLowerCase()} from workspace.`,
          }),
        },
      );
      setMessage("Offer updated.");
      await load();
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : "Unable to update offer.",
      );
    }
  }

  async function handleJobStatus(jobId: string, status: string) {
    const token = getAuthToken();
    if (!token) return;
    setMessage("Updating job status...");
    try {
      await authorizedRequest(`/api/v1/recruit/jobs/${jobId}/status`, token, {
        method: "PUT",
        body: JSON.stringify({ status }),
      });
      setMessage("Job status updated.");
      await load();
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : "Unable to update job status.",
      );
    }
  }

  async function handleDeleteCandidate(candidateId: string) {
    const token = getAuthToken();
    if (!token) return;
    setMessage("Deleting candidate...");
    try {
      await authorizedRequest(
        `/api/v1/recruit/candidates/${candidateId}`,
        token,
        {
          method: "DELETE",
        },
      );
      setMessage("Candidate deleted.");
      await load();
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : "Unable to delete candidate.",
      );
    }
  }

  async function handleDuplicateJob(jobId: string) {
    const token = getAuthToken();
    if (!token) return;
    setMessage("Duplicating job...");
    try {
      await authorizedRequest(
        `/api/v1/recruit/jobs/${jobId}/duplicate`,
        token,
        {
          method: "POST",
        },
      );
      setMessage("Job duplicated.");
      await load();
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : "Unable to duplicate job.",
      );
    }
  }

  async function handleDeleteJob(jobId: string) {
    const token = getAuthToken();
    if (!token) return;
    setMessage("Deleting job...");
    try {
      await authorizedRequest(`/api/v1/recruit/jobs/${jobId}`, token, {
        method: "DELETE",
      });
      setMessage("Job deleted.");
      await load();
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : "Unable to delete job.",
      );
    }
  }

  async function handleSourceSync(jobId: string) {
    const token = getAuthToken();
    if (!token) return;
    setMessage("Syncing sourcing channels...");
    try {
      await authorizedRequest(
        `/api/v1/recruit/jobs/${jobId}/source-sync`,
        token,
        {
          method: "PUT",
          body: JSON.stringify({
            channels: ["LINKEDIN", "NAUKRI", "REFERRALS"],
            note: "Workspace sync refresh.",
          }),
        },
      );
      setMessage("Sourcing sync updated.");
      await load();
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : "Unable to sync sourcing channels.",
      );
    }
  }

  async function handleExport(format: "json" | "csv") {
    const token = getAuthToken();
    if (!token) return;
    setMessage(`Preparing ${format.toUpperCase()} export...`);
    try {
      const response = await fetch(
        `${apiBase}/api/v1/recruit/pipeline/export?format=${format}`,
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        },
      );
      if (!response.ok) {
        const payload = (await response.json().catch(() => null)) as {
          message?: string;
        } | null;
        throw new Error(payload?.message ?? "Unable to export pipeline.");
      }
      const blob = await response.blob();
      const objectUrl = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = objectUrl;
      anchor.download = `stepup-recruit.${format}`;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(objectUrl);
      setMessage(`Downloaded stepup-recruit.${format}.`);
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : "Unable to export pipeline.",
      );
    }
  }

  return (
    <SiteFrame>
      <section className="page-hero compact-hero">
        <div className="page-copy">
          <div className="eyebrow">StepUp Recruit</div>
          <h1>Track jobs, candidates, interviews, and offer-ready pipeline.</h1>
          <p>
            This slice now includes quick candidate intake, stage filters, and
            job status control.
          </p>
          <div className="hero-actions">
            <Link className="button button-primary" href="/workspace/hr">
              Open HR Core
            </Link>
            <Link className="button button-secondary" href="/workspace">
              Back to workspace
            </Link>
          </div>
        </div>
      </section>
      <section className="section workspace-grid">
        <article className="panel auth-card">
          <div className="eyebrow">Snapshot</div>
          <h2>Pipeline summary</h2>
          <div className="workspace-metrics">
            <div>
              <strong>Jobs</strong>
              <p>{data?.meta.jobs ?? 0}</p>
            </div>
            <div>
              <strong>Candidates</strong>
              <p>{data?.meta.candidates ?? 0}</p>
            </div>
            <div>
              <strong>Open jobs</strong>
              <p>{data?.meta.openJobs ?? 0}</p>
            </div>
            <div>
              <strong>Interviewing</strong>
              <p>{data?.meta.interviewing ?? 0}</p>
            </div>
          </div>
        </article>
        <article className="panel auth-card">
          <div className="eyebrow">New job</div>
          <h2>Create role</h2>
          <form
            className="auth-form workspace-form"
            action={(fd) => void handleCreateJob(fd)}
          >
            <label className="field">
              <span>Job title</span>
              <input name="title" required />
            </label>
            <label className="field">
              <span>Department</span>
              <input name="department" required />
            </label>
            <label className="field">
              <span>Location</span>
              <input name="location" />
            </label>
            {message ? <p className="muted">{message}</p> : null}
            <button className="button button-secondary" type="submit">
              Create job
            </button>
          </form>
          <div className="eyebrow">New candidate</div>
          <h2>Add candidate</h2>
          <form
            className="auth-form workspace-form"
            action={(fd) => void handleCreateCandidate(fd)}
          >
            <label className="field">
              <span>Job</span>
              <select name="jobId" defaultValue="">
                <option value="" disabled>
                  Select a job
                </option>
                {data?.items.map((job) => (
                  <option key={job.id} value={job.id}>
                    {job.title}
                  </option>
                ))}
              </select>
            </label>
            <label className="field">
              <span>Full name</span>
              <input name="fullName" required />
            </label>
            <label className="field">
              <span>Email</span>
              <input name="email" type="email" required />
            </label>
            <label className="field">
              <span>Phone</span>
              <input name="phone" />
            </label>
            <label className="field">
              <span>Source</span>
              <input name="source" defaultValue="DIRECT" />
            </label>
            <label className="field">
              <span>Resume text</span>
              <textarea
                name="resumeText"
                rows={4}
                placeholder="Paste candidate resume summary or key experience"
              />
            </label>
            <button className="button button-secondary" type="submit">
              Add candidate
            </button>
          </form>
        </article>
        <article className="panel auth-card workspace-wide">
          <div className="eyebrow">Openings</div>
          <h2>Recruiting pipeline</h2>
          <form
            className="auth-form workspace-form"
            action={(fd) => {
              const nextQuery = String(fd.get("q") ?? "").trim();
              const nextStatus = String(fd.get("status") ?? "ALL");
              const nextStage = String(fd.get("stage") ?? "ALL");
              setQuery(nextQuery);
              setStatusFilter(nextStatus);
              setStageFilter(nextStage);
              void load(nextQuery, nextStatus, nextStage);
            }}
          >
            <label className="field">
              <span>Search</span>
              <input
                name="q"
                defaultValue={query}
                placeholder="Job, department, candidate"
              />
            </label>
            <label className="field">
              <span>Job status</span>
              <select
                name="status"
                value={statusFilter}
                onChange={(event) => setStatusFilter(event.target.value)}
              >
                {jobStatuses.map((status) => (
                  <option key={status} value={status}>
                    {status}
                  </option>
                ))}
              </select>
            </label>
            <label className="field">
              <span>Candidate stage</span>
              <select
                name="stage"
                value={stageFilter}
                onChange={(event) => setStageFilter(event.target.value)}
              >
                {candidateStages.map((stage) => (
                  <option key={stage} value={stage}>
                    {stage}
                  </option>
                ))}
              </select>
            </label>
            <button className="button button-secondary" type="submit">
              Apply filters
            </button>
            <button
              className="button button-secondary"
              type="button"
              onClick={() => void handleExport("csv")}
            >
              Export CSV
            </button>
            <button
              className="button button-secondary"
              type="button"
              onClick={() => void handleExport("json")}
            >
              Export JSON
            </button>
          </form>
          {report ? (
            <>
              <div className="workspace-metrics">
                <div>
                  <strong>Active job</strong>
                  <p>{report.job.title}</p>
                </div>
                <div>
                  <strong>Candidates</strong>
                  <p>{report.totals.candidates}</p>
                </div>
                <div>
                  <strong>Interviewing</strong>
                  <p>{report.totals.interviewing}</p>
                </div>
                <div>
                  <strong>Offers</strong>
                  <p>{report.totals.offered}</p>
                </div>
                <div>
                  <strong>Accepted offers</strong>
                  <p>{report.totals.acceptedOffers ?? 0}</p>
                </div>
                <div>
                  <strong>Hired</strong>
                  <p>{report.totals.hired}</p>
                </div>
                <div>
                  <strong>Rejected</strong>
                  <p>{report.totals.rejected}</p>
                </div>
              </div>
              <p className="muted">
                Source sync: {report.job.sourceSyncState ?? "PENDING"}
                {report.job.sourceChannels?.length
                  ? ` | Channels: ${report.job.sourceChannels.join(", ")}`
                  : ""}
              </p>
              <div className="workspace-list">
                {Object.entries(report.stageMix).map(([stage, count]) => (
                  <div className="workspace-list-item" key={stage}>
                    <div>
                      <strong>{stage}</strong>
                      <p>Pipeline stage</p>
                    </div>
                    <span>{count}</span>
                  </div>
                ))}
              </div>
            </>
          ) : null}
          <div className="workspace-list">
            {data?.items.length ? (
              data.items.map((job) => (
                <div className="workspace-list-item" key={job.id}>
                  <div>
                    <strong>{job.title}</strong>
                    <p>
                      {job.department} | {job.candidates.length} candidates
                    </p>
                    <div className="workspace-inline-actions">
                      <button
                        className="button button-secondary"
                        type="button"
                        onClick={() => setActiveJobId(job.id)}
                      >
                        View report
                      </button>
                      <button
                        className="button button-secondary"
                        type="button"
                        onClick={() => void handleDuplicateJob(job.id)}
                      >
                        Duplicate
                      </button>
                      <button
                        className="button button-secondary"
                        type="button"
                        onClick={() => void handleSourceSync(job.id)}
                      >
                        Sync sources
                      </button>
                      <span>{job.status}</span>
                      {job.status !== "OPEN" ? (
                        <button
                          className="button button-secondary"
                          type="button"
                          onClick={() => void handleJobStatus(job.id, "OPEN")}
                        >
                          Open
                        </button>
                      ) : null}
                      {job.status !== "PAUSED" ? (
                        <button
                          className="button button-secondary"
                          type="button"
                          onClick={() => void handleJobStatus(job.id, "PAUSED")}
                        >
                          Pause
                        </button>
                      ) : null}
                      {job.status !== "CLOSED" ? (
                        <button
                          className="button button-secondary"
                          type="button"
                          onClick={() => void handleJobStatus(job.id, "CLOSED")}
                        >
                          Close
                        </button>
                      ) : null}
                      <button
                        className="button button-secondary"
                        type="button"
                        onClick={() => void handleDeleteJob(job.id)}
                      >
                        Delete
                      </button>
                    </div>
                    <div className="workspace-list">
                      {job.candidates.map((candidate) => (
                        <div className="workspace-list-item" key={candidate.id}>
                          <div>
                            <strong>{candidate.fullName}</strong>
                            <p>
                              {candidate.email} | {candidate.stage}
                            </p>
                            <p>
                              {candidate.interviewAt
                                ? `Interview: ${new Date(candidate.interviewAt).toLocaleString()} (${candidate.interviewMode ?? "TBD"}) with ${candidate.interviewerName ?? "TBD"}`
                                : "Interview not scheduled yet."}
                            </p>
                            <p>
                              {candidate.resumeSummary
                                ? `Resume: ${candidate.resumeSummary}`
                                : "Resume not parsed yet."}
                            </p>
                            <p>
                              {candidate.parsedResumeSkills?.length
                                ? `Skills: ${candidate.parsedResumeSkills.join(", ")}`
                                : "No parsed skills yet."}
                              {candidate.scorecardAverage
                                ? ` | Scorecard: ${candidate.scorecardAverage}/5`
                                : " | Scorecard missing"}
                              {candidate.offerStatus
                                ? ` | Offer: ${candidate.offerStatus}`
                                : ""}
                            </p>
                            {candidate.workflow?.blocker ? (
                              <p>{candidate.workflow.blocker}</p>
                            ) : null}
                          </div>
                          <div className="workspace-inline-actions">
                            <button
                              className="button button-secondary"
                              type="button"
                              onClick={() =>
                                void handleAdvanceStage(
                                  candidate.id,
                                  "SCREENING",
                                )
                              }
                            >
                              Screening
                            </button>
                            <button
                              className="button button-secondary"
                              type="button"
                              onClick={() =>
                                void handleParseResume(candidate.id)
                              }
                            >
                              Parse resume
                            </button>
                            <button
                              className="button button-secondary"
                              type="button"
                              onClick={() =>
                                void handleScheduleInterview(candidate.id)
                              }
                            >
                              Schedule
                            </button>
                            <button
                              className="button button-secondary"
                              type="button"
                              onClick={() => void handleScorecard(candidate.id)}
                            >
                              Scorecard
                            </button>
                            <button
                              className="button button-secondary"
                              type="button"
                              title={
                                !candidate.workflow?.canOffer &&
                                candidate.stage !== "OFFER"
                                  ? "Candidate has not met offer requirements"
                                  : undefined
                              }
                              disabled={
                                !candidate.workflow?.canOffer &&
                                candidate.stage !== "OFFER"
                              }
                              onClick={() =>
                                void handleAdvanceStage(candidate.id, "OFFER")
                              }
                            >
                              Offer
                            </button>
                            <button
                              className="button button-secondary"
                              type="button"
                              title={
                                candidate.stage !== "OFFER"
                                  ? "Candidate must be in offer stage"
                                  : undefined
                              }
                              disabled={candidate.stage !== "OFFER"}
                              onClick={() =>
                                void handleOffer(
                                  candidate.id,
                                  candidate.offerStatus === "SENT"
                                    ? "ACCEPTED"
                                    : "SENT",
                                )
                              }
                            >
                              {candidate.offerStatus === "SENT"
                                ? "Accept offer"
                                : "Send offer"}
                            </button>
                            <button
                              className="button button-secondary"
                              type="button"
                              title={
                                !candidate.workflow?.canHire
                                  ? "Candidate has not met hiring requirements"
                                  : undefined
                              }
                              disabled={!candidate.workflow?.canHire}
                              onClick={() =>
                                void handleAdvanceStage(candidate.id, "HIRED")
                              }
                            >
                              Hire
                            </button>
                            <button
                              className="button button-secondary"
                              type="button"
                              onClick={() =>
                                void handleDeleteCandidate(candidate.id)
                              }
                            >
                              Delete
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                  <span>{job.status}</span>
                </div>
              ))
            ) : (
              <p className="muted">No jobs yet.</p>
            )}
          </div>
        </article>
        <article className="panel auth-card workspace-wide">
          <div className="eyebrow">Hiring queue</div>
          <h2>Offer-ready and active interview decisions</h2>
          <div className="workspace-metrics">
            <div>
              <strong>Queue total</strong>
              <p>{hiringQueue?.meta.total ?? 0}</p>
            </div>
            <div>
              <strong>Offer-ready</strong>
              <p>{hiringQueue?.meta.offerReady ?? 0}</p>
            </div>
            <div>
              <strong>Offers out</strong>
              <p>{hiringQueue?.meta.offers ?? 0}</p>
            </div>
            <div>
              <strong>Accepted offers</strong>
              <p>{hiringQueue?.meta.acceptedOffers ?? 0}</p>
            </div>
          </div>
          <div className="workspace-list">
            {hiringQueue?.items.length ? (
              hiringQueue.items.map((candidate) => (
                <div className="workspace-list-item" key={candidate.id}>
                  <div>
                    <strong>{candidate.fullName}</strong>
                    <p>
                      {candidate.job.title} | {candidate.job.department} |{" "}
                      {candidate.stage}
                    </p>
                    <p>
                      {candidate.interviewAt
                        ? `Interview ${new Date(candidate.interviewAt).toLocaleString()}`
                        : "Interview missing"}
                    </p>
                    <p>
                      {candidate.offerStatus
                        ? `Offer ${candidate.offerStatus}`
                        : "Offer not sent yet."}
                    </p>
                    {candidate.workflow?.blocker ? (
                      <p>{candidate.workflow.blocker}</p>
                    ) : null}
                  </div>
                  <div className="workspace-inline-actions">
                    <button
                      className="button button-secondary"
                      type="button"
                      title={
                        !candidate.workflow?.canOffer &&
                        candidate.stage !== "OFFER"
                          ? "Candidate has not met offer requirements"
                          : undefined
                      }
                      disabled={
                        !candidate.workflow?.canOffer &&
                        candidate.stage !== "OFFER"
                      }
                      onClick={() =>
                        void handleAdvanceStage(candidate.id, "OFFER")
                      }
                    >
                      Move to offer
                    </button>
                    <button
                      className="button button-secondary"
                      type="button"
                      title={
                        candidate.stage !== "OFFER"
                          ? "Candidate must be in offer stage"
                          : undefined
                      }
                      disabled={candidate.stage !== "OFFER"}
                      onClick={() =>
                        void handleOffer(
                          candidate.id,
                          candidate.offerStatus === "SENT"
                            ? "ACCEPTED"
                            : "SENT",
                        )
                      }
                    >
                      {candidate.offerStatus === "SENT"
                        ? "Accept offer"
                        : "Send offer"}
                    </button>
                    <button
                      className="button button-secondary"
                      type="button"
                      title={
                        !candidate.workflow?.canHire
                          ? "Candidate has not met hiring requirements"
                          : undefined
                      }
                      disabled={!candidate.workflow?.canHire}
                      onClick={() =>
                        void handleAdvanceStage(candidate.id, "HIRED")
                      }
                    >
                      Mark hired
                    </button>
                  </div>
                </div>
              ))
            ) : (
              <p className="muted">
                No candidates are currently waiting on offer or hire decisions.
              </p>
            )}
          </div>
        </article>
      </section>
    </SiteFrame>
  );
}
