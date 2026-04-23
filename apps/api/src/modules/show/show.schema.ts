import { z } from "zod";

export const createDeckSchema = z.object({
  title: z.string().trim().min(2).max(160),
  description: z.string().trim().max(600).optional(),
  theme: z.string().trim().min(2).max(80).default("StepUp")
});

export const addSlideSchema = z.object({
  deckId: z.string().trim().min(1),
  title: z.string().trim().min(2).max(160),
  body: z.string().trim().max(4000).default(""),
  layout: z.string().trim().min(2).max(60).default("TITLE_BODY"),
  notes: z.string().trim().max(1000).optional()
});

export const updateDeckSchema = z.object({
  title: z.string().trim().min(2).max(160).optional(),
  description: z.string().trim().max(600).nullable().optional(),
  theme: z.string().trim().min(2).max(80).optional(),
  status: z.enum(["DRAFT", "REVIEW", "PUBLISHED"]).optional()
});

export const updateSlideSchema = z.object({
  title: z.string().trim().min(2).max(160).optional(),
  body: z.string().trim().max(4000).optional(),
  layout: z.string().trim().min(2).max(60).optional(),
  notes: z.string().trim().max(1000).nullable().optional(),
  sortOrder: z.number().int().optional()
});

export type CreateDeckInput = z.infer<typeof createDeckSchema>;
export type AddSlideInput = z.infer<typeof addSlideSchema>;
export type UpdateDeckInput = z.infer<typeof updateDeckSchema>;
export type UpdateSlideInput = z.infer<typeof updateSlideSchema>;
