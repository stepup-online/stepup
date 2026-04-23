import type { FastifyInstance } from "fastify";
import { requireSession } from "../../plugins/auth";
import {
  createMusicProjectSchema,
  createMusicRenderSchema,
  exportMusicProjectQuerySchema,
  updateMusicRenderStatusSchema
} from "./music.schema";
import { musicService } from "./music.service";

export async function musicRouter(server: FastifyInstance) {
  server.get("/api/v1/music/overview", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    return reply.send(await musicService.getOverview(request.session!));
  });

  server.post("/api/v1/music/projects", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    const parsed = createMusicProjectSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid music project payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }

    return reply.code(201).send(await musicService.createProject(request.session!, parsed.data));
  });

  server.post("/api/v1/music/renders", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    const parsed = createMusicRenderSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid music render payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }

    return reply.code(201).send(await musicService.createRender(request.session!, parsed.data));
  });

  server.post("/api/v1/music/renders/:id/status", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    const parsed = updateMusicRenderStatusSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid music render status payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }

    try {
      return reply.send(
        await musicService.updateRenderStatus(
          request.session!,
          String((request.params as { id: string }).id),
          parsed.data
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to update music render.";
      return reply.code(message === "Music render not found." ? 404 : 409).send({ message });
    }
  });

  server.get("/api/v1/music/projects/:id/report", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    try {
      return reply.send(
        await musicService.getProjectReport(
          request.session!,
          String((request.params as { id: string }).id)
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to load music project report.";
      return reply.code(message === "Music project not found." ? 404 : 409).send({ message });
    }
  });

  server.get("/api/v1/music/projects/:id/export", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    const parsed = exportMusicProjectQuerySchema.safeParse(request.query ?? {});
    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid music export query.",
        errors: parsed.error.flatten().fieldErrors
      });
    }

    try {
      const body = await musicService.exportProject(
        request.session!,
        String((request.params as { id: string }).id),
        parsed.data.format
      );

      return reply
        .header("content-type", parsed.data.format === "json" ? "application/json; charset=utf-8" : "text/plain; charset=utf-8")
        .header("content-disposition", `attachment; filename="stepup-music.${parsed.data.format}"`)
        .send(body);
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to export music project.";
      return reply.code(message === "Music project not found." ? 404 : 409).send({ message });
    }
  });

  server.post("/api/v1/music/projects/:id/duplicate", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    try {
      return reply.code(201).send(
        await musicService.duplicateProject(
          request.session!,
          String((request.params as { id: string }).id)
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to duplicate music project.";
      return reply.code(message === "Music project not found." ? 404 : 409).send({ message });
    }
  });

  server.delete("/api/v1/music/projects/:id", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    try {
      await musicService.deleteProject(request.session!, String((request.params as { id: string }).id));
      return reply.code(204).send();
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to delete music project.";
      return reply.code(message === "Music project not found." ? 404 : 409).send({ message });
    }
  });
}
