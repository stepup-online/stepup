import type { FastifyInstance } from "fastify";
import { requireSession } from "../../plugins/auth";
import {
  createSignRequestSchema,
  signExportQuerySchema,
  signSuiteExportQuerySchema,
  signRecipientSchema,
  signReminderSchema,
  updateSignRequestStatusSchema
} from "./sign.schema";
import { signService } from "./sign.service";

export async function signRouter(server: FastifyInstance) {
  server.get("/api/v1/sign/requests", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    return reply.send(await signService.listRequests(request.session!));
  });
  server.get("/api/v1/sign/report", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    return reply.send(await signService.getSuiteReport(request.session!));
  });
  server.get("/api/v1/sign/export", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const parsed = signSuiteExportQuerySchema.safeParse(request.query ?? {});
    if (!parsed.success) {
      return reply.code(400).send({ message: "Invalid sign suite export query.", errors: parsed.error.flatten().fieldErrors });
    }
    return reply.send(await signService.exportData(request.session!, parsed.data));
  });
  server.post("/api/v1/sign/requests", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const parsed = createSignRequestSchema.safeParse(request.body);
    if (!parsed.success) return reply.code(400).send({ message: "Invalid sign request payload.", errors: parsed.error.flatten().fieldErrors });
    return reply.code(201).send(await signService.createRequest(request.session!, parsed.data));
  });
  server.get("/api/v1/sign/requests/:id", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    try {
      return reply.send(await signService.getRequest(request.session!, String((request.params as { id: string }).id)));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to load sign request.";
      return reply.code(message === "Sign request not found." ? 404 : 409).send({ message });
    }
  });
  server.get("/api/v1/sign/requests/:id/report", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    try {
      return reply.send(await signService.getReport(request.session!, String((request.params as { id: string }).id)));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to load sign report.";
      return reply.code(message === "Sign request not found." ? 404 : 409).send({ message });
    }
  });
  server.get("/api/v1/sign/requests/:id/export", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const parsed = signExportQuerySchema.safeParse(request.query ?? {});
    if (!parsed.success) return reply.code(400).send({ message: "Invalid sign export query.", errors: parsed.error.flatten().fieldErrors });
    try {
      const body = await signService.exportRequest(request.session!, String((request.params as { id: string }).id), parsed.data.format);
      return reply
        .header("content-type", parsed.data.format === "json" ? "application/json; charset=utf-8" : "text/plain; charset=utf-8")
        .header("content-disposition", `attachment; filename="stepup-sign-request.${parsed.data.format}"`)
        .send(body);
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to export sign request.";
      return reply.code(message === "Sign request not found." ? 404 : 409).send({ message });
    }
  });
  server.put("/api/v1/sign/requests/:id/status", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const parsed = updateSignRequestStatusSchema.safeParse(request.body);
    if (!parsed.success) return reply.code(400).send({ message: "Invalid sign status payload.", errors: parsed.error.flatten().fieldErrors });
    try {
      return reply.send(await signService.updateRequestStatus(request.session!, String((request.params as { id: string }).id), parsed.data));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to update sign request.";
      return reply.code(message === "Sign request not found." ? 404 : 409).send({ message });
    }
  });
  server.put("/api/v1/sign/requests/:id/recipients/:recipientId", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const parsed = signRecipientSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({ message: "Invalid recipient sign payload.", errors: parsed.error.flatten().fieldErrors });
    }
    try {
      return reply.send(
        await signService.signRecipient(
          request.session!,
          String((request.params as { id: string }).id),
          String((request.params as { recipientId: string }).recipientId),
          parsed.data,
          request.ip
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to update sign recipient.";
      const code = message === "Sign request not found." || message === "Sign recipient not found." ? 404 : 409;
      return reply.code(code).send({ message });
    }
  });
  server.post("/api/v1/sign/requests/:id/reminders", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const parsed = signReminderSchema.safeParse(request.body ?? {});
    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid sign reminder payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }
    try {
      return reply.code(201).send(
        await signService.sendReminder(
          request.session!,
          String((request.params as { id: string }).id),
          parsed.data
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to send reminder.";
      return reply.code(message === "Sign request not found." || message === "Sign recipient not found." ? 404 : 409).send({ message });
    }
  });
  server.post("/api/v1/sign/requests/:id/duplicate", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    try {
      return reply.code(201).send(await signService.duplicateRequest(request.session!, String((request.params as { id: string }).id)));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to duplicate sign request.";
      return reply.code(message === "Sign request not found." ? 404 : 409).send({ message });
    }
  });
  server.get("/api/v1/sign/requests/:id/timeline", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    try {
      return reply.send(await signService.getTimeline(request.session!, String((request.params as { id: string }).id)));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to load sign timeline.";
      return reply.code(message === "Sign request not found." ? 404 : 409).send({ message });
    }
  });
}
