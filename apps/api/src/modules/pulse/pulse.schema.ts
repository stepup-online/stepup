import { PulseQuestionType, PulseSurveyType } from "@prisma/client";
import { z } from "zod";

export const createSurveySchema = z.object({
  title: z.string().trim().min(3).max(160),
  description: z.string().trim().max(500).optional(),
  type: z.nativeEnum(PulseSurveyType).default(PulseSurveyType.PULSE),
  isAnonymous: z.boolean().default(false),
  isActive: z.boolean().default(true),
  scheduledFor: z.string().datetime().optional(),
  questions: z
    .array(
      z.object({
        prompt: z.string().trim().min(3).max(300),
        type: z.nativeEnum(PulseQuestionType),
        options: z.array(z.string().trim().min(1).max(120)).max(12).optional(),
        orderIndex: z.number().int().min(0).optional()
      })
    )
    .min(1)
    .max(20)
});

export const submitResponseSchema = z.object({
  answers: z.array(
    z.object({
      questionId: z.string().trim().min(1),
      value: z.union([z.string(), z.number(), z.array(z.string())])
    })
  )
});

export const exportPulseQuerySchema = z.object({
  format: z.enum(["json", "csv"]).default("json")
});

export const pulseOpsQuerySchema = z.object({
  surveyId: z.string().trim().min(1).optional()
});

export const duplicateSurveySchema = z.object({
  title: z.string().trim().min(3).max(160)
});

export const updateSurveyStatusSchema = z.object({
  isActive: z.boolean()
});

export type CreateSurveyInput = z.infer<typeof createSurveySchema>;
export type SubmitResponseInput = z.infer<typeof submitResponseSchema>;
export type ExportPulseQueryInput = z.infer<typeof exportPulseQuerySchema>;
export type PulseOpsQueryInput = z.infer<typeof pulseOpsQuerySchema>;
export type DuplicateSurveyInput = z.infer<typeof duplicateSurveySchema>;
export type UpdateSurveyStatusInput = z.infer<typeof updateSurveyStatusSchema>;
