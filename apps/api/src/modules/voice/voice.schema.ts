import { z } from "zod";

const voiceGenerationStatusSchema = z.enum(["DRAFT", "QUEUED", "RENDERING", "READY", "FAILED"]);
const voicePresetStatusSchema = z.enum(["ACTIVE", "PAUSED", "ARCHIVED"]);

export const createVoicePresetSchema = z.object({
  name: z.string().trim().min(2).max(120),
  accent: z.string().trim().min(2).max(120),
  useCase: z.string().trim().min(2).max(160),
  tone: z.string().trim().min(2).max(160),
  status: voicePresetStatusSchema.default("ACTIVE")
});

export const createVoiceGenerationSchema = z.object({
  title: z.string().trim().min(2).max(160),
  sourceTranscript: z.string().trim().max(12000).optional(),
  polishedTranscript: z.string().trim().max(12000).optional(),
  generationPrompt: z.string().trim().max(4000).optional(),
  language: z.string().trim().min(2).max(32).default("en-IN"),
  cleanupMode: z.string().trim().min(2).max(32).default("clean"),
  presetId: z.string().trim().min(2).max(64).optional(),
  presetName: z.string().trim().min(2).max(120).optional(),
  status: voiceGenerationStatusSchema.default("DRAFT"),
  durationSeconds: z.number().int().min(0).max(7200).default(0),
  outputText: z.string().trim().max(12000).optional(),
  shortcutsJson: z.array(z.object({ from: z.string(), to: z.string() })).optional()
});

export const updateVoiceGenerationStatusSchema = z.object({
  status: voiceGenerationStatusSchema,
  durationSeconds: z.number().int().min(0).max(7200).optional(),
  outputText: z.string().trim().max(12000).optional()
});

export const exportVoiceGenerationQuerySchema = z.object({
  format: z.enum(["txt", "json"]).default("txt")
});

export type CreateVoicePresetInput = z.infer<typeof createVoicePresetSchema>;
export type CreateVoiceGenerationInput = z.infer<typeof createVoiceGenerationSchema>;
export type UpdateVoiceGenerationStatusInput = z.infer<typeof updateVoiceGenerationStatusSchema>;
export type ExportVoiceGenerationQueryInput = z.infer<typeof exportVoiceGenerationQuerySchema>;
