import type { FastifyInstance } from "fastify";
import { requireSession } from "../../plugins/auth";
import {
  createQualityInspectionSchema,
  createQualityNonConformanceSchema,
  exportQualityQuerySchema,
  listQualityInspectionsQuerySchema,
  listQualityNonConformancesQuerySchema,
  updateQualityInspectionStatusSchema,
  updateQualityNonConformanceSchema
} from "./quality.schema";
import { qualityService } from "./quality.service";

export async function qualityRouter(server: FastifyInstance) {
  server.get("/api/v1/quality/inspections", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const parsed = listQualityInspectionsQuerySchema.safeParse(request.query ?? {});
    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid quality query.",
        errors: parsed.error.flatten().fieldErrors
      });
    }
    return reply.send(await qualityService.listInspections(request.session!, parsed.data));
  });

  server.get("/api/v1/quality/summary", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    return reply.send(await qualityService.getSummary(request.session!));
  });

  server.get("/api/v1/quality/inspections/:id/readiness", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    try {
      return reply.send(
        await qualityService.getInspectionReadiness(
          request.session!,
          String((request.params as { id: string }).id)
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to load inspection readiness.";
      return reply.code(message === "Quality inspection not found." ? 404 : 409).send({ message });
    }
  });

  server.get("/api/v1/quality/export", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const parsed = exportQualityQuerySchema.safeParse(request.query ?? {});
    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid quality export query.",
        errors: parsed.error.flatten().fieldErrors
      });
    }
    return reply.send(await qualityService.exportData(request.session!, parsed.data));
  });

  server.get("/api/v1/quality/non-conformances", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const parsed = listQualityNonConformancesQuerySchema.safeParse(request.query ?? {});
    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid quality non-conformance query.",
        errors: parsed.error.flatten().fieldErrors
      });
    }
    return reply.send(await qualityService.listNonConformances(request.session!, parsed.data));
  });

  server.post("/api/v1/quality/inspections", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const parsed = createQualityInspectionSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid quality inspection payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }
    try {
      return reply.code(201).send(await qualityService.createInspection(request.session!, parsed.data));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to create quality inspection.";
      return reply.code(message === "Manufacturing work order not found." ? 404 : 409).send({ message });
    }
  });

  server.put("/api/v1/quality/inspections/:id/status", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const parsed = updateQualityInspectionStatusSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid quality inspection update payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }
    try {
      return reply.send(
        await qualityService.updateInspectionStatus(
          request.session!,
          String((request.params as { id: string }).id),
          parsed.data
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to update quality inspection.";
      return reply.code(message === "Quality inspection not found." ? 404 : 409).send({ message });
    }
  });

  server.post("/api/v1/quality/inspections/:id/non-conformances", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const parsed = createQualityNonConformanceSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid quality non-conformance payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }
    try {
      return reply.code(201).send(
        await qualityService.addNonConformance(
          request.session!,
          String((request.params as { id: string }).id),
          parsed.data
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to create non-conformance.";
      return reply.code(message === "Quality inspection not found." ? 404 : 409).send({ message });
    }
  });

  server.put("/api/v1/quality/non-conformances/:id", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const parsed = updateQualityNonConformanceSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid quality non-conformance update payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }
    try {
      return reply.send(
        await qualityService.updateNonConformance(
          request.session!,
          String((request.params as { id: string }).id),
          parsed.data
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to update non-conformance.";
      return reply.code(message === "Quality non-conformance not found." ? 404 : 409).send({ message });
    }
  });
}
