import { UserRole } from "@prisma/client";
import type { FastifyInstance } from "fastify";
import { requireRole, requireSession } from "../../plugins/auth";
import {
  createCycleSchema,
  createReviewSchema,
  exportCycleQuerySchema,
  updateCycleSchema,
  updateCycleStatusSchema,
  updateReviewSchema
} from "./appraisals.schema";
import { appraisalsService } from "./appraisals.service";

export async function appraisalsRouter(server: FastifyInstance) {
  server.get("/api/v1/appraisals", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const query = request.query as { status?: string };
    return reply.send(await appraisalsService.listOverview(request.session!, query));
  });

  server.get("/api/v1/appraisals/calibration-queue", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    return reply.send(await appraisalsService.getCalibrationQueue(request.session!));
  });

  server.get("/api/v1/appraisals/cycles/:id/report", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    try {
      return reply.send(await appraisalsService.getCycleReport(request.session!, String((request.params as { id: string }).id)));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to load appraisal cycle report.";
      return reply.code(message === "Appraisal cycle not found." ? 404 : 409).send({ message });
    }
  });

  server.get("/api/v1/appraisals/cycles/:id/export", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const parsed = exportCycleQuerySchema.safeParse(request.query ?? {});
    if (!parsed.success) {
      return reply.code(400).send({ message: "Invalid appraisal cycle export query.", errors: parsed.error.flatten().fieldErrors });
    }
    try {
      const content = await appraisalsService.exportCycle(
        request.session!,
        String((request.params as { id: string }).id),
        parsed.data.format
      );
      const extension = parsed.data.format === "json" ? "json" : parsed.data.format === "csv" ? "csv" : "txt";
      const contentType =
        parsed.data.format === "json"
          ? "application/json; charset=utf-8"
          : parsed.data.format === "csv"
            ? "text/csv; charset=utf-8"
            : "text/plain; charset=utf-8";
      return reply
        .header("content-type", contentType)
        .header("content-disposition", `attachment; filename="appraisal-cycle.${extension}"`)
        .send(content);
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to export appraisal cycle.";
      return reply.code(message === "Appraisal cycle not found." ? 404 : 409).send({ message });
    }
  });

  server.post("/api/v1/appraisals/cycles", async (request, reply) => {
    if (!requireRole(request, reply, [UserRole.OWNER, UserRole.ADMIN])) return;
    const parsed = createCycleSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({ message: "Invalid appraisal cycle payload.", errors: parsed.error.flatten().fieldErrors });
    }
    return reply.code(201).send(await appraisalsService.createCycle(request.session!, parsed.data));
  });

  server.put("/api/v1/appraisals/cycles/:id", async (request, reply) => {
    if (!requireRole(request, reply, [UserRole.OWNER, UserRole.ADMIN])) return;
    const parsed = updateCycleSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({ message: "Invalid appraisal cycle update payload.", errors: parsed.error.flatten().fieldErrors });
    }
    try {
      return reply.send(await appraisalsService.updateCycle(request.session!, String((request.params as { id: string }).id), parsed.data));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to update appraisal cycle.";
      return reply.code(message === "Appraisal cycle not found." ? 404 : 409).send({ message });
    }
  });

  server.put("/api/v1/appraisals/cycles/:id/status", async (request, reply) => {
    if (!requireRole(request, reply, [UserRole.OWNER, UserRole.ADMIN])) return;
    const parsed = updateCycleStatusSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({ message: "Invalid appraisal cycle status payload.", errors: parsed.error.flatten().fieldErrors });
    }
    try {
      return reply.send(await appraisalsService.updateCycleStatus(request.session!, String((request.params as { id: string }).id), parsed.data));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to update appraisal cycle.";
      return reply.code(message === "Appraisal cycle not found." ? 404 : 409).send({ message });
    }
  });

  server.post("/api/v1/appraisals/cycles/:id/duplicate", async (request, reply) => {
    if (!requireRole(request, reply, [UserRole.OWNER, UserRole.ADMIN])) return;
    try {
      return reply.code(201).send(await appraisalsService.duplicateCycle(request.session!, String((request.params as { id: string }).id)));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to duplicate appraisal cycle.";
      return reply.code(message === "Appraisal cycle not found." ? 404 : 409).send({ message });
    }
  });

  server.delete("/api/v1/appraisals/cycles/:id", async (request, reply) => {
    if (!requireRole(request, reply, [UserRole.OWNER, UserRole.ADMIN])) return;
    try {
      await appraisalsService.deleteCycle(request.session!, String((request.params as { id: string }).id));
      return reply.code(204).send();
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to delete appraisal cycle.";
      return reply.code(message === "Appraisal cycle not found." ? 404 : 409).send({ message });
    }
  });

  server.post("/api/v1/appraisals/reviews", async (request, reply) => {
    if (!requireRole(request, reply, [UserRole.OWNER, UserRole.ADMIN])) return;
    const parsed = createReviewSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({ message: "Invalid appraisal review payload.", errors: parsed.error.flatten().fieldErrors });
    }
    try {
      return reply.code(201).send(await appraisalsService.createReview(request.session!, parsed.data));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to create appraisal review.";
      return reply.code(message === "Appraisal cycle not found." ? 404 : 409).send({ message });
    }
  });

  server.delete("/api/v1/appraisals/reviews/:id", async (request, reply) => {
    if (!requireRole(request, reply, [UserRole.OWNER, UserRole.ADMIN])) return;
    try {
      await appraisalsService.deleteReview(request.session!, String((request.params as { id: string }).id));
      return reply.code(204).send();
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to delete appraisal review.";
      return reply.code(message === "Appraisal review not found." ? 404 : 409).send({ message });
    }
  });

  server.put("/api/v1/appraisals/reviews/:id", async (request, reply) => {
    if (!requireRole(request, reply, [UserRole.OWNER, UserRole.ADMIN])) return;
    const parsed = updateReviewSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({ message: "Invalid appraisal review update payload.", errors: parsed.error.flatten().fieldErrors });
    }
    try {
      return reply.send(await appraisalsService.updateReview(request.session!, String((request.params as { id: string }).id), parsed.data));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to update appraisal review.";
      return reply.code(message === "Appraisal review not found." ? 404 : 409).send({ message });
    }
  });
}
