import { prisma } from "../../lib/prisma";
import type { RequestSession } from "../../types/fastify";
import type {
  CreateEventInput,
  CreateEventRegistrationInput,
  CreateEventReminderInput,
  CreateEventTicketTypeInput,
  EventsOpsQueueQueryInput,
  ExportEventsQueryInput,
  ListEventsQueryInput,
  UpdateEventInput,
  UpdateEventRegistrationInput,
} from "./events.schema";

const db = prisma as any;

function enrichEvent(event: any) {
  const registrations = Array.isArray(event.registrations)
    ? event.registrations
    : [];
  const ticketTypes = Array.isArray(event.ticketTypes) ? event.ticketTypes : [];
  const reminders = Array.isArray(event.reminders) ? event.reminders : [];
  const activeRegistrations = registrations.filter(
    (registration: any) =>
      registration.status === "REGISTERED" ||
      registration.status === "CONFIRMED" ||
      registration.status === "ATTENDED",
  );

  return {
    ...event,
    registrationCounts: {
      total: registrations.length,
      confirmed: registrations.filter(
        (registration: any) => registration.status === "CONFIRMED",
      ).length,
      attended: registrations.filter(
        (registration: any) => registration.status === "ATTENDED",
      ).length,
      waitlisted: registrations.filter(
        (registration: any) => registration.status === "WAITLISTED",
      ).length,
      cancelled: registrations.filter(
        (registration: any) => registration.status === "CANCELLED",
      ).length,
    },
    reminderCounts: {
      total: reminders.length,
      sent: reminders.filter((item: any) => item.status === "SENT").length,
      pending: reminders.filter((item: any) => item.status === "PENDING")
        .length,
    },
    totalTicketRevenuePotential: ticketTypes.reduce(
      (sum: number, ticketType: any) =>
        sum +
        Number(ticketType.priceInr ?? 0) * Number(ticketType.soldCount ?? 0),
      0,
    ),
    seatsRemaining: Math.max(
      0,
      Number(event.capacity ?? 0) - activeRegistrations.length,
    ),
  };
}

function stringifyExportValue(value: unknown) {
  if (value === null || value === undefined) return "";
  if (typeof value === "string") return value;
  if (typeof value === "number" || typeof value === "boolean")
    return String(value);
  return JSON.stringify(value);
}

function toCsv(rows: Array<Record<string, unknown>>) {
  if (!rows.length) return "";
  const headers = Array.from(
    rows.reduce((set, row) => {
      Object.keys(row).forEach((key) => set.add(key));
      return set;
    }, new Set<string>()),
  );
  const escape = (value: unknown) =>
    `"${stringifyExportValue(value).replace(/"/g, '""')}"`;
  return [
    headers.join(","),
    ...rows.map((row) =>
      headers.map((header) => escape(row[header])).join(","),
    ),
  ].join("\n");
}

function hoursUntil(value: string | Date | null | undefined) {
  if (!value) return 0;
  return (new Date(value).getTime() - Date.now()) / (1000 * 60 * 60);
}

function getEventReadiness(event: any) {
  const registrations = Array.isArray(event.registrations)
    ? event.registrations
    : [];
  const ticketTypes = Array.isArray(event.ticketTypes) ? event.ticketTypes : [];
  const reminders = Array.isArray(event.reminders) ? event.reminders : [];
  const blockers: string[] = [];
  const warnings: string[] = [];

  if (!event.location?.trim()) blockers.push("location_missing");
  if (
    !event.startAt ||
    !event.endAt ||
    new Date(event.endAt).getTime() <= new Date(event.startAt).getTime()
  ) {
    blockers.push("schedule_invalid");
  }
  if (
    ["PUBLISHED", "LIVE", "COMPLETED"].includes(event.status) &&
    ticketTypes.length === 0
  ) {
    blockers.push("ticket_types_missing");
  }
  if (event.status === "LIVE" && registrations.length === 0) {
    blockers.push("registrations_missing");
  }
  if (
    event.status === "COMPLETED" &&
    !registrations.some(
      (registration: any) => registration.status === "ATTENDED",
    )
  ) {
    blockers.push("attendance_missing");
  }
  if (["PUBLISHED", "LIVE"].includes(event.status) && reminders.length === 0) {
    warnings.push("reminders_missing");
  }
  if (
    event.status === "PUBLISHED" &&
    hoursUntil(event.startAt) <= 24 &&
    reminders.length === 0
  ) {
    warnings.push("launch_window_without_reminder");
  }
  if (event.status === "LIVE" && hoursUntil(event.endAt) < 0) {
    warnings.push("event_past_end_time");
  }

  return {
    blockers,
    warnings,
    isReady: blockers.length === 0,
  };
}

type EventsOpsQueueItem = {
  eventId: string;
  eventName: string;
  status: string;
  location: string;
  startAt: string | Date;
  seatsRemaining: number;
  waitlisted: number;
  blockerCount: number;
  warningCount: number;
  reasons: string[];
  priority: "critical" | "high" | "medium";
};

export const eventsService = {
  async exportData(session: RequestSession, query: ExportEventsQueryInput) {
    const [summary, result] = await Promise.all([
      this.getSummary(session),
      this.listEvents(session, { page: 1, pageSize: 50 }),
    ]);

    if (query.format === "json") {
      return {
        format: "json",
        generatedAt: new Date().toISOString(),
        data: {
          summary,
          events: result.items,
        },
      };
    }

    const rows = result.items.flatMap((event: any) => {
      if (!event.registrations.length) {
        return [
          {
            eventId: event.id,
            eventName: event.name,
            eventSlug: event.slug,
            status: event.status,
            startAt: new Date(event.startAt).toISOString(),
            endAt: new Date(event.endAt).toISOString(),
            location: event.location,
            capacity: event.capacity,
            seatsRemaining: event.seatsRemaining,
            attendeeName: "",
            attendeeEmail: "",
            ticketType: "",
            registrationStatus: "",
            reminderCount: event.reminderCounts.total,
            ticketTypeCount: event.ticketTypes.length,
          },
        ];
      }

      return event.registrations.map((registration: any) => ({
        eventId: event.id,
        eventName: event.name,
        eventSlug: event.slug,
        status: event.status,
        startAt: new Date(event.startAt).toISOString(),
        endAt: new Date(event.endAt).toISOString(),
        location: event.location,
        capacity: event.capacity,
        seatsRemaining: event.seatsRemaining,
        attendeeName: registration.attendeeName,
        attendeeEmail: registration.attendeeEmail,
        ticketType: registration.ticketType,
        registrationStatus: registration.status,
        reminderCount: event.reminderCounts.total,
        ticketTypeCount: event.ticketTypes.length,
      }));
    });

    return {
      format: "csv",
      generatedAt: new Date().toISOString(),
      data: toCsv(rows),
    };
  },

  async getSummary(session: RequestSession) {
    const [
      totalEvents,
      publishedEvents,
      completedEvents,
      totalRegistrations,
      attendedRegistrations,
      waitlistedRegistrations,
      sentReminders,
    ] = await Promise.all([
      db.event.count({ where: { tenantId: session.tenant.id } }),
      db.event.count({
        where: {
          tenantId: session.tenant.id,
          status: { in: ["PUBLISHED", "LIVE"] },
        },
      }),
      db.event.count({
        where: { tenantId: session.tenant.id, status: "COMPLETED" },
      }),
      db.eventRegistration.count({ where: { tenantId: session.tenant.id } }),
      db.eventRegistration.count({
        where: { tenantId: session.tenant.id, status: "ATTENDED" },
      }),
      db.eventRegistration.count({
        where: { tenantId: session.tenant.id, status: "WAITLISTED" },
      }),
      db.eventReminder.count({
        where: { tenantId: session.tenant.id, status: "SENT" },
      }),
    ]);

    return {
      totalEvents,
      publishedEvents,
      completedEvents,
      totalRegistrations,
      attendedRegistrations,
      waitlistedRegistrations,
      sentReminders,
    };
  },

  async getOpsQueue(session: RequestSession, query: EventsOpsQueueQueryInput) {
    const events = await db.event.findMany({
      where: { tenantId: session.tenant.id },
      include: {
        registrations: true,
        ticketTypes: true,
        reminders: true,
      },
      orderBy: [{ startAt: "asc" }, { createdAt: "desc" }],
    });

    const items = events
      .map((event: any) => {
        const readiness = getEventReadiness(event);
        const enriched = enrichEvent(event);
        const startHours = hoursUntil(event.startAt);
        const reasons = [...readiness.blockers, ...readiness.warnings];

        if (enriched.registrationCounts.waitlisted > 0) {
          reasons.push("waitlist_pending");
        }
        if (
          enriched.seatsRemaining <= 5 &&
          ["PUBLISHED", "LIVE"].includes(event.status)
        ) {
          reasons.push("capacity_near_full");
        }

        if (!reasons.length) {
          return null;
        }

        const priorityScore =
          readiness.blockers.length * 30 +
          (reasons.includes("waitlist_pending") ? 18 : 0) +
          (reasons.includes("capacity_near_full") ? 12 : 0) +
          (startHours <= 24 && startHours >= -6 ? 10 : 0);

        return {
          eventId: event.id,
          eventName: event.name,
          status: event.status,
          location: event.location,
          startAt: event.startAt,
          seatsRemaining: enriched.seatsRemaining,
          waitlisted: enriched.registrationCounts.waitlisted,
          blockerCount: readiness.blockers.length,
          warningCount: readiness.warnings.length,
          reasons,
          priority:
            priorityScore >= 40
              ? "critical"
              : priorityScore >= 20
                ? "high"
                : "medium",
        };
      })
      .filter((item: EventsOpsQueueItem | null): item is EventsOpsQueueItem =>
        Boolean(item),
      )
      .slice(0, query.limit);

    return {
      totals: {
        items: items.length,
        critical: items.filter(
          (item: EventsOpsQueueItem) => item.priority === "critical",
        ).length,
        high: items.filter(
          (item: EventsOpsQueueItem) => item.priority === "high",
        ).length,
        blockedEvents: items.filter(
          (item: EventsOpsQueueItem) => item.blockerCount > 0,
        ).length,
        waitlistEvents: items.filter((item: EventsOpsQueueItem) =>
          item.reasons.includes("waitlist_pending"),
        ).length,
      },
      items,
    };
  },

  async listEvents(session: RequestSession, query: ListEventsQueryInput) {
    const where = {
      tenantId: session.tenant.id,
      ...(query.status ? { status: query.status } : {}),
      ...(query.q
        ? {
            OR: [
              { name: { contains: query.q } },
              { slug: { contains: query.q } },
              { location: { contains: query.q } },
              { description: { contains: query.q } },
            ],
          }
        : {}),
    };

    const [items, total] = await Promise.all([
      db.event.findMany({
        where,
        include: {
          registrations: { orderBy: { createdAt: "desc" } },
          ticketTypes: { orderBy: { createdAt: "asc" } },
          reminders: { orderBy: { createdAt: "desc" } },
        },
        orderBy: [{ startAt: "asc" }, { createdAt: "desc" }],
        skip: (query.page - 1) * query.pageSize,
        take: query.pageSize,
      }),
      db.event.count({ where }),
    ]);

    return {
      items: items.map(enrichEvent),
      meta: {
        page: query.page,
        pageSize: query.pageSize,
        total,
        hasNextPage: query.page * query.pageSize < total,
      },
    };
  },

  async getEvent(session: RequestSession, eventId: string) {
    const event = await db.event.findFirst({
      where: {
        id: eventId,
        tenantId: session.tenant.id,
      },
      include: {
        registrations: { orderBy: { createdAt: "desc" } },
        ticketTypes: { orderBy: { createdAt: "asc" } },
        reminders: { orderBy: { createdAt: "desc" } },
      },
    });

    if (!event) {
      throw new Error("Event not found.");
    }

    return enrichEvent(event);
  },

  async createEvent(session: RequestSession, input: CreateEventInput) {
    if (new Date(input.endAt).getTime() <= new Date(input.startAt).getTime()) {
      throw new Error("Event end time must be after start time.");
    }

    const created = await db.event.create({
      data: {
        tenantId: session.tenant.id,
        name: input.name,
        slug: input.slug,
        description: input.description,
        location: input.location,
        startAt: new Date(input.startAt),
        endAt: new Date(input.endAt),
        capacity: input.capacity,
        registrationMode: input.registrationMode,
        status: input.status,
        createdBy: session.user.id,
      },
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "events.event.create",
        entityType: "event",
        entityId: created.id,
        payload: JSON.stringify({
          slug: created.slug,
          location: created.location,
          status: created.status,
        }),
      },
    });

    return this.getEvent(session, created.id);
  },

  async updateEvent(
    session: RequestSession,
    eventId: string,
    input: UpdateEventInput,
  ) {
    const event = await db.event.findFirst({
      where: {
        id: eventId,
        tenantId: session.tenant.id,
      },
    });

    if (!event) {
      throw new Error("Event not found.");
    }

    const nextStartAt = input.startAt
      ? new Date(input.startAt)
      : new Date(event.startAt);
    const nextEndAt = input.endAt
      ? new Date(input.endAt)
      : new Date(event.endAt);
    if (nextEndAt.getTime() <= nextStartAt.getTime()) {
      throw new Error("Event end time must be after start time.");
    }

    const currentSnapshot = await this.getEvent(session, event.id);
    const prospectiveEvent = {
      ...currentSnapshot,
      ...input,
      startAt: nextStartAt,
      endAt: nextEndAt,
      status: input.status ?? event.status,
    };
    const readiness = getEventReadiness(prospectiveEvent);
    if (
      input.status &&
      ["PUBLISHED", "LIVE", "COMPLETED"].includes(input.status) &&
      readiness.blockers.length
    ) {
      throw new Error(
        `Event is not ready for ${input.status.toLowerCase()}: ${readiness.blockers.join(", ")}`,
      );
    }

    const data: Record<string, unknown> = {};

    if (input.name !== undefined) data.name = input.name;
    if (input.slug !== undefined) data.slug = input.slug;
    if (input.description !== undefined) data.description = input.description;
    if (input.location !== undefined) data.location = input.location;
    if (input.startAt !== undefined) data.startAt = new Date(input.startAt);
    if (input.endAt !== undefined) data.endAt = new Date(input.endAt);
    if (input.capacity !== undefined) data.capacity = input.capacity;
    if (input.registrationMode !== undefined)
      data.registrationMode = input.registrationMode;
    if (input.status !== undefined) data.status = input.status;

    await db.event.update({
      where: { id: event.id },
      data,
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "events.event.update",
        entityType: "event",
        entityId: event.id,
        payload: JSON.stringify({ updatedFields: Object.keys(data) }),
      },
    });

    return this.getEvent(session, event.id);
  },

  async createTicketType(
    session: RequestSession,
    eventId: string,
    input: CreateEventTicketTypeInput,
  ) {
    const event = await db.event.findFirst({
      where: { id: eventId, tenantId: session.tenant.id },
    });

    if (!event) {
      throw new Error("Event not found.");
    }

    const created = await db.eventTicketType.create({
      data: {
        tenantId: session.tenant.id,
        eventId: event.id,
        name: input.name,
        priceInr: input.priceInr,
        capacity: input.capacity,
      },
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "events.ticket_type.create",
        entityType: "event_ticket_type",
        entityId: created.id,
        payload: JSON.stringify({
          eventId: event.id,
          priceInr: created.priceInr,
        }),
      },
    });

    return created;
  },

  async registerAttendee(
    session: RequestSession,
    eventId: string,
    input: CreateEventRegistrationInput,
  ) {
    const event = await db.event.findFirst({
      where: {
        id: eventId,
        tenantId: session.tenant.id,
      },
      include: { ticketTypes: true },
    });

    if (!event) {
      throw new Error("Event not found.");
    }

    if (event.registrationMode === "CLOSED") {
      throw new Error("Event registration is closed.");
    }

    const normalizedEmail = input.attendeeEmail.toLowerCase();
    const existingRegistration = await db.eventRegistration.findFirst({
      where: {
        tenantId: session.tenant.id,
        eventId: event.id,
        attendeeEmail: normalizedEmail,
      },
    });

    if (existingRegistration) {
      throw new Error("Attendee already registered for this event.");
    }

    const committedSeats = await db.eventRegistration.count({
      where: {
        tenantId: session.tenant.id,
        eventId: event.id,
        status: { in: ["REGISTERED", "CONFIRMED", "ATTENDED"] },
      },
    });

    const nextStatus =
      event.registrationMode === "WAITLIST_ONLY" ||
      committedSeats >= event.capacity
        ? "WAITLISTED"
        : input.status;

    const created = await db.eventRegistration.create({
      data: {
        tenantId: session.tenant.id,
        eventId: event.id,
        attendeeName: input.attendeeName,
        attendeeEmail: normalizedEmail,
        attendeePhone: input.attendeePhone,
        ticketType: input.ticketType,
        status: nextStatus,
        notes: input.notes,
        createdBy: session.user.id,
      },
    });

    await db.eventTicketType.updateMany({
      where: {
        tenantId: session.tenant.id,
        eventId: event.id,
        name: input.ticketType,
      },
      data: {
        soldCount: {
          increment:
            nextStatus === "WAITLISTED" || nextStatus === "CANCELLED" ? 0 : 1,
        },
      },
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "events.registration.create",
        entityType: "event_registration",
        entityId: created.id,
        payload: JSON.stringify({
          eventId: event.id,
          status: created.status,
          ticketType: created.ticketType,
        }),
      },
    });

    return created;
  },

  async updateRegistration(
    session: RequestSession,
    eventId: string,
    registrationId: string,
    input: UpdateEventRegistrationInput,
  ) {
    const event = await db.event.findFirst({
      where: {
        id: eventId,
        tenantId: session.tenant.id,
      },
    });

    if (!event) {
      throw new Error("Event not found.");
    }

    const registration = await db.eventRegistration.findFirst({
      where: {
        id: registrationId,
        tenantId: session.tenant.id,
        eventId: event.id,
      },
    });

    if (!registration) {
      throw new Error("Registration not found.");
    }

    const nextStatus = input.status;
    const promotingIntoSeat =
      nextStatus === "REGISTERED" ||
      nextStatus === "CONFIRMED" ||
      nextStatus === "ATTENDED";
    if (
      promotingIntoSeat &&
      !["REGISTERED", "CONFIRMED", "ATTENDED"].includes(registration.status)
    ) {
      const committedSeats = await db.eventRegistration.count({
        where: {
          tenantId: session.tenant.id,
          eventId: event.id,
          status: { in: ["REGISTERED", "CONFIRMED", "ATTENDED"] },
        },
      });

      if (committedSeats >= event.capacity) {
        throw new Error("Event capacity reached.");
      }
    }

    if (
      nextStatus === "ATTENDED" &&
      !["CONFIRMED", "ATTENDED"].includes(registration.status)
    ) {
      throw new Error("Only confirmed attendees can be checked in.");
    }

    const updated = await db.eventRegistration.update({
      where: { id: registration.id },
      data: {
        status: nextStatus,
        notes: input.notes ?? registration.notes,
        checkedInAt:
          nextStatus === "ATTENDED" || nextStatus === "CONFIRMED"
            ? (registration.checkedInAt ?? new Date())
            : registration.checkedInAt,
      },
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "events.registration.update",
        entityType: "event_registration",
        entityId: updated.id,
        payload: JSON.stringify({
          eventId: event.id,
          status: updated.status,
        }),
      },
    });

    return updated;
  },

  async createReminder(
    session: RequestSession,
    eventId: string,
    input: CreateEventReminderInput,
  ) {
    const event = await db.event.findFirst({
      where: { id: eventId, tenantId: session.tenant.id },
      include: { registrations: true },
    });

    if (!event) {
      throw new Error("Event not found.");
    }

    const registrations = event.registrations.filter(
      (item: any) => item.status !== "CANCELLED",
    );

    const reminders = await Promise.all(
      registrations.map((registration: any) =>
        db.eventReminder.create({
          data: {
            tenantId: session.tenant.id,
            eventId: event.id,
            registrationId: registration.id,
            channel: input.channel,
            message: input.message,
            sendAt: input.sendAt ? new Date(input.sendAt) : new Date(),
            status: input.sendAt ? "PENDING" : "SENT",
            sentAt: input.sendAt ? null : new Date(),
            createdBy: session.user.id,
          },
        }),
      ),
    );

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "events.reminder.create",
        entityType: "event",
        entityId: event.id,
        payload: JSON.stringify({
          registrations: reminders.length,
          channel: input.channel,
        }),
      },
    });

    return {
      total: reminders.length,
      sent: reminders.filter((item: any) => item.status === "SENT").length,
      pending: reminders.filter((item: any) => item.status === "PENDING")
        .length,
    };
  },

  async getReport(session: RequestSession, eventId: string) {
    const event = await db.event.findFirst({
      where: { id: eventId, tenantId: session.tenant.id },
      include: {
        registrations: true,
        ticketTypes: true,
        reminders: true,
      },
    });

    if (!event) {
      throw new Error("Event not found.");
    }

    const registrations = Array.isArray(event.registrations)
      ? event.registrations
      : [];
    const ticketTypes = Array.isArray(event.ticketTypes)
      ? event.ticketTypes
      : [];
    const reminders = Array.isArray(event.reminders) ? event.reminders : [];

    const registrationsByTicket = registrations.reduce(
      (acc: Record<string, number>, item: any) => {
        acc[item.ticketType] = (acc[item.ticketType] ?? 0) + 1;
        return acc;
      },
      {},
    );

    return {
      eventId: event.id,
      totalRegistrations: registrations.length,
      confirmedRate: registrations.length
        ? Number(
            (
              (registrations.filter((item: any) => item.status === "CONFIRMED")
                .length /
                registrations.length) *
              100
            ).toFixed(2),
          )
        : 0,
      attendanceRate: registrations.length
        ? Number(
            (
              (registrations.filter((item: any) => item.status === "ATTENDED")
                .length /
                registrations.length) *
              100
            ).toFixed(2),
          )
        : 0,
      sentReminders: reminders.filter((item: any) => item.status === "SENT")
        .length,
      pendingReminders: reminders.filter(
        (item: any) => item.status === "PENDING",
      ).length,
      registrationsByTicket,
      ticketTypes,
      latestReminders: reminders.slice(0, 20),
    };
  },

  async getReadiness(session: RequestSession, eventId: string) {
    const event = await this.getEvent(session, eventId);
    const readiness = getEventReadiness(event);

    return {
      eventId: event.id,
      eventName: event.name,
      status: event.status,
      isReady: readiness.isReady,
      blockers: readiness.blockers,
      warnings: readiness.warnings,
      nextWindowHours: Number(hoursUntil(event.startAt).toFixed(2)),
      seatsRemaining: event.seatsRemaining,
      waitlisted: event.registrationCounts.waitlisted,
    };
  },
};
