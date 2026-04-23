import type { FastifyInstance } from "fastify";
import { requireSession } from "../../plugins/auth";
import {
  createCAFirmClientSchema,
  createCAFirmComplianceTaskSchema,
  updateCAFirmComplianceTaskStatusSchema
} from "./ca-firm.schema";
import { caFirmService } from "./ca-firm.service";

export async function caFirmRouter(server: FastifyInstance) {
  server.get("/api/v1/ca-firm/ops-queue", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    return reply.send(await caFirmService.getOpsQueue(request.session!));
  });

  server.get("/api/v1/ca-firm/clients", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    return reply.send(await caFirmService.listClients(request.session!));
  });

  server.get("/api/v1/ca-firm/tasks", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    return reply.send(await caFirmService.listTasks(request.session!));
  });

  server.get("/api/v1/ca-firm/summary", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    return reply.send(await caFirmService.getSummary(request.session!));
  });

  server.get("/api/v1/ca-firm/tasks/:id/readiness", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    try {
      return reply.send(
        await caFirmService.getTaskReadiness(
          request.session!,
          String((request.params as { id?: string }).id ?? "")
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to load CA firm task readiness.";
      return reply.code(message === "CA firm task not found." ? 404 : 409).send({ message });
    }
  });

  server.post("/api/v1/ca-firm/clients", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const parsed = createCAFirmClientSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid CA firm client payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }
    return reply.code(201).send(await caFirmService.createClient(request.session!, parsed.data));
  });

  server.post("/api/v1/ca-firm/tasks", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const parsed = createCAFirmComplianceTaskSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid CA firm task payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }
    try {
      return reply.code(201).send(await caFirmService.createTask(request.session!, parsed.data));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to create CA firm task.";
      return reply.code(message === "CA firm client not found." ? 404 : 409).send({ message });
    }
  });

  server.patch("/api/v1/ca-firm/tasks/:id/status", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const parsed = updateCAFirmComplianceTaskStatusSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid CA firm task status payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }
    try {
      return reply.send(
        await caFirmService.updateTaskStatus(
          request.session!,
          String((request.params as { id?: string }).id ?? ""),
          parsed.data
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to update CA firm task.";
      return reply.code(message === "CA firm task not found." ? 404 : 409).send({ message });
    }
  });
}
