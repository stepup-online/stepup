import type { FastifyInstance } from "fastify";
import { requireSession } from "../../plugins/auth";
import {
  createFlowConnectionSchema,
  exportFlowQuerySchema,
  flowOpsQuerySchema,
  triggerFlowWebhookSchema,
  updateFlowConnectionSchema
} from "./flow.schema";
import { flowService } from "./flow.service";

export async function flowRouter(server: FastifyInstance) {
  server.get("/api/v1/flow/templates", async (_request, reply) => {
    return reply.send(flowService.listTemplates());
  });

  server.get("/api/v1/flow/connections", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    return reply.send(await flowService.listConnections(request.session!));
  });

  server.post("/api/v1/flow/connections", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const parsed = createFlowConnectionSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({ message: "Invalid flow payload.", errors: parsed.error.flatten().fieldErrors });
    }
    return reply.code(201).send(await flowService.createConnection(request.session!, parsed.data));
  });

  server.get("/api/v1/flow/connections/:id/readiness", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    return reply.send(await flowService.getConnectionReadiness(request.session!, String((request.params as { id: string }).id)));
  });

  server.patch("/api/v1/flow/connections/:id", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const parsed = updateFlowConnectionSchema.safeParse(request.body ?? {});
    if (!parsed.success) {
      return reply.code(400).send({ message: "Invalid flow connection update payload.", errors: parsed.error.flatten().fieldErrors });
    }
    return reply.send(await flowService.updateConnection(request.session!, String((request.params as { id: string }).id), parsed.data));
  });

  server.get("/api/v1/flow/executions", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    return reply.send(await flowService.listExecutions(request.session!));
  });

  server.get("/api/v1/flow/summary", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    return reply.send(await flowService.getSummary(request.session!));
  });

  server.get("/api/v1/flow/ops-queue", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const parsed = flowOpsQuerySchema.safeParse(request.query ?? {});
    if (!parsed.success) {
      return reply.code(400).send({ message: "Invalid flow ops query.", errors: parsed.error.flatten().fieldErrors });
    }
    return reply.send(await flowService.getOpsQueue(request.session!, parsed.data.connectionId));
  });

  server.get("/api/v1/flow/export", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const parsed = exportFlowQuerySchema.safeParse(request.query ?? {});
    if (!parsed.success) {
      return reply.code(400).send({ message: "Invalid flow export query.", errors: parsed.error.flatten().fieldErrors });
    }
    return reply.send(await flowService.exportData(request.session!, parsed.data));
  });

  server.post("/api/v1/flow/connections/:id/webhook", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const parsed = triggerFlowWebhookSchema.safeParse(request.body ?? {});
    if (!parsed.success) {
      return reply.code(400).send({ message: "Invalid flow webhook payload.", errors: parsed.error.flatten().fieldErrors });
    }
    try {
      return reply.code(202).send(
        await flowService.triggerWebhook(request.session!, String((request.params as { id: string }).id), parsed.data)
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to trigger flow webhook.";
      return reply.code(message === "Flow connection not found." ? 404 : 409).send({ message });
    }
  });

  server.post("/api/v1/flow/executions/:id/retry", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    try {
      return reply.code(201).send(await flowService.retryExecution(request.session!, String((request.params as { id: string }).id)));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to retry flow execution.";
      return reply.code(message === "Flow execution not found." ? 404 : 409).send({ message });
    }
  });
}
