import { prisma } from "../../lib/prisma";
import {
  chatWithOllama,
  generateEmbedding,
  cosineSimilarity,
} from "../../lib/ollama";
import crypto from "node:crypto";
import { enqueueJob } from "../../lib/queue";
import type { RequestSession } from "../../types/fastify";
import type {
  AgentCreateInput,
  AgentTaskInput,
  AgentTaskResultInput,
  SwarmRunInput,
} from "./agents.schema";

const db = prisma as any;

export const agentRegistry: Map<
  string,
  AgentCreateInput & {
    id: string;
    tenantId: string;
    status: string;
    createdAt: Date;
  }
> = new Map();

export const agentTaskQueue: Map<
  string,
  AgentTaskInput & {
    id: string;
    tenantId: string;
    status: "PENDING" | "RUNNING" | "COMPLETED" | "FAILED" | "CANCELLED";
    createdAt: Date;
    updatedAt: Date;
    output?: string;
    artifactJson?: Record<string, unknown>;
    errorMessage?: string;
  }
> = new Map();

let swarmRuns: Array<{
  id: string;
  tenantId: string;
  name: string;
  description?: string;
  goal: string;
  taskCount: number;
  agents: string[];
  skills?: string[];
  status: "PLANNED" | "RUNNING" | "COMPLETED" | "FAILED";
  progress: number;
  createdAt: Date;
  updatedAt: Date;
}> = [];

function generateId(prefix: string) {
  // Use cryptographically secure random values instead of Math.random
  return `${prefix}_${Date.now()}_${crypto.randomBytes(4).toString("hex")}`;
}

export const agentsService = {
  async createAgent(session: RequestSession, input: AgentCreateInput) {
    const agent = {
      id: generateId("agent"),
      tenantId: session.tenant.id,
      createdBy: session.user.id,
      status: "ACTIVE",
      createdAt: new Date(),
      ...input,
    };
    agentRegistry.set(agent.id, agent);
    await db.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "agent.create",
        entityType: "agent",
        entityId: agent.id,
        payload: JSON.stringify({ name: input.name, role: input.role }),
      },
    });
    return agent;
  },

  async listAgents(session: RequestSession) {
    const agents = Array.from(agentRegistry.values()).filter(
      (a) => a.tenantId === session.tenant.id,
    );
    const tasks = Array.from(agentTaskQueue.values()).filter(
      (t) => t.tenantId === session.tenant.id,
    );
    return agents.map((agent) => ({
      ...agent,
      pendingTasks: tasks.filter(
        (t) => t.agentId === agent.id && t.status === "PENDING",
      ).length,
      runningTasks: tasks.filter(
        (t) => t.agentId === agent.id && t.status === "RUNNING",
      ).length,
      completedTasks: tasks.filter(
        (t) => t.agentId === agent.id && t.status === "COMPLETED",
      ).length,
    }));
  },

  async getAgent(session: RequestSession, id: string) {
    const agent = agentRegistry.get(id);
    if (!agent || agent.tenantId !== session.tenant.id) {
      throw new Error("Agent not found.");
    }
    const tasks = Array.from(agentTaskQueue.values()).filter(
      (t) => t.agentId === id && t.tenantId === session.tenant.id,
    );
    return { ...agent, tasks };
  },

  async updateAgentStatus(session: RequestSession, id: string, status: string) {
    const agent = agentRegistry.get(id);
    if (!agent || agent.tenantId !== session.tenant.id) {
      throw new Error("Agent not found.");
    }
    agent.status = status;
    return agent;
  },

  async deleteAgent(session: RequestSession, id: string) {
    const agent = agentRegistry.get(id);
    if (!agent || agent.tenantId !== session.tenant.id) {
      throw new Error("Agent not found.");
    }
    agentRegistry.delete(id);
    await db.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "agent.delete",
        entityType: "agent",
        entityId: id,
      },
    });
    return { deleted: true };
  },

  async createTask(session: RequestSession, input: AgentTaskInput) {
    const agent = agentRegistry.get(input.agentId);
    if (!agent || agent.tenantId !== session.tenant.id) {
      throw new Error("Agent not found.");
    }
    const task = {
      id: generateId("task"),
      tenantId: session.tenant.id,
      createdBy: session.user.id,
      status: "PENDING" as const,
      createdAt: new Date(),
      updatedAt: new Date(),
      ...input,
    };
    agentTaskQueue.set(task.id, task);

    if (agent.autoSpawn) {
      await enqueueJob(
        "automate",
        "agent-task-run",
        {
          taskId: task.id,
          tenantId: session.tenant.id,
          userId: session.user.id,
        },
        { attempts: 2, backoffMs: 5000 },
      );
    }

    return task;
  },

  async listTasks(
    session: RequestSession,
    filters?: { agentId?: string; status?: string },
  ) {
    let tasks = Array.from(agentTaskQueue.values()).filter(
      (t) => t.tenantId === session.tenant.id,
    );
    if (filters?.agentId) {
      tasks = tasks.filter((t) => t.agentId === filters.agentId);
    }
    if (filters?.status) {
      tasks = tasks.filter((t) => t.status === filters.status);
    }
    return tasks;
  },

  async updateTaskResult(session: RequestSession, input: AgentTaskResultInput) {
    const task = agentTaskQueue.get(input.taskId);
    if (!task || task.tenantId !== session.tenant.id) {
      throw new Error("Task not found.");
    }
    task.status = input.status;
    task.output = input.output;
    task.artifactJson = input.artifactJson;
    task.errorMessage = input.errorMessage;
    task.updatedAt = new Date();
    return task;
  },

  async executeTask(session: RequestSession, taskId: string) {
    const task = agentTaskQueue.get(taskId);
    if (!task || task.tenantId !== session.tenant.id) {
      throw new Error("Task not found.");
    }
    const agent = agentRegistry.get(task.agentId);
    if (!agent) {
      throw new Error("Agent not found.");
    }

    task.status = "RUNNING";
    task.updatedAt = new Date();

    try {
      const skillContext = task.skillRequired
        ? `You are a specialist in: ${task.skillRequired}. `
        : "";
      const prompt = `${skillContext}Task: ${task.title}\n\nDescription: ${task.description ?? ""}\n\nInput data: ${JSON.stringify(task.inputData ?? {})}\n\nProvide a detailed result.`;

      const result = await chatWithOllama(
        [
          {
            role: "system",
            content: `You are an autonomous agent named "${agent.name}" with role ${agent.role}. Respond concisely and actionably.`,
          },
          { role: "user", content: prompt },
        ],
        { model: agent.model, temperature: agent.temperature, maxTokens: 2048 },
      );

      task.status = "COMPLETED";
      task.output = result.content;
      task.artifactJson = {
        metrics: result.metrics,
        modelUsed: agent.model,
      };
      task.updatedAt = new Date();
    } catch (error) {
      task.status = "FAILED";
      task.errorMessage =
        error instanceof Error ? error.message : String(error);
      task.updatedAt = new Date();
    }

    return task;
  },

  async createSwarmRun(session: RequestSession, input: SwarmRunInput) {
    const run = {
      id: generateId("swarm"),
      tenantId: session.tenant.id,
      createdBy: session.user.id,
      status: "PLANNED" as "PLANNED" | "RUNNING" | "COMPLETED" | "FAILED",
      progress: 0,
      createdAt: new Date(),
      updatedAt: new Date(),
      ...input,
    };
    swarmRuns.push(run);

    const selectedAgents = Array.from(agentRegistry.values())
      .filter(
        (a) => a.tenantId === session.tenant.id && input.agents.includes(a.id),
      )
      .slice(0, input.agents.length);

    if (selectedAgents.length === 0) {
      throw new Error("No matching agents found for swarm run.");
    }

    const tasksPerAgent = Math.ceil(input.taskCount / selectedAgents.length);
    for (const agent of selectedAgents) {
      for (let i = 0; i < tasksPerAgent; i++) {
        const task = {
          id: generateId("task"),
          tenantId: session.tenant.id,
          createdBy: session.user.id,
          agentId: agent.id,
          title: `${input.name} - Task ${i + 1}`,
          description: input.goal,
          priority: "MEDIUM" as const,
          skillRequired: input.skills?.[i % (input.skills.length || 1)],
          inputData: { swarmRunId: run.id, goal: input.goal },
          status: "PENDING" as const,
          createdAt: new Date(),
          updatedAt: new Date(),
        };
        agentTaskQueue.set(task.id, task);
      }
    }

    run.status = "RUNNING";
    run.updatedAt = new Date();

    await db.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "swarm.create",
        entityType: "swarm_run",
        entityId: run.id,
        payload: JSON.stringify({
          name: input.name,
          taskCount: input.taskCount,
        }),
      },
    });

    return run;
  },

  async getSwarmRun(session: RequestSession, id: string) {
    const run = swarmRuns.find(
      (r) => r.id === id && r.tenantId === session.tenant.id,
    );
    if (!run) {
      throw new Error("Swarm run not found.");
    }
    const tasks = Array.from(agentTaskQueue.values()).filter(
      (t) => t.tenantId === session.tenant.id && t.inputData?.swarmRunId === id,
    );
    const completed = tasks.filter((t) => t.status === "COMPLETED").length;
    const failed = tasks.filter((t) => t.status === "FAILED").length;
    const progress =
      tasks.length > 0
        ? Math.round(((completed + failed) / tasks.length) * 100)
        : 0;
    run.progress = progress;
    if (progress >= 100) {
      run.status =
        failed > 0 && failed === tasks.length ? "FAILED" : "COMPLETED";
    }
    return {
      ...run,
      tasks,
      summary: {
        total: tasks.length,
        completed,
        failed,
        pending: tasks.filter((t) => t.status === "PENDING").length,
        running: tasks.filter((t) => t.status === "RUNNING").length,
      },
    };
  },

  async listSwarmRuns(session: RequestSession) {
    return swarmRuns
      .filter((r) => r.tenantId === session.tenant.id)
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
  },

  async findAgentForSkill(session: RequestSession, skillSlug: string) {
    const agents = Array.from(agentRegistry.values()).filter(
      (a) => a.tenantId === session.tenant.id && a.status === "ACTIVE",
    );
    if (agents.length === 0) return null;

    const skillEmbedding = await generateEmbedding(skillSlug, {
      model: "nomic-embed-text",
    }).catch(() => null);
    if (!skillEmbedding) return agents[0];

    let best = agents[0];
    let bestScore = -1;
    for (const agent of agents) {
      const agentSkills = (agent.skills ?? []).join(" ");
      if (!agentSkills) continue;
      const agentEmbedding = await generateEmbedding(agentSkills, {
        model: "nomic-embed-text",
      }).catch(() => null);
      if (agentEmbedding) {
        const score = cosineSimilarity(skillEmbedding, agentEmbedding);
        if (score > bestScore) {
          bestScore = score;
          best = agent;
        }
      }
    }
    return best;
  },
};
