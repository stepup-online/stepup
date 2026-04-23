import type { FastifyInstance } from "fastify";
import { requireSession } from "../../plugins/auth";
import {
  createVoiceGenerationSchema,
  createVoicePresetSchema,
  exportVoiceGenerationQuerySchema,
  updateVoiceGenerationStatusSchema
} from "./voice.schema";
import { voiceService } from "./voice.service";

export async function voiceRouter(server: FastifyInstance) {
  server.get("/api/v1/voice/overview", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    return reply.send(await voiceService.getOverview(request.session!));
  });

  server.get("/api/v1/voice/ops-queue", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    return reply.send(await voiceService.getOpsQueue(request.session!));
  });

  server.post("/api/v1/voice/presets", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    const parsed = createVoicePresetSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid voice preset payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }

    return reply.code(201).send(await voiceService.createPreset(request.session!, parsed.data));
  });

  server.post("/api/v1/voice/generations", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    const parsed = createVoiceGenerationSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid voice generation payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }

    return reply.code(201).send(await voiceService.createGeneration(request.session!, parsed.data));
  });

  server.post("/api/v1/voice/generations/:id/status", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    const parsed = updateVoiceGenerationStatusSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid voice generation status payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }

    try {
      return reply.send(
        await voiceService.updateGenerationStatus(
          request.session!,
          String((request.params as { id: string }).id),
          parsed.data
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to update voice generation.";
      return reply.code(message === "Voice generation not found." ? 404 : 409).send({ message });
    }
  });

  server.get("/api/v1/voice/generations/:id/report", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    try {
      return reply.send(
        await voiceService.getGenerationReport(
          request.session!,
          String((request.params as { id: string }).id)
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to load voice generation report.";
      return reply.code(message === "Voice generation not found." ? 404 : 409).send({ message });
    }
  });

  server.get("/api/v1/voice/generations/:id/readiness", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    try {
      return reply.send(
        await voiceService.getGenerationReadiness(
          request.session!,
          String((request.params as { id: string }).id)
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to load voice readiness.";
      return reply.code(message === "Voice generation not found." ? 404 : 409).send({ message });
    }
  });

  server.get("/api/v1/voice/generations/:id/export", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    const parsed = exportVoiceGenerationQuerySchema.safeParse(request.query ?? {});
    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid voice export query.",
        errors: parsed.error.flatten().fieldErrors
      });
    }

    try {
      const body = await voiceService.exportGeneration(
        request.session!,
        String((request.params as { id: string }).id),
        parsed.data.format
      );

      return reply
        .header("content-type", parsed.data.format === "json" ? "application/json; charset=utf-8" : "text/plain; charset=utf-8")
        .header("content-disposition", `attachment; filename="stepup-voice.${parsed.data.format}"`)
        .send(body);
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to export voice generation.";
      return reply.code(message === "Voice generation not found." ? 404 : 409).send({ message });
    }
  });

  server.post("/api/v1/voice/generations/:id/duplicate", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    try {
      return reply.code(201).send(
        await voiceService.duplicateGeneration(
          request.session!,
          String((request.params as { id: string }).id)
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to duplicate voice generation.";
      return reply.code(message === "Voice generation not found." ? 404 : 409).send({ message });
    }
  });

  server.delete("/api/v1/voice/generations/:id", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    try {
      await voiceService.deleteGeneration(request.session!, String((request.params as { id: string }).id));
      return reply.code(204).send();
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to delete voice generation.";
      return reply.code(message === "Voice generation not found." ? 404 : 409).send({ message });
    }
  });
}
