import type { FastifyInstance } from "fastify";
import { requireSession } from "../../plugins/auth";
import {
  createConstructionBOQLineSchema,
  createConstructionProjectSchema,
  createConstructionSiteUpdateSchema,
  updateConstructionSiteUpdateStatusSchema
} from "./construction.schema";
import { constructionService } from "./construction.service";

export async function constructionRouter(server: FastifyInstance) {
  server.get("/api/v1/construction/ops-queue", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    return reply.send(await constructionService.getOpsQueue(request.session!));
  });

  server.get("/api/v1/construction/projects", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    return reply.send(await constructionService.listProjects(request.session!));
  });

  server.get("/api/v1/construction/boq", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    return reply.send(await constructionService.listBOQLines(request.session!));
  });

  server.get("/api/v1/construction/updates", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    return reply.send(await constructionService.listUpdates(request.session!));
  });

  server.get("/api/v1/construction/summary", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    return reply.send(await constructionService.getSummary(request.session!));
  });

  server.get("/api/v1/construction/updates/:id/readiness", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    try {
      return reply.send(
        await constructionService.getUpdateReadiness(
          request.session!,
          String((request.params as { id?: string }).id ?? "")
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to load construction update readiness.";
      return reply.code(message === "Construction site update not found." ? 404 : 409).send({ message });
    }
  });

  server.post("/api/v1/construction/projects", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const parsed = createConstructionProjectSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid construction project payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }
    return reply.code(201).send(await constructionService.createProject(request.session!, parsed.data));
  });

  server.post("/api/v1/construction/boq", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const parsed = createConstructionBOQLineSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid construction BOQ payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }
    try {
      return reply.code(201).send(await constructionService.createBOQLine(request.session!, parsed.data));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to create construction BOQ line.";
      return reply.code(message === "Construction project not found." ? 404 : 409).send({ message });
    }
  });

  server.post("/api/v1/construction/updates", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const parsed = createConstructionSiteUpdateSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid construction site update payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }
    try {
      return reply.code(201).send(await constructionService.createSiteUpdate(request.session!, parsed.data));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to create construction site update.";
      return reply.code(message === "Construction project not found." ? 404 : 409).send({ message });
    }
  });

  server.patch("/api/v1/construction/updates/:id/status", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const parsed = updateConstructionSiteUpdateStatusSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid construction update status payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }
    try {
      return reply.send(
        await constructionService.updateSiteUpdateStatus(
          request.session!,
          String((request.params as { id?: string }).id ?? ""),
          parsed.data
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to update construction site update.";
      return reply.code(message === "Construction site update not found." ? 404 : 409).send({ message });
    }
  });
}
