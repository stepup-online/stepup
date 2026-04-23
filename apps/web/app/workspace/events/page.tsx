"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { SiteFrame } from "../../../components/site-frame";
import { authorizedRequest } from "../../../lib/auth/api";
import { getAuthToken } from "../../../lib/auth/storage";

type EventRegistration = {
  id: string;
  attendeeName: string;
  attendeeEmail: string;
  attendeePhone: string | null;
  ticketType: string;
  status: string;
  notes: string | null;
  createdAt: string;
};

type EventTicketType = {
  id: string;
  name: string;
  priceInr: number;
  capacity: number | null;
  soldCount: number;
  status: string;
};

type EventReminder = {
  id: string;
  channel: string;
  message: string;
  sendAt: string;
  status: string;
  sentAt?: string | null;
};

type EventRecord = {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  location: string;
  startAt: string;
  endAt: string;
  status: string;
  capacity: number;
  registrationMode: string;
  registrations: EventRegistration[];
  ticketTypes: EventTicketType[];
  reminders: EventReminder[];
  registrationCounts: {
    total: number;
    confirmed: number;
    attended: number;
    waitlisted: number;
    cancelled: number;
  };
  reminderCounts: {
    total: number;
    sent: number;
    pending: number;
  };
  totalTicketRevenuePotential: number;
  seatsRemaining: number;
};

type EventsSummary = {
  totalEvents: number;
  publishedEvents: number;
  completedEvents: number;
  totalRegistrations: number;
  attendedRegistrations: number;
  waitlistedRegistrations: number;
  sentReminders?: number;
};

type EventReport = {
  eventId: string;
  totalRegistrations: number;
  confirmedRate: number;
  attendanceRate: number;
  sentReminders: number;
  pendingReminders: number;
  registrationsByTicket: Record<string, number>;
  ticketTypes: EventTicketType[];
  latestReminders: EventReminder[];
};

type EventReadiness = {
  eventId: string;
  eventName: string;
  status: string;
  isReady: boolean;
  blockers: string[];
  warnings: string[];
  nextWindowHours: number;
  seatsRemaining: number;
  waitlisted: number;
};

type EventsOpsQueue = {
  totals: {
    items: number;
    critical: number;
    high: number;
    blockedEvents: number;
    waitlistEvents: number;
  };
  items: Array<{
    eventId: string;
    eventName: string;
    status: string;
    location: string;
    startAt: string;
    seatsRemaining: number;
    waitlisted: number;
    blockerCount: number;
    warningCount: number;
    reasons: string[];
    priority: "critical" | "high" | "medium";
  }>;
};

type EventsExportResponse = {
  format: "json" | "csv";
  generatedAt: string;
  data: string | Record<string, unknown>;
};

type PaginatedResult<T> = {
  items: T[];
  meta: {
    page: number;
    pageSize: number;
    total?: number;
    hasNextPage: boolean;
  };
};

const eventStatuses = ["DRAFT", "PUBLISHED", "LIVE", "COMPLETED", "CANCELLED"] as const;
const registrationStatuses = ["REGISTERED", "CONFIRMED", "WAITLISTED", "CANCELLED", "ATTENDED"] as const;

function toDatetimeLocalValue(value: string | null | undefined) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const offset = date.getTimezoneOffset();
  return new Date(date.getTime() - offset * 60000).toISOString().slice(0, 16);
}

function toIsoDate(value: FormDataEntryValue | null) {
  const input = String(value ?? "").trim();
  if (!input) return undefined;
  return new Date(input).toISOString();
}

function escapeIcsValue(value: string) {
  return value.replace(/\\/g, "\\\\").replace(/\n/g, "\\n").replace(/,/g, "\\,").replace(/;/g, "\\;");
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

export default function WorkspaceEventsPage() {
  const [events, setEvents] = useState<EventRecord[]>([]);
  const [summary, setSummary] = useState<EventsSummary | null>(null);
  const [report, setReport] = useState<EventReport | null>(null);
  const [readiness, setReadiness] = useState<EventReadiness | null>(null);
  const [opsQueue, setOpsQueue] = useState<EventsOpsQueue | null>(null);
  const [activeEventId, setActiveEventId] = useState("");
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [page, setPage] = useState(1);
  const [hasNextPage, setHasNextPage] = useState(false);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const activeEvent = useMemo(
    () => events.find((event) => event.id === activeEventId) ?? events[0] ?? null,
    [activeEventId, events]
  );

  async function loadEvents(nextEventId?: string) {
    const token = getAuthToken();
    if (!token) {
      setError("Sign in first to open StepUp Events.");
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({
        page: String(page),
        pageSize: "12"
      });
      if (query.trim()) params.set("q", query.trim());
      if (statusFilter !== "ALL") params.set("status", statusFilter);

      const [result, summaryResult, opsQueueResult] = await Promise.all([
        authorizedRequest<PaginatedResult<EventRecord>>(`/api/v1/events?${params.toString()}`, token),
        authorizedRequest<EventsSummary>("/api/v1/events/summary", token),
        authorizedRequest<EventsOpsQueue>("/api/v1/events/ops-queue?limit=12", token)
      ]);
      setEvents(result.items);
      setHasNextPage(result.meta.hasNextPage);
      setSummary(summaryResult);
      setOpsQueue(opsQueueResult);
      setActiveEventId((current) => {
        if (nextEventId && result.items.some((event) => event.id === nextEventId)) return nextEventId;
        return result.items.some((event) => event.id === current) ? current : result.items[0]?.id ?? "";
      });
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Unable to load events.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadEvents();
  }, [page, query, statusFilter]);

  useEffect(() => {
    const token = getAuthToken();
    if (!token || !activeEvent?.id) {
      setReport(null);
      setReadiness(null);
      return;
    }
    void Promise.all([
      authorizedRequest<EventReport>(`/api/v1/events/${activeEvent.id}/report`, token),
      authorizedRequest<EventReadiness>(`/api/v1/events/${activeEvent.id}/readiness`, token)
    ])
      .then(([reportResult, readinessResult]) => {
        setReport(reportResult);
        setReadiness(readinessResult);
      })
      .catch(() => {
        setReport(null);
        setReadiness(null);
      });
  }, [activeEvent?.id]);

  function readinessLabel(reason: string) {
    switch (reason) {
      case "location_missing":
        return "Location missing";
      case "schedule_invalid":
        return "Schedule invalid";
      case "ticket_types_missing":
        return "Ticket types missing";
      case "registrations_missing":
        return "Registrations missing";
      case "attendance_missing":
        return "Attendance missing";
      case "reminders_missing":
        return "Reminders missing";
      case "launch_window_without_reminder":
        return "Launch window without reminder";
      case "event_past_end_time":
        return "Event past end time";
      case "waitlist_pending":
        return "Waitlist pending";
      case "capacity_near_full":
        return "Capacity nearly full";
      default:
        return reason;
    }
  }

  async function handleCreateEvent(formData: FormData) {
    const token = getAuthToken();
    if (!token) return;
    setMessage("Creating event...");
    try {
      await authorizedRequest("/api/v1/events", token, {
        method: "POST",
        body: JSON.stringify({
          name: String(formData.get("name") ?? "").trim(),
          slug: String(formData.get("slug") ?? "").trim(),
          description: String(formData.get("description") ?? "").trim() || undefined,
          location: String(formData.get("location") ?? "").trim(),
          startAt: toIsoDate(formData.get("startAt")),
          endAt: toIsoDate(formData.get("endAt")),
          capacity: Number(formData.get("capacity") ?? 100),
          registrationMode: String(formData.get("registrationMode") ?? "OPEN"),
          status: String(formData.get("status") ?? "DRAFT")
        })
      });
      setMessage("Event created.");
      setPage(1);
      await loadEvents();
    } catch (requestError) {
      setMessage(requestError instanceof Error ? requestError.message : "Unable to create event.");
    }
  }

  async function handleUpdateEvent(formData: FormData) {
    const token = getAuthToken();
    if (!token || !activeEvent) return;
    setMessage("Saving event...");
    try {
      await authorizedRequest(`/api/v1/events/${activeEvent.id}`, token, {
        method: "PATCH",
        body: JSON.stringify({
          name: String(formData.get("name") ?? "").trim(),
          slug: String(formData.get("slug") ?? "").trim(),
          description: String(formData.get("description") ?? "").trim() || undefined,
          location: String(formData.get("location") ?? "").trim(),
          startAt: toIsoDate(formData.get("startAt")),
          endAt: toIsoDate(formData.get("endAt")),
          capacity: Number(formData.get("capacity") ?? activeEvent.capacity),
          registrationMode: String(formData.get("registrationMode") ?? activeEvent.registrationMode),
          status: String(formData.get("status") ?? activeEvent.status)
        })
      });
      setMessage("Event updated.");
      await loadEvents(activeEvent.id);
    } catch (requestError) {
      setMessage(requestError instanceof Error ? requestError.message : "Unable to update event.");
    }
  }

  async function handleRegisterAttendee(formData: FormData) {
    const token = getAuthToken();
    if (!token || !activeEvent) return;
    setMessage("Registering attendee...");
    try {
      await authorizedRequest(`/api/v1/events/${activeEvent.id}/registrations`, token, {
        method: "POST",
        body: JSON.stringify({
          attendeeName: String(formData.get("attendeeName") ?? "").trim(),
          attendeeEmail: String(formData.get("attendeeEmail") ?? "").trim(),
          attendeePhone: String(formData.get("attendeePhone") ?? "").trim() || undefined,
          ticketType: String(formData.get("ticketType") ?? "GENERAL"),
          status: String(formData.get("registrationStatus") ?? "REGISTERED"),
          notes: String(formData.get("notes") ?? "").trim() || undefined
        })
      });
      setMessage("Attendee registered.");
      await loadEvents(activeEvent.id);
    } catch (requestError) {
      setMessage(requestError instanceof Error ? requestError.message : "Unable to register attendee.");
    }
  }

  async function handleCreateTicketType(formData: FormData) {
    const token = getAuthToken();
    if (!token || !activeEvent) return;
    setMessage("Creating ticket type...");
    try {
      await authorizedRequest(`/api/v1/events/${activeEvent.id}/ticket-types`, token, {
        method: "POST",
        body: JSON.stringify({
          name: String(formData.get("name") ?? "").trim(),
          priceInr: Number(formData.get("priceInr") ?? 0),
          capacity: String(formData.get("capacity") ?? "").trim()
            ? Number(formData.get("capacity") ?? 0)
            : undefined
        })
      });
      setMessage("Ticket type created.");
      await loadEvents(activeEvent.id);
    } catch (requestError) {
      setMessage(requestError instanceof Error ? requestError.message : "Unable to create ticket type.");
    }
  }

  async function handleCreateReminder(formData: FormData) {
    const token = getAuthToken();
    if (!token || !activeEvent) return;
    setMessage("Creating reminders...");
    try {
      await authorizedRequest(`/api/v1/events/${activeEvent.id}/reminders`, token, {
        method: "POST",
        body: JSON.stringify({
          channel: String(formData.get("channel") ?? "EMAIL"),
          message: String(formData.get("reminderMessage") ?? "").trim(),
          sendAt: toIsoDate(formData.get("sendAt"))
        })
      });
      setMessage("Reminder batch created.");
      await loadEvents(activeEvent.id);
    } catch (requestError) {
      setMessage(requestError instanceof Error ? requestError.message : "Unable to create reminders.");
    }
  }

  async function handleUpdateRegistration(registrationId: string, formData: FormData) {
    const token = getAuthToken();
    if (!token || !activeEvent) return;
    setMessage("Updating registration...");
    try {
      await authorizedRequest(`/api/v1/events/${activeEvent.id}/registrations/${registrationId}/status`, token, {
        method: "POST",
        body: JSON.stringify({
          status: String(formData.get("registrationActionStatus") ?? "CONFIRMED"),
          notes: String(formData.get("registrationActionNotes") ?? "").trim() || undefined
        })
      });
      setMessage("Registration updated.");
      await loadEvents(activeEvent.id);
    } catch (requestError) {
      setMessage(requestError instanceof Error ? requestError.message : "Unable to update registration.");
    }
  }

  async function handleDownloadCalendar() {
    if (!activeEvent || typeof window === "undefined") return;
    const formatDate = (value: string) =>
      new Date(value).toISOString().replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z");
    const ics = [
      "BEGIN:VCALENDAR",
      "VERSION:2.0",
      "PRODID:-//StepUp//Events//EN",
      "BEGIN:VEVENT",
      `UID:${activeEvent.id}@stepup.local`,
      `DTSTAMP:${formatDate(new Date().toISOString())}`,
      `DTSTART:${formatDate(activeEvent.startAt)}`,
      `DTEND:${formatDate(activeEvent.endAt)}`,
      `SUMMARY:${escapeIcsValue(activeEvent.name)}`,
      `DESCRIPTION:${escapeIcsValue(activeEvent.description ?? "StepUp event")}`,
      `LOCATION:${escapeIcsValue(activeEvent.location)}`,
      "END:VEVENT",
      "END:VCALENDAR"
    ].join("\r\n");

    const blob = new Blob([ics], { type: "text/calendar;charset=utf-8" });
    const url = window.URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${activeEvent.slug || "event"}.ics`;
    link.click();
    window.URL.revokeObjectURL(url);
    setMessage("Calendar file downloaded.");
  }

  async function handleExportEvents(format: "json" | "csv") {
    const token = getAuthToken();
    if (!token) {
      setMessage("Sign in first to export events.");
      return;
    }

    setMessage(`Exporting events ${format.toUpperCase()}...`);

    try {
      const response = await authorizedRequest<EventsExportResponse>(`/api/v1/events/export?format=${format}`, token);
      const content = format === "json" ? JSON.stringify(response.data, null, 2) : String(response.data ?? "");
      downloadFile(
        `events-export-${new Date(response.generatedAt).toISOString().slice(0, 10)}.${format}`,
        content,
        format === "json" ? "application/json;charset=utf-8" : "text/csv;charset=utf-8"
      );
      setMessage(`Events ${format.toUpperCase()} exported.`);
    } catch (requestError) {
      setMessage(requestError instanceof Error ? requestError.message : "Unable to export events.");
    }
  }

  return (
    <SiteFrame>
      <section className="page-hero compact-hero">
        <div className="page-copy">
          <div className="eyebrow">StepUp Events</div>
          <h1>Run events with registrations, tickets, reminders, and analytics.</h1>
          <p>This slice now covers ticket types, reminder batches, stronger attendance analytics, and calendar export.</p>
          <div className="hero-actions">
            <Link className="button button-primary" href="/workspace/campaigns">Open Campaigns</Link>
            <Link className="button button-secondary" href="/workspace">Workspace hub</Link>
            <button className="button button-secondary" type="button" onClick={() => void handleExportEvents("json")}>
              Export JSON
            </button>
            <button className="button button-secondary" type="button" onClick={() => void handleExportEvents("csv")}>
              Export CSV
            </button>
          </div>
        </div>
      </section>

      <section className="section workspace-grid">
        <article className="panel auth-card">
          <div className="eyebrow">Summary</div>
          <h2>Events snapshot</h2>
          <div className="workspace-metrics">
            <div><strong>Total</strong><p>{summary?.totalEvents ?? 0}</p></div>
            <div><strong>Published</strong><p>{summary?.publishedEvents ?? 0}</p></div>
            <div><strong>Completed</strong><p>{summary?.completedEvents ?? 0}</p></div>
            <div><strong>Regs</strong><p>{summary?.totalRegistrations ?? 0}</p></div>
          </div>
          <div className="workspace-list">
            <div className="workspace-list-item"><div><strong>Attended</strong><p>Registrants that showed up</p></div><span>{summary?.attendedRegistrations ?? 0}</span></div>
            <div className="workspace-list-item"><div><strong>Waitlisted</strong><p>Pending overflow seats</p></div><span>{summary?.waitlistedRegistrations ?? 0}</span></div>
            <div className="workspace-list-item"><div><strong>Reminders sent</strong><p>All event reminder batches</p></div><span>{summary?.sentReminders ?? 0}</span></div>
          </div>
          {opsQueue ? (
            <>
              <div className="workspace-metrics">
                <div><strong>Ops items</strong><p>{opsQueue.totals.items}</p></div>
                <div><strong>Critical</strong><p>{opsQueue.totals.critical}</p></div>
                <div><strong>High</strong><p>{opsQueue.totals.high}</p></div>
                <div><strong>Blocked</strong><p>{opsQueue.totals.blockedEvents}</p></div>
                <div><strong>Waitlist</strong><p>{opsQueue.totals.waitlistEvents}</p></div>
              </div>
              <div className="workspace-list">
                {opsQueue.items.length ? opsQueue.items.map((item) => (
                  <button
                    key={item.eventId}
                    type="button"
                    className="workspace-list-item workspace-list-button"
                    onClick={() => setActiveEventId(item.eventId)}
                  >
                    <div>
                      <strong>{item.eventName}</strong>
                      <p>{item.status} | {item.priority.toUpperCase()} priority</p>
                      <p>{item.location}</p>
                      <p>{item.reasons.map(readinessLabel).join(", ")}</p>
                    </div>
                    <span>{item.waitlisted} waitlist</span>
                  </button>
                )) : <p className="muted">No event ops issues are waiting right now.</p>}
              </div>
            </>
          ) : null}
        </article>

        <article className="panel auth-card">
          <div className="eyebrow">Create</div>
          <h2>New event</h2>
          <form className="auth-form workspace-form" action={(fd) => void handleCreateEvent(fd)}>
            <label className="field"><span>Name</span><input name="name" placeholder="Launch day webinar" required /></label>
            <label className="field"><span>Slug</span><input name="slug" placeholder="launch-day-webinar" required /></label>
            <label className="field"><span>Description</span><textarea name="description" rows={3} placeholder="Describe the event program and audience." /></label>
            <label className="field"><span>Location</span><input name="location" placeholder="Mumbai HQ / Zoom" required /></label>
            <label className="field"><span>Start at</span><input name="startAt" type="datetime-local" required /></label>
            <label className="field"><span>End at</span><input name="endAt" type="datetime-local" required /></label>
            <label className="field"><span>Capacity</span><input name="capacity" type="number" min="1" defaultValue={100} /></label>
            <label className="field"><span>Registration mode</span><input name="registrationMode" defaultValue="OPEN" /></label>
            <label className="field"><span>Status</span><select name="status" defaultValue="DRAFT">{eventStatuses.map((status) => <option key={status} value={status}>{status}</option>)}</select></label>
            <button className="button button-secondary" type="submit">Create event</button>
          </form>
        </article>

        <article className="panel auth-card">
          <div className="eyebrow">Events</div>
          <h2>Upcoming and active</h2>
          <form className="auth-form workspace-form" action={(formData) => { setQuery(String(formData.get("q") ?? "").trim()); setPage(1); }}>
            <label className="field"><span>Search</span><input name="q" defaultValue={query} placeholder="Search event, slug, location, or description" /></label>
            <label className="field"><span>Status</span><select value={statusFilter} onChange={(event) => { setStatusFilter(event.target.value); setPage(1); }}><option value="ALL">ALL</option>{eventStatuses.map((status) => <option key={status} value={status}>{status}</option>)}</select></label>
            <button className="button button-secondary" type="submit">Refresh list</button>
          </form>
          <div className="workspace-list">
            {events.length ? events.map((event) => (
              <button key={event.id} type="button" className={`workspace-list-item workspace-list-button${activeEvent?.id === event.id ? " is-active" : ""}`} onClick={() => setActiveEventId(event.id)}>
                <div>
                  <strong>{event.name}</strong>
                  <p>{event.slug}</p>
                  <p>{event.location} | {event.registrationCounts.total} registrations | {event.seatsRemaining} seats left</p>
                  <p>{event.ticketTypes.length} ticket types | {event.reminderCounts.sent} reminders sent</p>
                </div>
                <span>{event.status}</span>
              </button>
            )) : <p className="muted">{loading ? "Loading events..." : "No events yet."}</p>}
          </div>
          <div className="hero-actions">
            <button className="button button-secondary" type="button" disabled={page <= 1} onClick={() => setPage((current) => Math.max(1, current - 1))}>Previous events</button>
            <button className="button button-secondary" type="button" disabled={!hasNextPage} onClick={() => setPage((current) => current + 1)}>Next events</button>
          </div>
        </article>

        <article className="panel auth-card workspace-wide">
          <div className="eyebrow">Event detail</div>
          <h2>{activeEvent?.name ?? "Choose an event"}</h2>
          {activeEvent ? (
            <>
              <div className="build-runtime-grid">
                <div className="workspace-list-item"><div><strong>Schedule</strong><p>{new Date(activeEvent.startAt).toLocaleString()}</p></div><span>{new Date(activeEvent.endAt).toLocaleString()}</span></div>
                <div className="workspace-list-item"><div><strong>Capacity</strong><p>{activeEvent.capacity} seats</p></div><span>{activeEvent.registrationMode}</span></div>
                <div className="workspace-list-item"><div><strong>Registrations</strong><p>{activeEvent.registrationCounts.total} signed up</p></div><span>{activeEvent.status}</span></div>
                <div className="workspace-list-item"><div><strong>Revenue potential</strong><p>INR {Math.round(activeEvent.totalTicketRevenuePotential ?? 0)}</p></div><span>{activeEvent.ticketTypes.length} ticket types</span></div>
              </div>
              <div className="hero-actions">
                <button className="button button-secondary" type="button" onClick={() => void handleDownloadCalendar()}>Download calendar file</button>
              </div>

              <form className="auth-form workspace-form" action={(fd) => void handleUpdateEvent(fd)}>
                <label className="field"><span>Name</span><input name="name" defaultValue={activeEvent.name} required /></label>
                <label className="field"><span>Slug</span><input name="slug" defaultValue={activeEvent.slug} required /></label>
                <label className="field"><span>Description</span><textarea name="description" rows={3} defaultValue={activeEvent.description ?? ""} /></label>
                <label className="field"><span>Location</span><input name="location" defaultValue={activeEvent.location} required /></label>
                <label className="field"><span>Start at</span><input name="startAt" type="datetime-local" defaultValue={toDatetimeLocalValue(activeEvent.startAt)} required /></label>
                <label className="field"><span>End at</span><input name="endAt" type="datetime-local" defaultValue={toDatetimeLocalValue(activeEvent.endAt)} required /></label>
                <label className="field"><span>Capacity</span><input name="capacity" type="number" min="1" defaultValue={activeEvent.capacity} /></label>
                <label className="field"><span>Registration mode</span><input name="registrationMode" defaultValue={activeEvent.registrationMode} /></label>
                <label className="field"><span>Status</span><select name="status" defaultValue={activeEvent.status}>{eventStatuses.map((status) => <option key={status} value={status}>{status}</option>)}</select></label>
                <button className="button button-primary" type="submit">Save event</button>
              </form>

              <form className="auth-form workspace-form" action={(fd) => void handleCreateTicketType(fd)}>
                <label className="field"><span>Ticket name</span><input name="name" placeholder="VIP" required /></label>
                <label className="field"><span>Price (INR)</span><input name="priceInr" type="number" min="0" defaultValue={0} /></label>
                <label className="field"><span>Capacity</span><input name="capacity" type="number" min="1" /></label>
                <button className="button button-secondary" type="submit">Add ticket type</button>
              </form>

              <form className="auth-form workspace-form" action={(fd) => void handleRegisterAttendee(fd)}>
                <label className="field"><span>Attendee name</span><input name="attendeeName" placeholder="Priya Sharma" required /></label>
                <label className="field"><span>Attendee email</span><input name="attendeeEmail" type="email" placeholder="priya@example.com" required /></label>
                <label className="field"><span>Attendee phone</span><input name="attendeePhone" placeholder="+91 90000 00000" /></label>
                <label className="field"><span>Ticket type</span><select name="ticketType" defaultValue={activeEvent.ticketTypes[0]?.name ?? "GENERAL"}>{activeEvent.ticketTypes.length ? activeEvent.ticketTypes.map((ticket) => <option key={ticket.id} value={ticket.name}>{ticket.name}</option>) : <option value="GENERAL">GENERAL</option>}</select></label>
                <label className="field"><span>Registration status</span><select name="registrationStatus" defaultValue="REGISTERED">{registrationStatuses.map((status) => <option key={status} value={status}>{status}</option>)}</select></label>
                <label className="field"><span>Notes</span><textarea name="notes" rows={3} placeholder="Dietary note, segment, or follow-up context." /></label>
                <button className="button button-secondary" type="submit">Add registration</button>
              </form>

              <form className="auth-form workspace-form" action={(fd) => void handleCreateReminder(fd)}>
                <label className="field"><span>Channel</span><select name="channel" defaultValue="EMAIL"><option value="EMAIL">EMAIL</option><option value="SMS">SMS</option><option value="WHATSAPP">WHATSAPP</option><option value="PUSH">PUSH</option></select></label>
                <label className="field"><span>Send at</span><input name="sendAt" type="datetime-local" /></label>
                <label className="field"><span>Reminder message</span><textarea name="reminderMessage" rows={3} placeholder="Reminder: your event starts in 2 hours." required /></label>
                <button className="button button-secondary" type="submit">Create reminders</button>
              </form>

              {report ? (
                <div className="build-runtime-grid">
                  <div className="workspace-list-item"><div><strong>Confirmed rate</strong><p>{report.confirmedRate}%</p></div><span>{report.totalRegistrations} regs</span></div>
                  <div className="workspace-list-item"><div><strong>Attendance rate</strong><p>{report.attendanceRate}%</p></div><span>{report.sentReminders} reminders sent</span></div>
                  <div className="workspace-list-item"><div><strong>Pending reminders</strong><p>{report.pendingReminders}</p></div><span>{Object.keys(report.registrationsByTicket).length} ticket groups</span></div>
                </div>
              ) : null}
              {readiness ? (
                <div className="workspace-list">
                  <div className="workspace-list-item">
                    <div>
                      <strong>{readiness.isReady ? "Event ready" : "Event blocked"}</strong>
                      <p>{readiness.blockers.length} blockers | {readiness.warnings.length} warnings</p>
                      <p>{readiness.nextWindowHours.toFixed(1)} hours until start</p>
                    </div>
                    <span>{readiness.waitlisted} waitlisted</span>
                  </div>
                  {readiness.blockers.map((blocker) => (
                    <div className="workspace-list-item" key={`blocker-${blocker}`}>
                      <div>
                        <strong>Blocker</strong>
                        <p>{readinessLabel(blocker)}</p>
                      </div>
                    </div>
                  ))}
                  {readiness.warnings.map((warning) => (
                    <div className="workspace-list-item" key={`warning-${warning}`}>
                      <div>
                        <strong>Warning</strong>
                        <p>{readinessLabel(warning)}</p>
                      </div>
                    </div>
                  ))}
                </div>
              ) : null}

              <div className="workspace-list">
                {activeEvent.ticketTypes.length ? activeEvent.ticketTypes.map((ticket) => (
                  <div className="workspace-list-item" key={ticket.id}>
                    <div>
                      <strong>{ticket.name}</strong>
                      <p>INR {ticket.priceInr} | sold {ticket.soldCount}</p>
                    </div>
                    <span>{ticket.capacity ?? "No cap"}</span>
                  </div>
                )) : <p className="muted">No ticket types yet.</p>}
              </div>

              <div className="workspace-list">
                {activeEvent.registrations.length ? activeEvent.registrations.map((registration) => (
                  <div className="workspace-list-item" key={registration.id}>
                    <div>
                      <strong>{registration.attendeeName}</strong>
                      <p>{registration.attendeeEmail}</p>
                      <p>{registration.ticketType} | {registration.status}</p>
                    </div>
                    <div className="workspace-inline-actions">
                      <button className="button button-secondary" type="button" onClick={() => { const formData = new FormData(); formData.set("registrationActionStatus", "CONFIRMED"); formData.set("registrationActionNotes", registration.notes ?? ""); void handleUpdateRegistration(registration.id, formData); }}>Confirm</button>
                      <button className="button button-secondary" type="button" onClick={() => { const formData = new FormData(); formData.set("registrationActionStatus", "ATTENDED"); formData.set("registrationActionNotes", registration.notes ?? ""); void handleUpdateRegistration(registration.id, formData); }}>Check in</button>
                      <button className="button button-secondary" type="button" onClick={() => { const formData = new FormData(); formData.set("registrationActionStatus", "WAITLISTED"); formData.set("registrationActionNotes", registration.notes ?? ""); void handleUpdateRegistration(registration.id, formData); }}>Waitlist</button>
                    </div>
                  </div>
                )) : <p className="muted">No registrations yet.</p>}
              </div>

              <div className="workspace-list">
                {activeEvent.reminders.length ? activeEvent.reminders.slice(0, 12).map((reminder) => (
                  <div className="workspace-list-item" key={reminder.id}>
                    <div>
                      <strong>{reminder.channel}</strong>
                      <p>{reminder.message}</p>
                      <p>{new Date(reminder.sendAt).toLocaleString()}</p>
                    </div>
                    <span>{reminder.status}</span>
                  </div>
                )) : <p className="muted">No reminders yet.</p>}
              </div>
            </>
          ) : (
            <p className="muted">{loading ? "Loading event detail..." : "Choose an event to inspect."}</p>
          )}
          {message ? <p className="muted">{message}</p> : null}
          {error ? <p className="form-error">{error}</p> : null}
        </article>
      </section>
    </SiteFrame>
  );
}
