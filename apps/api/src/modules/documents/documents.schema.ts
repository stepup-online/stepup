import { z } from "zod";

const jsonContentSchema = z.union([z.record(z.string(), z.unknown()), z.array(z.unknown())]);
const documentSearchScopeSchema = z.enum(["all", "title", "content", "comments"]);
const documentSortSchema = z.enum(["recent", "alpha", "shared"]);
const collaboratorRoleSchema = z.enum(["viewer", "editor", "reviewer", "publisher"]);
const collaboratorStatusSchema = z.enum(["invited", "approved", "changes_requested"]);
const workflowAccessModeSchema = z.enum(["private", "team", "restricted", "public_readonly"]);
const workflowReviewModeSchema = z.enum(["open", "approval_required"]);

const documentCollaboratorSchema = z.object({
  id: z.string().trim().min(1).optional(),
  name: z.string().trim().min(1).max(120),
  email: z.string().trim().email(),
  role: collaboratorRoleSchema,
  required: z.boolean().default(false),
  status: collaboratorStatusSchema.default("invited")
});

const documentWorkflowSchema = z.object({
  accessMode: workflowAccessModeSchema.default("team"),
  reviewMode: workflowReviewModeSchema.default("open"),
  requireApprovalsBeforeShare: z.boolean().default(false)
});

const documentPublishingSchema = z.object({
  heroTitle: z.string().trim().max(160).nullable().optional(),
  heroSubtitle: z.string().trim().max(240).nullable().optional(),
  accentColor: z.string().trim().regex(/^#[0-9a-fA-F]{6}$/).default("#9a3412"),
  ctaLabel: z.string().trim().min(1).max(60).default("Open StepUp")
});

export const createDocumentSchema = z.object({
  title: z.string().trim().min(3).max(160),
  parentId: z.string().trim().min(1).optional(),
  content: jsonContentSchema.optional(),
  contentText: z.string().max(50000).default(""),
  publicShareToken: z.string().trim().min(6).max(80).optional()
});

export const updateDocumentSchema = z.object({
  title: z.string().trim().min(3).max(160).optional(),
  parentId: z.string().trim().min(1).nullable().optional(),
  content: jsonContentSchema.optional(),
  contentText: z.string().max(50000).optional(),
  publicShareToken: z.string().trim().min(6).max(80).nullable().optional()
});

export const listDocumentsQuerySchema = z.object({
  parentId: z.string().trim().min(1).optional(),
  q: z.string().trim().max(120).optional(),
  scope: documentSearchScopeSchema.default("all"),
  sort: documentSortSchema.default("recent"),
  sharedOnly: z.enum(["true"]).optional()
});

export const createDocumentCommentSchema = z.object({
  body: z.string().trim().min(1).max(2000),
  parentCommentId: z.string().trim().min(1).optional()
});

export const updateDocumentShareSchema = z.object({
  action: z.enum(["rotate", "clear"])
});

export const restoreDocumentVersionSchema = z.object({
  versionId: z.string().trim().min(1)
});

export const updateDocumentCollaborationSchema = z.object({
  collaborators: z.array(documentCollaboratorSchema).max(25).default([]),
  workflow: documentWorkflowSchema,
  publishing: documentPublishingSchema
});

export const updateDocumentCollaboratorStatusSchema = z.object({
  status: collaboratorStatusSchema
});

export type CreateDocumentInput = z.infer<typeof createDocumentSchema>;
export type UpdateDocumentInput = z.infer<typeof updateDocumentSchema>;
export type ListDocumentsQueryInput = z.infer<typeof listDocumentsQuerySchema>;
export type CreateDocumentCommentInput = z.infer<typeof createDocumentCommentSchema>;
export type UpdateDocumentShareInput = z.infer<typeof updateDocumentShareSchema>;
export type RestoreDocumentVersionInput = z.infer<typeof restoreDocumentVersionSchema>;
export type UpdateDocumentCollaborationInput = z.infer<typeof updateDocumentCollaborationSchema>;
export type UpdateDocumentCollaboratorStatusInput = z.infer<typeof updateDocumentCollaboratorStatusSchema>;
