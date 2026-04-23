import type { FastifyInstance } from "fastify";
import { requireSession } from "../../plugins/auth";
import {
  createEventRegistrationSchema,
  createEventReminderSchema,
  createEventSchema,
  createEventTicketTypeSchema,
  eventsOpsQueueQuerySchema,
  exportEventsQuerySchema,
  listEventsQuerySchema,
  updateEventRegistrationSchema,
  updateEventSchema
} from "./events.schema";
import { eventsService } from "./events.service";

export async function eventsRouter(server: FastifyInstance) {
  server.get("/api/v1/events/export", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    const parsed = exportEventsQuerySchema.safeParse(request.query ?? {});

    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid events export query.",
        errors: parsed.error.flatten().fieldErrors
      });
    }

    return reply.send(await eventsService.exportData(request.session!, parsed.data));
  });

  server.get("/api/v1/events/summary", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    return reply.send(await eventsService.getSummary(request.session!));
  });

  server.get("/api/v1/events/ops-queue", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    const parsed = eventsOpsQueueQuerySchema.safeParse(request.query ?? {});

    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid events ops queue query.",
        errors: parsed.error.flatten().fieldErrors
      });
    }

    return reply.send(await eventsService.getOpsQueue(request.session!, parsed.data));
  });

  server.get("/api/v1/events", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    const parsed = listEventsQuerySchema.safeParse(request.query ?? {});

    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid events query.",
        errors: parsed.error.flatten().fieldErrors
      });
    }

    return reply.send(await eventsService.listEvents(request.session!, parsed.data));
  });

  server.get("/api/v1/events/:id", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    try {
      return reply.send(
        await eventsService.getEvent(request.session!, String((request.params as { id: string }).id))
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to load event.";
      return reply.code(message === "Event not found." ? 404 : 409).send({ message });
    }
  });

  server.post("/api/v1/events", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    const parsed = createEventSchema.safeParse(request.body);

    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid event payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }

    return reply.code(201).send(await eventsService.createEvent(request.session!, parsed.data));
  });

  server.patch("/api/v1/events/:id", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    const parsed = updateEventSchema.safeParse(request.body);

    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid event update.",
        errors: parsed.error.flatten().fieldErrors
      });
    }

    try {
      return reply.send(
        await eventsService.updateEvent(
          request.session!,
          String((request.params as { id: string }).id),
          parsed.data
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to update event.";
      return reply.code(message === "Event not found." ? 404 : 409).send({ message });
    }
  });

  server.post("/api/v1/events/:id/registrations", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    const parsed = createEventRegistrationSchema.safeParse(request.body);

    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid registration payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }

    try {
      return reply.code(201).send(
        await eventsService.registerAttendee(
          request.session!,
          String((request.params as { id: string }).id),
          parsed.data
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to create registration.";
      return reply
        .code(
          message === "Event not found."
            ? 404
            : message === "Event registration is closed." || message === "Attendee already registered for this event."
              ? 409
              : 409
        )
        .send({ message });
    }
  });

  server.post("/api/v1/events/:id/registrations/:registrationId/status", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    const parsed = updateEventRegistrationSchema.safeParse(request.body);

    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid event registration update.",
        errors: parsed.error.flatten().fieldErrors
      });
    }

    try {
      const params = request.params as { id: string; registrationId: string };
      return reply.send(
        await eventsService.updateRegistration(
          request.session!,
          params.id,
          params.registrationId,
          parsed.data
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to update registration.";
      return reply
        .code(
          message === "Event not found." || message === "Registration not found."
            ? 404
            : message === "Event capacity reached."
              ? 409
              : 409
        )
        .send({ message });
    }
  });

  server.post("/api/v1/events/:id/ticket-types", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    const parsed = createEventTicketTypeSchema.safeParse(request.body);

    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid event ticket type payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }

    try {
      return reply.code(201).send(
        await eventsService.createTicketType(
          request.session!,
          String((request.params as { id: string }).id),
          parsed.data
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to create ticket type.";
      return reply.code(message === "Event not found." ? 404 : 409).send({ message });
    }
  });

  server.post("/api/v1/events/:id/reminders", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    const parsed = createEventReminderSchema.safeParse(request.body);

    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid event reminder payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }

    try {
      return reply.code(201).send(
        await eventsService.createReminder(
          request.session!,
          String((request.params as { id: string }).id),
          parsed.data
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to create reminder.";
      return reply.code(message === "Event not found." ? 404 : 409).send({ message });
    }
  });

  server.get("/api/v1/events/:id/report", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    try {
      return reply.send(
        await eventsService.getReport(request.session!, String((request.params as { id: string }).id))
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to load event report.";
      return reply.code(message === "Event not found." ? 404 : 409).send({ message });
    }
  });

  server.get("/api/v1/events/:id/readiness", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    try {
      return reply.send(
        await eventsService.getReadiness(request.session!, String((request.params as { id: string }).id))
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to load event readiness.";
      return reply.code(message === "Event not found." ? 404 : 409).send({ message });
    }
  });
}
