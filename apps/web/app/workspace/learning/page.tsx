"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { SiteFrame } from "../../../components/site-frame";
import { apiBase, authorizedRequest } from "../../../lib/auth/api";
import { getAuthToken } from "../../../lib/auth/storage";

type Enrollment = any;
type Course = any;
type LearningFollowUpQueue = any;
type LearningPayload = any;
type CourseReport = any;

const courseStatuses = ["ALL", "ACTIVE", "ARCHIVED"] as const;
const courseLevels = ["ALL", "BEGINNER", "INTERMEDIATE", "ADVANCED"] as const;

export default function WorkspaceLearningPage() {
  const [data, setData] = useState<LearningPayload | null>(null);
  const [report, setReport] = useState<CourseReport | null>(null);
  const [followUpQueue, setFollowUpQueue] = useState<LearningFollowUpQueue | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [levelFilter, setLevelFilter] = useState<string>("ALL");
  const [activeCourseId, setActiveCourseId] = useState("");

  const activeCourse = data?.items.find((course: any) => course.id === activeCourseId) ?? data?.items[0] ?? null;

  async function load(nextStatus = statusFilter, nextLevel = levelFilter) {
    const token = getAuthToken();
    if (!token) return;
    const params = new URLSearchParams();
    if (nextStatus !== "ALL") params.set("status", nextStatus);
    if (nextLevel !== "ALL") params.set("level", nextLevel);
    const result = await authorizedRequest<LearningPayload>(`/api/v1/learning${params.toString() ? `?${params.toString()}` : ""}`, token);
    const queue = await authorizedRequest<LearningFollowUpQueue>("/api/v1/learning/follow-up-queue", token);
    setData(result);
    setFollowUpQueue(queue);
    setActiveCourseId((current) => (current && result.items.some((course: any) => course.id === current) ? current : result.items[0]?.id ?? ""));
  }

  useEffect(() => {
    void load();
  }, []);

  useEffect(() => {
    const token = getAuthToken();
    if (!token || !activeCourse) {
      setReport(null);
      return;
    }

    void authorizedRequest<CourseReport>(`/api/v1/learning/courses/${activeCourse.id}/report`, token)
      .then(setReport)
      .catch(() => setReport(null));
  }, [activeCourse?.id]);

  async function handleCreateCourse(formData: FormData) {
    const token = getAuthToken();
    if (!token) return;
    setMessage("Creating course...");
    try {
      await authorizedRequest("/api/v1/learning/courses", token, {
        method: "POST",
        body: JSON.stringify({
          title: String(formData.get("title") ?? "").trim(),
          category: String(formData.get("category") ?? "").trim(),
          level: String(formData.get("level") ?? "BEGINNER"),
          durationMins: Number(formData.get("durationMins") ?? 60)
        })
      });
      setMessage("Course created.");
      await load();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Unable to create course.");
    }
  }

  async function handleCreateEnrollment(formData: FormData) {
    const token = getAuthToken();
    if (!token) return;
    setMessage("Creating enrollment...");
    try {
      await authorizedRequest("/api/v1/learning/enrollments", token, {
        method: "POST",
        body: JSON.stringify({
          courseId: String(formData.get("courseId") ?? "").trim(),
          learnerName: String(formData.get("learnerName") ?? "").trim(),
          learnerEmail: String(formData.get("learnerEmail") ?? "").trim() || undefined
        })
      });
      setMessage("Enrollment created.");
      await load();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Unable to create enrollment.");
    }
  }

  async function handleUpdateEnrollment(enrollmentId: string, status: string, progress: number) {
    const token = getAuthToken();
    if (!token) return;
    setMessage("Updating enrollment...");
    try {
      await authorizedRequest(`/api/v1/learning/enrollments/${enrollmentId}`, token, {
        method: "PUT",
        body: JSON.stringify({ status, progress })
      });
      setMessage("Enrollment updated.");
      await load();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Unable to update enrollment.");
    }
  }

  async function handleCourseStatus(courseId: string, status: string) {
    const token = getAuthToken();
    if (!token) return;
    setMessage("Updating course status...");
    try {
      await authorizedRequest(`/api/v1/learning/courses/${courseId}/status`, token, {
        method: "PUT",
        body: JSON.stringify({ status })
      });
      setMessage("Course status updated.");
      await load();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Unable to update course status.");
    }
  }

  async function handleUpdateCourse(formData: FormData) {
    const token = getAuthToken();
    if (!token || !activeCourse) return;
    setMessage("Saving course details...");
    try {
      await authorizedRequest(`/api/v1/learning/courses/${activeCourse.id}`, token, {
        method: "PUT",
        body: JSON.stringify({
          title: String(formData.get("title") ?? activeCourse.title).trim(),
          category: String(formData.get("category") ?? activeCourse.category).trim(),
          level: String(formData.get("level") ?? activeCourse.level ?? "BEGINNER"),
          description: String(formData.get("description") ?? activeCourse.description ?? "").trim(),
          durationMins: Number(formData.get("durationMins") ?? activeCourse.durationMins)
        })
      });
      setMessage("Course details updated.");
      await load();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Unable to update course.");
    }
  }

  async function handleDuplicateCourse(courseId: string) {
    const token = getAuthToken();
    if (!token) return;
    setMessage("Duplicating course...");
    try {
      await authorizedRequest(`/api/v1/learning/courses/${courseId}/duplicate`, token, { method: "POST" });
      setMessage("Course duplicated.");
      await load();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Unable to duplicate course.");
    }
  }

  async function handleDeleteCourse(courseId: string) {
    const token = getAuthToken();
    if (!token) return;
    setMessage("Deleting course...");
    try {
      await authorizedRequest(`/api/v1/learning/courses/${courseId}`, token, { method: "DELETE" });
      setMessage("Course deleted.");
      await load();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Unable to delete course.");
    }
  }

  async function handleDeleteEnrollment(enrollmentId: string) {
    const token = getAuthToken();
    if (!token) return;
    setMessage("Deleting enrollment...");
    try {
      await authorizedRequest(`/api/v1/learning/enrollments/${enrollmentId}`, token, { method: "DELETE" });
      setMessage("Enrollment deleted.");
      await load();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Unable to delete enrollment.");
    }
  }

  async function handleCreateLesson(formData: FormData) {
    const token = getAuthToken();
    if (!token || !activeCourse) return;
    setMessage("Creating lesson...");
    try {
      await authorizedRequest(`/api/v1/learning/courses/${activeCourse.id}/lessons`, token, {
        method: "POST",
        body: JSON.stringify({
          title: String(formData.get("title") ?? "").trim(),
          summary: String(formData.get("summary") ?? "").trim() || undefined,
          content: String(formData.get("content") ?? "").trim() || undefined,
          orderIndex: Number(formData.get("orderIndex") ?? 0),
          durationMins: Number(formData.get("durationMins") ?? 30),
          status: String(formData.get("status") ?? "DRAFT")
        })
      });
      setMessage("Lesson created.");
      await load();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Unable to create lesson.");
    }
  }

  async function handleCreateQuiz(formData: FormData) {
    const token = getAuthToken();
    if (!token || !activeCourse) return;
    setMessage("Creating quiz...");
    try {
      const questions = JSON.parse(String(formData.get("questions") ?? "[]"));
      await authorizedRequest(`/api/v1/learning/courses/${activeCourse.id}/quizzes`, token, {
        method: "POST",
        body: JSON.stringify({
          title: String(formData.get("title") ?? "").trim(),
          description: String(formData.get("description") ?? "").trim() || undefined,
          passScore: Number(formData.get("passScore") ?? 70),
          status: String(formData.get("status") ?? "DRAFT"),
          questions
        })
      });
      setMessage("Quiz created.");
      await load();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Unable to create quiz.");
    }
  }

  async function handleDeleteLesson(lessonId: string) {
    const token = getAuthToken();
    if (!token) return;
    setMessage("Deleting lesson...");
    try {
      await authorizedRequest(`/api/v1/learning/lessons/${lessonId}`, token, { method: "DELETE" });
      setMessage("Lesson deleted.");
      await load();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Unable to delete lesson.");
    }
  }

  async function handleDeleteQuiz(quizId: string) {
    const token = getAuthToken();
    if (!token) return;
    setMessage("Deleting quiz...");
    try {
      await authorizedRequest(`/api/v1/learning/quizzes/${quizId}`, token, { method: "DELETE" });
      setMessage("Quiz deleted.");
      await load();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Unable to delete quiz.");
    }
  }

  async function handleRecordQuizAttempt(formData: FormData) {
    const token = getAuthToken();
    if (!token || !activeCourse || !report?.quizzes?.length) return;
    const quizId = String(formData.get("quizId") ?? "").trim();
    if (!quizId) return;
    setMessage("Recording quiz attempt...");
    try {
      await authorizedRequest(`/api/v1/learning/quizzes/${quizId}/attempts`, token, {
        method: "POST",
        body: JSON.stringify({
          enrollmentId: String(formData.get("enrollmentId") ?? "").trim(),
          learnerName: String(formData.get("learnerName") ?? "").trim(),
          learnerEmail: String(formData.get("learnerEmail") ?? "").trim() || undefined,
          score: Number(formData.get("score") ?? 0),
          notes: String(formData.get("notes") ?? "").trim() || undefined
        })
      });
      setMessage("Quiz attempt recorded.");
      await load();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Unable to record quiz attempt.");
    }
  }

  async function handleCreateAssignment(formData: FormData) {
    const token = getAuthToken();
    if (!token || !activeCourse) return;
    setMessage("Creating assignment...");
    try {
      await authorizedRequest(`/api/v1/learning/courses/${activeCourse.id}/assignments`, token, {
        method: "POST",
        body: JSON.stringify({
          enrollmentId: String(formData.get("enrollmentId") ?? "").trim(),
          title: String(formData.get("title") ?? "").trim(),
          instructions: String(formData.get("instructions") ?? "").trim() || undefined,
          dueAt: String(formData.get("dueAt") ?? "").trim() ? new Date(String(formData.get("dueAt") ?? "")).toISOString() : undefined,
          maxScore: Number(formData.get("maxScore") ?? 100),
          status: String(formData.get("status") ?? "ASSIGNED")
        })
      });
      setMessage("Assignment created.");
      await load();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Unable to create assignment.");
    }
  }

  async function handleUpdateAssignment(assignmentId: string, status: string, score?: number) {
    const token = getAuthToken();
    if (!token) return;
    setMessage("Updating assignment...");
    try {
      await authorizedRequest(`/api/v1/learning/assignments/${assignmentId}`, token, {
        method: "PUT",
        body: JSON.stringify({
          status,
          score
        })
      });
      setMessage("Assignment updated.");
      await load();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Unable to update assignment.");
    }
  }

  async function handleDeleteAssignment(assignmentId: string) {
    const token = getAuthToken();
    if (!token) return;
    setMessage("Deleting assignment...");
    try {
      await authorizedRequest(`/api/v1/learning/assignments/${assignmentId}`, token, { method: "DELETE" });
      setMessage("Assignment deleted.");
      await load();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Unable to delete assignment.");
    }
  }

  async function handleCreateCertificate(formData: FormData) {
    const token = getAuthToken();
    if (!token || !activeCourse) return;
    setMessage("Issuing certificate...");
    try {
      await authorizedRequest(`/api/v1/learning/courses/${activeCourse.id}/certificates`, token, {
        method: "POST",
        body: JSON.stringify({
          enrollmentId: String(formData.get("enrollmentId") ?? "").trim(),
          learnerName: String(formData.get("learnerName") ?? "").trim(),
          learnerEmail: String(formData.get("learnerEmail") ?? "").trim() || undefined,
          certificateNumber: String(formData.get("certificateNumber") ?? "").trim() || undefined,
          templateName: String(formData.get("templateName") ?? "STANDARD").trim()
        })
      });
      setMessage("Certificate issued.");
      await load();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Unable to issue certificate.");
    }
  }

  async function handleRevokeCertificate(certificateId: string) {
    const token = getAuthToken();
    if (!token) return;
    setMessage("Revoking certificate...");
    try {
      await authorizedRequest(`/api/v1/learning/certificates/${certificateId}/revoke`, token, {
        method: "PUT",
        body: JSON.stringify({})
      });
      setMessage("Certificate revoked.");
      await load();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Unable to revoke certificate.");
    }
  }

  async function handleExportCourse(format: "json" | "txt" | "csv") {
    const token = getAuthToken();
    if (!token || !activeCourse) return;
    setMessage(`Exporting ${format.toUpperCase()}...`);
    try {
      const response = await fetch(`${apiBase}/api/v1/learning/courses/${activeCourse.id}/export?format=${format}`, {
        headers: {
          Authorization: `Bearer ${token}`
        }
      });
      if (!response.ok) {
        const body = await response.json().catch(() => ({}));
        throw new Error(body.message ?? "Unable to export course.");
      }
      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = `learning-course.${format}`;
      anchor.click();
      URL.revokeObjectURL(url);
      setMessage(`Exported ${format.toUpperCase()}.`);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Unable to export course.");
    }
  }

  return (
    <SiteFrame>
      <section className="page-hero compact-hero">
        <div className="page-copy">
          <div className="eyebrow">StepUp Learning</div>
          <h1>Run courses with reports, exports, and lifecycle control.</h1>
          <p>This app now includes course reports, export downloads, duplicate/delete actions, and status control.</p>
          <div className="hero-actions">
            <Link className="button button-primary" href="/workspace/hr">Open HR Core</Link>
            <Link className="button button-secondary" href="/workspace">Back to workspace</Link>
          </div>
        </div>
      </section>

      <section className="section workspace-grid">
        <article className="panel auth-card">
          <div className="eyebrow">Summary</div>
          <h2>Learning snapshot</h2>
          <div className="workspace-metrics">
            <div><strong>Courses</strong><p>{data?.meta.courses ?? 0}</p></div>
            <div><strong>Enrollments</strong><p>{data?.meta.enrollments ?? 0}</p></div>
            <div><strong>Active</strong><p>{data?.meta.activeCourses ?? 0}</p></div>
            <div><strong>Completed</strong><p>{data?.meta.completedEnrollments ?? 0}</p></div>
          </div>
        </article>

        <article className="panel auth-card">
          <div className="eyebrow">New course</div>
          <h2>Create course</h2>
          <form className="auth-form workspace-form" action={(fd) => void handleCreateCourse(fd)}>
            <label className="field"><span>Title</span><input name="title" required /></label>
            <label className="field"><span>Category</span><input name="category" required /></label>
            <label className="field">
              <span>Level</span>
              <select name="level" defaultValue="BEGINNER">
                <option value="BEGINNER">Beginner</option>
                <option value="INTERMEDIATE">Intermediate</option>
                <option value="ADVANCED">Advanced</option>
              </select>
            </label>
            <label className="field"><span>Duration (mins)</span><input name="durationMins" type="number" defaultValue={60} /></label>
            {message ? <p className="muted">{message}</p> : null}
            <button className="button button-secondary" type="submit">Create course</button>
          </form>

          <div className="eyebrow">New enrollment</div>
          <h2>Enroll learner</h2>
          <form className="auth-form workspace-form" action={(fd) => void handleCreateEnrollment(fd)}>
            <label className="field">
              <span>Course</span>
              <select name="courseId" defaultValue="">
                <option value="" disabled>Select a course</option>
                {data?.items.map((course: any) => <option key={course.id} value={course.id}>{course.title}</option>)}
              </select>
            </label>
            <label className="field"><span>Learner name</span><input name="learnerName" required /></label>
            <label className="field"><span>Learner email</span><input name="learnerEmail" type="email" /></label>
            <button className="button button-secondary" type="submit">Enroll</button>
          </form>
        </article>

        <article className="panel auth-card">
          <div className="eyebrow">Reports</div>
          <h2>{activeCourse ? activeCourse.title : "Select a course"}</h2>
          {activeCourse ? (
            <form className="auth-form workspace-form" action={(fd) => void handleUpdateCourse(fd)}>
              <label className="field"><span>Title</span><input name="title" defaultValue={activeCourse.title} required /></label>
              <label className="field"><span>Category</span><input name="category" defaultValue={activeCourse.category} required /></label>
              <label className="field">
                <span>Level</span>
                <select name="level" defaultValue={activeCourse.level ?? "BEGINNER"}>
                  <option value="BEGINNER">Beginner</option>
                  <option value="INTERMEDIATE">Intermediate</option>
                  <option value="ADVANCED">Advanced</option>
                </select>
              </label>
              <label className="field"><span>Description</span><textarea name="description" rows={3} defaultValue={activeCourse.description ?? ""} /></label>
              <label className="field"><span>Duration (mins)</span><input name="durationMins" type="number" min={10} defaultValue={activeCourse.durationMins} /></label>
              <button className="button button-secondary" type="submit">Save details</button>
            </form>
          ) : null}
          {report ? (
            <div className="workspace-metrics">
              <div><strong>Enrollments</strong><p>{report.totals.enrollments}</p></div>
              <div><strong>Active</strong><p>{report.totals.activeEnrollments}</p></div>
              <div><strong>Completed</strong><p>{report.totals.completedEnrollments}</p></div>
              <div><strong>Avg progress</strong><p>{report.totals.averageProgress}%</p></div>
            </div>
          ) : (
            <p className="muted">Select a course to load its report.</p>
          )}
          {report ? (
            <div className="workspace-list">
              {Object.entries((report.statusMix ?? {}) as Record<string, number>).map(([statusName, count]: [string, number]) => (
                <div className="workspace-list-item" key={statusName}>
                  <div>
                    <strong>{statusName}</strong>
                    <p>Enrollment mix</p>
                  </div>
                  <span>{count}</span>
                </div>
              ))}
            </div>
          ) : null}
          <div className="hero-actions">
            <button className="button button-secondary" type="button" onClick={() => void handleExportCourse("json")}>Export JSON</button>
            <button className="button button-secondary" type="button" onClick={() => void handleExportCourse("csv")}>Export CSV</button>
            <button className="button button-secondary" type="button" onClick={() => void handleExportCourse("txt")}>Export TXT</button>
            {activeCourse ? (
              <>
                <button className="button button-secondary" type="button" onClick={() => void handleCourseStatus(activeCourse.id, activeCourse.status === "ARCHIVED" ? "ACTIVE" : "ARCHIVED")}>
                  {activeCourse.status === "ARCHIVED" ? "Reopen" : "Archive"}
                </button>
                <button className="button button-secondary" type="button" onClick={() => void handleDuplicateCourse(activeCourse.id)}>Duplicate</button>
                <button className="button button-secondary" type="button" onClick={() => void handleDeleteCourse(activeCourse.id)}>Delete</button>
              </>
            ) : null}
          </div>
          {report ? (
            <div className="workspace-list">
              {report.enrollments.map((enrollment: any) => (
                <div className="workspace-list-item" key={enrollment.id}>
                  <div>
                    <strong>{enrollment.learnerName}</strong>
                    <p>{enrollment.learnerEmail ?? "No email"} | {enrollment.progress}% progress</p>
                    {enrollment.workflow?.blocker ? <p>{enrollment.workflow.blocker}</p> : null}
                  </div>
                  <div className="workspace-inline-actions">
                    <span>{enrollment.status}</span>
                    <button className="button button-secondary" type="button" onClick={() => void handleUpdateEnrollment(enrollment.id, "IN_PROGRESS", Math.max(enrollment.progress, 25))}>
                      Start
                    </button>
                    <button className="button button-secondary" type="button" disabled={!enrollment.workflow?.canComplete && enrollment.status !== "COMPLETED"} onClick={() => void handleUpdateEnrollment(enrollment.id, "COMPLETED", 100)}>
                      Complete
                    </button>
                    <button className="button button-secondary" type="button" onClick={() => void handleUpdateEnrollment(enrollment.id, "DROPPED", enrollment.progress)}>
                      Drop
                    </button>
                    <button className="button button-secondary" type="button" onClick={() => void handleDeleteEnrollment(enrollment.id)}>
                      Delete
                    </button>
                  </div>
                </div>
              ))}
            </div>
          ) : null}
        </article>

        <article className="panel auth-card workspace-wide">
          <div className="eyebrow">Courses</div>
          <h2>Course library</h2>
          <form className="auth-form workspace-form" action={(fd) => { const nextStatus = String(fd.get("status") ?? "ALL"); const nextLevel = String(fd.get("level") ?? "ALL"); setStatusFilter(nextStatus); setLevelFilter(nextLevel); void load(nextStatus, nextLevel); }}>
            <label className="field">
              <span>Status</span>
              <select name="status" value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}>
                {courseStatuses.map((status) => <option key={status} value={status}>{status}</option>)}
              </select>
            </label>
            <label className="field">
              <span>Level</span>
              <select name="level" value={levelFilter} onChange={(event) => setLevelFilter(event.target.value)}>
                {courseLevels.map((level) => <option key={level} value={level}>{level}</option>)}
              </select>
            </label>
            <button className="button button-secondary" type="submit">Apply filters</button>
          </form>
          <div className="workspace-list">
            {data?.items.length ? data.items.map((item: any) => (
              <button
                key={item.id}
                type="button"
                className={`workspace-list-item workspace-list-button${activeCourse?.id === item.id ? " is-active" : ""}`}
                onClick={() => setActiveCourseId(item.id)}
              >
                <div>
                  <strong>{item.title}</strong>
                  <p>{item.category} | {item.level ?? "BEGINNER"} | {item.enrollments.length} enrollments</p>
                </div>
                <span>{item.status}</span>
              </button>
            )) : <p className="muted">No courses yet.</p>}
          </div>
        </article>
        <article className="panel auth-card workspace-wide">
          <div className="eyebrow">Follow-up</div>
          <h2>Learner follow-up queue</h2>
          <div className="workspace-metrics">
            <div><strong>Total queued</strong><p>{followUpQueue?.meta.total ?? 0}</p></div>
            <div><strong>New enrollments</strong><p>{followUpQueue?.meta.enrolled ?? 0}</p></div>
            <div><strong>Needs follow-up</strong><p>{followUpQueue?.meta.needsFollowUp ?? 0}</p></div>
          </div>
          <div className="workspace-list">
            {followUpQueue?.items.length ? followUpQueue.items.map((enrollment: any) => (
              <div className="workspace-list-item" key={enrollment.id}>
                <div>
                  <strong>{enrollment.learnerName}</strong>
                  <p>{enrollment.course.title} | {enrollment.status} | {enrollment.progress}%</p>
                  {enrollment.workflow?.blocker ? <p>{enrollment.workflow.blocker}</p> : null}
                </div>
                <div className="workspace-inline-actions">
                  <button className="button button-secondary" type="button" onClick={() => void handleUpdateEnrollment(enrollment.id, "IN_PROGRESS", Math.max(enrollment.progress, 25))}>Nudge to start</button>
                  <button className="button button-secondary" type="button" disabled={!enrollment.workflow?.canComplete && enrollment.status !== "COMPLETED"} onClick={() => void handleUpdateEnrollment(enrollment.id, "COMPLETED", 100)}>Mark complete</button>
                </div>
              </div>
            )) : <p className="muted">No learners currently need follow-up.</p>}
          </div>
        </article>

        <article className="panel auth-card workspace-wide">
          <div className="eyebrow">Content</div>
          <h2>Lessons, quizzes, assignments, certificates</h2>
          {activeCourse ? (
            <div className="workspace-grid" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))" }}>
              <form className="auth-form workspace-form" action={(fd) => void handleCreateLesson(fd)}>
                <div className="eyebrow">Lesson</div>
                <label className="field"><span>Title</span><input name="title" required /></label>
                <label className="field"><span>Summary</span><input name="summary" /></label>
                <label className="field"><span>Content</span><textarea name="content" rows={3} /></label>
                <label className="field"><span>Order</span><input name="orderIndex" type="number" min="0" defaultValue={0} /></label>
                <label className="field"><span>Duration</span><input name="durationMins" type="number" min="5" defaultValue={30} /></label>
                <label className="field">
                  <span>Status</span>
                  <select name="status" defaultValue="DRAFT">
                    <option value="DRAFT">Draft</option>
                    <option value="ACTIVE">Active</option>
                    <option value="ARCHIVED">Archived</option>
                  </select>
                </label>
                <button className="button button-secondary" type="submit">Create lesson</button>
              </form>

              <form className="auth-form workspace-form" action={(fd) => void handleCreateQuiz(fd)}>
                <div className="eyebrow">Quiz</div>
                <label className="field"><span>Title</span><input name="title" required /></label>
                <label className="field"><span>Description</span><textarea name="description" rows={2} /></label>
                <label className="field"><span>Pass score</span><input name="passScore" type="number" min="0" max="100" defaultValue={70} /></label>
                <label className="field"><span>Questions JSON</span><textarea name="questions" rows={6} defaultValue='[{"prompt":"Sample question?","options":["A","B"],"correctIndex":0}]' /></label>
                <label className="field">
                  <span>Status</span>
                  <select name="status" defaultValue="DRAFT">
                    <option value="DRAFT">Draft</option>
                    <option value="ACTIVE">Active</option>
                    <option value="ARCHIVED">Archived</option>
                  </select>
                </label>
                <button className="button button-secondary" type="submit">Create quiz</button>
              </form>

              <form className="auth-form workspace-form" action={(fd) => void handleCreateAssignment(fd)}>
                <div className="eyebrow">Assignment</div>
                <label className="field">
                  <span>Enrollment</span>
                  <select name="enrollmentId" defaultValue="">
                    <option value="" disabled>Select enrollment</option>
                    {report?.enrollments?.map((enrollment: any) => <option key={enrollment.id} value={enrollment.id}>{enrollment.learnerName}</option>)}
                  </select>
                </label>
                <label className="field"><span>Title</span><input name="title" required /></label>
                <label className="field"><span>Instructions</span><textarea name="instructions" rows={2} /></label>
                <label className="field"><span>Due at</span><input name="dueAt" type="datetime-local" /></label>
                <label className="field"><span>Max score</span><input name="maxScore" type="number" min="1" defaultValue={100} /></label>
                <label className="field">
                  <span>Status</span>
                  <select name="status" defaultValue="ASSIGNED">
                    <option value="ASSIGNED">Assigned</option>
                    <option value="SUBMITTED">Submitted</option>
                    <option value="GRADED">Graded</option>
                    <option value="OVERDUE">Overdue</option>
                  </select>
                </label>
                <button className="button button-secondary" type="submit">Create assignment</button>
              </form>

              <form className="auth-form workspace-form" action={(fd) => void handleCreateCertificate(fd)}>
                <div className="eyebrow">Certificate</div>
                <label className="field">
                  <span>Enrollment</span>
                  <select name="enrollmentId" defaultValue="">
                    <option value="" disabled>Select enrollment</option>
                    {report?.enrollments?.map((enrollment: any) => <option key={enrollment.id} value={enrollment.id}>{enrollment.learnerName}</option>)}
                  </select>
                </label>
                <label className="field"><span>Learner name</span><input name="learnerName" required /></label>
                <label className="field"><span>Learner email</span><input name="learnerEmail" type="email" /></label>
                <label className="field"><span>Certificate number</span><input name="certificateNumber" /></label>
                <label className="field"><span>Template</span><input name="templateName" defaultValue="STANDARD" /></label>
                <button className="button button-secondary" type="submit">Issue certificate</button>
              </form>

              <form className="auth-form workspace-form" action={(fd) => void handleRecordQuizAttempt(fd)}>
                <div className="eyebrow">Quiz attempt</div>
                <label className="field">
                  <span>Quiz</span>
                  <select name="quizId" defaultValue="">
                    <option value="" disabled>Select quiz</option>
                    {report?.quizzes?.map((quiz: any) => <option key={quiz.id} value={quiz.id}>{quiz.title}</option>)}
                  </select>
                </label>
                <label className="field">
                  <span>Enrollment</span>
                  <select name="enrollmentId" defaultValue="">
                    <option value="" disabled>Select enrollment</option>
                    {report?.enrollments?.map((enrollment: any) => <option key={enrollment.id} value={enrollment.id}>{enrollment.learnerName}</option>)}
                  </select>
                </label>
                <label className="field"><span>Learner name</span><input name="learnerName" required /></label>
                <label className="field"><span>Learner email</span><input name="learnerEmail" type="email" /></label>
                <label className="field"><span>Score</span><input name="score" type="number" min="0" max="100" defaultValue={0} /></label>
                <label className="field"><span>Notes</span><textarea name="notes" rows={2} /></label>
                <button className="button button-secondary" type="submit">Record attempt</button>
              </form>
            </div>
          ) : (
            <p className="muted">Select a course to manage its lessons, quizzes, assignments, and certificates.</p>
          )}
          {report ? (
            <div className="workspace-grid" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))" }}>
              <div className="workspace-list">
                {(report.lessons ?? []).map((lesson: any) => (
                  <div className="workspace-list-item" key={lesson.id}>
                    <div>
                      <strong>{lesson.title}</strong>
                      <p>{lesson.status} | order {lesson.orderIndex}</p>
                      {lesson.workflow?.blocker ? <p>{lesson.workflow.blocker}</p> : null}
                    </div>
                    <div className="workspace-inline-actions">
                      <button className="button button-secondary" type="button" onClick={() => void handleDeleteLesson(lesson.id)}>Delete</button>
                    </div>
                  </div>
                ))}
              </div>
              <div className="workspace-list">
                {(report.quizzes ?? []).map((quiz: any) => (
                  <div className="workspace-list-item" key={quiz.id}>
                    <div>
                      <strong>{quiz.title}</strong>
                      <p>{quiz.status} | pass score {quiz.passScore}</p>
                      <p>{(quiz.questions ?? []).length} questions</p>
                      <p>{(quiz.attempts ?? []).length} attempts</p>
                    </div>
                    <div className="workspace-inline-actions">
                      <button className="button button-secondary" type="button" onClick={() => void handleDeleteQuiz(quiz.id)}>Delete</button>
                    </div>
                  </div>
                ))}
              </div>
              <div className="workspace-list">
                {(report.assignments ?? []).map((assignment: any) => (
                  <div className="workspace-list-item" key={assignment.id}>
                    <div>
                      <strong>{assignment.title}</strong>
                      <p>{assignment.status} | max score {assignment.maxScore}</p>
                      {assignment.workflow?.blocker ? <p>{assignment.workflow.blocker}</p> : null}
                    </div>
                    <div className="workspace-inline-actions">
                      <button className="button button-secondary" type="button" onClick={() => void handleUpdateAssignment(assignment.id, "SUBMITTED", assignment.score ?? assignment.maxScore)}>
                        Submit
                      </button>
                      <button className="button button-secondary" type="button" onClick={() => void handleUpdateAssignment(assignment.id, "GRADED", assignment.score ?? assignment.maxScore)}>
                        Grade
                      </button>
                      <button className="button button-secondary" type="button" onClick={() => void handleDeleteAssignment(assignment.id)}>
                        Delete
                      </button>
                    </div>
                  </div>
                ))}
              </div>
              <div className="workspace-list">
                {(report.certificates ?? []).map((certificate: any) => (
                  <div className="workspace-list-item" key={certificate.id}>
                    <div>
                      <strong>{certificate.certificateNumber}</strong>
                      <p>{certificate.learnerName} | {certificate.status}</p>
                    </div>
                    <div className="workspace-inline-actions">
                      <button className="button button-secondary" type="button" onClick={() => void handleRevokeCertificate(certificate.id)}>Revoke</button>
                    </div>
                  </div>
                ))}
              </div>
              <div className="workspace-list">
                {(report.quizAttempts ?? []).map((attempt: any) => (
                  <div className="workspace-list-item" key={attempt.id}>
                    <div>
                      <strong>{attempt.learnerName}</strong>
                      <p>{attempt.learnerEmail ?? "No email"} | score {attempt.score}</p>
                      <p>{attempt.passed ? "Passed" : "Needs remediation"} | {new Date(attempt.attemptedAt).toLocaleString()}</p>
                    </div>
                    <span>{attempt.passed ? "PASS" : "RETRY"}</span>
                  </div>
                ))}
              </div>
            </div>
          ) : null}
        </article>
      </section>
    </SiteFrame>
  );
}
