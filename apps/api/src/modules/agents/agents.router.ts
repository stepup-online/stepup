import type { FastifyInstance } from "fastify";
import { requireSession } from "../../plugins/auth";
import {
  agentCreateSchema,
  agentTaskSchema,
  agentTaskResultSchema,
  swarmRunSchema
} from "./agents.schema";
import { agentsService } from "./agents.service";

export async function agentsRouter(server: FastifyInstance) {
  server.get("/api/v1/agents", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    return reply.send(await agentsService.listAgents(request.session!));
  });

  server.post("/api/v1/agents", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const parsed = agentCreateSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({ message: "Invalid agent payload.", errors: parsed.error.flatten().fieldErrors });
    }
    return reply.code(201).send(await agentsService.createAgent(request.session!, parsed.data));
  });

  server.get("/api/v1/agents/:id", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const { id } = request.params as { id: string };
    try {
      return reply.send(await agentsService.getAgent(request.session!, id));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Agent not found.";
      return reply.code(404).send({ message });
    }
  });

  server.patch("/api/v1/agents/:id/status", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const { id } = request.params as { id: string };
    const { status } = request.body as { status?: string };
    if (!status) return reply.code(400).send({ message: "Status is required." });
    try {
      return reply.send(await agentsService.updateAgentStatus(request.session!, id, status));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Update failed.";
      return reply.code(404).send({ message });
    }
  });

  server.delete("/api/v1/agents/:id", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const { id } = request.params as { id: string };
    try {
      return reply.send(await agentsService.deleteAgent(request.session!, id));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Delete failed.";
      return reply.code(404).send({ message });
    }
  });

  server.post("/api/v1/agents/tasks", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const parsed = agentTaskSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({ message: "Invalid task payload.", errors: parsed.error.flatten().fieldErrors });
    }
    return reply.code(201).send(await agentsService.createTask(request.session!, parsed.data));
  });

  server.get("/api/v1/agents/tasks", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const { agentId, status } = request.query as { agentId?: string; status?: string };
    return reply.send(await agentsService.listTasks(request.session!, { agentId, status }));
  });

  server.post("/api/v1/agents/tasks/:id/execute", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const { id } = request.params as { id: string };
    try {
      return reply.send(await agentsService.executeTask(request.session!, id));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Execution failed.";
      return reply.code(400).send({ message });
    }
  });

  server.put("/api/v1/agents/tasks/:id/result", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const parsed = agentTaskResultSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({ message: "Invalid result payload.", errors: parsed.error.flatten().fieldErrors });
    }
    return reply.send(await agentsService.updateTaskResult(request.session!, parsed.data));
  });

  server.post("/api/v1/agents/swarm", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const parsed = swarmRunSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({ message: "Invalid swarm payload.", errors: parsed.error.flatten().fieldErrors });
    }
    try {
      return reply.code(201).send(await agentsService.createSwarmRun(request.session!, parsed.data));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Swarm creation failed.";
      return reply.code(400).send({ message });
    }
  });

  server.get("/api/v1/agents/swarm", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    return reply.send(await agentsService.listSwarmRuns(request.session!));
  });

  server.get("/api/v1/agents/swarm/:id", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const { id } = request.params as { id: string };
    try {
      return reply.send(await agentsService.getSwarmRun(request.session!, id));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Swarm run not found.";
      return reply.code(404).send({ message });
    }
  });
}
