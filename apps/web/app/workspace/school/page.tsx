"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { SiteFrame } from "../../../components/site-frame";
import { authorizedRequest } from "../../../lib/auth/api";
import { getAuthToken } from "../../../lib/auth/storage";

type SchoolClass = { id: string; name: string; section: string | null; academicYear: string; classTeacher: string | null; students: Array<{ id: string }> };
type SchoolStudent = { id: string; fullName: string; admissionNo: string; status: string; feeBalance: number; schoolClass: SchoolClass | null; attendance: Array<{ id: string; attendanceDate: string; status: string }> };
type SchoolSummary = { totalClasses: number; totalStudents: number; activeStudents: number; feeDue: number };
type SchoolStudentReadiness = {
  student: { id: string; fullName: string; admissionNo: string; status: string; feeBalance: number; classId: string | null };
  blockers: string[];
  warnings: string[];
  recommendedAction: string;
  metrics: { hasParentPhone: boolean; hasRecentAttendance: boolean; daysSinceAttendance: number | null };
};
type SchoolOpsQueue = {
  summary: { total: number; critical: number; high: number; medium: number };
  items: Array<{ id: string; kind: string; title: string; priority: string; reasons: string[]; recommendedAction: string; updatedAt: string }>;
};

export default function WorkspaceSchoolPage() {
  const [classes, setClasses] = useState<SchoolClass[]>([]);
  const [students, setStudents] = useState<SchoolStudent[]>([]);
  const [summary, setSummary] = useState<SchoolSummary | null>(null);
  const [activeStudentId, setActiveStudentId] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [opsQueue, setOpsQueue] = useState<SchoolOpsQueue | null>(null);
  const [readiness, setReadiness] = useState<SchoolStudentReadiness | null>(null);

  const activeStudent = useMemo(
    () => students.find((student) => student.id === activeStudentId) ?? students[0] ?? null,
    [activeStudentId, students]
  );

  async function load() {
    const token = getAuthToken();
    if (!token) return;
    const [classResult, studentResult, summaryResult, opsResult] = await Promise.all([
      authorizedRequest<SchoolClass[]>("/api/v1/school/classes", token),
      authorizedRequest<SchoolStudent[]>("/api/v1/school/students", token),
      authorizedRequest<SchoolSummary>("/api/v1/school/summary", token),
      authorizedRequest<SchoolOpsQueue>("/api/v1/school/ops-queue", token)
    ]);
    setClasses(classResult);
    setStudents(studentResult);
    setSummary(summaryResult);
    setOpsQueue(opsResult);
    setActiveStudentId((current) => (studentResult.some((student) => student.id === current) ? current : studentResult[0]?.id ?? ""));
  }

  useEffect(() => { void load(); }, []);

  useEffect(() => {
    const token = getAuthToken();
    if (!token || !activeStudent) {
      setReadiness(null);
      return;
    }

    void authorizedRequest<SchoolStudentReadiness>(`/api/v1/school/students/${activeStudent.id}/readiness`, token)
      .then(setReadiness)
      .catch(() => setReadiness(null));
  }, [activeStudent?.id]);

  async function handleCreateClass(formData: FormData) {
    const token = getAuthToken();
    if (!token) return;
    setMessage("Creating class...");
    await authorizedRequest("/api/v1/school/classes", token, { method: "POST", body: JSON.stringify({ name: String(formData.get("name") ?? "").trim(), section: String(formData.get("section") ?? "").trim() || undefined, academicYear: String(formData.get("academicYear") ?? "2026-2027").trim(), classTeacher: String(formData.get("classTeacher") ?? "").trim() || undefined }) });
    setMessage("Class created.");
    await load();
  }

  async function handleCreateStudent(formData: FormData) {
    const token = getAuthToken();
    if (!token) return;
    setMessage("Creating student...");
    await authorizedRequest("/api/v1/school/students", token, { method: "POST", body: JSON.stringify({ fullName: String(formData.get("fullName") ?? "").trim(), admissionNo: String(formData.get("admissionNo") ?? "").trim(), parentName: String(formData.get("parentName") ?? "").trim() || undefined, parentPhone: String(formData.get("parentPhone") ?? "").trim() || undefined, classId: String(formData.get("classId") ?? "").trim() || undefined, feeBalance: Number(formData.get("feeBalance") ?? 0) }) });
    setMessage("Student created.");
    await load();
  }

  async function handleAttendance(status: "PRESENT" | "ABSENT" | "LATE") {
    const token = getAuthToken();
    if (!token || !activeStudent) return;
    setMessage(`Marking ${activeStudent.fullName} as ${status}...`);
    await authorizedRequest("/api/v1/school/attendance", token, { method: "POST", body: JSON.stringify({ studentId: activeStudent.id, status }) });
    setMessage("Attendance recorded.");
    await load();
  }

  return (
    <SiteFrame>
      <section className="page-hero compact-hero">
        <div className="page-copy">
          <div className="eyebrow">School Management</div>
          <h1>Run classes, students, attendance, and fee visibility inside StepUp.</h1>
          <p>This first school slice gives Build’s school pack a real operational surface with classes, students, and attendance flows.</p>
          <div className="hero-actions">
            <Link className="button button-primary" href="/workspace">Workspace</Link>
            <Link className="button button-secondary" href="/workspace/build">Open StepUp Build</Link>
          </div>
        </div>
      </section>
      <section className="section workspace-grid">
        <article className="panel auth-card">
          <div className="eyebrow">Summary</div>
          <h2>School snapshot</h2>
          <div className="workspace-metrics">
            <div><strong>Classes</strong><p>{summary?.totalClasses ?? 0}</p></div>
            <div><strong>Students</strong><p>{summary?.totalStudents ?? 0}</p></div>
            <div><strong>Active</strong><p>{summary?.activeStudents ?? 0}</p></div>
            <div><strong>Fee due</strong><p>{summary?.feeDue ?? 0}</p></div>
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
          <div className="eyebrow">Class setup</div>
          <h2>Create class</h2>
          <form className="auth-form workspace-form" action={(fd) => void handleCreateClass(fd)}>
            <label className="field"><span>Name</span><input name="name" placeholder="Grade 8" required /></label>
            <label className="field"><span>Section</span><input name="section" placeholder="A" /></label>
            <label className="field"><span>Academic year</span><input name="academicYear" defaultValue="2026-2027" /></label>
            <label className="field"><span>Class teacher</span><input name="classTeacher" placeholder="Anita Sharma" /></label>
            {message ? <p className="muted">{message}</p> : null}
            <button className="button button-primary" type="submit">Create class</button>
          </form>
        </article>
        <article className="panel auth-card">
          <div className="eyebrow">Student onboarding</div>
          <h2>Add student</h2>
          <form className="auth-form workspace-form" action={(fd) => void handleCreateStudent(fd)}>
            <label className="field"><span>Full name</span><input name="fullName" placeholder="Riya Sharma" required /></label>
            <label className="field"><span>Admission no</span><input name="admissionNo" placeholder="ADM-2026-001" required /></label>
            <label className="field"><span>Parent name</span><input name="parentName" placeholder="Sanjay Sharma" /></label>
            <label className="field"><span>Parent phone</span><input name="parentPhone" placeholder="+91 9876543210" /></label>
            <label className="field"><span>Class</span><select name="classId" defaultValue=""><option value="">Unassigned</option>{classes.map((schoolClass) => <option key={schoolClass.id} value={schoolClass.id}>{schoolClass.name}{schoolClass.section ? `-${schoolClass.section}` : ""}</option>)}</select></label>
            <label className="field"><span>Fee balance</span><input name="feeBalance" type="number" defaultValue={0} /></label>
            <button className="button button-secondary" type="submit">Create student</button>
          </form>
        </article>
        <article className="panel auth-card workspace-wide">
          <div className="eyebrow">Student desk</div>
          <h2>{activeStudent?.fullName ?? "Choose a student"}</h2>
          <div className="workspace-list">
            {students.length ? students.map((student) => (
              <button key={student.id} type="button" className={`workspace-list-item workspace-list-button${activeStudent?.id === student.id ? " is-active" : ""}`} onClick={() => setActiveStudentId(student.id)}>
                <div>
                  <strong>{student.fullName}</strong>
                  <p>{student.admissionNo} | {student.schoolClass ? `${student.schoolClass.name}${student.schoolClass.section ? `-${student.schoolClass.section}` : ""}` : "No class"}</p>
                </div>
                <span>{student.status}</span>
              </button>
            )) : <p className="muted">No students yet.</p>}
          </div>
          {activeStudent ? (
            <>
              {readiness ? (
                <div className="stack-list">
                  <div className="stack-item">
                    <strong>
                      {readiness.blockers.length > 0
                        ? "Student readiness blocked"
                        : readiness.warnings.length > 0
                          ? "Student needs follow-up"
                          : "Student record healthy"}
                    </strong>
                    <p>
                      Recommended action: {readiness.recommendedAction.replace(/_/g, " ")} | Parent phone:{" "}
                      {readiness.metrics.hasParentPhone ? "Yes" : "No"} | Recent attendance:{" "}
                      {readiness.metrics.hasRecentAttendance ? "Yes" : "No"}
                    </p>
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
                <button className="button button-primary" type="button" onClick={() => void handleAttendance("PRESENT")}>Present</button>
                <button className="button button-secondary" type="button" onClick={() => void handleAttendance("ABSENT")}>Absent</button>
                <button className="button button-secondary" type="button" onClick={() => void handleAttendance("LATE")}>Late</button>
              </div>
              <div className="workspace-list">
                {activeStudent.attendance.length ? activeStudent.attendance.map((entry) => (
                  <div className="workspace-list-item" key={entry.id}>
                    <div>
                      <strong>{entry.status}</strong>
                      <p>{new Date(entry.attendanceDate).toLocaleString()}</p>
                    </div>
                    <span>{activeStudent.feeBalance}</span>
                  </div>
                )) : <p className="muted">No attendance records yet.</p>}
              </div>
            </>
          ) : null}
        </article>
        <article className="panel auth-card workspace-wide">
          <div className="eyebrow">School ops</div>
          <h2>Enrollment, class, attendance, and fee issues that need follow-up</h2>
          <div className="workspace-list">
            {opsQueue?.items.length ? (
              opsQueue.items.map((item) => (
                <button
                  key={`${item.kind}-${item.id}`}
                  type="button"
                  className={`workspace-list-item workspace-list-button${activeStudent?.id === item.id ? " is-active" : ""}`}
                  onClick={() => {
                    if (item.kind === "student") {
                      setActiveStudentId(item.id);
                    }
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
              <p className="muted">School queue is healthy right now.</p>
            )}
          </div>
        </article>
      </section>
    </SiteFrame>
  );
}
