import { z } from "zod";

const projectStatusSchema = z.enum(["PLANNING", "ACTIVE", "ON_HOLD", "COMPLETED", "ARCHIVED"]);
const taskStatusSchema = z.enum(["TODO", "IN_PROGRESS", "IN_REVIEW", "DONE", "BLOCKED"]);
const taskPrioritySchema = z.enum(["LOW", "MEDIUM", "HIGH", "URGENT"]);
const taskDueFilterSchema = z.enum(["overdue", "today", "thisWeek", "undated"]);

export const listProjectsQuerySchema = z.object({
  search: z.string().trim().max(120).optional(),
  status: projectStatusSchema.optional(),
  assigneeId: z.string().trim().min(1).optional(),
  taskStatus: taskStatusSchema.optional(),
  label: z.string().trim().min(1).max(40).optional(),
  due: taskDueFilterSchema.optional(),
  cursor: z.string().trim().min(1).optional(),
  limit: z.coerce.number().int().min(1).max(50).default(20)
});

export const createProjectSchema = z.object({
  name: z.string().trim().min(3).max(120),
  slug: z.string().trim().min(2).max(80).regex(/^[a-z0-9-]+$/),
  description: z.string().trim().max(600).optional(),
  status: projectStatusSchema.default("PLANNING")
});

export const updateProjectSchema = z.object({
  name: z.string().trim().min(3).max(120).optional(),
  slug: z.string().trim().min(2).max(80).regex(/^[a-z0-9-]+$/).optional(),
  description: z.string().trim().max(600).nullable().optional(),
  status: projectStatusSchema.optional()
});

export const createTaskSchema = z.object({
  projectId: z.string().trim().min(1),
  title: z.string().trim().min(3).max(160),
  description: z.string().trim().max(4000).optional(),
  status: taskStatusSchema.default("TODO"),
  priority: taskPrioritySchema.default("MEDIUM"),
  assigneeId: z.string().trim().min(1).optional(),
  dueDate: z.string().datetime().optional(),
  labels: z.array(z.string().trim().min(1).max(40)).max(12).default([]),
  dependencyIds: z.array(z.string().trim().min(1).max(40)).max(10).default([])
});

export const exportProjectsQuerySchema = z.object({
  format: z.enum(["json", "csv"]).default("json")
});

export const updateTaskSchema = z.object({
  title: z.string().trim().min(3).max(160).optional(),
  description: z.string().trim().max(4000).optional(),
  status: taskStatusSchema.optional(),
  priority: taskPrioritySchema.optional(),
  assigneeId: z.string().trim().min(1).nullable().optional(),
  dueDate: z.string().datetime().nullable().optional(),
  labels: z.array(z.string().trim().min(1).max(40)).max(12).optional(),
  dependencyIds: z.array(z.string().trim().min(1).max(40)).max(10).optional(),
  overrideDependencies: z.boolean().optional(),
  sortOrder: z.number().int().min(0).max(100000).optional()
});

export const scheduleProjectTaskSchema = z.object({
  calendarName: z.string().trim().min(2).max(80).default("Work"),
  startAt: z.string().datetime(),
  endAt: z.string().datetime(),
  location: z.string().trim().min(1).max(200).optional(),
  attendees: z.array(z.string().trim().email()).max(64).optional(),
  reminderMinutes: z.array(z.number().int().min(0).max(10080)).max(10).optional(),
  resourceRefs: z.array(z.string().trim().min(1).max(120)).max(20).optional(),
  createMeetRoom: z.boolean().default(false),
  allowConflicts: z.boolean().default(false)
});

export const createProjectAttachmentSchema = z.object({
  taskId: z.string().trim().min(1).optional(),
  name: z.string().trim().min(1).max(160),
  contentType: z.string().trim().min(1).max(120),
  contentBase64: z.string().trim().min(1),
  sizeBytes: z.number().int().nonnegative().optional()
});

export type CreateProjectInput = z.infer<typeof createProjectSchema>;
export type UpdateProjectInput = z.infer<typeof updateProjectSchema>;
export type CreateTaskInput = z.infer<typeof createTaskSchema>;
export type UpdateTaskInput = z.infer<typeof updateTaskSchema>;
export type ScheduleProjectTaskInput = z.infer<typeof scheduleProjectTaskSchema>;
export type CreateProjectAttachmentInput = z.infer<typeof createProjectAttachmentSchema>;
export type ListProjectsQueryInput = z.infer<typeof listProjectsQuerySchema>;
export type ExportProjectsQueryInput = z.infer<typeof exportProjectsQuerySchema>;
