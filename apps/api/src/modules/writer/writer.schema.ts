import { z } from "zod";

export const writerStatusSchema = z.enum(["DRAFT", "REVIEW", "PUBLISHED"]);

export const createWriterDocumentSchema = z.object({
  title: z.string().trim().min(2).max(160),
  contentText: z.string().trim().min(1).max(20000).default(""),
  templateName: z.string().trim().min(2).max(120).optional()
});

export const updateWriterDocumentSchema = z.object({
  title: z.string().trim().min(2).max(160).optional(),
  contentText: z.string().trim().max(20000).optional(),
  templateName: z.string().trim().min(2).max(120).nullable().optional(),
  status: writerStatusSchema.optional()
});

export const listWriterDocumentsQuerySchema = z.object({
  status: writerStatusSchema.optional(),
  q: z.string().trim().max(120).optional()
});

export const updateWriterShareSchema = z.object({
  action: z.enum(["rotate", "clear"])
});

export const writerCommentSchema = z.object({
  body: z.string().trim().min(2).max(4000),
  kind: z.enum(["COMMENT", "REVIEW_NOTE"]).default("COMMENT")
});

export const writerExportQuerySchema = z.object({
  format: z.enum(["txt", "html", "md"]).default("html")
});

export const writerSuiteExportQuerySchema = z.object({
  format: z.enum(["json", "csv"]).default("json")
});

export const writerTemplateActionSchema = z.object({
  templateKey: z.string().trim().min(2).max(80)
});

export const writerCollaboratorSchema = z.object({
  name: z.string().trim().min(2).max(120),
  email: z.string().trim().email().max(160),
  role: z.enum(["EDITOR", "REVIEWER", "APPROVER"]).default("EDITOR")
});

export const updateWriterCollaboratorSchema = z.object({
  role: z.enum(["EDITOR", "REVIEWER", "APPROVER"]).optional(),
  status: z.enum(["INVITED", "ACTIVE", "CHANGES_REQUESTED"]).optional()
});

export type CreateWriterDocumentInput = z.infer<typeof createWriterDocumentSchema>;
export type UpdateWriterDocumentInput = z.infer<typeof updateWriterDocumentSchema>;
export type ListWriterDocumentsQueryInput = z.infer<typeof listWriterDocumentsQuerySchema>;
export type UpdateWriterShareInput = z.infer<typeof updateWriterShareSchema>;
export type WriterCommentInput = z.infer<typeof writerCommentSchema>;
export type WriterExportQueryInput = z.infer<typeof writerExportQuerySchema>;
export type WriterSuiteExportQueryInput = z.infer<typeof writerSuiteExportQuerySchema>;
export type WriterTemplateActionInput = z.infer<typeof writerTemplateActionSchema>;
export type WriterCollaboratorInput = z.infer<typeof writerCollaboratorSchema>;
export type UpdateWriterCollaboratorInput = z.infer<typeof updateWriterCollaboratorSchema>;
