import type { FastifyInstance } from "fastify";
import { requireSession } from "../../plugins/auth";
import {
  createWebinarReminderSchema,
  createWebinarSchema,
  endWebinarSessionSchema,
  exportWebinarsQuerySchema,
  joinWebinarSchema,
  listWebinarsQuerySchema,
  publicJoinWebinarSchema,
  publicWebinarAccessSchema,
  registerWebinarSchema,
  syncWebinarAttendanceSchema,
  startWebinarSessionSchema,
  updateWebinarRegistrationSchema
} from "./webinar.schema";
import { webinarService } from "./webinar.service";

export async function webinarRouter(server: FastifyInstance) {
  server.get("/api/v1/webinar/public/webinars/:slug", async (request, reply) => {
    const query = publicWebinarAccessSchema.safeParse(request.query ?? {});

    if (!query.success) {
      return reply.code(400).send({
        message: "A tenant query is required to load a public webinar.",
        errors: query.error.flatten().fieldErrors
      });
    }

    try {
      return reply.send(
        await webinarService.getPublicWebinar(
          query.data.tenant,
          String((request.params as { slug: string }).slug)
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to load public webinar.";
      return reply.code(message === "Tenant not found." || message === "Webinar not found." ? 404 : 409).send({ message });
    }
  });

  server.post("/api/v1/webinar/public/webinars/:slug/register", async (request, reply) => {
    const query = publicWebinarAccessSchema.safeParse(request.query ?? {});
    const parsed = registerWebinarSchema.safeParse(request.body);

    if (!query.success) {
      return reply.code(400).send({
        message: "A tenant query is required to register for a webinar.",
        errors: query.error.flatten().fieldErrors
      });
    }

    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid public webinar registration payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }

    try {
      return reply.code(201).send(
        await webinarService.registerForPublicWebinar(
          query.data.tenant,
          String((request.params as { slug: string }).slug),
          parsed.data
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to register for public webinar.";
      return reply.code(
        message === "Tenant not found." || message === "Webinar not found."
          ? 404
          : 409
      ).send({ message });
    }
  });

  server.post("/api/v1/webinar/public/webinars/:slug/join", async (request, reply) => {
    const query = publicWebinarAccessSchema.safeParse(request.query ?? {});
    const parsed = publicJoinWebinarSchema.safeParse(request.body ?? {});

    if (!query.success) {
      return reply.code(400).send({
        message: "A tenant query is required to join a webinar.",
        errors: query.error.flatten().fieldErrors
      });
    }

    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid public webinar join payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }

    try {
      return reply.send(
        await webinarService.joinPublicWebinar(
          query.data.tenant,
          String((request.params as { slug: string }).slug),
          parsed.data
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to join public webinar.";
      return reply.code(
        message === "Tenant not found." || message === "Webinar not found."
          ? 404
          : 409
      ).send({ message });
    }
  });

  server.post("/api/v1/webinar/public/webinars/:slug/attendance", async (request, reply) => {
    const query = publicWebinarAccessSchema.safeParse(request.query ?? {});
    const parsed = syncWebinarAttendanceSchema.safeParse(request.body ?? {});

    if (!query.success) {
      return reply.code(400).send({
        message: "A tenant query is required to sync webinar attendance.",
        errors: query.error.flatten().fieldErrors
      });
    }

    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid public attendance payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }

    try {
      return reply.send(
        await webinarService.syncPublicAttendance(
          query.data.tenant,
          String((request.params as { slug: string }).slug),
          parsed.data
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to sync webinar attendance.";
      return reply.code(
        message === "Tenant not found." || message === "Webinar not found." || message === "Webinar registration not found."
          ? 404
          : 409
      ).send({ message });
    }
  });

  server.get("/api/v1/webinar/summary", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    return reply.send(await webinarService.getSummary(request.session!));
  });

  server.get("/api/v1/webinar/webinars", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    const parsed = listWebinarsQuerySchema.safeParse(request.query ?? {});

    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid webinar query.",
        errors: parsed.error.flatten().fieldErrors
      });
    }

    return reply.send(await webinarService.listWebinars(request.session!, parsed.data));
  });

  server.get("/api/v1/webinar/export", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    const parsed = exportWebinarsQuerySchema.safeParse(request.query ?? {});

    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid webinar export query.",
        errors: parsed.error.flatten().fieldErrors
      });
    }

    return reply.send(await webinarService.exportData(request.session!, parsed.data));
  });

  server.get("/api/v1/webinar/webinars/:webinarId/analytics", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    const params = request.params as { webinarId: string };
    return reply.send(await webinarService.getAnalytics(request.session!, params.webinarId));
  });

  server.post("/api/v1/webinar/webinars", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    const parsed = createWebinarSchema.safeParse(request.body);

    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid webinar payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }

    return reply.code(201).send(await webinarService.createWebinar(request.session!, parsed.data));
  });

  server.post("/api/v1/webinar/webinars/:webinarId/register", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    const parsed = registerWebinarSchema.safeParse(request.body);

    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid webinar registration payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }

    const params = request.params as { webinarId: string };
    return reply.code(201).send(await webinarService.registerForWebinar(request.session!, params.webinarId, parsed.data));
  });

  server.post("/api/v1/webinar/webinars/:webinarId/sessions", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    const parsed = startWebinarSessionSchema.safeParse(request.body);

    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid webinar session payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }

    const params = request.params as { webinarId: string };
    return reply.code(201).send(await webinarService.startSession(request.session!, params.webinarId, parsed.data));
  });

  server.post("/api/v1/webinar/webinars/:webinarId/reminders", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    const parsed = createWebinarReminderSchema.safeParse(request.body);

    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid webinar reminder payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }

    const params = request.params as { webinarId: string };
    return reply.code(201).send(await webinarService.createReminder(request.session!, params.webinarId, parsed.data));
  });

  server.post("/api/v1/webinar/webinars/:webinarId/reminders/dispatch", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    const params = request.params as { webinarId: string };
    return reply.send(await webinarService.dispatchDueReminders(request.session!, params.webinarId));
  });

  server.post("/api/v1/webinar/webinars/:webinarId/sessions/:sessionId/end", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    const parsed = endWebinarSessionSchema.safeParse(request.body ?? {});

    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid webinar completion payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }

    const params = request.params as { webinarId: string; sessionId: string };
    return reply.send(
      await webinarService.endSession(request.session!, params.webinarId, params.sessionId, parsed.data)
    );
  });

  server.post("/api/v1/webinar/webinars/:webinarId/join", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    const parsed = joinWebinarSchema.safeParse(request.body ?? {});

    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid webinar join payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }

    const params = request.params as { webinarId: string };
    return reply.send(await webinarService.joinWebinar(request.session!, params.webinarId, parsed.data));
  });

  server.post("/api/v1/webinar/webinars/:webinarId/registrations/:registrationId/status", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    const parsed = updateWebinarRegistrationSchema.safeParse(request.body);

    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid webinar registration update.",
        errors: parsed.error.flatten().fieldErrors
      });
    }

    const params = request.params as { webinarId: string; registrationId: string };
    return reply.send(
      await webinarService.updateRegistration(
        request.session!,
        params.webinarId,
        params.registrationId,
        parsed.data
      )
    );
  });

  server.post("/api/v1/webinar/webinars/:webinarId/attendance", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    const parsed = syncWebinarAttendanceSchema.safeParse(request.body ?? {});

    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid webinar attendance sync payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }

    const params = request.params as { webinarId: string };
    try {
      return reply.send(await webinarService.syncAttendance(request.session!, params.webinarId, parsed.data));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to sync webinar attendance.";
      return reply.code(message === "Webinar not found." || message === "Webinar registration not found." ? 404 : 409).send({ message });
    }
  });
}
