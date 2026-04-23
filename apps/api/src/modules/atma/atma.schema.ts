import { z } from "zod";

export const atmaProfileSchema = z.object({
  preferredName: z.string().trim().min(1).max(100).optional(),
  roleFocus: z.string().trim().min(1).max(120).optional(),
  workStyle: z.string().trim().min(1).max(120).optional(),
  responseStyle: z.string().trim().min(1).max(120).optional(),
  companyMission: z.string().trim().min(1).max(300).optional(),
  companyContext: z.string().trim().min(1).max(2000).optional(),
  personalContext: z.string().trim().min(1).max(2000).optional(),
  rememberedSummary: z.string().trim().min(1).max(2000).optional(),
  priorityThemes: z.array(z.string().trim().min(1).max(80)).max(12).optional()
});

export const atmaMemorySchema = z.object({
  scope: z.enum(["PERSONAL", "COMPANY", "SHARED"]).default("PERSONAL"),
  source: z.enum(["MANUAL", "CHAT", "MAIL", "CRM", "DOC", "TICKET"]).default("MANUAL"),
  title: z.string().trim().min(2).max(140),
  content: z.string().trim().min(2).max(3000),
  tags: z.array(z.string().trim().min(1).max(40)).max(12).optional()
});

export const atmaKnowledgeItemSchema = z.object({
  title: z.string().trim().min(2).max(160),
  content: z.string().trim().min(2).max(4000),
  sourceModule: z.string().trim().min(2).max(80),
  sourceRef: z.string().trim().min(1).max(160).optional(),
  isPinned: z.boolean().default(false),
  tags: z.array(z.string().trim().min(1).max(40)).max(12).optional()
});

export const atmaAskSchema = z.object({
  conversationId: z.string().trim().min(1).optional(),
  prompt: z.string().trim().min(2).max(4000)
});

export const atmaGenerateSchema = z.object({
  prompt: z.string().trim().min(1).max(4000),
  system: z.string().trim().min(1).max(4000).optional()
});

export const atmaEmbedSchema = z.object({
  text: z.string().trim().min(1).max(4000)
});

export type AtmaProfileInput = z.infer<typeof atmaProfileSchema>;
export type AtmaMemoryInput = z.infer<typeof atmaMemorySchema>;
export type AtmaKnowledgeItemInput = z.infer<typeof atmaKnowledgeItemSchema>;
export type AtmaAskInput = z.infer<typeof atmaAskSchema>;
export type AtmaGenerateInput = z.infer<typeof atmaGenerateSchema>;
export type AtmaEmbedInput = z.infer<typeof atmaEmbedSchema>;
