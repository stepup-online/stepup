import { UserRole } from "@prisma/client";
import type { FastifyInstance } from "fastify";
import { requireRole, requireSession } from "../../plugins/auth";
import {
  createSurveyFollowUpTicketSchema,
  createSurveySchema,
  exportSurveyQuerySchema,
  surveyOpsQuerySchema,
  submitSurveyResponseSchema,
  updateSurveySchema
} from "./survey.schema";
import { surveyService } from "./survey.service";

export async function surveyRouter(server: FastifyInstance) {
  server.get("/api/v1/survey/ops-queue", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    const parsed = surveyOpsQuerySchema.safeParse(request.query ?? {});
    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid survey ops query.",
        errors: parsed.error.flatten().fieldErrors
      });
    }

    return reply.send(await surveyService.getOpsQueue(request.session!, parsed.data.surveyId));
  });

  server.get("/api/v1/survey/public/:token", async (request, reply) => {
    try {
      return reply.send(
        await surveyService.getPublicSurvey(
          String((request.params as { token: string }).token)
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to load survey.";
      return reply.code(message === "Survey not found." ? 404 : 409).send({ message });
    }
  });

  server.post("/api/v1/survey/public/:token/responses", async (request, reply) => {
    const parsed = submitSurveyResponseSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid public survey response payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }

    try {
      return reply.code(201).send(
        await surveyService.submitPublicResponse(
          String((request.params as { token: string }).token),
          parsed.data
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to submit survey response.";
      return reply.code(message === "Survey not found." ? 404 : 409).send({ message });
    }
  });

  server.get("/api/v1/survey", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    return reply.send(await surveyService.listSurveys(request.session!));
  });

  server.get("/api/v1/survey/templates", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    return reply.send(surveyService.getSurveyTemplates());
  });

  server.post("/api/v1/survey", async (request, reply) => {
    if (!requireRole(request, reply, [UserRole.OWNER, UserRole.ADMIN])) {
      return;
    }

    const parsed = createSurveySchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid survey payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }

    return reply.code(201).send(await surveyService.createSurvey(request.session!, parsed.data));
  });

  server.put("/api/v1/survey/:id", async (request, reply) => {
    if (!requireRole(request, reply, [UserRole.OWNER, UserRole.ADMIN])) {
      return;
    }

    const parsed = updateSurveySchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid survey update payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }

    try {
      return reply.send(
        await surveyService.updateSurvey(
          request.session!,
          String((request.params as { id: string }).id),
          parsed.data
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to update survey.";
      return reply.code(message === "Survey not found." ? 404 : 409).send({ message });
    }
  });

  server.get("/api/v1/survey/:id/analytics", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    try {
      return reply.send(
        await surveyService.getSurveyAnalytics(
          request.session!,
          String((request.params as { id: string }).id)
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to load survey analytics.";
      return reply.code(message === "Survey not found." ? 404 : 409).send({ message });
    }
  });

  server.get("/api/v1/survey/:id/readiness", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    try {
      return reply.send(
        await surveyService.getSurveyReadiness(
          request.session!,
          String((request.params as { id: string }).id)
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to load survey readiness.";
      return reply.code(message === "Survey not found." ? 404 : 409).send({ message });
    }
  });

  server.get("/api/v1/survey/:id/embed", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    try {
      return reply.send(
        await surveyService.getEmbedConfig(
          request.session!,
          String((request.params as { id: string }).id)
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to load embed config.";
      return reply.code(message === "Survey not found." ? 404 : 409).send({ message });
    }
  });

  server.get("/api/v1/survey/:id/export", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    const parsed = exportSurveyQuerySchema.safeParse(request.query ?? {});
    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid survey export query.",
        errors: parsed.error.flatten().fieldErrors
      });
    }

    try {
      return reply.send(
        await surveyService.exportSurvey(
          request.session!,
          String((request.params as { id: string }).id),
          parsed.data
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to export survey.";
      return reply.code(message === "Survey not found." ? 404 : 409).send({ message });
    }
  });

  server.post("/api/v1/survey/:id/responses", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    const parsed = submitSurveyResponseSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid survey response payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }

    try {
      return reply.code(201).send(
        await surveyService.submitResponse(
          request.session!,
          String((request.params as { id: string }).id),
          parsed.data
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to submit survey response.";
      return reply.code(message === "Survey not found." ? 404 : 409).send({ message });
    }
  });

  server.post("/api/v1/survey/:id/follow-up-ticket", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    const parsed = createSurveyFollowUpTicketSchema.safeParse(request.body ?? {});
    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid survey follow-up payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }

    try {
      return reply.code(201).send(
        await surveyService.createFollowUpTicket(
          request.session!,
          String((request.params as { id: string }).id),
          parsed.data
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to create survey follow-up ticket.";
      return reply.code(message === "Survey not found." ? 404 : 409).send({ message });
    }
  });
}
