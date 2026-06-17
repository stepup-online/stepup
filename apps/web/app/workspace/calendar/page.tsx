"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { SiteFrame } from "../../../components/site-frame";
import { authorizedRequest } from "../../../lib/auth/api";
import { getAuthToken } from "../../../lib/auth/storage";

type CalendarEvent = {
  id: string;
  sourceEventId?: string;
  calendarName: string;
  title: string;
  description: string | null;
  startAt?: string;
  endAt?: string;
  instanceStartAt?: string;
  instanceEndAt?: string;
  location: string | null;
  status: string;
  meetRoomId: string | null;
  recurrenceRule: string | null;
  attendees?: string[] | null;
  attendeeStatuses?: Array<{
    email: string;
    status: "PENDING" | "ACCEPTED" | "TENTATIVE" | "DECLINED";
    respondedAt: string | null;
  }> | null;
  reminderMinutes?: number[] | null;
  resourceRefs?: string[] | null;
  reminderAutomationState?: string | null;
  lastReminderSweepAt?: string | null;
  color?: string | null;
  isAllDay?: boolean;
};

type CalendarSummary = {
  total: number;
  confirmed: number;
  tentative: number;
  withMeet: number;
};

type CalendarAvailability = {
  items: CalendarEvent[];
  freeSlots: Array<{
    startAt: string;
    endAt: string;
    durationMinutes: number;
  }>;
  meta: {
    total: number;
    busyHours: number;
  };
};

type ReminderQueueItem = {
  eventId: string;
  title: string;
  calendarName: string;
  reminderMinutes: number;
  sendAt: string;
  startAt: string;
  attendees: string[];
  status: string;
  deliveryState: "QUEUED" | "DUE" | "SENT";
};

type ResourceSummaryItem = {
  resourceRef: string;
  bookings: number;
  nextEventTitle: string | null;
  nextStartAt: string | null;
};

type CalendarReport = {
  totals: {
    events: number;
    meetLinked: number;
    recurringInstances: number;
    busyHours: number;
    acceptedAttendees: number;
    pendingAttendees: number;
  };
  calendarMix: Array<{
    calendarName: string;
    count: number;
  }>;
  nextEvents: CalendarEvent[];
};

type CalendarConflictReport = {
  totals: {
    conflicts: number;
    attendeeConflicts: number;
    resourceConflicts: number;
    calendarConflicts: number;
  };
  items: Array<{
    eventId: string;
    title: string;
    calendarName: string;
    startAt: string;
    endAt: string;
    attendeeOverlap: string[];
    resourceOverlap: string[];
    calendarCollision: boolean;
    severity: string;
  }>;
  suggestedFreeSlots: Array<{
    startAt: string;
    endAt: string;
    durationMinutes: number;
  }>;
};

type CalendarBookingPlan = {
  totals: {
    freeSlots: number;
    suggested: number;
  };
  suggestions: Array<{
    startAt: string;
    endAt: string;
    durationMinutes: number;
    score: number;
    fit: "best" | "good" | "tight";
    reasons: string[];
  }>;
};

type CalendarEventReadiness = {
  eventId: string;
  title: string;
  status: string;
  ready: boolean;
  blockers: string[];
  warnings: string[];
  conflicts: CalendarConflictReport;
  summary: {
    attendeeCount: number;
    acceptedAttendees: number;
    tentativeAttendees: number;
    declinedAttendees: number;
    pendingAttendees: number;
    reminderCount: number;
    resourceCount: number;
    hasVenue: boolean;
    durationMinutes: number;
  };
};

type CalendarReminderSweepResult = {
  scanned: number;
  queued: number;
  alreadySent: number;
  sweptAt: string;
};

type CalendarOpsQueue = {
  items: Array<{
    eventId: string;
    title: string;
    priority: "critical" | "high" | "medium";
    reasons: string[];
    recommendedAction: string;
    status: string;
    startAt: string;
    calendarName: string;
    blockerCount: number;
    warningCount: number;
  }>;
  counts: {
    critical: number;
    high: number;
    medium: number;
  };
};

type MeetRoomOption = {
  id: string;
  name: string;
  slug: string;
  status: string;
  scheduledStartAt: string | null;
  scheduledEndAt: string | null;
};

type MeetRoomListResponse = {
  items: MeetRoomOption[];
  meta: {
    page: number;
    pageSize: number;
    total: number;
    hasNextPage: boolean;
  };
};

type CalendarView = "month" | "week" | "day";

const calendarHero = "/assets/generated/Business_software_visual_motifs_4c5851560a.jpeg";

function startOfDay(date: Date) {
  const next = new Date(date);
  next.setHours(0, 0, 0, 0);
  return next;
}

function endOfDay(date: Date) {
  const next = new Date(date);
  next.setHours(23, 59, 59, 999);
  return next;
}

function addDays(date: Date, days: number) {
  const next = new Date(date);
  next.setDate(next.getDate() + days);
  return next;
}

function startOfWeek(date: Date) {
  const next = startOfDay(date);
  const diff = (next.getDay() + 6) % 7;
  next.setDate(next.getDate() - diff);
  return next;
}

function startOfMonth(date: Date) {
  return new Date(date.getFullYear(), date.getMonth(), 1);
}

function endOfMonth(date: Date) {
  return new Date(date.getFullYear(), date.getMonth() + 1, 0, 23, 59, 59, 999);
}

function toLocalInputValue(value: string) {
  return new Date(value).toISOString().slice(0, 16);
}

function getEventStart(event: CalendarEvent) {
  return new Date(event.instanceStartAt ?? event.startAt ?? new Date().toISOString());
}

function getEventEnd(event: CalendarEvent) {
  return new Date(event.instanceEndAt ?? event.endAt ?? new Date().toISOString());
}

function formatShortDate(date: Date) {
  return date.toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short" });
}

function formatMonthLabel(date: Date) {
  return date.toLocaleDateString("en-IN", { month: "long", year: "numeric" });
}

export default function WorkspaceCalendarPage() {
  const [events, setEvents] = useState<CalendarEvent[]>([]);
  const [summary, setSummary] = useState<CalendarSummary | null>(null);
  const [availability, setAvailability] = useState<CalendarAvailability | null>(null);
  const [reminders, setReminders] = useState<ReminderQueueItem[]>([]);
  const [resources, setResources] = useState<ResourceSummaryItem[]>([]);
  const [report, setReport] = useState<CalendarReport | null>(null);
  const [createConflictReport, setCreateConflictReport] = useState<CalendarConflictReport | null>(null);
  const [updateConflictReport, setUpdateConflictReport] = useState<CalendarConflictReport | null>(null);
  const [bookingPlan, setBookingPlan] = useState<CalendarBookingPlan | null>(null);
  const [eventReadiness, setEventReadiness] = useState<CalendarEventReadiness | null>(null);
  const [opsQueue, setOpsQueue] = useState<CalendarOpsQueue | null>(null);
  const [meetRooms, setMeetRooms] = useState<MeetRoomOption[]>([]);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeEventId, setActiveEventId] = useState("");
  const [view, setView] = useState<CalendarView>("week");
  const [anchorDate, setAnchorDate] = useState(startOfDay(new Date()));
  const createFormRef = useRef<HTMLFormElement | null>(null);
  const updateFormRef = useRef<HTMLFormElement | null>(null);

  const activeEvent = events.find((event) => (event.sourceEventId ?? event.id) === activeEventId) ?? events[0] ?? null;
  const activeMeetRoom = meetRooms.find((room) => room.id === activeEvent?.meetRoomId) ?? null;

  const viewRange = useMemo(() => {
    if (view === "day") {
      return {
        start: startOfDay(anchorDate),
        end: endOfDay(anchorDate)
      };
    }

    if (view === "week") {
      const start = startOfWeek(anchorDate);
      return {
        start,
        end: endOfDay(addDays(start, 6))
      };
    }

    return {
      start: startOfWeek(startOfMonth(anchorDate)),
      end: endOfDay(addDays(startOfWeek(endOfMonth(anchorDate)), 6))
    };
  }, [anchorDate, view]);

  async function loadEvents() {
    const token = getAuthToken();

    if (!token) {
      setError("Sign in first to open StepUp Calendar.");
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const query = new URLSearchParams({
        dateFrom: viewRange.start.toISOString(),
        dateTo: viewRange.end.toISOString(),
        expandRecurring: "true"
      });

      const [result, summaryResult, opsQueueResult, meetRoomsResult] = await Promise.all([
        authorizedRequest<CalendarEvent[]>(`/api/v1/calendar/events?${query.toString()}`, token),
        authorizedRequest<CalendarSummary>("/api/v1/calendar/summary", token),
        authorizedRequest<CalendarOpsQueue>("/api/v1/calendar/ops-queue", token),
        authorizedRequest<MeetRoomListResponse>("/api/v1/meet/rooms?page=1&pageSize=50", token)
      ]);
      const [reminderResult, resourceResult, reportResult] = await Promise.all([
        authorizedRequest<ReminderQueueItem[]>(
          `/api/v1/calendar/reminders?dateFrom=${encodeURIComponent(viewRange.start.toISOString())}&dateTo=${encodeURIComponent(viewRange.end.toISOString())}`,
          token
        ),
        authorizedRequest<ResourceSummaryItem[]>(
          `/api/v1/calendar/resources?dateFrom=${encodeURIComponent(viewRange.start.toISOString())}&dateTo=${encodeURIComponent(viewRange.end.toISOString())}`,
          token
        ),
        authorizedRequest<CalendarReport>(
          `/api/v1/calendar/report?dateFrom=${encodeURIComponent(viewRange.start.toISOString())}&dateTo=${encodeURIComponent(viewRange.end.toISOString())}`,
          token
        )
      ]);

      setEvents(result);
      setSummary(summaryResult);
      setOpsQueue(opsQueueResult);
      setMeetRooms(meetRoomsResult.items);
      setReminders(reminderResult);
      setResources(resourceResult);
      setReport(reportResult);
      if (!activeEventId && result[0]) {
        setActiveEventId(result[0].sourceEventId ?? result[0].id);
      }
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Unable to load calendar events.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadEvents();
  }, [viewRange.start.getTime(), viewRange.end.getTime()]);

  useEffect(() => {
    const token = getAuthToken();
    if (!token || !activeEvent) {
      setEventReadiness(null);
      return;
    }

    void authorizedRequest<CalendarEventReadiness>(
      `/api/v1/calendar/events/${activeEvent.sourceEventId ?? activeEvent.id}/readiness`,
      token
    )
      .then((result) => setEventReadiness(result))
      .catch(() => setEventReadiness(null));
  }, [activeEvent?.id, activeEvent?.sourceEventId]);

  async function handleCreateEvent(formData: FormData) {
    const token = getAuthToken();
    if (!token) {
      setMessage("Sign in again to create events.");
      return;
    }

    setMessage("Creating calendar event...");

    const selectedMeetRoomId = String(formData.get("meetRoomId") ?? "").trim() || undefined;
    const createMeetRoom = !selectedMeetRoomId && String(formData.get("createMeetRoom") ?? "") === "on";

    try {
      await authorizedRequest("/api/v1/calendar/events", token, {
        method: "POST",
        body: JSON.stringify({
          calendarName: String(formData.get("calendarName") ?? "Work").trim(),
          title: String(formData.get("title") ?? "").trim(),
          description: String(formData.get("description") ?? "").trim() || undefined,
          startAt: new Date(String(formData.get("startAt") ?? "")).toISOString(),
          endAt: new Date(String(formData.get("endAt") ?? "")).toISOString(),
          location: String(formData.get("location") ?? "").trim() || undefined,
          recurrenceRule: String(formData.get("recurrenceRule") ?? "").trim() || undefined,
          attendees: String(formData.get("attendees") ?? "")
            .split(",")
            .map((value) => value.trim())
            .filter(Boolean),
          reminderMinutes: String(formData.get("reminderMinutes") ?? "")
            .split(",")
            .map((value) => Number(value.trim()))
            .filter((value) => Number.isFinite(value)),
          resourceRefs: String(formData.get("resourceRefs") ?? "")
            .split(",")
            .map((value) => value.trim())
            .filter(Boolean),
          meetRoomId: selectedMeetRoomId,
          createMeetRoom,
          allowConflicts: String(formData.get("allowConflicts") ?? "") === "on"
        })
      });

      setMessage("Calendar event created.");
      setCreateConflictReport(null);
      await loadEvents();
    } catch (requestError) {
      setMessage(requestError instanceof Error ? requestError.message : "Unable to create event.");
    }
  }

  async function handleUpdateEvent(formData: FormData) {
    const token = getAuthToken();
    if (!token || !activeEvent) {
      setMessage("Choose an event first.");
      return;
    }

    setMessage("Saving event changes...");

    const selectedMeetRoomId = String(formData.get("meetRoomId") ?? "").trim();
    const createMeetRoom = !selectedMeetRoomId && String(formData.get("createMeetRoom") ?? "") === "on";

    try {
      await authorizedRequest(`/api/v1/calendar/events/${activeEvent.sourceEventId ?? activeEvent.id}`, token, {
        method: "PUT",
        body: JSON.stringify({
          calendarName: String(formData.get("calendarName") ?? activeEvent.calendarName).trim(),
          title: String(formData.get("title") ?? activeEvent.title).trim(),
          description: String(formData.get("description") ?? "").trim() || null,
          startAt: new Date(String(formData.get("startAt") ?? getEventStart(activeEvent).toISOString())).toISOString(),
          endAt: new Date(String(formData.get("endAt") ?? getEventEnd(activeEvent).toISOString())).toISOString(),
          location: String(formData.get("location") ?? "").trim() || null,
          color: String(formData.get("color") ?? "").trim() || undefined,
          isAllDay: String(formData.get("isAllDay") ?? "") === "on",
          recurrenceRule: String(formData.get("recurrenceRule") ?? "").trim() || null,
          attendees: String(formData.get("attendees") ?? "")
            .split(",")
            .map((value) => value.trim())
            .filter(Boolean),
          reminderMinutes: String(formData.get("reminderMinutes") ?? "")
            .split(",")
            .map((value) => Number(value.trim()))
            .filter((value) => Number.isFinite(value)),
          resourceRefs: String(formData.get("resourceRefs") ?? "")
            .split(",")
            .map((value) => value.trim())
            .filter(Boolean),
          status: String(formData.get("status") ?? activeEvent.status),
          meetRoomId: selectedMeetRoomId || null,
          createMeetRoom,
          allowConflicts: String(formData.get("allowConflicts") ?? "") === "on"
        })
      });

      setMessage("Event updated.");
      setUpdateConflictReport(null);
      await loadEvents();
    } catch (requestError) {
      setMessage(requestError instanceof Error ? requestError.message : "Unable to update event.");
    }
  }

  async function handleDuplicateEvent() {
    const token = getAuthToken();
    if (!token || !activeEvent) {
      setMessage("Choose an event first.");
      return;
    }

    setMessage("Duplicating event...");

    try {
      const duplicated = await authorizedRequest<CalendarEvent>(
        `/api/v1/calendar/events/${activeEvent.sourceEventId ?? activeEvent.id}/duplicate`,
        token,
        { method: "POST" }
      );
      setMessage("Event duplicated.");
      setActiveEventId(duplicated.id);
      await loadEvents();
    } catch (requestError) {
      setMessage(requestError instanceof Error ? requestError.message : "Unable to duplicate event.");
    }
  }

  async function handleDeleteEvent() {
    const token = getAuthToken();
    if (!token || !activeEvent) {
      setMessage("Choose an event first.");
      return;
    }

    setMessage("Deleting event...");

    try {
      await authorizedRequest(`/api/v1/calendar/events/${activeEvent.sourceEventId ?? activeEvent.id}`, token, {
        method: "DELETE"
      });
      setActiveEventId("");
      setMessage("Event deleted.");
      await loadEvents();
    } catch (requestError) {
      setMessage(requestError instanceof Error ? requestError.message : "Unable to delete event.");
    }
  }

  async function handleAttendeeResponse(
    email: string,
    status: "PENDING" | "ACCEPTED" | "TENTATIVE" | "DECLINED"
  ) {
    const token = getAuthToken();
    if (!token || !activeEvent) {
      setMessage("Choose an event first.");
      return;
    }

    setMessage("Updating attendee response...");

    try {
      await authorizedRequest(
        `/api/v1/calendar/events/${activeEvent.sourceEventId ?? activeEvent.id}/attendees/response`,
        token,
        {
          method: "POST",
          body: JSON.stringify({ email, status })
        }
      );
      setMessage(`Attendee marked ${status.toLowerCase()}.`);
      await loadEvents();
    } catch (requestError) {
      setMessage(requestError instanceof Error ? requestError.message : "Unable to update attendee response.");
    }
  }

  async function runReminderSweep() {
    const token = getAuthToken();
    if (!token) {
      setMessage("Sign in first to run reminder automation.");
      return;
    }

    setMessage("Running reminder sweep...");

    try {
      const result = await authorizedRequest<CalendarReminderSweepResult>(
        "/api/v1/calendar/reminders/sweep",
        token,
        {
          method: "POST",
          body: JSON.stringify({
            dateFrom: viewRange.start.toISOString(),
            dateTo: viewRange.end.toISOString()
          })
        }
      );
      setMessage(
        `Reminder sweep complete. ${result.queued} due events marked sent from ${result.scanned} scanned.`
      );
      await loadEvents();
    } catch (requestError) {
      setMessage(requestError instanceof Error ? requestError.message : "Unable to run reminder sweep.");
    }
  }

  async function handleReschedule(targetDay: Date, draggedEventId: string) {
    const token = getAuthToken();
    const dragged = events.find((event) => (event.sourceEventId ?? event.id) === draggedEventId);

    if (!token || !dragged) return;

    const sourceId = dragged.sourceEventId ?? dragged.id;
    const currentStart = getEventStart(dragged);
    const currentEnd = getEventEnd(dragged);
    const duration = currentEnd.getTime() - currentStart.getTime();
    const nextStart = new Date(targetDay);
    nextStart.setHours(currentStart.getHours(), currentStart.getMinutes(), 0, 0);
    const nextEnd = new Date(nextStart.getTime() + duration);

    setMessage("Rescheduling event...");

    try {
      await authorizedRequest(`/api/v1/calendar/events/${sourceId}`, token, {
        method: "PUT",
        body: JSON.stringify({
          startAt: nextStart.toISOString(),
          endAt: nextEnd.toISOString()
        })
      });

      setMessage("Event rescheduled.");
      await loadEvents();
    } catch (requestError) {
      setMessage(requestError instanceof Error ? requestError.message : "Unable to reschedule event.");
    }
  }

  async function checkAvailability(formData: FormData) {
    const token = getAuthToken();
    if (!token) {
      setMessage("Sign in again to check availability.");
      return;
    }

    const dateFrom = String(formData.get("dateFrom") ?? "").trim();
    const dateTo = String(formData.get("dateTo") ?? "").trim();
    if (!dateFrom || !dateTo) {
      setMessage("Choose both date range values first.");
      return;
    }

    setMessage("Checking availability...");

    try {
      const query = new URLSearchParams({
        dateFrom: new Date(dateFrom).toISOString(),
        dateTo: new Date(dateTo).toISOString(),
        calendarName: String(formData.get("calendarName") ?? "").trim()
      });

      const result = await authorizedRequest<CalendarAvailability>(`/api/v1/calendar/availability?${query.toString()}`, token);
      setAvailability(result);
      setMessage("Availability loaded.");
    } catch (requestError) {
      setMessage(requestError instanceof Error ? requestError.message : "Unable to load availability.");
    }
  }

  function applyBookingSuggestion(slot: CalendarBookingPlan["suggestions"][number], requireMeetRoom: boolean) {
    const form = createFormRef.current;
    if (!form) {
      return;
    }

    const startInput = form.elements.namedItem("startAt") as HTMLInputElement | null;
    const endInput = form.elements.namedItem("endAt") as HTMLInputElement | null;
    const meetRoomInput = form.elements.namedItem("createMeetRoom") as HTMLInputElement | null;
    const meetRoomSelect = form.elements.namedItem("meetRoomId") as HTMLSelectElement | null;

    if (startInput) {
      startInput.value = toLocalInputValue(slot.startAt);
    }
    if (endInput) {
      endInput.value = toLocalInputValue(slot.endAt);
    }
    if (meetRoomInput) {
      meetRoomInput.checked = requireMeetRoom;
    }
    if (meetRoomSelect && requireMeetRoom) {
      meetRoomSelect.value = "";
    }

    setMessage("Suggested slot applied to the create-event form.");
  }

  async function buildBookingPlan(formData: FormData) {
    const token = getAuthToken();
    if (!token) {
      setMessage("Sign in again to build a booking plan.");
      return;
    }

    const dateFrom = String(formData.get("dateFrom") ?? "").trim();
    const dateTo = String(formData.get("dateTo") ?? "").trim();
    if (!dateFrom || !dateTo) {
      setMessage("Choose both planner range values first.");
      return;
    }

    setMessage("Building booking plan...");

    try {
      const requireMeetRoom = String(formData.get("requireMeetRoom") ?? "") === "on";
      const requireLocation = String(formData.get("requireLocation") ?? "") === "on";
      const result = await authorizedRequest<CalendarBookingPlan>("/api/v1/calendar/booking-plan", token, {
        method: "POST",
        body: JSON.stringify({
          calendarName: String(formData.get("calendarName") ?? "").trim() || undefined,
          dateFrom: new Date(dateFrom).toISOString(),
          dateTo: new Date(dateTo).toISOString(),
          durationMinutes: Number(formData.get("durationMinutes") ?? 60),
          attendees: String(formData.get("attendees") ?? "")
            .split(",")
            .map((value) => value.trim())
            .filter(Boolean),
          resourceRefs: String(formData.get("resourceRefs") ?? "")
            .split(",")
            .map((value) => value.trim())
            .filter(Boolean),
          requireMeetRoom,
          requireLocation
        })
      });
      setBookingPlan(result);
      setMessage(result.totals.suggested ? "Booking plan ready." : "No strong booking slots were found in this range.");
    } catch (requestError) {
      setMessage(requestError instanceof Error ? requestError.message : "Unable to build booking plan.");
    }
  }

  async function inspectConflicts(form: HTMLFormElement, mode: "create" | "update") {
    const token = getAuthToken();
    if (!token) {
      setMessage("Sign in again to inspect conflicts.");
      return;
    }

    const formData = new FormData(form);
    const startAt = String(formData.get("startAt") ?? "").trim();
    const endAt = String(formData.get("endAt") ?? "").trim();

    if (!startAt || !endAt) {
      setMessage("Choose start and end times first.");
      return;
    }

    setMessage("Checking scheduling conflicts...");

    try {
      const result = await authorizedRequest<CalendarConflictReport>("/api/v1/calendar/conflicts", token, {
        method: "POST",
        body: JSON.stringify({
          title: String(formData.get("title") ?? "").trim() || undefined,
          calendarName: String(formData.get("calendarName") ?? "").trim() || undefined,
          startAt: new Date(startAt).toISOString(),
          endAt: new Date(endAt).toISOString(),
          attendees: String(formData.get("attendees") ?? "")
            .split(",")
            .map((value) => value.trim())
            .filter(Boolean),
          resourceRefs: String(formData.get("resourceRefs") ?? "")
            .split(",")
            .map((value) => value.trim())
            .filter(Boolean),
          eventId: mode === "update" && activeEvent ? activeEvent.sourceEventId ?? activeEvent.id : undefined
        })
      });

      if (mode === "create") {
        setCreateConflictReport(result);
      } else {
        setUpdateConflictReport(result);
      }
      setMessage(result.totals.conflicts ? "Conflicts found. Review overlaps before saving." : "No scheduling conflicts found.");
    } catch (requestError) {
      setMessage(requestError instanceof Error ? requestError.message : "Unable to inspect scheduling conflicts.");
    }
  }

  async function handleExport(format: "json" | "ics") {
    const token = getAuthToken();
    if (!token) return;
    setMessage("Preparing calendar export...");
    const query = new URLSearchParams({
      format,
      dateFrom: viewRange.start.toISOString(),
      dateTo: viewRange.end.toISOString()
    });
    const response = await fetch(`/api/v1/calendar/export?${query.toString()}`, {
      headers: { Authorization: `Bearer ${token}` }
    });
    if (!response.ok) {
      setMessage("Unable to export calendar right now.");
      return;
    }
    const blob = await response.blob();
    const url = window.URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `stepup-calendar.${format}`;
    link.click();
    window.URL.revokeObjectURL(url);
    setMessage("Calendar export downloaded.");
  }

  const plannerDays = useMemo(() => {
    if (view === "day") return [startOfDay(anchorDate)];
    if (view === "week") {
      const start = startOfWeek(anchorDate);
      return Array.from({ length: 7 }, (_, index) => addDays(start, index));
    }

    const start = startOfWeek(startOfMonth(anchorDate));
    return Array.from({ length: 42 }, (_, index) => addDays(start, index));
  }, [anchorDate, view]);

  const groupedByDay = useMemo(() => {
    const map = new Map<string, CalendarEvent[]>();
    plannerDays.forEach((day) => map.set(startOfDay(day).toISOString(), []));

    events.forEach((event) => {
      const key = startOfDay(getEventStart(event)).toISOString();
      if (map.has(key)) {
        map.get(key)!.push(event);
      }
    });

    return map;
  }, [events, plannerDays]);

  function shiftRange(direction: -1 | 1) {
    if (view === "day") setAnchorDate((current) => addDays(current, direction));
    else if (view === "week") setAnchorDate((current) => addDays(current, direction * 7));
    else setAnchorDate((current) => new Date(current.getFullYear(), current.getMonth() + direction, 1));
  }

  return (
    <SiteFrame>
      <section className="page-hero compact-hero">
        <div className="page-copy">
          <div className="eyebrow">StepUp Calendar</div>
          <h1>Month, week, and day planning with recurrence and quick rescheduling.</h1>
          <p>
            Calendar now expands recurring rules into the visible range and lets you drag events across the planner to
            reschedule them without leaving the workspace.
          </p>
          <div className="hero-actions">
            <Link className="button button-primary" href="/workspace/meet">Open Meet</Link>
            <Link className="button button-secondary" href="/workspace">Back to workspace</Link>
          </div>
        </div>
        <div className="page-visual page-image-card">
          <Image src={calendarHero} alt="StepUp Calendar visual" width={960} height={720} />
        </div>
      </section>

      <section className="section workspace-grid">
        <article className="panel auth-card">
          <div className="eyebrow">Summary</div>
          <h2>Calendar overview</h2>
          <div className="workspace-metrics">
            <div><strong>Total</strong><p>{summary?.total ?? 0}</p></div>
            <div><strong>Confirmed</strong><p>{summary?.confirmed ?? 0}</p></div>
            <div><strong>Tentative</strong><p>{summary?.tentative ?? 0}</p></div>
            <div><strong>Meet-linked</strong><p>{summary?.withMeet ?? 0}</p></div>
            <div><strong>Critical ops</strong><p>{opsQueue?.counts.critical ?? 0}</p></div>
            <div><strong>High ops</strong><p>{opsQueue?.counts.high ?? 0}</p></div>
          </div>
          {report ? (
            <div className="workspace-metrics">
              <div><strong>Visible events</strong><p>{report.totals.events}</p></div>
              <div><strong>Recurring</strong><p>{report.totals.recurringInstances}</p></div>
              <div><strong>Busy hours</strong><p>{report.totals.busyHours}</p></div>
              <div><strong>Calendars</strong><p>{report.calendarMix.length}</p></div>
            </div>
          ) : null}
          <div className="workspace-list">
            <div className="workspace-list-item">
              <div>
                <strong>Reminder queue</strong>
                <p>Upcoming reminders in current range</p>
              </div>
              <span>{reminders.length}</span>
            </div>
            <div className="workspace-list-item">
              <div>
                <strong>Booked resources</strong>
                <p>Rooms and assets with active bookings</p>
              </div>
              <span>{resources.length}</span>
            </div>
          </div>
        </article>

        <article className="panel auth-card workspace-wide">
          <div className="invoice-section-head">
            <div>
              <div className="eyebrow">Planner</div>
              <h2>{formatMonthLabel(anchorDate)}</h2>
            </div>
            <div className="hero-actions">
              <button className="button button-secondary" type="button" onClick={() => shiftRange(-1)}>Previous</button>
              <button className="button button-secondary" type="button" onClick={() => setAnchorDate(startOfDay(new Date()))}>Today</button>
              <button className="button button-secondary" type="button" onClick={() => shiftRange(1)}>Next</button>
              <button className="button button-secondary" type="button" onClick={() => void handleExport("json")}>Export JSON</button>
              <button className="button button-secondary" type="button" onClick={() => void handleExport("ics")}>Export ICS</button>
              <select aria-label="Calendar view" value={view} onChange={(event) => setView(event.target.value as CalendarView)}>
                <option value="month">Month</option>
                <option value="week">Week</option>
                <option value="day">Day</option>
              </select>
            </div>
          </div>

          <div className={`calendar-planner calendar-planner-${view}`}>
            {plannerDays.map((day) => {
              const key = startOfDay(day).toISOString();
              const dayEvents = groupedByDay.get(key) ?? [];

              return (
                <div
                  key={key}
                  className="calendar-day-column"
                  onDragOver={(event) => event.preventDefault()}
                  onDrop={(event) => {
                    const draggedId = event.dataTransfer.getData("text/plain");
                    if (draggedId) {
                      void handleReschedule(day, draggedId);
                    }
                  }}
                >
                  <div className="calendar-day-head">
                    <strong>{formatShortDate(day)}</strong>
                    <span>{dayEvents.length} events</span>
                  </div>
                  <div className="calendar-day-events">
                    {dayEvents.map((event) => (
                      <button
                        key={`${event.sourceEventId ?? event.id}-${event.instanceStartAt ?? event.startAt}`}
                        type="button"
                        draggable
                        className="calendar-event-pill"
                        style={{ borderLeftColor: event.color ?? "#1A3D54" }}
                        onClick={() => setActiveEventId(event.sourceEventId ?? event.id)}
                        onDragStart={(dragEvent) => dragEvent.dataTransfer.setData("text/plain", event.sourceEventId ?? event.id)}
                      >
                        <strong>{event.title}</strong>
                        <span>{getEventStart(event).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })}</span>
                      </button>
                    ))}
                    {!dayEvents.length ? <p className="muted">No events</p> : null}
                  </div>
                </div>
              );
            })}
          </div>
        </article>

        <article className="panel auth-card">
          <div className="eyebrow">Event setup</div>
          <h2>Create event</h2>
          <form className="auth-form workspace-form" action={(formData) => void handleCreateEvent(formData)} ref={createFormRef}>
            <label className="field"><span>Calendar</span><input name="calendarName" defaultValue="Work" /></label>
            <label className="field"><span>Title</span><input name="title" placeholder="Customer review call" required /></label>
            <label className="field"><span>Description</span><textarea name="description" rows={3} placeholder="Monthly customer check-in with action review." /></label>
            <label className="field"><span>Start</span><input type="datetime-local" name="startAt" required /></label>
            <label className="field"><span>End</span><input type="datetime-local" name="endAt" required /></label>
            <label className="field"><span>Location</span><input name="location" placeholder="StepUp HQ / Remote" /></label>
            <label className="field"><span>Recurrence rule</span><input name="recurrenceRule" placeholder="FREQ=WEEKLY;BYDAY=MO,WE" /></label>
            <label className="field"><span>Attendees</span><input name="attendees" placeholder="a@company.com, b@company.com" /></label>
            <label className="field"><span>Reminder minutes</span><input name="reminderMinutes" placeholder="60, 15" /></label>
            <label className="field"><span>Resources</span><input name="resourceRefs" placeholder="board-room-a, projector-1" /></label>
            <label className="field">
              <span>Attach Meet room</span>
              <select name="meetRoomId" defaultValue="">
                <option value="">No existing room</option>
                {meetRooms.map((room) => (
                  <option key={room.id} value={room.id}>
                    {room.name} ({room.status})
                  </option>
                ))}
              </select>
            </label>
            <label className="checkbox-row"><input type="checkbox" name="createMeetRoom" /> Auto-create Meet room</label>
            <label className="checkbox-row"><input type="checkbox" name="allowConflicts" /> Allow attendee/resource conflicts</label>
            {message ? <p className="muted">{message}</p> : null}
            <div className="hero-actions">
              <button className="button button-secondary" type="button" onClick={() => createFormRef.current && void inspectConflicts(createFormRef.current, "create")}>Check conflicts</button>
              <button className="button button-secondary" type="submit">Create event</button>
            </div>
          </form>
          {createConflictReport ? (
            <div className="workspace-list">
              <div className="workspace-list-item">
                <div>
                  <strong>Conflict check</strong>
                  <p>{createConflictReport.totals.conflicts} overlapping events found</p>
                </div>
                <span>{createConflictReport.totals.resourceConflicts} resource</span>
              </div>
              {createConflictReport.items.map((item) => (
                <div className="workspace-list-item" key={item.eventId}>
                  <div>
                    <strong>{item.title}</strong>
                    <p>{new Date(item.startAt).toLocaleString()} to {new Date(item.endAt).toLocaleString()}</p>
                    <p>{item.attendeeOverlap.length ? `Attendees: ${item.attendeeOverlap.join(", ")}` : "No attendee overlap"}</p>
                    <p>{item.resourceOverlap.length ? `Resources: ${item.resourceOverlap.join(", ")}` : "No resource overlap"}</p>
                  </div>
                  <span>{item.severity}</span>
                </div>
              ))}
            </div>
          ) : null}
        </article>

        <article className="panel auth-card">
          <div className="eyebrow">Availability</div>
          <h2>Check busy range</h2>
          <form className="auth-form workspace-form" action={(formData) => void checkAvailability(formData)}>
            <label className="field"><span>Calendar</span><input name="calendarName" defaultValue="Work" /></label>
            <label className="field"><span>From</span><input name="dateFrom" type="datetime-local" required /></label>
            <label className="field"><span>To</span><input name="dateTo" type="datetime-local" required /></label>
            <button className="button button-secondary" type="submit">Check availability</button>
          </form>
          {availability ? (
            <>
              <div className="workspace-metrics">
                <div><strong>Events</strong><p>{availability.meta.total}</p></div>
                <div><strong>Busy hours</strong><p>{availability.meta.busyHours.toFixed(1)}</p></div>
                <div><strong>Free slots</strong><p>{availability.freeSlots.length}</p></div>
              </div>
              <div className="workspace-list">
                {availability.freeSlots.length ? availability.freeSlots.map((slot) => (
                  <div className="workspace-list-item" key={`${slot.startAt}-${slot.endAt}`}>
                    <div>
                      <strong>{new Date(slot.startAt).toLocaleString()}</strong>
                      <p>Until {new Date(slot.endAt).toLocaleString()}</p>
                    </div>
                    <span>{slot.durationMinutes} min</span>
                  </div>
                )) : <p className="muted">No free slots in this range.</p>}
              </div>
            </>
          ) : null}
          <div className="stack-item">
            <strong>Booking planner</strong>
            <p>Turn a rough range into actual candidate meeting slots for the create-event form.</p>
          </div>
          <form className="auth-form workspace-form" action={(formData) => void buildBookingPlan(formData)}>
            <label className="field"><span>Calendar</span><input name="calendarName" defaultValue="Work" /></label>
            <label className="field"><span>From</span><input name="dateFrom" type="datetime-local" required /></label>
            <label className="field"><span>To</span><input name="dateTo" type="datetime-local" required /></label>
            <label className="field"><span>Duration minutes</span><input name="durationMinutes" type="number" min={15} max={480} defaultValue={60} required /></label>
            <label className="field"><span>Attendees</span><input name="attendees" placeholder="a@company.com, b@company.com" /></label>
            <label className="field"><span>Resources</span><input name="resourceRefs" placeholder="board-room-a, projector-1" /></label>
            <label className="checkbox-row"><input type="checkbox" name="requireMeetRoom" /> Suggest meet-ready slots</label>
            <label className="checkbox-row"><input type="checkbox" name="requireLocation" /> Plan for physical venue</label>
            <button className="button button-secondary" type="submit">Build booking plan</button>
          </form>
          {bookingPlan ? (
            <div className="workspace-list">
              <div className="workspace-list-item">
                <div>
                  <strong>Planner output</strong>
                  <p>{bookingPlan.totals.suggested} suggested slots from {bookingPlan.totals.freeSlots} free windows</p>
                </div>
                <span>Ready</span>
              </div>
              {bookingPlan.suggestions.length ? bookingPlan.suggestions.map((slot) => (
                <div className="workspace-list-item" key={`${slot.startAt}-${slot.endAt}`}>
                  <div>
                    <strong>{new Date(slot.startAt).toLocaleString()}</strong>
                    <p>Until {new Date(slot.endAt).toLocaleString()}</p>
                    <p>{slot.reasons.join(" | ")}</p>
                  </div>
                  <div className="workspace-inline-actions">
                    <span>{slot.fit.toUpperCase()}</span>
                    <button
                      className="button button-secondary"
                      type="button"
                      onClick={() => applyBookingSuggestion(slot, slot.reasons.some((reason) => reason.includes("Meet room")))}
                    >
                      Use slot
                    </button>
                  </div>
                </div>
              )) : <p className="muted">No planner suggestions yet.</p>}
            </div>
          ) : null}
        </article>

        <article className="panel auth-card">
          <div className="eyebrow">Reminder queue</div>
          <h2>Upcoming reminders</h2>
          <div className="hero-actions">
            <button className="button button-secondary" type="button" onClick={() => void runReminderSweep()}>
              Run reminder sweep
            </button>
          </div>
          <div className="workspace-list">
            {reminders.length ? reminders.slice(0, 8).map((item) => (
              <div className="workspace-list-item" key={`${item.eventId}-${item.reminderMinutes}-${item.sendAt}`}>
                <div>
                  <strong>{item.title}</strong>
                  <p>{item.calendarName} | {item.attendees.length} attendees</p>
                  <p>Send at {new Date(item.sendAt).toLocaleString()}</p>
                </div>
                <div className="workspace-stack">
                  <span>{item.reminderMinutes} min</span>
                  <span>{item.deliveryState}</span>
                </div>
              </div>
            )) : <p className="muted">No reminders due in this range.</p>}
          </div>
        </article>

        <article className="panel auth-card">
          <div className="eyebrow">Resources</div>
          <h2>Booked assets</h2>
          <div className="workspace-list">
            {resources.length ? resources.slice(0, 8).map((resource) => (
              <div className="workspace-list-item" key={resource.resourceRef}>
                <div>
                  <strong>{resource.resourceRef}</strong>
                  <p>{resource.nextEventTitle ?? "No next event"}</p>
                  <p>{resource.nextStartAt ? new Date(resource.nextStartAt).toLocaleString() : "No upcoming booking"}</p>
                </div>
                <span>{resource.bookings} bookings</span>
              </div>
            )) : <p className="muted">No shared resources booked in this range.</p>}
          </div>
        </article>

        <article className="panel auth-card">
          <div className="eyebrow">Calendar report</div>
          <h2>Range insights</h2>
          {report ? (
            <div className="workspace-list">
              <div className="workspace-list-item">
                <div>
                  <strong>Attendee workflow</strong>
                  <p>Accepted vs pending responses across the visible range.</p>
                </div>
                <span>{report.totals.acceptedAttendees} accepted / {report.totals.pendingAttendees} pending</span>
              </div>
              {report.calendarMix.map((calendar) => (
                <div className="workspace-list-item" key={calendar.calendarName}>
                  <div>
                    <strong>{calendar.calendarName}</strong>
                    <p>Events in visible range</p>
                  </div>
                  <span>{calendar.count}</span>
                </div>
              ))}
              {report.nextEvents.slice(0, 4).map((event) => (
                <div className="workspace-list-item" key={`${event.sourceEventId ?? event.id}-${event.instanceStartAt ?? event.startAt}`}>
                  <div>
                    <strong>{event.title}</strong>
                    <p>{formatShortDate(getEventStart(event))}</p>
                  </div>
                  <span>{event.calendarName}</span>
                </div>
              ))}
            </div>
          ) : (
            <p className="muted">No calendar report available.</p>
          )}
        </article>

        <article className="panel auth-card">
          <div className="eyebrow">Ops queue</div>
          <h2>Scheduling follow-up</h2>
          <div className="workspace-list">
            {opsQueue?.items.length ? opsQueue.items.slice(0, 10).map((item) => (
              <button
                key={item.eventId}
                type="button"
                className={`workspace-list-item workspace-list-button${(activeEvent?.sourceEventId ?? activeEvent?.id) === item.eventId ? " is-active" : ""}`}
                onClick={() => setActiveEventId(item.eventId)}
              >
                <div>
                  <strong>{item.title}</strong>
                  <p>{item.calendarName} | {new Date(item.startAt).toLocaleString()}</p>
                  <p>{item.reasons.join(" | ")}</p>
                  <p>{item.blockerCount} blockers | {item.warningCount} warnings | {item.recommendedAction}</p>
                </div>
                <span>{item.priority}</span>
              </button>
            )) : <p className="muted">No calendar ops items right now.</p>}
          </div>
        </article>

        <article className="panel auth-card workspace-wide">
          <div className="eyebrow">Event detail</div>
          <h2>{activeEvent?.title ?? "Choose an event"}</h2>
          <p className="muted">{activeEvent?.description ?? "Select an event to inspect timing, recurrence, and linked meeting context."}</p>
          {activeEvent ? (
            <>
              {eventReadiness ? (
                <div className="workspace-list">
                  <div className="workspace-list-item">
                    <div>
                      <strong>{eventReadiness.ready ? "Event ready to confirm" : "Event confirmation blocked"}</strong>
                      <p>
                        {eventReadiness.summary.attendeeCount} attendees | {eventReadiness.summary.resourceCount} resources | {eventReadiness.summary.durationMinutes} minutes
                      </p>
                      <p>
                        Venue ready: {eventReadiness.summary.hasVenue ? "Yes" : "No"} | Reminder count: {eventReadiness.summary.reminderCount}
                      </p>
                      <p>
                        Accepted {eventReadiness.summary.acceptedAttendees} | Tentative {eventReadiness.summary.tentativeAttendees} | Pending {eventReadiness.summary.pendingAttendees} | Declined {eventReadiness.summary.declinedAttendees}
                      </p>
                    </div>
                    <span>{eventReadiness.status}</span>
                  </div>
                  {eventReadiness.blockers.map((blocker) => (
                    <div className="workspace-list-item" key={`calendar-blocker-${blocker}`}>
                      <div>
                        <strong>Confirmation blocker</strong>
                        <p>{blocker}</p>
                      </div>
                      <span>Blocked</span>
                    </div>
                  ))}
                  {eventReadiness.warnings.map((warning) => (
                    <div className="workspace-list-item" key={`calendar-warning-${warning}`}>
                      <div>
                        <strong>Scheduling warning</strong>
                        <p>{warning}</p>
                      </div>
                      <span>Review</span>
                    </div>
                  ))}
                </div>
              ) : null}
              <div className="workspace-metrics">
                <div><strong>Start</strong><p>{getEventStart(activeEvent).toLocaleString()}</p></div>
                <div><strong>End</strong><p>{getEventEnd(activeEvent).toLocaleString()}</p></div>
                <div><strong>Location</strong><p>{activeEvent.location ?? "--"}</p></div>
                <div><strong>Meet</strong><p>{activeMeetRoom ? `${activeMeetRoom.name} (${activeMeetRoom.status})` : activeEvent.meetRoomId ?? "No linked room"}</p></div>
                <div><strong>Reminder automation</strong><p>{activeEvent.reminderAutomationState ?? "PENDING"}</p></div>
                <div><strong>Last reminder sweep</strong><p>{activeEvent.lastReminderSweepAt ? new Date(activeEvent.lastReminderSweepAt).toLocaleString() : "--"}</p></div>
              </div>
              <div className="workspace-list">
                <div className="workspace-list-item">
                  <div>
                    <strong>Attendees</strong>
                    <p>{activeEvent.attendees?.join(", ") || "No attendees yet."}</p>
                  </div>
                </div>
                {activeEvent.attendeeStatuses?.length ? activeEvent.attendeeStatuses.map((attendee) => (
                  <div className="workspace-list-item" key={`${attendee.email}-${attendee.status}`}>
                    <div>
                      <strong>{attendee.email}</strong>
                      <p>
                        {attendee.status}
                        {attendee.respondedAt ? ` | ${new Date(attendee.respondedAt).toLocaleString()}` : " | No response yet"}
                      </p>
                    </div>
                    <div className="workspace-inline-actions">
                      <button className="button button-secondary" type="button" onClick={() => void handleAttendeeResponse(attendee.email, "ACCEPTED")}>Accept</button>
                      <button className="button button-secondary" type="button" onClick={() => void handleAttendeeResponse(attendee.email, "TENTATIVE")}>Tentative</button>
                      <button className="button button-secondary" type="button" onClick={() => void handleAttendeeResponse(attendee.email, "DECLINED")}>Decline</button>
                    </div>
                  </div>
                )) : null}
                <div className="workspace-list-item">
                  <div>
                    <strong>Reminders</strong>
                    <p>{activeEvent.reminderMinutes?.length ? activeEvent.reminderMinutes.join(", ") : "No reminders set."}</p>
                  </div>
                </div>
                <div className="workspace-list-item">
                  <div>
                    <strong>Resources</strong>
                    <p>{activeEvent.resourceRefs?.join(", ") || "No resources linked."}</p>
                  </div>
                </div>
              </div>
              <form className="auth-form workspace-form" action={(formData) => void handleUpdateEvent(formData)} ref={updateFormRef}>
                <label className="field"><span>Calendar</span><input name="calendarName" defaultValue={activeEvent.calendarName} /></label>
                <label className="field"><span>Title</span><input name="title" defaultValue={activeEvent.title} required /></label>
                <label className="field"><span>Description</span><textarea name="description" rows={3} defaultValue={activeEvent.description ?? ""} /></label>
                <label className="field"><span>Start</span><input type="datetime-local" name="startAt" defaultValue={toLocalInputValue((activeEvent.instanceStartAt ?? activeEvent.startAt)!)} required /></label>
                <label className="field"><span>End</span><input type="datetime-local" name="endAt" defaultValue={toLocalInputValue((activeEvent.instanceEndAt ?? activeEvent.endAt)!)} required /></label>
                <label className="field"><span>Location</span><input name="location" defaultValue={activeEvent.location ?? ""} /></label>
                <label className="field"><span>Color</span><input name="color" defaultValue={activeEvent.color ?? "#1A3D54"} /></label>
                <label className="field"><span>Status</span><select name="status" defaultValue={activeEvent.status}><option value="CONFIRMED">Confirmed</option><option value="TENTATIVE">Tentative</option><option value="CANCELLED">Cancelled</option></select></label>
                <label className="field"><span>Recurrence rule</span><input name="recurrenceRule" defaultValue={activeEvent.recurrenceRule ?? ""} /></label>
                <label className="field"><span>Attendees</span><input name="attendees" placeholder="a@company.com, b@company.com" defaultValue={activeEvent.attendees?.join(", ") ?? ""} /></label>
                <label className="field"><span>Reminder minutes</span><input name="reminderMinutes" placeholder="60, 15" defaultValue={activeEvent.reminderMinutes?.join(", ") ?? ""} /></label>
                <label className="field"><span>Resources</span><input name="resourceRefs" placeholder="board-room-a, projector-1" defaultValue={activeEvent.resourceRefs?.join(", ") ?? ""} /></label>
                <label className="field">
                  <span>Linked Meet room</span>
                  <select name="meetRoomId" defaultValue={activeEvent.meetRoomId ?? ""}>
                    <option value="">No room linked</option>
                    {meetRooms.map((room) => (
                      <option key={room.id} value={room.id}>
                        {room.name} ({room.status})
                      </option>
                    ))}
                  </select>
                </label>
                <label className="checkbox-row"><input type="checkbox" name="isAllDay" defaultChecked={Boolean(activeEvent.isAllDay)} /> All day</label>
                {!activeEvent.meetRoomId ? <label className="checkbox-row"><input type="checkbox" name="createMeetRoom" /> Create Meet room now</label> : null}
                <label className="checkbox-row"><input type="checkbox" name="allowConflicts" /> Allow attendee/resource conflicts</label>
                <div className="hero-actions">
                  <button className="button button-secondary" type="button" onClick={() => updateFormRef.current && void inspectConflicts(updateFormRef.current, "update")}>Check conflicts</button>
                  <button className="button button-secondary" type="submit">Save event</button>
                </div>
              </form>
              {updateConflictReport ? (
                <div className="workspace-list">
                  <div className="workspace-list-item">
                    <div>
                      <strong>Conflict check</strong>
                      <p>{updateConflictReport.totals.conflicts} overlapping events found</p>
                    </div>
                    <span>{updateConflictReport.totals.attendeeConflicts} attendee</span>
                  </div>
                  {updateConflictReport.items.map((item) => (
                    <div className="workspace-list-item" key={item.eventId}>
                      <div>
                        <strong>{item.title}</strong>
                        <p>{item.calendarName}</p>
                        <p>{new Date(item.startAt).toLocaleString()} to {new Date(item.endAt).toLocaleString()}</p>
                      </div>
                      <span>{item.severity}</span>
                    </div>
                  ))}
                </div>
              ) : null}
              <div className="hero-actions">
                <button className="button button-secondary" type="button" onClick={() => void handleDuplicateEvent()}>
                  Duplicate event
                </button>
                <button className="button button-secondary" type="button" onClick={() => void handleDeleteEvent()}>
                  Delete event
                </button>
              </div>
              {activeEvent.recurrenceRule ? <div className="stack-item"><strong>Recurrence</strong><p>{activeEvent.recurrenceRule}</p></div> : null}
              {activeEvent.meetRoomId ? (
                <div className="stack-item">
                  <strong>Meet linkage</strong>
                  <p>
                    Linked room: {activeMeetRoom ? `${activeMeetRoom.name} (${activeMeetRoom.status})` : activeEvent.meetRoomId}.
                    {" "}Open StepUp Meet to host or join it.
                  </p>
                  <div className="hero-actions">
                    <Link className="button button-secondary" href="/workspace/meet">Open Meet workspace</Link>
                  </div>
                </div>
              ) : null}
            </>
          ) : null}
          {error ? <p className="form-error">{error}</p> : null}
        </article>
      </section>
    </SiteFrame>
  );
}
