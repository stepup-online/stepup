import { randomUUID } from "node:crypto";
import { prisma } from "../../lib/prisma";
import { atmaIngestService } from "../atma/atma-ingest.service";
import type { RequestSession } from "../../types/fastify";
import type {
  CalendarAttendeeResponseInput,
  CalendarBookingPlanInput,
  CalendarConflictCheckInput,
  CalendarReminderSweepInput,
  CreateCalendarEventInput,
  ExportCalendarQueryInput,
  UpdateCalendarEventInput,
} from "./calendar.schema";

const db = prisma as any;
const MAX_RECURRENCE_INSTANCES = 100;

type CalendarEventRecord = {
  id: string;
  calendarName: string;
  title: string;
  description: string | null;
  startAt: Date;
  endAt: Date;
  location: string | null;
  status: string;
  meetRoomId: string | null;
  recurrenceRule: string | null;
  attendees?: string[] | null;
  attendeeStatuses?: CalendarAttendeeStatus[] | null;
  reminderMinutes?: number[] | null;
  resourceRefs?: string[] | null;
  reminderAutomationState?: string | null;
  lastReminderSweepAt?: Date | null;
  color?: string | null;
  isAllDay?: boolean;
  createdAt?: Date;
};

type CalendarEventInstance = CalendarEventRecord & {
  instanceStartAt?: Date;
  instanceEndAt?: Date;
  sourceEventId?: string;
};

type CalendarAttendeeStatus = {
  email: string;
  status: "PENDING" | "ACCEPTED" | "TENTATIVE" | "DECLINED";
  respondedAt: string | null;
};

function buildMeetSlug(title: string) {
  return title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "")
    .slice(0, 60);
}

function buildUniqueMeetSlug(title: string) {
  return `${buildMeetSlug(title)}-${randomUUID().slice(0, 8)}`;
}

async function getOwnedMeetRoom(session: RequestSession, roomId: string) {
  const room = await db.meetRoom.findFirst({
    where: {
      id: roomId,
      tenantId: session.tenant.id,
    },
  });

  if (!room) {
    throw new Error("Selected Meet room was not found.");
  }

  return room;
}

async function syncLinkedMeetRoom(
  meetRoomId: string,
  input: {
    title: string;
    description?: string | null;
    startAt: Date;
    endAt: Date;
  },
) {
  await db.meetRoom.update({
    where: { id: meetRoomId },
    data: {
      name: input.title,
      description: input.description ?? null,
      scheduledStartAt: input.startAt,
      scheduledEndAt: input.endAt,
    },
  });
}

function parseRule(rule: string | null) {
  if (!rule) return {};
  return Object.fromEntries(
    rule.split(";").map((part) => {
      const [key, value] = part.split("=");
      return [key?.toUpperCase() ?? "", value ?? ""];
    }),
  );
}

function addDays(date: Date, days: number) {
  const next = new Date(date);
  next.setUTCDate(next.getUTCDate() + days);
  return next;
}

function addMonths(date: Date, months: number) {
  const next = new Date(date);
  next.setUTCMonth(next.getUTCMonth() + months);
  return next;
}

function calendarStartOfDay(date: Date) {
  const next = new Date(date);
  next.setUTCHours(0, 0, 0, 0);
  return next;
}

function calendarEndOfDay(date: Date) {
  const next = calendarStartOfDay(date);
  next.setUTCDate(next.getUTCDate() + 1);
  return next;
}

function calendarStringArray(value: unknown) {
  if (!Array.isArray(value)) {
    return [];
  }

  return value.filter((item): item is string => typeof item === "string");
}

function calendarNumberArray(value: unknown) {
  if (!Array.isArray(value)) {
    return [];
  }

  return value.filter(
    (item): item is number => typeof item === "number" && Number.isFinite(item),
  );
}

function calendarAttendeeStatusArray(value: unknown) {
  if (!Array.isArray(value)) {
    return [];
  }

  return value.filter((item): item is CalendarAttendeeStatus => {
    return Boolean(
      item &&
      typeof item === "object" &&
      typeof (item as CalendarAttendeeStatus).email === "string" &&
      typeof (item as CalendarAttendeeStatus).status === "string",
    );
  });
}

export function buildCalendarAttendeeStatuses(
  attendees: string[],
  existingStatuses?: CalendarAttendeeStatus[] | null,
): CalendarAttendeeStatus[] {
  const current = new Map(
    (existingStatuses ?? []).map((item) => [
      item.email.toLowerCase(),
      {
        email: item.email,
        status: item.status,
        respondedAt: item.respondedAt ?? null,
      },
    ]),
  );

  return attendees.map((email) => {
    const existing = current.get(email.toLowerCase());
    return (
      existing ?? {
        email,
        status: "PENDING" as const,
        respondedAt: null,
      }
    );
  });
}

function buildCalendarAttendeeSummary(
  attendeeStatuses: CalendarAttendeeStatus[],
) {
  return attendeeStatuses.reduce(
    (summary, item) => {
      if (item.status === "ACCEPTED") summary.accepted += 1;
      else if (item.status === "TENTATIVE") summary.tentative += 1;
      else if (item.status === "DECLINED") summary.declined += 1;
      else summary.pending += 1;
      return summary;
    },
    { accepted: 0, tentative: 0, declined: 0, pending: 0 },
  );
}

export function deriveCalendarReminderDeliveryState(input: {
  sendAt: string;
  lastReminderSweepAt?: string | null;
}) {
  const sendAt = new Date(input.sendAt);
  const sweepAt = input.lastReminderSweepAt
    ? new Date(input.lastReminderSweepAt)
    : null;
  if (sweepAt && sweepAt.getTime() >= sendAt.getTime()) {
    return "SENT";
  }

  if (sendAt.getTime() <= Date.now()) {
    return "DUE";
  }

  return "QUEUED";
}

function getEventStart(event: CalendarEventInstance) {
  return event.instanceStartAt ?? event.startAt;
}

function getEventEnd(event: CalendarEventInstance) {
  return event.instanceEndAt ?? event.endAt;
}

function mapCalendarEventRecord(
  event: CalendarEventRecord & {
    attendees?: unknown;
    attendeeStatuses?: unknown;
    reminderMinutes?: unknown;
    resourceRefs?: unknown;
  },
) {
  const attendees = calendarStringArray(event.attendees);
  const attendeeStatuses = buildCalendarAttendeeStatuses(
    attendees,
    calendarAttendeeStatusArray(event.attendeeStatuses),
  );

  return {
    ...event,
    attendees,
    attendeeStatuses,
    reminderMinutes: calendarNumberArray(event.reminderMinutes),
    resourceRefs: calendarStringArray(event.resourceRefs),
    reminderAutomationState: event.reminderAutomationState ?? "PENDING",
    lastReminderSweepAt: event.lastReminderSweepAt ?? null,
  };
}

function overlapsRange(
  startAt: Date,
  endAt: Date,
  rangeStart?: Date,
  rangeEnd?: Date,
) {
  if (!rangeStart || !rangeEnd) return true;
  return startAt < rangeEnd && endAt > rangeStart;
}

function ensureChronologicalRange(startAt: Date, endAt: Date) {
  if (endAt.getTime() <= startAt.getTime()) {
    throw new Error("Calendar event end time must be after the start time.");
  }
}

async function buildConflictReport(
  session: RequestSession,
  input: {
    calendarName?: string;
    startAt: Date;
    endAt: Date;
    attendees?: string[];
    resourceRefs?: string[];
    eventId?: string;
  },
) {
  ensureChronologicalRange(input.startAt, input.endAt);

  const overlappingEvents = await db.calendarEvent.findMany({
    where: {
      tenantId: session.tenant.id,
      ...(input.eventId ? { id: { not: input.eventId } } : {}),
      startAt: { lt: input.endAt },
      endAt: { gt: input.startAt },
      status: { not: "CANCELLED" },
    },
    orderBy: [{ startAt: "asc" }],
  });

  const attendees = input.attendees ?? [];
  const resourceRefs = input.resourceRefs ?? [];

  const items = overlappingEvents
    .map(
      (
        event: CalendarEventRecord & {
          attendees?: unknown;
          resourceRefs?: unknown;
        },
      ) => {
        const eventAttendees = calendarStringArray(event.attendees);
        const eventResources = calendarStringArray(event.resourceRefs);
        const attendeeOverlap = attendees.filter((attendee) =>
          eventAttendees.includes(attendee),
        );
        const resourceOverlap = resourceRefs.filter((resourceRef) =>
          eventResources.includes(resourceRef),
        );
        const calendarCollision = Boolean(
          input.calendarName && event.calendarName === input.calendarName,
        );

        if (
          !attendeeOverlap.length &&
          !resourceOverlap.length &&
          !calendarCollision
        ) {
          return null;
        }

        return {
          eventId: event.id,
          title: event.title,
          calendarName: event.calendarName,
          startAt: event.startAt.toISOString(),
          endAt: event.endAt.toISOString(),
          attendeeOverlap,
          resourceOverlap,
          calendarCollision,
          severity:
            resourceOverlap.length || attendeeOverlap.length
              ? "HIGH"
              : "MEDIUM",
        };
      },
    )
    .filter(
      (
        item: {
          eventId: string;
          title: string;
          calendarName: string;
          startAt: string;
          endAt: string;
          attendeeOverlap: string[];
          resourceOverlap: string[];
          calendarCollision: boolean;
          severity: string;
        } | null,
      ): item is NonNullable<typeof item> => Boolean(item),
    );

  const availability = await calendarService.getAvailability(session, {
    dateFrom: input.startAt.toISOString(),
    dateTo: input.endAt.toISOString(),
    calendarName: input.calendarName,
  });

  return {
    totals: {
      conflicts: items.length,
      attendeeConflicts: items.filter(
        (item: { attendeeOverlap: string[] }) =>
          item.attendeeOverlap.length > 0,
      ).length,
      resourceConflicts: items.filter(
        (item: { resourceOverlap: string[] }) =>
          item.resourceOverlap.length > 0,
      ).length,
      calendarConflicts: items.filter(
        (item: { calendarCollision: boolean }) => item.calendarCollision,
      ).length,
    },
    items,
    suggestedFreeSlots: availability.freeSlots.slice(0, 5),
  };
}

async function buildCalendarReadiness(
  session: RequestSession,
  input: {
    eventId?: string;
    calendarName: string;
    title: string;
    startAt: Date;
    endAt: Date;
    status: string;
    attendees?: string[];
    attendeeStatuses?: CalendarAttendeeStatus[];
    reminderMinutes?: number[];
    resourceRefs?: string[];
    location?: string | null;
    meetRoomId?: string | null;
  },
) {
  const attendees = input.attendees ?? [];
  const attendeeStatuses = buildCalendarAttendeeStatuses(
    attendees,
    input.attendeeStatuses ?? [],
  );
  const attendeeSummary = buildCalendarAttendeeSummary(attendeeStatuses);
  const reminderMinutes = input.reminderMinutes ?? [];
  const resourceRefs = input.resourceRefs ?? [];
  const blockers: string[] = [];
  const warnings: string[] = [];

  ensureChronologicalRange(input.startAt, input.endAt);

  const conflicts = await buildConflictReport(session, {
    calendarName: input.calendarName,
    startAt: input.startAt,
    endAt: input.endAt,
    attendees,
    resourceRefs,
    eventId: input.eventId,
  });

  if (input.status === "CONFIRMED") {
    if (!attendees.length && !input.location && !input.meetRoomId) {
      blockers.push("Add attendees or a venue before confirming this event.");
    }

    if (attendees.length > 1 && !input.location && !input.meetRoomId) {
      blockers.push(
        "Multi-person events need either a location or a linked Meet room.",
      );
    }

    if (conflicts.totals.conflicts > 0) {
      blockers.push(
        "Resolve attendee, resource, or calendar conflicts before confirming.",
      );
    }
  }

  if (attendees.length > 0 && attendeeSummary.pending === attendees.length) {
    warnings.push("No attendee responses are recorded yet.");
  }

  if (attendeeSummary.declined > 0) {
    warnings.push("One or more attendees have declined this event.");
  }

  if (!reminderMinutes.length && input.status !== "CANCELLED") {
    warnings.push("No reminders are configured for this event.");
  }

  if (resourceRefs.length && !input.location) {
    warnings.push("Resources are linked without a clear location.");
  }

  if (attendees.length > 8 && !input.meetRoomId && !input.location) {
    warnings.push(
      "Large events usually need a room or meet link before go-live.",
    );
  }

  return {
    ready: blockers.length === 0,
    blockers,
    warnings,
    conflicts,
    summary: {
      attendeeCount: attendees.length,
      acceptedAttendees: attendeeSummary.accepted,
      tentativeAttendees: attendeeSummary.tentative,
      declinedAttendees: attendeeSummary.declined,
      pendingAttendees: attendeeSummary.pending,
      reminderCount: reminderMinutes.length,
      resourceCount: resourceRefs.length,
      hasVenue: Boolean(input.location || input.meetRoomId),
      durationMinutes: Math.round(
        (input.endAt.getTime() - input.startAt.getTime()) / 60000,
      ),
    },
  };
}

type CalendarOpsItem = {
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
};

function expandRecurringEvent(
  event: CalendarEventRecord,
  rangeStart?: Date,
  rangeEnd?: Date,
) {
  if (!event.recurrenceRule || !rangeStart || !rangeEnd) {
    return overlapsRange(event.startAt, event.endAt, rangeStart, rangeEnd)
      ? [
          {
            ...event,
            instanceStartAt: event.startAt,
            instanceEndAt: event.endAt,
            sourceEventId: event.id,
          },
        ]
      : [];
  }

  const rule = parseRule(event.recurrenceRule);
  const freq = rule.FREQ?.toUpperCase();
  const interval = Number(rule.INTERVAL || "1") || 1;
  const until = rule.UNTIL ? new Date(rule.UNTIL) : null;
  const countLimit = Number(rule.COUNT || "0") || 0;
  const byDay = rule.BYDAY ? rule.BYDAY.split(",") : [];
  const duration = event.endAt.getTime() - event.startAt.getTime();
  const instances: Array<
    CalendarEventRecord & {
      instanceStartAt: Date;
      instanceEndAt: Date;
      sourceEventId: string;
    }
  > = [];

  let cursor = new Date(event.startAt);
  let produced = 0;
  let iterations = 0;
  const hardStop = new Date(rangeEnd);
  hardStop.setUTCDate(hardStop.getUTCDate() + 31);

  while (cursor <= hardStop) {
    if (iterations >= MAX_RECURRENCE_INSTANCES) break;
    if (until && cursor > until) break;
    if (countLimit && produced >= countLimit) break;

    const dayCode = ["SU", "MO", "TU", "WE", "TH", "FR", "SA"][
      cursor.getUTCDay()
    ];
    const dayAllowed = !byDay.length || byDay.includes(dayCode);
    const instanceEnd = new Date(cursor.getTime() + duration);

    if (
      dayAllowed &&
      overlapsRange(cursor, instanceEnd, rangeStart, rangeEnd)
    ) {
      instances.push({
        ...event,
        instanceStartAt: new Date(cursor),
        instanceEndAt: instanceEnd,
        sourceEventId: event.id,
      });
    }

    produced += 1;
    iterations += 1;

    if (freq === "DAILY") {
      cursor = addDays(cursor, interval);
    } else if (freq === "WEEKLY") {
      if (byDay.length > 1) {
        cursor = addDays(cursor, 1);
      } else {
        cursor = addDays(cursor, 7 * interval);
      }
    } else if (freq === "MONTHLY") {
      cursor = addMonths(cursor, interval);
    } else {
      break;
    }
  }

  return instances;
}

function escapeIcsText(value: string) {
  return value
    .replace(/\\/g, "\\\\")
    .replace(/\n/g, "\\n")
    .replace(/,/g, "\\,")
    .replace(/;/g, "\\;");
}

function toIcsDate(value: Date) {
  return value
    .toISOString()
    .replace(/[-:]/g, "")
    .replace(/\.\d{3}Z$/, "Z");
}

export const calendarService = {
  async getSummary(session: RequestSession) {
    const [total, confirmed, tentative, withMeet] = await Promise.all([
      db.calendarEvent.count({ where: { tenantId: session.tenant.id } }),
      db.calendarEvent.count({
        where: { tenantId: session.tenant.id, status: "CONFIRMED" },
      }),
      db.calendarEvent.count({
        where: { tenantId: session.tenant.id, status: "TENTATIVE" },
      }),
      db.calendarEvent.count({
        where: { tenantId: session.tenant.id, meetRoomId: { not: null } },
      }),
    ]);

    return {
      total,
      confirmed,
      tentative,
      withMeet,
    };
  },

  async getOpsQueue(session: RequestSession) {
    const now = new Date();
    const horizon = addDays(now, 14);
    const events = await db.calendarEvent.findMany({
      where: {
        tenantId: session.tenant.id,
        startAt: { gte: addDays(now, -2), lte: horizon },
      },
      orderBy: [{ startAt: "asc" }],
    });

    const readinessItems = await Promise.all(
      events.map(async (event: any) => {
        const readiness = await buildCalendarReadiness(session, {
          eventId: event.id,
          calendarName: event.calendarName,
          title: event.title,
          startAt: event.startAt,
          endAt: event.endAt,
          status: event.status,
          attendees: calendarStringArray(event.attendees),
          attendeeStatuses: calendarAttendeeStatusArray(
            (event as { attendeeStatuses?: unknown }).attendeeStatuses,
          ),
          reminderMinutes: calendarNumberArray(event.reminderMinutes),
          resourceRefs: calendarStringArray(event.resourceRefs),
          location: event.location,
          meetRoomId: event.meetRoomId,
        });

        const reasons = [...readiness.blockers, ...readiness.warnings];
        const minutesUntilStart = Math.round(
          (new Date(event.startAt).getTime() - now.getTime()) / 60000,
        );

        if (
          event.status === "TENTATIVE" &&
          minutesUntilStart <= 1440 &&
          minutesUntilStart >= -60
        ) {
          reasons.unshift("Tentative event starts within 24 hours.");
        }

        if (
          event.status !== "CANCELLED" &&
          minutesUntilStart < 0 &&
          calendarNumberArray(event.reminderMinutes).length === 0
        ) {
          reasons.push("Event ran without reminders configured.");
        }

        if (!reasons.length) {
          return null;
        }

        const priority: CalendarOpsItem["priority"] =
          readiness.blockers.length > 0 || minutesUntilStart < 120
            ? "critical"
            : reasons.some(
                  (reason) =>
                    reason.toLowerCase().includes("tentative") ||
                    reason.toLowerCase().includes("conflict"),
                )
              ? "high"
              : "medium";

        return {
          eventId: event.id,
          title: event.title,
          priority,
          reasons,
          recommendedAction:
            readiness.blockers.length > 0
              ? "fix_readiness"
              : reasons.some((reason) =>
                    reason.toLowerCase().includes("tentative"),
                  )
                ? "confirm_event"
                : reasons.some((reason) =>
                      reason.toLowerCase().includes("reminder"),
                    )
                  ? "add_reminders"
                  : "review_event",
          status: event.status,
          startAt: new Date(event.startAt).toISOString(),
          calendarName: event.calendarName,
          blockerCount: readiness.blockers.length,
          warningCount: readiness.warnings.length,
        } satisfies CalendarOpsItem;
      }),
    );

    const items = readinessItems.filter(
      (item: CalendarOpsItem | null): item is CalendarOpsItem => Boolean(item),
    );

    return {
      items,
      counts: {
        critical: items.filter(
          (item: CalendarOpsItem) => item.priority === "critical",
        ).length,
        high: items.filter((item: CalendarOpsItem) => item.priority === "high")
          .length,
        medium: items.filter(
          (item: CalendarOpsItem) => item.priority === "medium",
        ).length,
      },
    };
  },

  async listEvents(
    session: RequestSession,
    input?: {
      dateFrom?: string;
      dateTo?: string;
      calendarName?: string;
      expandRecurring?: boolean;
    },
  ) {
    const rangeStart = input?.dateFrom ? new Date(input.dateFrom) : undefined;
    const rangeEnd = input?.dateTo ? new Date(input.dateTo) : undefined;

    const events = await db.calendarEvent.findMany({
      where: { tenantId: session.tenant.id },
      orderBy: [{ startAt: "asc" }, { createdAt: "desc" }],
    });

    const filtered = input?.calendarName
      ? events.filter(
          (event: CalendarEventRecord) =>
            event.calendarName === input.calendarName,
        )
      : events;
    const normalized = filtered.map(mapCalendarEventRecord);

    if (!input?.expandRecurring) {
      return normalized;
    }

    return normalized.flatMap((event: CalendarEventRecord) =>
      expandRecurringEvent(event, rangeStart, rangeEnd),
    );
  },

  async getAvailability(
    session: RequestSession,
    input: { dateFrom: string; dateTo: string; calendarName?: string },
  ) {
    const start = new Date(input.dateFrom);
    const end = new Date(input.dateTo);
    const events = await db.calendarEvent.findMany({
      where: {
        tenantId: session.tenant.id,
        ...(input.calendarName ? { calendarName: input.calendarName } : {}),
        startAt: { lt: end },
        endAt: { gt: start },
      },
      orderBy: [{ startAt: "asc" }],
    });

    const sortedEvents = [...events].sort(
      (left: CalendarEventRecord, right: CalendarEventRecord) =>
        new Date(left.startAt).getTime() - new Date(right.startAt).getTime(),
    );
    const freeSlots: Array<{
      startAt: string;
      endAt: string;
      durationMinutes: number;
    }> = [];
    let cursor = new Date(start);

    for (const event of sortedEvents) {
      const eventStart = new Date(event.startAt);
      const eventEnd = new Date(event.endAt);

      if (eventStart > cursor) {
        freeSlots.push({
          startAt: cursor.toISOString(),
          endAt: eventStart.toISOString(),
          durationMinutes: Math.max(
            0,
            Math.round((eventStart.getTime() - cursor.getTime()) / 60000),
          ),
        });
      }

      if (eventEnd > cursor) {
        cursor = eventEnd;
      }
    }

    if (cursor < end) {
      freeSlots.push({
        startAt: cursor.toISOString(),
        endAt: end.toISOString(),
        durationMinutes: Math.max(
          0,
          Math.round((end.getTime() - cursor.getTime()) / 60000),
        ),
      });
    }

    return {
      items: events.map((event: CalendarEventRecord) => ({
        ...mapCalendarEventRecord(event),
      })),
      freeSlots: freeSlots
        .filter((slot) => slot.durationMinutes >= 15)
        .slice(0, 8),
      meta: {
        total: events.length,
        busyHours: events.reduce((sum: number, event: any) => {
          const hours =
            (new Date(event.endAt).getTime() -
              new Date(event.startAt).getTime()) /
            3600000;
          return sum + Math.max(0, hours);
        }, 0),
      },
    };
  },

  async getReminderQueue(
    session: RequestSession,
    input?: { dateFrom?: string; dateTo?: string },
  ) {
    const now = input?.dateFrom ? new Date(input.dateFrom) : new Date();
    const horizon = input?.dateTo ? new Date(input.dateTo) : addDays(now, 7);
    const events = await db.calendarEvent.findMany({
      where: {
        tenantId: session.tenant.id,
        startAt: { gte: now, lte: horizon },
        status: { not: "CANCELLED" },
      },
      orderBy: [{ startAt: "asc" }],
    });

    return events.flatMap((event: CalendarEventRecord) =>
      calendarNumberArray(
        (event as { reminderMinutes?: unknown }).reminderMinutes,
      ).map((minutes) => ({
        eventId: event.id,
        title: event.title,
        calendarName: event.calendarName,
        reminderMinutes: minutes,
        sendAt: new Date(
          new Date(event.startAt).getTime() - minutes * 60000,
        ).toISOString(),
        startAt: new Date(event.startAt).toISOString(),
        attendees: calendarStringArray(
          (event as { attendees?: unknown }).attendees,
        ),
        status: event.status,
        deliveryState: deriveCalendarReminderDeliveryState({
          sendAt: new Date(
            new Date(event.startAt).getTime() - minutes * 60000,
          ).toISOString(),
          lastReminderSweepAt: event.lastReminderSweepAt?.toISOString() ?? null,
        }),
      })),
    );
  },

  async getResourceSummary(
    session: RequestSession,
    input?: { dateFrom?: string; dateTo?: string },
  ) {
    const start = input?.dateFrom
      ? new Date(input.dateFrom)
      : calendarStartOfDay(new Date());
    const end = input?.dateTo
      ? new Date(input.dateTo)
      : addDays(calendarEndOfDay(new Date()), 7);
    const events = await db.calendarEvent.findMany({
      where: {
        tenantId: session.tenant.id,
        startAt: { lt: end },
        endAt: { gt: start },
        status: { not: "CANCELLED" },
      },
      orderBy: [{ startAt: "asc" }],
    });

    const resourceMap = new Map<
      string,
      {
        resourceRef: string;
        bookings: number;
        nextEventTitle: string | null;
        nextStartAt: string | null;
      }
    >();

    for (const event of events as CalendarEventRecord[]) {
      const resources = calendarStringArray(
        (event as { resourceRefs?: unknown }).resourceRefs,
      );
      for (const resourceRef of resources) {
        const current = resourceMap.get(resourceRef) ?? {
          resourceRef,
          bookings: 0,
          nextEventTitle: null,
          nextStartAt: null,
        };
        current.bookings += 1;
        if (
          !current.nextStartAt ||
          new Date(event.startAt) < new Date(current.nextStartAt)
        ) {
          current.nextStartAt = new Date(event.startAt).toISOString();
          current.nextEventTitle = event.title;
        }
        resourceMap.set(resourceRef, current);
      }
    }

    return Array.from(resourceMap.values()).sort(
      (left, right) => right.bookings - left.bookings,
    );
  },
  async getReport(
    session: RequestSession,
    input?: { dateFrom?: string; dateTo?: string; calendarName?: string },
  ) {
    const events = await this.listEvents(session, {
      ...input,
      expandRecurring: true,
    });

    const totalDurationHours = events.reduce((sum: number, event: any) => {
      return (
        sum +
        Math.max(
          0,
          (getEventEnd(event).getTime() - getEventStart(event).getTime()) /
            3600000,
        )
      );
    }, 0);

    const calendarMix = events.reduce(
      (accumulator: Record<string, number>, event: CalendarEventInstance) => {
        accumulator[event.calendarName] =
          (accumulator[event.calendarName] ?? 0) + 1;
        return accumulator;
      },
      {},
    );

    return {
      totals: {
        events: events.length,
        meetLinked: events.filter((event: any) => Boolean(event.meetRoomId))
          .length,
        recurringInstances: events.filter((event: any) =>
          Boolean(event.sourceEventId),
        ).length,
        busyHours: Number(totalDurationHours.toFixed(1)),
        acceptedAttendees: events.reduce(
          (sum: number, event: any) =>
            sum +
            buildCalendarAttendeeSummary(event.attendeeStatuses ?? []).accepted,
          0,
        ),
        pendingAttendees: events.reduce(
          (sum: number, event: any) =>
            sum +
            buildCalendarAttendeeSummary(event.attendeeStatuses ?? []).pending,
          0,
        ),
      },
      calendarMix: (Object.entries(calendarMix) as Array<[string, number]>)
        .sort((left, right) => right[1] - left[1])
        .map(([calendarName, count]) => ({ calendarName, count })),
      nextEvents: events
        .slice()
        .sort(
          (left: CalendarEventInstance, right: CalendarEventInstance) =>
            getEventStart(left).getTime() - getEventStart(right).getTime(),
        )
        .slice(0, 8),
    };
  },
  async getConflictReport(
    session: RequestSession,
    input: CalendarConflictCheckInput,
  ) {
    return buildConflictReport(session, {
      calendarName: input.calendarName,
      startAt: new Date(input.startAt),
      endAt: new Date(input.endAt),
      attendees: input.attendees ?? [],
      resourceRefs: input.resourceRefs ?? [],
      eventId: input.eventId,
    });
  },

  async getBookingPlan(
    session: RequestSession,
    input: CalendarBookingPlanInput,
  ) {
    const rangeStart = new Date(input.dateFrom);
    const rangeEnd = new Date(input.dateTo);
    ensureChronologicalRange(rangeStart, rangeEnd);

    const availability = await this.getAvailability(session, {
      dateFrom: rangeStart.toISOString(),
      dateTo: rangeEnd.toISOString(),
      calendarName: input.calendarName,
    });

    const suggestions: Array<{
      startAt: string;
      endAt: string;
      durationMinutes: number;
      score: number;
      fit: "best" | "good" | "tight";
      reasons: string[];
    }> = [];

    for (const slot of availability.freeSlots) {
      if (slot.durationMinutes < input.durationMinutes) {
        continue;
      }

      const startAt = new Date(slot.startAt);
      const endAt = new Date(startAt.getTime() + input.durationMinutes * 60000);
      const conflictReport = await buildConflictReport(session, {
        calendarName: input.calendarName,
        startAt,
        endAt,
        attendees: input.attendees ?? [],
        resourceRefs: input.resourceRefs ?? [],
      });

      const reasons: string[] = [];
      if (conflictReport.totals.conflicts === 0) {
        reasons.push("No attendee or resource conflicts in this slot.");
      } else {
        reasons.push(
          `${conflictReport.totals.conflicts} overlaps still need review.`,
        );
      }
      if (input.requireMeetRoom) {
        reasons.push("This slot is suitable for an auto-created Meet room.");
      }
      if (input.requireLocation) {
        reasons.push("Add the final venue before confirming the event.");
      }

      const spareMinutes = slot.durationMinutes - input.durationMinutes;
      const score = Math.max(
        0,
        100 -
          conflictReport.totals.conflicts * 40 -
          Math.min(spareMinutes, 180) / 6,
      );
      suggestions.push({
        startAt: startAt.toISOString(),
        endAt: endAt.toISOString(),
        durationMinutes: input.durationMinutes,
        score,
        fit:
          spareMinutes >= 60 ? "best" : spareMinutes >= 15 ? "good" : "tight",
        reasons,
      });
    }

    return {
      totals: {
        freeSlots: availability.freeSlots.length,
        suggested: suggestions.length,
      },
      suggestions: suggestions
        .sort((left, right) => {
          if (right.score !== left.score) {
            return right.score - left.score;
          }
          return (
            new Date(left.startAt).getTime() - new Date(right.startAt).getTime()
          );
        })
        .slice(0, 8),
    };
  },

  async getEventReadiness(session: RequestSession, eventId: string) {
    const event = await db.calendarEvent.findFirst({
      where: {
        id: eventId,
        tenantId: session.tenant.id,
      },
    });

    if (!event) {
      throw new Error("Calendar event not found.");
    }

    const readiness = await buildCalendarReadiness(session, {
      eventId: event.id,
      calendarName: event.calendarName,
      title: event.title,
      startAt: event.startAt,
      endAt: event.endAt,
      status: event.status,
      attendees: calendarStringArray(event.attendees),
      attendeeStatuses: calendarAttendeeStatusArray(event.attendeeStatuses),
      reminderMinutes: calendarNumberArray(event.reminderMinutes),
      resourceRefs: calendarStringArray(event.resourceRefs),
      location: event.location,
      meetRoomId: event.meetRoomId,
    });

    return {
      eventId: event.id,
      title: event.title,
      status: event.status,
      ...readiness,
    };
  },
  async exportCalendar(
    session: RequestSession,
    input: ExportCalendarQueryInput,
  ) {
    const events = await this.listEvents(session, {
      dateFrom: input.dateFrom,
      dateTo: input.dateTo,
      calendarName: input.calendarName,
      expandRecurring: true,
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "calendar.export",
        entityType: "calendar_event",
        entityId: session.tenant.id,
        payload: JSON.stringify({
          format: input.format,
          count: events.length,
          calendarName: input.calendarName ?? null,
        }),
      },
    });

    if (input.format === "json") {
      return JSON.stringify(
        {
          exportedAt: new Date().toISOString(),
          items: events,
        },
        null,
        2,
      );
    }

    const lines = [
      "BEGIN:VCALENDAR",
      "VERSION:2.0",
      "PRODID:-//StepUp//Calendar Export//EN",
      ...events.flatMap(
        (event: CalendarEventInstance) =>
          [
            "BEGIN:VEVENT",
            `UID:${event.sourceEventId ?? event.id}@stepup`,
            `DTSTAMP:${toIcsDate(new Date())}`,
            `DTSTART:${toIcsDate(getEventStart(event))}`,
            `DTEND:${toIcsDate(getEventEnd(event))}`,
            `SUMMARY:${escapeIcsText(event.title)}`,
            event.description
              ? `DESCRIPTION:${escapeIcsText(event.description)}`
              : null,
            event.location ? `LOCATION:${escapeIcsText(event.location)}` : null,
            "END:VEVENT",
          ].filter(Boolean) as string[],
      ),
      "END:VCALENDAR",
    ];

    return lines.join("\r\n");
  },

  async createEvent(session: RequestSession, input: CreateCalendarEventInput) {
    const startAt = new Date(input.startAt);
    const endAt = new Date(input.endAt);

    if (input.createMeetRoom && input.meetRoomId) {
      throw new Error(
        "Choose either an existing Meet room or auto-create a new room, not both.",
      );
    }

    const conflicts = await buildConflictReport(session, {
      calendarName: input.calendarName,
      startAt,
      endAt,
      attendees: input.attendees ?? [],
      resourceRefs: input.resourceRefs ?? [],
    });

    if (conflicts.totals.conflicts > 0 && !input.allowConflicts) {
      throw new Error(
        "Calendar conflicts detected. Review attendee/resource overlaps or resubmit with conflict override.",
      );
    }

    let meetRoomId: string | undefined;

    if (input.meetRoomId) {
      const room = await getOwnedMeetRoom(session, input.meetRoomId);
      meetRoomId = room.id;
    }

    if (input.createMeetRoom) {
      const room = await db.meetRoom.create({
        data: {
          tenantId: session.tenant.id,
          hostUserId: session.user.id,
          name: input.title,
          slug: buildUniqueMeetSlug(input.title),
          description: input.description,
          accessMode: "PRIVATE",
          scheduledStartAt: startAt,
          scheduledEndAt: endAt,
          aiSummary: `ATMA will summarize the calendar-linked meeting for ${input.title}.`,
        },
      });

      meetRoomId = room.id;
    }

    const readiness = await buildCalendarReadiness(session, {
      calendarName: input.calendarName,
      title: input.title,
      startAt,
      endAt,
      status: "CONFIRMED",
      attendees: input.attendees ?? [],
      attendeeStatuses: buildCalendarAttendeeStatuses(input.attendees ?? []),
      reminderMinutes: input.reminderMinutes ?? [60],
      resourceRefs: input.resourceRefs ?? [],
      location: input.location ?? null,
      meetRoomId: meetRoomId ?? null,
    });

    if (!readiness.ready) {
      throw new Error(
        readiness.blockers[0] ?? "This event is not ready to confirm.",
      );
    }

    const created = await db.calendarEvent.create({
      data: {
        tenantId: session.tenant.id,
        createdBy: session.user.id,
        calendarName: input.calendarName,
        title: input.title,
        description: input.description,
        startAt,
        endAt,
        location: input.location,
        color: input.color,
        isAllDay: input.isAllDay,
        recurrenceRule: input.recurrenceRule,
        attendees: input.attendees ?? [],
        attendeeStatuses: buildCalendarAttendeeStatuses(input.attendees ?? []),
        reminderMinutes: input.reminderMinutes ?? [60],
        resourceRefs: input.resourceRefs ?? [],
        status: "CONFIRMED",
        meetRoomId,
        reminderAutomationState: "PENDING",
      },
    });

    if (meetRoomId) {
      await syncLinkedMeetRoom(meetRoomId, {
        title: input.title,
        description: input.description ?? null,
        startAt,
        endAt,
      });
    }

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "calendar.event.create",
        entityType: "calendar_event",
        entityId: created.id,
        payload: JSON.stringify({
          calendarName: created.calendarName,
          meetRoomId: created.meetRoomId,
        }),
      },
    });

    await atmaIngestService.addCompanyKnowledge(session, {
      sourceModule: "calendar",
      sourceRef: created.id,
      title: `Calendar event scheduled: ${created.title}`,
      content: `Event ${created.title} is booked from ${created.startAt.toISOString()} to ${created.endAt.toISOString()} on calendar ${created.calendarName}.${created.meetRoomId ? " A linked Meet room was created." : ""}`,
      tags: ["calendar", created.calendarName.toLowerCase()],
    });

    return created;
  },

  async updateEvent(
    session: RequestSession,
    eventId: string,
    input: UpdateCalendarEventInput,
  ) {
    const existing = await db.calendarEvent.findFirst({
      where: {
        id: eventId,
        tenantId: session.tenant.id,
      },
    });

    if (!existing) {
      throw new Error("Calendar event not found.");
    }

    if (input.createMeetRoom && input.meetRoomId) {
      throw new Error(
        "Choose either an existing Meet room or auto-create a new room, not both.",
      );
    }

    let meetRoomId = existing.meetRoomId;
    const nextStartAt =
      input.startAt === undefined
        ? existing.startAt
        : input.startAt
          ? new Date(input.startAt)
          : existing.startAt;
    const nextEndAt =
      input.endAt === undefined
        ? existing.endAt
        : input.endAt
          ? new Date(input.endAt)
          : existing.endAt;
    const nextAttendees =
      input.attendees ?? calendarStringArray(existing.attendees);
    const nextAttendeeStatuses = buildCalendarAttendeeStatuses(
      nextAttendees,
      calendarAttendeeStatusArray(existing.attendeeStatuses),
    );
    const nextResources =
      input.resourceRefs ?? calendarStringArray(existing.resourceRefs);
    const nextCalendarName = input.calendarName ?? existing.calendarName;
    const conflicts = await buildConflictReport(session, {
      calendarName: nextCalendarName,
      startAt: nextStartAt,
      endAt: nextEndAt,
      attendees: nextAttendees,
      resourceRefs: nextResources,
      eventId: existing.id,
    });

    if (conflicts.totals.conflicts > 0 && !input.allowConflicts) {
      throw new Error(
        "Calendar conflicts detected. Review attendee/resource overlaps or resubmit with conflict override.",
      );
    }

    if (input.meetRoomId !== undefined) {
      if (input.meetRoomId === null) {
        meetRoomId = null;
      } else {
        const room = await getOwnedMeetRoom(session, input.meetRoomId);
        meetRoomId = room.id;
      }
    } else if (input.createMeetRoom && !existing.meetRoomId) {
      const room = await db.meetRoom.create({
        data: {
          tenantId: session.tenant.id,
          hostUserId: session.user.id,
          name: input.title ?? existing.title,
          slug: buildUniqueMeetSlug(input.title ?? existing.title),
          description:
            input.description === undefined
              ? existing.description
              : input.description,
          accessMode: "PRIVATE",
          scheduledStartAt: nextStartAt,
          scheduledEndAt: nextEndAt,
          aiSummary: `ATMA will summarize the calendar-linked meeting for ${input.title ?? existing.title}.`,
        },
      });

      meetRoomId = room.id;
    }

    const nextStatus = input.status ?? existing.status;
    const readiness = await buildCalendarReadiness(session, {
      eventId: existing.id,
      calendarName: nextCalendarName,
      title: input.title ?? existing.title,
      startAt: nextStartAt,
      endAt: nextEndAt,
      status: nextStatus,
      attendees: nextAttendees,
      attendeeStatuses: nextAttendeeStatuses,
      reminderMinutes:
        input.reminderMinutes === undefined
          ? calendarNumberArray(existing.reminderMinutes)
          : input.reminderMinutes,
      resourceRefs: nextResources,
      location:
        input.location === undefined ? existing.location : input.location,
      meetRoomId,
    });

    if (nextStatus === "CONFIRMED" && !readiness.ready) {
      throw new Error(
        readiness.blockers[0] ?? "This event is not ready to confirm.",
      );
    }

    const updated = await db.calendarEvent.update({
      where: { id: existing.id },
      data: {
        calendarName: input.calendarName,
        title: input.title,
        description:
          input.description === undefined ? undefined : input.description,
        startAt: input.startAt === undefined ? undefined : nextStartAt,
        endAt: input.endAt === undefined ? undefined : nextEndAt,
        location: input.location === undefined ? undefined : input.location,
        color: input.color,
        isAllDay: input.isAllDay,
        recurrenceRule:
          input.recurrenceRule === undefined ? undefined : input.recurrenceRule,
        attendees: input.attendees,
        attendeeStatuses: nextAttendeeStatuses,
        reminderMinutes: input.reminderMinutes,
        resourceRefs: input.resourceRefs,
        status: input.status,
        meetRoomId,
        reminderAutomationState:
          input.reminderMinutes === undefined && nextStatus === existing.status
            ? undefined
            : "PENDING",
      },
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "calendar.event.update",
        entityType: "calendar_event",
        entityId: updated.id,
        payload: JSON.stringify(input),
      },
    });

    await atmaIngestService.addPersonalMemory(session, {
      source: "DOC",
      title: `Calendar change: ${updated.title}`,
      content: `Event ${updated.title} is now ${updated.status} and scheduled for ${updated.startAt.toISOString()}.`,
      tags: ["calendar", updated.status.toLowerCase()],
    });

    if (meetRoomId) {
      await syncLinkedMeetRoom(meetRoomId, {
        title: input.title ?? existing.title,
        description:
          input.description === undefined
            ? existing.description
            : input.description,
        startAt: nextStartAt,
        endAt: nextEndAt,
      });
    }

    return updated;
  },

  async recordAttendeeResponse(
    session: RequestSession,
    eventId: string,
    input: CalendarAttendeeResponseInput,
  ) {
    const existing = await db.calendarEvent.findFirst({
      where: {
        id: eventId,
        tenantId: session.tenant.id,
      },
    });

    if (!existing) {
      throw new Error("Calendar event not found.");
    }

    const attendees = calendarStringArray(existing.attendees);
    if (
      !attendees.some(
        (email) => email.toLowerCase() === input.email.toLowerCase(),
      )
    ) {
      throw new Error("Attendee is not part of this event.");
    }

    const attendeeStatuses = buildCalendarAttendeeStatuses(
      attendees,
      calendarAttendeeStatusArray(existing.attendeeStatuses),
    ).map((item) =>
      item.email.toLowerCase() === input.email.toLowerCase()
        ? {
            ...item,
            status: input.status,
            respondedAt:
              input.status === "PENDING" ? null : new Date().toISOString(),
          }
        : item,
    );

    const updated = await db.calendarEvent.update({
      where: { id: existing.id },
      data: {
        attendeeStatuses,
      },
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "calendar.attendee.response",
        entityType: "calendar_event",
        entityId: updated.id,
        payload: JSON.stringify(input),
      },
    });

    return mapCalendarEventRecord(updated);
  },

  async runReminderSweep(
    session: RequestSession,
    input: CalendarReminderSweepInput,
  ) {
    const now = input.dateFrom ? new Date(input.dateFrom) : new Date();
    const horizon = input.dateTo ? new Date(input.dateTo) : addDays(now, 7);
    const events = await db.calendarEvent.findMany({
      where: {
        tenantId: session.tenant.id,
        startAt: { gte: addDays(now, -1), lte: horizon },
        status: { not: "CANCELLED" },
      },
    });

    let scanned = 0;
    let queued = 0;
    let alreadySent = 0;

    for (const event of events as CalendarEventRecord[]) {
      const reminders = calendarNumberArray(
        (event as { reminderMinutes?: unknown }).reminderMinutes,
      );
      if (!reminders.length) {
        continue;
      }

      scanned += 1;
      const hasDueReminder = reminders.some((minutes) => {
        const sendAt = new Date(
          new Date(event.startAt).getTime() - minutes * 60000,
        ).toISOString();
        return (
          deriveCalendarReminderDeliveryState({
            sendAt,
            lastReminderSweepAt:
              event.lastReminderSweepAt?.toISOString() ?? null,
          }) === "DUE"
        );
      });

      if (!hasDueReminder) {
        alreadySent += 1;
        continue;
      }

      await db.calendarEvent.update({
        where: { id: event.id },
        data: {
          reminderAutomationState: "SENT",
          lastReminderSweepAt: now,
        },
      });
      queued += 1;
    }

    return {
      scanned,
      queued,
      alreadySent,
      sweptAt: now.toISOString(),
    };
  },

  async duplicateEvent(session: RequestSession, eventId: string) {
    const existing = await db.calendarEvent.findFirst({
      where: {
        id: eventId,
        tenantId: session.tenant.id,
      },
    });

    if (!existing) {
      throw new Error("Calendar event not found.");
    }

    const duplicated = await db.calendarEvent.create({
      data: {
        tenantId: session.tenant.id,
        createdBy: session.user.id,
        calendarName: existing.calendarName,
        title: `${existing.title} copy`,
        description: existing.description,
        startAt: existing.startAt,
        endAt: existing.endAt,
        location: existing.location,
        color: existing.color,
        isAllDay: existing.isAllDay,
        recurrenceRule: existing.recurrenceRule,
        attendees: existing.attendees ?? [],
        attendeeStatuses: buildCalendarAttendeeStatuses(
          calendarStringArray(existing.attendees),
        ),
        reminderMinutes: existing.reminderMinutes ?? [],
        resourceRefs: existing.resourceRefs ?? [],
        status: "TENTATIVE",
        meetRoomId: null,
        reminderAutomationState: "PENDING",
        lastReminderSweepAt: null,
      },
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "calendar.event.duplicate",
        entityType: "calendar_event",
        entityId: duplicated.id,
        payload: JSON.stringify({ sourceEventId: existing.id }),
      },
    });

    return mapCalendarEventRecord(duplicated);
  },

  async deleteEvent(session: RequestSession, eventId: string) {
    const existing = await db.calendarEvent.findFirst({
      where: {
        id: eventId,
        tenantId: session.tenant.id,
      },
    });

    if (!existing) {
      throw new Error("Calendar event not found.");
    }

    await db.calendarEvent.delete({
      where: { id: existing.id },
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "calendar.event.delete",
        entityType: "calendar_event",
        entityId: existing.id,
        payload: JSON.stringify({
          title: existing.title,
          calendarName: existing.calendarName,
        }),
      },
    });
  },
};
