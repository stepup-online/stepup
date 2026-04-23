import type { FastifyInstance } from "fastify";
import { requireSession } from "../../plugins/auth";
import {
  createPageSenseProjectSchema,
  createPageSenseSessionSchema,
  exportPageSenseQuerySchema,
  updatePageSenseProjectSchema,
  updatePageSenseSessionSchema
} from "./page-sense.schema";
import { pageSenseService } from "./page-sense.service";

export async function pageSenseRouter(server: FastifyInstance) {
  server.get("/api/v1/page-sense/export", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    const parsed = exportPageSenseQuerySchema.safeParse(request.query ?? {});

    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid Page Sense export query.",
        errors: parsed.error.flatten().fieldErrors
      });
    }

    return reply.send(await pageSenseService.exportData(request.session!, parsed.data));
  });

  server.get("/api/v1/page-sense/summary", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    return reply.send(await pageSenseService.getSummary(request.session!));
  });

  server.get("/api/v1/page-sense/projects", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    return reply.send(await pageSenseService.listProjects(request.session!));
  });

  server.get("/api/v1/page-sense/projects/:id", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    try {
      return reply.send(
        await pageSenseService.getProject(
          request.session!,
          String((request.params as { id: string }).id)
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to load Page Sense project.";
      return reply.code(message === "Page Sense project not found." ? 404 : 409).send({ message });
    }
  });

  server.get("/api/v1/page-sense/projects/:id/report", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    try {
      return reply.send(
        await pageSenseService.getProjectReport(
          request.session!,
          String((request.params as { id: string }).id)
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to load Page Sense report.";
      return reply.code(message === "Page Sense project not found." ? 404 : 409).send({ message });
    }
  });

  server.post("/api/v1/page-sense/projects", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    const parsed = createPageSenseProjectSchema.safeParse(request.body);

    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid Page Sense project payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }

    return reply.code(201).send(await pageSenseService.createProject(request.session!, parsed.data));
  });

  server.patch("/api/v1/page-sense/projects/:id", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    const parsed = updatePageSenseProjectSchema.safeParse(request.body);

    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid Page Sense project update.",
        errors: parsed.error.flatten().fieldErrors
      });
    }

    try {
      return reply.send(
        await pageSenseService.updateProject(
          request.session!,
          String((request.params as { id: string }).id),
          parsed.data
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to update Page Sense project.";
      return reply.code(message === "Page Sense project not found." ? 404 : 409).send({ message });
    }
  });

  server.post("/api/v1/page-sense/projects/:id/sessions", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    const parsed = createPageSenseSessionSchema.safeParse(request.body);

    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid Page Sense session payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }

    try {
      return reply.code(201).send(
        await pageSenseService.recordSession(
          request.session!,
          String((request.params as { id: string }).id),
          parsed.data
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to record Page Sense session.";
      return reply.code(message === "Page Sense project not found." ? 404 : 409).send({ message });
    }
  });

  server.patch("/api/v1/page-sense/projects/:id/sessions/:sessionId", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    const parsed = updatePageSenseSessionSchema.safeParse(request.body);

    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid Page Sense session update.",
        errors: parsed.error.flatten().fieldErrors
      });
    }

    try {
      return reply.send(
        await pageSenseService.updateSession(
          request.session!,
          String((request.params as { id: string }).id),
          String((request.params as { sessionId: string }).sessionId),
          parsed.data
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to update Page Sense session.";
      return reply.code(
        message === "Page Sense project not found." || message === "Page Sense session not found." ? 404 : 409
      ).send({ message });
    }
  });
}
