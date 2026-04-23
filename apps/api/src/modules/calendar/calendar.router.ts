import type { FastifyInstance } from "fastify";
import { requireSession } from "../../plugins/auth";
import {
  calendarAttendeeResponseSchema,
  calendarBookingPlanSchema,
  calendarConflictCheckSchema,
  calendarReminderSweepSchema,
  createCalendarEventSchema,
  exportCalendarQuerySchema,
  updateCalendarEventSchema
} from "./calendar.schema";
import { calendarService } from "./calendar.service";

export async function calendarRouter(server: FastifyInstance) {
  server.get("/api/v1/calendar/summary", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    return reply.send(await calendarService.getSummary(request.session!));
  });

  server.get("/api/v1/calendar/ops-queue", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    return reply.send(await calendarService.getOpsQueue(request.session!));
  });

  server.get("/api/v1/calendar/events", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    const query = request.query as {
      dateFrom?: string;
      dateTo?: string;
      calendarName?: string;
      expandRecurring?: string;
    };

    return reply.send(
      await calendarService.listEvents(request.session!, {
        dateFrom: query.dateFrom,
        dateTo: query.dateTo,
        calendarName: query.calendarName,
        expandRecurring: query.expandRecurring === "true"
      })
    );
  });

  server.get("/api/v1/calendar/availability", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    const query = request.query as {
      dateFrom?: string;
      dateTo?: string;
      calendarName?: string;
    };

    if (!query.dateFrom || !query.dateTo) {
      return reply.code(400).send({ message: "dateFrom and dateTo are required." });
    }

    return reply.send(
      await calendarService.getAvailability(request.session!, {
        dateFrom: query.dateFrom,
        dateTo: query.dateTo,
        calendarName: query.calendarName
      })
    );
  });

  server.get("/api/v1/calendar/reminders", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    const query = request.query as {
      dateFrom?: string;
      dateTo?: string;
    };

    return reply.send(
      await calendarService.getReminderQueue(request.session!, {
        dateFrom: query.dateFrom,
        dateTo: query.dateTo
      })
    );
  });

  server.post("/api/v1/calendar/reminders/sweep", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    const parsed = calendarReminderSweepSchema.safeParse(request.body ?? {});
    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid calendar reminder sweep payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }

    return reply.send(await calendarService.runReminderSweep(request.session!, parsed.data));
  });

  server.get("/api/v1/calendar/resources", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    const query = request.query as {
      dateFrom?: string;
      dateTo?: string;
    };

    return reply.send(
      await calendarService.getResourceSummary(request.session!, {
        dateFrom: query.dateFrom,
        dateTo: query.dateTo
      })
    );
  });
  server.post("/api/v1/calendar/conflicts", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    const parsed = calendarConflictCheckSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid calendar conflict payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }

    try {
      return reply.send(await calendarService.getConflictReport(request.session!, parsed.data));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to inspect calendar conflicts.";
      return reply.code(409).send({ message });
    }
  });
  server.post("/api/v1/calendar/booking-plan", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    const parsed = calendarBookingPlanSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid calendar booking planner payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }

    try {
      return reply.send(await calendarService.getBookingPlan(request.session!, parsed.data));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to build booking plan.";
      return reply.code(409).send({ message });
    }
  });
  server.get("/api/v1/calendar/report", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    const query = request.query as {
      dateFrom?: string;
      dateTo?: string;
      calendarName?: string;
    };

    return reply.send(
      await calendarService.getReport(request.session!, {
        dateFrom: query.dateFrom,
        dateTo: query.dateTo,
        calendarName: query.calendarName
      })
    );
  });
  server.get("/api/v1/calendar/export", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    const parsed = exportCalendarQuerySchema.safeParse(request.query ?? {});
    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid calendar export query.",
        errors: parsed.error.flatten().fieldErrors
      });
    }

    const body = await calendarService.exportCalendar(request.session!, parsed.data);
    return reply
      .header("content-type", parsed.data.format === "json" ? "application/json; charset=utf-8" : "text/calendar; charset=utf-8")
      .header("content-disposition", `attachment; filename="stepup-calendar.${parsed.data.format}"`)
      .send(body);
  });

  server.post("/api/v1/calendar/events", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    const parsed = createCalendarEventSchema.safeParse(request.body);

    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid calendar event payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }

    try {
      return reply.code(201).send(await calendarService.createEvent(request.session!, parsed.data));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to create calendar event.";
      return reply.code(409).send({ message });
    }
  });

  server.put("/api/v1/calendar/events/:eventId", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    const parsed = updateCalendarEventSchema.safeParse(request.body);

    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid calendar update payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }

    const params = request.params as { eventId: string };
    try {
      return reply.send(await calendarService.updateEvent(request.session!, params.eventId, parsed.data));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to update calendar event.";
      return reply.code(message === "Calendar event not found." ? 404 : 409).send({ message });
    }
  });

  server.get("/api/v1/calendar/events/:eventId/readiness", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    try {
      return reply.send(
        await calendarService.getEventReadiness(
          request.session!,
          String((request.params as { eventId: string }).eventId)
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to load calendar event readiness.";
      return reply.code(message === "Calendar event not found." ? 404 : 409).send({ message });
    }
  });

  server.post("/api/v1/calendar/events/:eventId/attendees/response", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    const parsed = calendarAttendeeResponseSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid attendee response payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }

    try {
      return reply.send(
        await calendarService.recordAttendeeResponse(
          request.session!,
          String((request.params as { eventId: string }).eventId),
          parsed.data
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to update attendee response.";
      return reply.code(message === "Calendar event not found." ? 404 : 409).send({ message });
    }
  });

  server.post("/api/v1/calendar/events/:eventId/duplicate", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    try {
      return reply.code(201).send(await calendarService.duplicateEvent(request.session!, String((request.params as { eventId: string }).eventId)));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to duplicate calendar event.";
      return reply.code(message === "Calendar event not found." ? 404 : 409).send({ message });
    }
  });

  server.delete("/api/v1/calendar/events/:eventId", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    try {
      await calendarService.deleteEvent(request.session!, String((request.params as { eventId: string }).eventId));
      return reply.code(204).send();
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to delete calendar event.";
      return reply.code(message === "Calendar event not found." ? 404 : 409).send({ message });
    }
  });
}
