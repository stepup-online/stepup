import { z } from "zod";

export const agentCreateSchema = z.object({
  name: z.string().trim().min(1).max(120),
  slug: z.string().trim().min(1).max(80).regex(/^[a-z0-9-]+$/),
  description: z.string().trim().max(500).optional(),
  role: z.enum(["COORDINATOR", "WORKER", "SPECIALIST", "REVIEWER"]).default("WORKER"),
  skills: z.array(z.string().trim().min(1)).max(20).optional(),
  model: z.string().trim().min(1).max(80).default("llama3.2"),
  temperature: z.coerce.number().min(0).max(2).default(0.3),
  maxConcurrency: z.coerce.number().int().min(1).max(100).default(5),
  autoSpawn: z.boolean().default(false),
  configJson: z.record(z.unknown()).optional()
});

export const agentTaskSchema = z.object({
  agentId: z.string().trim().min(1),
  title: z.string().trim().min(1).max(200),
  description: z.string().trim().max(4000).optional(),
  priority: z.enum(["LOW", "MEDIUM", "HIGH", "CRITICAL"]).default("MEDIUM"),
  skillRequired: z.string().trim().min(1).optional(),
  inputData: z.record(z.unknown()).optional(),
  parentTaskId: z.string().trim().min(1).optional()
});

export const agentTaskResultSchema = z.object({
  taskId: z.string().trim().min(1),
  status: z.enum(["PENDING", "RUNNING", "COMPLETED", "FAILED", "CANCELLED"]).default("PENDING"),
  output: z.string().trim().max(10000).optional(),
  artifactJson: z.record(z.unknown()).optional(),
  errorMessage: z.string().trim().max(2000).optional()
});

export const swarmRunSchema = z.object({
  name: z.string().trim().min(1).max(120),
  description: z.string().trim().max(1000).optional(),
  taskCount: z.coerce.number().int().min(1).max(500).default(10),
  agents: z.array(z.string().trim().min(1)).min(1).max(50),
  skills: z.array(z.string().trim().min(1)).max(20).optional(),
  goal: z.string().trim().min(2).max(2000)
});

export type AgentCreateInput = z.infer<typeof agentCreateSchema>;
export type AgentTaskInput = z.infer<typeof agentTaskSchema>;
export type AgentTaskResultInput = z.infer<typeof agentTaskResultSchema>;
export type SwarmRunInput = z.infer<typeof swarmRunSchema>;
