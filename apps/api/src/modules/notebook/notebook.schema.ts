import { z } from "zod";

export const createNotebookNoteSchema = z.object({
  title: z.string().trim().min(2).max(160),
  content: z.string().trim().min(1).max(20000),
  noteType: z.enum(["TEXT", "CHECKLIST", "CODE", "AUDIO"]).default("TEXT"),
  color: z.string().trim().min(3).max(20).optional(),
  tags: z.array(z.string().trim().min(1).max(40)).max(20).default([]),
  reminderAt: z.string().datetime().optional()
});

export const updateNotebookNoteSchema = z.object({
  title: z.string().trim().min(2).max(160).optional(),
  content: z.string().trim().min(1).max(20000).optional(),
  noteType: z.enum(["TEXT", "CHECKLIST", "CODE", "AUDIO"]).optional(),
  color: z.string().trim().min(3).max(20).optional(),
  tags: z.array(z.string().trim().min(1).max(40)).max(20).optional(),
  reminderAt: z.string().datetime().nullable().optional(),
  isPublic: z.boolean().optional()
});

export const exportNotebookNoteQuerySchema = z.object({
  format: z.enum(["txt", "json"]).default("txt")
});

export const exportNotebookSuiteQuerySchema = z.object({
  format: z.enum(["json", "csv"]).default("json")
});

export type CreateNotebookNoteInput = z.infer<typeof createNotebookNoteSchema>;
export type UpdateNotebookNoteInput = z.infer<typeof updateNotebookNoteSchema>;
export type ExportNotebookNoteQueryInput = z.infer<typeof exportNotebookNoteQuerySchema>;
export type ExportNotebookSuiteQueryInput = z.infer<typeof exportNotebookSuiteQuerySchema>;
