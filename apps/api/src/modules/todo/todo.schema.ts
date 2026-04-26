import { z } from "zod";

const recurringSchema = z.enum(["DAILY", "WEEKLY", "MONTHLY"]);

export const createTodoListSchema = z.object({
  name: z.string().trim().min(2).max(160),
  description: z.string().trim().max(600).optional(),
  isShared: z.boolean().default(false)
});

export const createTodoItemSchema = z.object({
  listId: z.string().trim().min(1),
  title: z.string().trim().min(2).max(160),
  description: z.string().trim().max(2000).optional(),
  priority: z.enum(["LOW", "MEDIUM", "HIGH", "URGENT"]).default("MEDIUM"),
  dueDate: z.string().datetime().optional(),
  labels: z.array(z.string().trim().min(1).max(40)).max(20).default([]),
  recurring: recurringSchema.optional(),
  reminderAt: z.string().datetime().optional(),
  assignedTo: z.string().trim().min(1).optional()
});

export const updateTodoItemSchema = z.object({
  title: z.string().trim().min(2).max(160).optional(),
  description: z.string().trim().max(2000).optional(),
  status: z.enum(["TODO", "IN_PROGRESS", "DONE"]).optional(),
  priority: z.enum(["LOW", "MEDIUM", "HIGH", "URGENT"]).optional(),
  dueDate: z.string().datetime().nullable().optional(),
  labels: z.array(z.string().trim().min(1).max(40)).max(20).optional(),
  recurring: recurringSchema.nullable().optional(),
  reminderAt: z.string().datetime().nullable().optional(),
  assignedTo: z.string().trim().min(1).nullable().optional()
});

export const exportTodoListQuerySchema = z.object({
  format: z.enum(["json", "txt"]).default("json")
});

export const exportTodoSuiteQuerySchema = z.object({
  format: z.enum(["json", "csv"]).default("json")
});

export const todoTeamViewSchema = z.object({
  assigneeId: z.string().trim().min(1).optional(),
  status: z.enum(["TODO", "IN_PROGRESS", "DONE", "ALL"]).default("ALL")
});

export type CreateTodoListInput = z.infer<typeof createTodoListSchema>;
export type TodoTeamViewInput = z.infer<typeof todoTeamViewSchema>;
export type CreateTodoItemInput = z.infer<typeof createTodoItemSchema>;
export type UpdateTodoItemInput = z.infer<typeof updateTodoItemSchema>;
export type ExportTodoListQueryInput = z.infer<typeof exportTodoListQuerySchema>;
export type ExportTodoSuiteQueryInput = z.infer<typeof exportTodoSuiteQuerySchema>;
