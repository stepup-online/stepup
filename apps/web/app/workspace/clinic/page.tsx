"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { SiteFrame } from "../../../components/site-frame";
import { authorizedRequest } from "../../../lib/auth/api";
import { getAuthToken } from "../../../lib/auth/storage";

type Doctor = {
  id: string;
  fullName: string;
  specialty: string;
  consultationFee: number;
  status: string;
};

type Patient = {
  id: string;
  fullName: string;
  patientCode: string;
  status: string;
};

type Appointment = {
  id: string;
  appointmentNo: string;
  scheduledAt: string;
  status: string;
  reason: string | null;
  doctor: Doctor;
  patient: Patient;
};

type ClinicSummary = {
  totalDoctors: number;
  totalPatients: number;
  activePatients: number;
  scheduledToday: number;
  pendingAppointments: number;
};

type ClinicAppointmentReadiness = {
  appointment: {
    id: string;
    appointmentNo: string;
    status: string;
    scheduledAt: string;
    doctorName: string | null;
    patientName: string | null;
  };
  blockers: string[];
  warnings: string[];
  recommendedAction: string;
  metrics: {
    hoursToVisit: number;
    hasPatientPhone: boolean;
    hasDoctorContact: boolean;
    hasNotes: boolean;
  };
};

type ClinicOpsQueue = {
  summary: {
    total: number;
    critical: number;
    high: number;
    medium: number;
  };
  items: Array<{
    id: string;
    kind: string;
    title: string;
    priority: string;
    reasons: string[];
    recommendedAction: string;
    updatedAt: string;
  }>;
};

export default function WorkspaceClinicPage() {
  const [doctors, setDoctors] = useState<Doctor[]>([]);
  const [patients, setPatients] = useState<Patient[]>([]);
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [summary, setSummary] = useState<ClinicSummary | null>(null);
  const [activeAppointmentId, setActiveAppointmentId] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [opsQueue, setOpsQueue] = useState<ClinicOpsQueue | null>(null);
  const [readiness, setReadiness] = useState<ClinicAppointmentReadiness | null>(null);

  const activeAppointment = useMemo(
    () => appointments.find((appointment) => appointment.id === activeAppointmentId) ?? appointments[0] ?? null,
    [activeAppointmentId, appointments]
  );

  async function load() {
    const token = getAuthToken();
    if (!token) return;

    const [doctorResult, patientResult, appointmentResult, summaryResult, opsResult] = await Promise.all([
      authorizedRequest<Doctor[]>("/api/v1/clinic/doctors", token),
      authorizedRequest<Patient[]>("/api/v1/clinic/patients", token),
      authorizedRequest<Appointment[]>("/api/v1/clinic/appointments", token),
      authorizedRequest<ClinicSummary>("/api/v1/clinic/summary", token),
      authorizedRequest<ClinicOpsQueue>("/api/v1/clinic/ops-queue", token)
    ]);

    setDoctors(doctorResult);
    setPatients(patientResult);
    setAppointments(appointmentResult);
    setSummary(summaryResult);
    setOpsQueue(opsResult);
    setActiveAppointmentId((current) =>
      appointmentResult.some((appointment) => appointment.id === current) ? current : appointmentResult[0]?.id ?? ""
    );
  }

  useEffect(() => {
    void load();
  }, []);

  useEffect(() => {
    const token = getAuthToken();
    if (!token || !activeAppointment) {
      setReadiness(null);
      return;
    }

    void authorizedRequest<ClinicAppointmentReadiness>(`/api/v1/clinic/appointments/${activeAppointment.id}/readiness`, token)
      .then(setReadiness)
      .catch(() => setReadiness(null));
  }, [activeAppointment?.id]);

  async function handleCreateDoctor(formData: FormData) {
    const token = getAuthToken();
    if (!token) return;
    setMessage("Adding doctor...");
    await authorizedRequest("/api/v1/clinic/doctors", token, {
      method: "POST",
      body: JSON.stringify({
        fullName: String(formData.get("fullName") ?? "").trim(),
        specialty: String(formData.get("specialty") ?? "").trim(),
        phone: String(formData.get("phone") ?? "").trim() || undefined,
        email: String(formData.get("email") ?? "").trim() || undefined,
        consultationFee: Number(formData.get("consultationFee") ?? 0)
      })
    });
    setMessage("Doctor added.");
    await load();
  }

  async function handleCreatePatient(formData: FormData) {
    const token = getAuthToken();
    if (!token) return;
    setMessage("Adding patient...");
    const dob = String(formData.get("dateOfBirth") ?? "").trim();
    await authorizedRequest("/api/v1/clinic/patients", token, {
      method: "POST",
      body: JSON.stringify({
        fullName: String(formData.get("fullName") ?? "").trim(),
        patientCode: String(formData.get("patientCode") ?? "").trim(),
        phone: String(formData.get("phone") ?? "").trim() || undefined,
        email: String(formData.get("email") ?? "").trim() || undefined,
        dateOfBirth: dob ? new Date(dob).toISOString() : undefined,
        gender: String(formData.get("gender") ?? "").trim() || undefined,
        bloodGroup: String(formData.get("bloodGroup") ?? "").trim() || undefined,
        notes: String(formData.get("notes") ?? "").trim() || undefined
      })
    });
    setMessage("Patient added.");
    await load();
  }

  async function handleCreateAppointment(formData: FormData) {
    const token = getAuthToken();
    if (!token) return;
    setMessage("Booking appointment...");
    const scheduled = String(formData.get("scheduledAt") ?? "").trim();
    await authorizedRequest("/api/v1/clinic/appointments", token, {
      method: "POST",
      body: JSON.stringify({
        doctorId: String(formData.get("doctorId") ?? "").trim(),
        patientId: String(formData.get("patientId") ?? "").trim(),
        appointmentNo: String(formData.get("appointmentNo") ?? "").trim(),
        scheduledAt: new Date(scheduled).toISOString(),
        reason: String(formData.get("reason") ?? "").trim() || undefined,
        notes: String(formData.get("notes") ?? "").trim() || undefined
      })
    });
    setMessage("Appointment booked.");
    await load();
  }

  async function handleStatus(status: Appointment["status"]) {
    const token = getAuthToken();
    if (!token || !activeAppointment) return;
    setMessage(`Updating ${activeAppointment.appointmentNo} to ${status}...`);
    await authorizedRequest(
      `/api/v1/clinic/appointments/${activeAppointment.id}/status`,
      token,
      {
        method: "PATCH",
        body: JSON.stringify({ status })
      }
    );
    setMessage("Appointment updated.");
    await load();
  }

  return (
    <SiteFrame>
      <section className="page-hero compact-hero">
        <div className="page-copy">
          <div className="eyebrow">Clinic Management</div>
          <h1>Run doctors, patients, and appointment scheduling inside StepUp.</h1>
          <p>
            This clinic slice gives the Build phase-1 healthcare pack a real
            operational core with doctor setup, patient onboarding, and appointment
            status handling.
          </p>
          <div className="hero-actions">
            <Link className="button button-primary" href="/workspace">
              Workspace
            </Link>
            <Link className="button button-secondary" href="/workspace/build">
              Open StepUp Build
            </Link>
          </div>
        </div>
      </section>

      <section className="section workspace-grid">
        <article className="panel auth-card">
          <div className="eyebrow">Summary</div>
          <h2>Clinic snapshot</h2>
          <div className="workspace-metrics">
            <div>
              <strong>Doctors</strong>
              <p>{summary?.totalDoctors ?? 0}</p>
            </div>
            <div>
              <strong>Patients</strong>
              <p>{summary?.totalPatients ?? 0}</p>
            </div>
            <div>
              <strong>Active</strong>
              <p>{summary?.activePatients ?? 0}</p>
            </div>
            <div>
              <strong>Today</strong>
              <p>{summary?.scheduledToday ?? 0}</p>
            </div>
            <div>
              <strong>Pending</strong>
              <p>{summary?.pendingAppointments ?? 0}</p>
            </div>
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
          <div className="eyebrow">Doctor roster</div>
          <h2>Add doctor</h2>
          <form className="auth-form workspace-form" action={(fd) => void handleCreateDoctor(fd)}>
            <label className="field">
              <span>Full name</span>
              <input name="fullName" placeholder="Dr. Meera Singh" required />
            </label>
            <label className="field">
              <span>Specialty</span>
              <input name="specialty" placeholder="Cardiology" required />
            </label>
            <label className="field">
              <span>Phone</span>
              <input name="phone" placeholder="+91 9876543210" />
            </label>
            <label className="field">
              <span>Email</span>
              <input name="email" placeholder="doctor@clinic.com" />
            </label>
            <label className="field">
              <span>Consultation fee</span>
              <input name="consultationFee" type="number" defaultValue={500} />
            </label>
            {message ? <p className="muted">{message}</p> : null}
            <button className="button button-primary" type="submit">
              Add doctor
            </button>
          </form>
        </article>

        <article className="panel auth-card">
          <div className="eyebrow">Patient onboarding</div>
          <h2>Add patient</h2>
          <form className="auth-form workspace-form" action={(fd) => void handleCreatePatient(fd)}>
            <label className="field">
              <span>Full name</span>
              <input name="fullName" placeholder="Arjun Rathore" required />
            </label>
            <label className="field">
              <span>Patient code</span>
              <input name="patientCode" placeholder="PT-2026-001" required />
            </label>
            <label className="field">
              <span>Phone</span>
              <input name="phone" placeholder="+91 9999999999" />
            </label>
            <label className="field">
              <span>Email</span>
              <input name="email" placeholder="patient@example.com" />
            </label>
            <label className="field">
              <span>Date of birth</span>
              <input name="dateOfBirth" type="date" />
            </label>
            <label className="field">
              <span>Gender</span>
              <input name="gender" placeholder="Male / Female / Other" />
            </label>
            <label className="field">
              <span>Blood group</span>
              <input name="bloodGroup" placeholder="B+" />
            </label>
            <label className="field">
              <span>Notes</span>
              <textarea name="notes" rows={3} placeholder="Diabetic follow-up case." />
            </label>
            <button className="button button-secondary" type="submit">
              Add patient
            </button>
          </form>
        </article>

        <article className="panel auth-card">
          <div className="eyebrow">Appointments</div>
          <h2>Book appointment</h2>
          <form
            className="auth-form workspace-form"
            action={(fd) => void handleCreateAppointment(fd)}
          >
            <label className="field">
              <span>Appointment no</span>
              <input name="appointmentNo" placeholder="APT-2026-001" required />
            </label>
            <label className="field">
              <span>Doctor</span>
              <select name="doctorId" defaultValue="" required>
                <option value="" disabled>
                  Select doctor
                </option>
                {doctors.map((doctor) => (
                  <option key={doctor.id} value={doctor.id}>
                    {doctor.fullName} | {doctor.specialty}
                  </option>
                ))}
              </select>
            </label>
            <label className="field">
              <span>Patient</span>
              <select name="patientId" defaultValue="" required>
                <option value="" disabled>
                  Select patient
                </option>
                {patients.map((patient) => (
                  <option key={patient.id} value={patient.id}>
                    {patient.fullName} | {patient.patientCode}
                  </option>
                ))}
              </select>
            </label>
            <label className="field">
              <span>Scheduled at</span>
              <input name="scheduledAt" type="datetime-local" required />
            </label>
            <label className="field">
              <span>Reason</span>
              <input name="reason" placeholder="Follow-up consultation" />
            </label>
            <label className="field">
              <span>Notes</span>
              <textarea name="notes" rows={3} placeholder="Patient requested evening slot." />
            </label>
            <button className="button button-secondary" type="submit">
              Book appointment
            </button>
          </form>
        </article>

        <article className="panel auth-card workspace-wide">
          <div className="eyebrow">Front desk</div>
          <h2>{activeAppointment?.appointmentNo ?? "Choose an appointment"}</h2>
          <div className="workspace-list">
            {appointments.length ? (
              appointments.map((appointment) => (
                <button
                  key={appointment.id}
                  type="button"
                  className={`workspace-list-item workspace-list-button${
                    activeAppointment?.id === appointment.id ? " is-active" : ""
                  }`}
                  onClick={() => setActiveAppointmentId(appointment.id)}
                >
                  <div>
                    <strong>{appointment.patient.fullName}</strong>
                    <p>
                      {appointment.appointmentNo} | Dr. {appointment.doctor.fullName} |{" "}
                      {new Date(appointment.scheduledAt).toLocaleString()}
                    </p>
                  </div>
                  <span>{appointment.status}</span>
                </button>
              ))
            ) : (
              <p className="muted">No appointments yet.</p>
            )}
          </div>
          {activeAppointment ? (
            <>
              {readiness ? (
                <div className="stack-list">
                  <div className="stack-item">
                    <strong>
                      {readiness.blockers.length > 0
                        ? "Visit readiness blocked"
                        : readiness.warnings.length > 0
                          ? "Visit needs review"
                          : "Visit is healthy"}
                    </strong>
                    <p>
                      Recommended action: {readiness.recommendedAction.replace(/_/g, " ")} | Hours to visit:{" "}
                      {readiness.metrics.hoursToVisit}
                    </p>
                    <p>
                      Patient phone: {readiness.metrics.hasPatientPhone ? "Yes" : "No"} | Doctor contact:{" "}
                      {readiness.metrics.hasDoctorContact ? "Yes" : "No"} | Notes: {readiness.metrics.hasNotes ? "Yes" : "No"}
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
                <button
                  className="button button-primary"
                  type="button"
                  onClick={() => void handleStatus("IN_PROGRESS")}
                >
                  Start visit
                </button>
                <button
                  className="button button-secondary"
                  type="button"
                  onClick={() => void handleStatus("COMPLETED")}
                >
                  Complete
                </button>
                <button
                  className="button button-secondary"
                  type="button"
                  onClick={() => void handleStatus("CANCELLED")}
                >
                  Cancel
                </button>
                <button
                  className="button button-secondary"
                  type="button"
                  onClick={() => void handleStatus("NO_SHOW")}
                >
                  No-show
                </button>
              </div>
              <div className="workspace-list">
                <div className="workspace-list-item">
                  <div>
                    <strong>Visit reason</strong>
                    <p>{activeAppointment.reason ?? "No reason recorded."}</p>
                  </div>
                  <span>{activeAppointment.doctor.specialty}</span>
                </div>
              </div>
            </>
          ) : null}
        </article>

        <article className="panel auth-card workspace-wide">
          <div className="eyebrow">Clinic ops</div>
          <h2>Roster, patient, and appointment issues that need follow-up</h2>
          <div className="workspace-list">
            {opsQueue?.items.length ? (
              opsQueue.items.map((item) => (
                <button
                  key={`${item.kind}-${item.id}`}
                  type="button"
                  className={`workspace-list-item workspace-list-button${activeAppointment?.id === item.id ? " is-active" : ""}`}
                  onClick={() => {
                    if (item.kind === "appointment") {
                      setActiveAppointmentId(item.id);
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
              <p className="muted">Clinic queue is healthy right now.</p>
            )}
          </div>
        </article>
      </section>
    </SiteFrame>
  );
}
