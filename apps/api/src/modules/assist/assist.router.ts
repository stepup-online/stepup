import type { FastifyInstance } from "fastify";
import { requirePermission } from "../../plugins/auth";
import {
  assistOpsQueueQuerySchema,
  assistSessionLifecycleSchema,
  createAssistArtifactSchema,
  createAssistSessionSchema,
  exportAssistSessionsQuerySchema,
  transferAssistSessionSchema,
  updateAssistSessionSchema
} from "./assist.schema";
import { assistService } from "./assist.service";

export async function assistRouter(server: FastifyInstance) {
  server.get("/api/v1/assist/export", async (request, reply) => {
    if (!requirePermission(request, reply, ["assist.read"])) {
      return;
    }

    const parsed = exportAssistSessionsQuerySchema.safeParse(request.query ?? {});

    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid assist export query.",
        errors: parsed.error.flatten().fieldErrors
      });
    }

    return reply.send(await assistService.exportData(request.session!, parsed.data));
  });

  server.get("/api/v1/assist/sessions", async (request, reply) => {
    if (!requirePermission(request, reply, ["assist.read"])) {
      return;
    }

    const query = request.query as { status?: string };
    return reply.send(await assistService.listSessions(request.session!, query.status));
  });

  server.get("/api/v1/assist/ops-queue", async (request, reply) => {
    if (!requirePermission(request, reply, ["assist.read"])) {
      return;
    }

    const parsed = assistOpsQueueQuerySchema.safeParse(request.query ?? {});
    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid assist ops queue query.",
        errors: parsed.error.flatten().fieldErrors
      });
    }

    return reply.send(await assistService.getOpsQueue(request.session!, parsed.data));
  });

  server.post("/api/v1/assist/sessions", async (request, reply) => {
    if (!requirePermission(request, reply, ["assist.manage"])) {
      return;
    }

    const parsed = createAssistSessionSchema.safeParse(request.body);

    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid assist session payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }

    return reply.code(201).send(await assistService.createSession(request.session!, parsed.data));
  });

  server.put("/api/v1/assist/sessions/:id", async (request, reply) => {
    if (!requirePermission(request, reply, ["assist.manage"])) {
      return;
    }

    const parsed = updateAssistSessionSchema.safeParse(request.body);

    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid assist session update.",
        errors: parsed.error.flatten().fieldErrors
      });
    }

    try {
      return reply.send(
        await assistService.updateSession(
          request.session!,
          String((request.params as { id: string }).id),
          parsed.data
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to update assist session.";
      return reply.code(message === "Assist session not found." ? 404 : 409).send({ message });
    }
  });

  server.get("/api/v1/assist/sessions/:id/readiness", async (request, reply) => {
    if (!requirePermission(request, reply, ["assist.read"])) {
      return;
    }

    try {
      return reply.send(
        await assistService.getReadiness(
          request.session!,
          String((request.params as { id: string }).id)
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to load assist readiness.";
      return reply.code(message === "Assist session not found." ? 404 : 409).send({ message });
    }
  });

  // Artifacts
  server.post("/api/v1/assist/sessions/:id/artifacts", async (request, reply) => {
    if (!requirePermission(request, reply, ["assist.manage"])) return;
    const parsed = createAssistArtifactSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid artifact payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }
    try {
      return reply.code(201).send(await assistService.createArtifact(request.session!, String((request.params as { id: string }).id), parsed.data));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to create artifact.";
      return reply.code(message === "Assist session not found." ? 404 : 409).send({ message });
    }
  });

  server.get("/api/v1/assist/sessions/:id/artifacts", async (request, reply) => {
    if (!requirePermission(request, reply, ["assist.read"])) return;
    try {
      return reply.send(await assistService.listArtifacts(request.session!, String((request.params as { id: string }).id)));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to list artifacts.";
      return reply.code(message === "Assist session not found." ? 404 : 409).send({ message });
    }
  });

  server.get("/api/v1/assist/sessions/:id/transcript", async (request, reply) => {
    if (!requirePermission(request, reply, ["assist.read"])) return;
    try {
      return reply.send(await assistService.getTranscript(request.session!, String((request.params as { id: string }).id)));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to load transcript.";
      return reply.code(message === "Assist session not found." ? 404 : 409).send({ message });
    }
  });

  // Lifecycle
  server.post("/api/v1/assist/sessions/:id/lifecycle", async (request, reply) => {
    if (!requirePermission(request, reply, ["assist.manage"])) return;
    const parsed = assistSessionLifecycleSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid lifecycle payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }
    try {
      return reply.send(await assistService.lifecycle(request.session!, String((request.params as { id: string }).id), parsed.data));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to update lifecycle.";
      return reply.code(message === "Assist session not found." ? 404 : 409).send({ message });
    }
  });

  server.post("/api/v1/assist/sessions/:id/transfer", async (request, reply) => {
    if (!requirePermission(request, reply, ["assist.manage"])) return;
    const parsed = transferAssistSessionSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid transfer payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }
    try {
      return reply.send(await assistService.transferSession(request.session!, String((request.params as { id: string }).id), parsed.data));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to transfer session.";
      return reply.code(message === "Assist session not found." ? 404 : 409).send({ message });
    }
  });
}
