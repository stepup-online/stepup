import type { FastifyInstance } from "fastify";
import { requireSession } from "../../plugins/auth";
import {
  atmaAskSchema,
  atmaEmbedSchema,
  atmaGenerateSchema,
  atmaKnowledgeItemSchema,
  atmaMemorySchema,
  atmaProfileSchema
} from "./atma.schema";
import { atmaService } from "./atma.service";

export async function atmaRouter(server: FastifyInstance) {
  server.get("/api/v1/atma", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    return reply.send(await atmaService.getHome(request.session!));
  });

  server.get("/api/v1/atma/ops-queue", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    return reply.send(await atmaService.getOpsQueue(request.session!));
  });

  server.put("/api/v1/atma/profile", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    const parsed = atmaProfileSchema.safeParse(request.body);

    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid ATMA profile payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }

    return reply.send(await atmaService.updateProfile(request.session!, parsed.data));
  });

  server.get("/api/v1/atma/memories", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    return reply.send(await atmaService.getMemories(request.session!));
  });

  server.post("/api/v1/atma/memories", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    const parsed = atmaMemorySchema.safeParse(request.body);

    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid ATMA memory payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }

    return reply.code(201).send(await atmaService.createMemory(request.session!, parsed.data));
  });

  server.get("/api/v1/atma/knowledge", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    return reply.send(await atmaService.getKnowledgeItems(request.session!));
  });

  server.post("/api/v1/atma/knowledge", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    const parsed = atmaKnowledgeItemSchema.safeParse(request.body);

    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid ATMA knowledge payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }

    return reply.code(201).send(await atmaService.createKnowledgeItem(request.session!, parsed.data));
  });

  server.post("/api/v1/atma/chat", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    const parsed = atmaAskSchema.safeParse(request.body);

    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid ATMA chat payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }

    return reply.send(await atmaService.ask(request.session!, parsed.data));
  });

  server.get("/api/v1/atma/conversations/:id/readiness", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    try {
      return reply.send(
        await atmaService.getConversationReadiness(
          request.session!,
          String((request.params as { id: string }).id)
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to load ATMA conversation readiness.";
      return reply.code(message === "Conversation not found." ? 404 : 409).send({ message });
    }
  });

  server.post("/api/v1/atma/generate", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    const parsed = atmaGenerateSchema.safeParse(request.body);

    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid ATMA generate payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }

    return reply.send(await atmaService.generateWithFallback(request.session!, parsed.data));
  });

  server.post("/api/v1/atma/embed", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    const parsed = atmaEmbedSchema.safeParse(request.body);

    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid ATMA embed payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }

    return reply.send(await atmaService.embed(request.session!, parsed.data));
  });
}
