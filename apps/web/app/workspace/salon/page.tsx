"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { SiteFrame } from "../../../components/site-frame";
import { authorizedRequest } from "../../../lib/auth/api";
import { getAuthToken } from "../../../lib/auth/storage";

type Service = {
  id: string;
  serviceCode: string;
  name: string;
  category: string | null;
  durationMins: number;
  price: number;
  status: string;
};

type Client = {
  id: string;
  clientCode: string;
  fullName: string;
  phone: string | null;
  email: string | null;
  membershipTier: string | null;
  status: string;
};

type Appointment = {
  id: string;
  bookingRef: string;
  stylistName: string | null;
  scheduledAt: string;
  status: "BOOKED" | "CONFIRMED" | "IN_SERVICE" | "COMPLETED" | "NO_SHOW" | "CANCELLED";
  notes: string | null;
  service: Service;
  client: Client;
};

type Summary = {
  totalServices: number;
  activeServices: number;
  totalClients: number;
  activeClients: number;
  bookedToday: number;
};

type AppointmentReadiness = {
  appointment: {
    id: string;
    bookingRef: string;
    status: string;
    scheduledAt: string;
    serviceName: string | null;
    clientName: string | null;
  };
  blockers: string[];
  warnings: string[];
  recommendedAction: string;
  metrics: {
    hoursToVisit: number;
    hasClientContact: boolean;
    hasStylist: boolean;
    hasNotes: boolean;
  };
};

type OpsQueue = {
  summary: { total: number; critical: number; high: number; medium: number };
  items: Array<{ id: string; kind: string; title: string; priority: string; reasons: string[]; recommendedAction: string; updatedAt: string }>;
};

export default function WorkspaceSalonPage() {
  const [services, setServices] = useState<Service[]>([]);
  const [clients, setClients] = useState<Client[]>([]);
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [summary, setSummary] = useState<Summary | null>(null);
  const [opsQueue, setOpsQueue] = useState<OpsQueue | null>(null);
  const [activeAppointmentId, setActiveAppointmentId] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [readiness, setReadiness] = useState<AppointmentReadiness | null>(null);

  const activeAppointment = useMemo(
    () => appointments.find((appointment) => appointment.id === activeAppointmentId) ?? appointments[0] ?? null,
    [activeAppointmentId, appointments]
  );

  async function load() {
    const token = getAuthToken();
    if (!token) return;
    const [serviceResult, clientResult, appointmentResult, summaryResult, opsResult] = await Promise.all([
      authorizedRequest<Service[]>("/api/v1/salon/services", token),
      authorizedRequest<Client[]>("/api/v1/salon/clients", token),
      authorizedRequest<Appointment[]>("/api/v1/salon/appointments", token),
      authorizedRequest<Summary>("/api/v1/salon/summary", token),
      authorizedRequest<OpsQueue>("/api/v1/salon/ops-queue", token)
    ]);
    setServices(serviceResult);
    setClients(clientResult);
    setAppointments(appointmentResult);
    setSummary(summaryResult);
    setOpsQueue(opsResult);
    setActiveAppointmentId((current) => (appointmentResult.some((appointment) => appointment.id === current) ? current : appointmentResult[0]?.id ?? ""));
  }

  useEffect(() => { void load(); }, []);

  useEffect(() => {
    const token = getAuthToken();
    if (!token || !activeAppointment) {
      setReadiness(null);
      return;
    }
    void authorizedRequest<AppointmentReadiness>(`/api/v1/salon/appointments/${activeAppointment.id}/readiness`, token)
      .then(setReadiness)
      .catch(() => setReadiness(null));
  }, [activeAppointment?.id]);

  async function handleCreateService(formData: FormData) {
    const token = getAuthToken();
    if (!token) return;
    setMessage("Creating service...");
    await authorizedRequest("/api/v1/salon/services", token, {
      method: "POST",
      body: JSON.stringify({
        serviceCode: String(formData.get("serviceCode") ?? "").trim(),
        name: String(formData.get("name") ?? "").trim(),
        category: String(formData.get("category") ?? "").trim() || undefined,
        durationMins: Number(formData.get("durationMins") ?? 60),
        price: Number(formData.get("price") ?? 0)
      })
    });
    setMessage("Service created.");
    await load();
  }

  async function handleCreateClient(formData: FormData) {
    const token = getAuthToken();
    if (!token) return;
    setMessage("Creating client...");
    await authorizedRequest("/api/v1/salon/clients", token, {
      method: "POST",
      body: JSON.stringify({
        clientCode: String(formData.get("clientCode") ?? "").trim(),
        fullName: String(formData.get("fullName") ?? "").trim(),
        phone: String(formData.get("phone") ?? "").trim() || undefined,
        email: String(formData.get("email") ?? "").trim() || undefined,
        membershipTier: String(formData.get("membershipTier") ?? "").trim() || undefined
      })
    });
    setMessage("Client created.");
    await load();
  }

  async function handleCreateAppointment(formData: FormData) {
    const token = getAuthToken();
    if (!token) return;
    setMessage("Booking appointment...");
    await authorizedRequest("/api/v1/salon/appointments", token, {
      method: "POST",
      body: JSON.stringify({
        bookingRef: String(formData.get("bookingRef") ?? "").trim(),
        serviceId: String(formData.get("serviceId") ?? "").trim(),
        clientId: String(formData.get("clientId") ?? "").trim(),
        stylistName: String(formData.get("stylistName") ?? "").trim() || undefined,
        scheduledAt: new Date(String(formData.get("scheduledAt") ?? "")).toISOString(),
        notes: String(formData.get("notes") ?? "").trim() || undefined
      })
    });
    setMessage("Appointment booked.");
    await load();
  }

  async function handleStatus(status: Appointment["status"]) {
    const token = getAuthToken();
    if (!token || !activeAppointment) return;
    setMessage(`Updating ${activeAppointment.bookingRef} to ${status}...`);
    await authorizedRequest(`/api/v1/salon/appointments/${activeAppointment.id}/status`, token, {
      method: "PATCH",
      body: JSON.stringify({ status })
    });
    setMessage("Appointment updated.");
    await load();
  }

  return (
    <SiteFrame>
      <section className="page-hero compact-hero">
        <div className="page-copy">
          <div className="eyebrow">Salon & Spa Management</div>
          <h1>Manage services, clients, and appointments inside StepUp.</h1>
          <p>This first salon slice adds service setup, client intake, appointment booking, readiness checks, and service-state control.</p>
          <div className="hero-actions">
            <Link className="button button-primary" href="/workspace">Workspace</Link>
            <Link className="button button-secondary" href="/workspace/build">Open StepUp Build</Link>
          </div>
        </div>
      </section>

      <section className="section workspace-grid">
        <article className="panel auth-card">
          <div className="eyebrow">Summary</div>
          <h2>Salon snapshot</h2>
          <div className="workspace-metrics">
            <div><strong>Services</strong><p>{summary?.totalServices ?? 0}</p></div>
            <div><strong>Active services</strong><p>{summary?.activeServices ?? 0}</p></div>
            <div><strong>Clients</strong><p>{summary?.totalClients ?? 0}</p></div>
            <div><strong>Active clients</strong><p>{summary?.activeClients ?? 0}</p></div>
            <div><strong>Bookings</strong><p>{summary?.bookedToday ?? 0}</p></div>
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
          <div className="eyebrow">Service menu</div>
          <h2>Add service</h2>
          <form className="auth-form workspace-form" action={(fd) => void handleCreateService(fd)}>
            <label className="field"><span>Service code</span><input name="serviceCode" placeholder="SRV-001" required /></label>
            <label className="field"><span>Name</span><input name="name" placeholder="Hair Spa" required /></label>
            <label className="field"><span>Category</span><input name="category" placeholder="Hair" /></label>
            <label className="field"><span>Duration mins</span><input name="durationMins" type="number" defaultValue={60} /></label>
            <label className="field"><span>Price</span><input name="price" type="number" defaultValue={0} /></label>
            {message ? <p className="muted">{message}</p> : null}
            <button className="button button-primary" type="submit">Create service</button>
          </form>
        </article>

        <article className="panel auth-card">
          <div className="eyebrow">Client intake</div>
          <h2>Add client</h2>
          <form className="auth-form workspace-form" action={(fd) => void handleCreateClient(fd)}>
            <label className="field"><span>Client code</span><input name="clientCode" placeholder="CL-001" required /></label>
            <label className="field"><span>Full name</span><input name="fullName" placeholder="Naina Kapoor" required /></label>
            <label className="field"><span>Phone</span><input name="phone" placeholder="+91 9999999999" /></label>
            <label className="field"><span>Email</span><input name="email" placeholder="client@example.com" /></label>
            <label className="field"><span>Membership tier</span><input name="membershipTier" placeholder="Gold" /></label>
            <button className="button button-secondary" type="submit">Create client</button>
          </form>
        </article>

        <article className="panel auth-card">
          <div className="eyebrow">Booking desk</div>
          <h2>Book appointment</h2>
          <form className="auth-form workspace-form" action={(fd) => void handleCreateAppointment(fd)}>
            <label className="field"><span>Booking ref</span><input name="bookingRef" placeholder="SAL-2026-001" required /></label>
            <label className="field"><span>Service</span><select name="serviceId" defaultValue="" required><option value="" disabled>Select service</option>{services.map((service) => <option key={service.id} value={service.id}>{service.name}</option>)}</select></label>
            <label className="field"><span>Client</span><select name="clientId" defaultValue="" required><option value="" disabled>Select client</option>{clients.map((client) => <option key={client.id} value={client.id}>{client.fullName}</option>)}</select></label>
            <label className="field"><span>Stylist</span><input name="stylistName" placeholder="Asha" /></label>
            <label className="field"><span>Scheduled at</span><input name="scheduledAt" type="datetime-local" required /></label>
            <label className="field"><span>Notes</span><textarea name="notes" rows={3} placeholder="Prefers organic products." /></label>
            <button className="button button-secondary" type="submit">Book appointment</button>
          </form>
        </article>

        <article className="panel auth-card workspace-wide">
          <div className="eyebrow">Appointment desk</div>
          <h2>{activeAppointment?.bookingRef ?? "Choose an appointment"}</h2>
          <div className="workspace-list">
            {appointments.length ? appointments.map((appointment) => (
              <button key={appointment.id} type="button" className={`workspace-list-item workspace-list-button${activeAppointment?.id === appointment.id ? " is-active" : ""}`} onClick={() => setActiveAppointmentId(appointment.id)}>
                <div>
                  <strong>{appointment.bookingRef} | {appointment.client.fullName}</strong>
                  <p>{appointment.service.name} | {new Date(appointment.scheduledAt).toLocaleString()} | {appointment.stylistName ?? "Unassigned"}</p>
                </div>
                <span>{appointment.status}</span>
              </button>
            )) : <p className="muted">No appointments yet.</p>}
          </div>
          {activeAppointment ? (
            <>
              {readiness ? (
                <div className="stack-list">
                  <div className="stack-item">
                    <strong>
                      {readiness.blockers.length > 0
                        ? "Appointment readiness blocked"
                        : readiness.warnings.length > 0
                          ? "Appointment needs follow-up"
                          : "Appointment is healthy"}
                    </strong>
                    <p>Recommended action: {readiness.recommendedAction.replace(/_/g, " ")} | Hours to appointment: {readiness.metrics.hoursToVisit}</p>
                    <p>Client contact: {readiness.metrics.hasClientContact ? "Yes" : "No"} | Stylist: {readiness.metrics.hasStylist ? "Yes" : "No"} | Notes: {readiness.metrics.hasNotes ? "Yes" : "No"}</p>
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
                <button className="button button-primary" type="button" onClick={() => void handleStatus("CONFIRMED")}>Confirm</button>
                <button className="button button-secondary" type="button" onClick={() => void handleStatus("IN_SERVICE")}>Start service</button>
                <button className="button button-secondary" type="button" onClick={() => void handleStatus("COMPLETED")}>Complete</button>
                <button className="button button-secondary" type="button" onClick={() => void handleStatus("NO_SHOW")}>No show</button>
              </div>
              <div className="workspace-list">
                <div className="workspace-list-item">
                  <div>
                    <strong>Service and client</strong>
                    <p>{activeAppointment.service.name} | {activeAppointment.client.fullName} | {activeAppointment.client.membershipTier ?? "No tier"}</p>
                  </div>
                  <span>{activeAppointment.service.price}</span>
                </div>
              </div>
            </>
          ) : null}
        </article>

        <article className="panel auth-card workspace-wide">
          <div className="eyebrow">Salon ops</div>
          <h2>Service, client, and booking issues that need follow-up</h2>
          <div className="workspace-list">
            {opsQueue?.items.length ? (
              opsQueue.items.map((item) => (
                <button
                  key={`${item.kind}-${item.id}`}
                  type="button"
                  className={`workspace-list-item workspace-list-button${activeAppointment?.id === item.id ? " is-active" : ""}`}
                  onClick={() => {
                    if (item.kind === "appointment") setActiveAppointmentId(item.id);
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
              <p className="muted">Salon queue is healthy right now.</p>
            )}
          </div>
        </article>
      </section>
    </SiteFrame>
  );
}
