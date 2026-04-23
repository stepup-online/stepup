import { z } from "zod";

const musicProjectStatusSchema = z.enum(["DRAFT", "ACTIVE", "ARCHIVED"]);
const musicRenderStatusSchema = z.enum(["DRAFT", "QUEUED", "RENDERING", "READY", "FAILED"]);

export const createMusicProjectSchema = z.object({
  title: z.string().trim().min(2).max(160),
  prompt: z.string().trim().min(5).max(5000),
  lyricsIdea: z.string().trim().max(5000).optional(),
  genre: z.string().trim().min(2).max(120),
  mood: z.string().trim().min(2).max(120),
  tempo: z.number().int().min(40).max(240).default(120),
  energy: z.number().int().min(0).max(100).default(70),
  status: musicProjectStatusSchema.default("DRAFT")
});

export const createMusicRenderSchema = z.object({
  projectId: z.string().trim().min(2).max(64).optional(),
  title: z.string().trim().min(2).max(160),
  style: z.string().trim().min(2).max(120),
  target: z.string().trim().max(160).optional(),
  summary: z.string().trim().max(2000).optional(),
  status: musicRenderStatusSchema.default("DRAFT"),
  durationSeconds: z.number().int().min(0).max(3600).default(0)
});

export const updateMusicRenderStatusSchema = z.object({
  status: musicRenderStatusSchema,
  durationSeconds: z.number().int().min(0).max(3600).optional(),
  summary: z.string().trim().max(2000).optional(),
  audioUrl: z.string().trim().url().optional()
});

export const exportMusicProjectQuerySchema = z.object({
  format: z.enum(["json", "txt"]).default("json")
});

export const musicPresetSchema = z.object({
  genre: z.string().trim().min(2).max(120),
  mood: z.string().trim().min(2).max(120),
  tempo: z.number().int().min(40).max(240).default(120),
  energy: z.number().int().min(0).max(100).default(70),
  description: z.string().trim().max(500).optional()
});

export type MusicPresetInput = z.infer<typeof musicPresetSchema>;
export type CreateMusicProjectInput = z.infer<typeof createMusicProjectSchema>;
export type CreateMusicRenderInput = z.infer<typeof createMusicRenderSchema>;
export type UpdateMusicRenderStatusInput = z.infer<typeof updateMusicRenderStatusSchema>;
export type ExportMusicProjectQueryInput = z.infer<typeof exportMusicProjectQuerySchema>;
