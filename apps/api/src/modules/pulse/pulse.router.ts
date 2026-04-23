import { UserRole } from "@prisma/client";
import type { FastifyInstance } from "fastify";
import { requireRole, requireSession } from "../../plugins/auth";
import {
  createSurveySchema,
  exportPulseQuerySchema,
  pulseOpsQuerySchema,
  submitResponseSchema
} from "./pulse.schema";
import { pulseService } from "./pulse.service";

export async function pulseRouter(server: FastifyInstance) {
  server.get("/api/v1/pulse/ops-queue", async (request, reply) => {
    if (!requireRole(request, reply, [UserRole.OWNER, UserRole.ADMIN])) {
      return;
    }

    const parsed = pulseOpsQuerySchema.safeParse(request.query ?? {});
    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid pulse ops query.",
        errors: parsed.error.flatten().fieldErrors
      });
    }

    return reply.send(await pulseService.getOpsQueue(request.session!, parsed.data.surveyId));
  });

  server.get("/api/v1/pulse/templates", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    return reply.send(await pulseService.listTemplates());
  });

  server.get("/api/v1/pulse/surveys", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    return reply.send(await pulseService.listSurveys(request.session!));
  });

  server.post("/api/v1/pulse/surveys", async (request, reply) => {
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

    return reply.code(201).send(await pulseService.createSurvey(request.session!, parsed.data));
  });

  server.get("/api/v1/pulse/surveys/:id", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    try {
      return reply.send(
        await pulseService.getSurvey(request.session!, String((request.params as { id: string }).id))
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to load survey.";
      return reply.code(message === "Survey not found." ? 404 : 409).send({ message });
    }
  });

  server.get("/api/v1/pulse/surveys/:id/report", async (request, reply) => {
    if (!requireRole(request, reply, [UserRole.OWNER, UserRole.ADMIN])) {
      return;
    }

    try {
      return reply.send(
        await pulseService.getSurveyReport(request.session!, String((request.params as { id: string }).id))
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to load pulse survey report.";
      return reply.code(message === "Survey not found." ? 404 : 409).send({ message });
    }
  });

  server.get("/api/v1/pulse/surveys/:id/readiness", async (request, reply) => {
    if (!requireRole(request, reply, [UserRole.OWNER, UserRole.ADMIN])) {
      return;
    }

    try {
      return reply.send(
        await pulseService.getSurveyReadiness(
          request.session!,
          String((request.params as { id: string }).id)
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to load pulse readiness.";
      return reply.code(message === "Survey not found." ? 404 : 409).send({ message });
    }
  });

  server.post("/api/v1/pulse/surveys/:id/responses", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    const parsed = submitResponseSchema.safeParse(request.body);

    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid survey response.",
        errors: parsed.error.flatten().fieldErrors
      });
    }

    try {
      return reply.code(201).send(
        await pulseService.submitResponse(
          request.session!,
          String((request.params as { id: string }).id),
          parsed.data
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to submit response.";
      return reply.code(message === "Survey not found." ? 404 : 409).send({ message });
    }
  });

  server.get("/api/v1/pulse/analytics", async (request, reply) => {
    if (!requireRole(request, reply, [UserRole.OWNER, UserRole.ADMIN])) {
      return;
    }

    return reply.send(await pulseService.getAnalytics(request.session!));
  });

  server.get("/api/v1/pulse/export", async (request, reply) => {
    if (!requireRole(request, reply, [UserRole.OWNER, UserRole.ADMIN])) {
      return;
    }

    const parsed = exportPulseQuerySchema.safeParse(request.query ?? {});

    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid pulse export query.",
        errors: parsed.error.flatten().fieldErrors
      });
    }

    return reply.send(await pulseService.exportData(request.session!, parsed.data));
  });
}
