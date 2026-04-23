import { z } from "zod";

export const surveyQuestionSchema = z.object({
  prompt: z.string().trim().min(3).max(300),
  type: z.enum(["TEXT", "RATING", "MCQ", "NPS"]),
  options: z.array(z.string().trim().min(1).max(120)).max(10).optional(),
  orderNo: z.number().int().min(0),
  required: z.boolean().default(true)
});

export const createSurveySchema = z.object({
  title: z.string().trim().min(3).max(180),
  description: z.string().trim().max(600).optional(),
  category: z.enum(["CUSTOMER", "EMPLOYEE"]).default("CUSTOMER"),
  status: z.enum(["DRAFT", "LIVE", "CLOSED"]).default("DRAFT"),
  isAnonymous: z.boolean().default(false),
  questions: z.array(surveyQuestionSchema).min(1).max(20)
});

export const updateSurveySchema = createSurveySchema.extend({
  publicToken: z.string().trim().uuid().optional()
});

export const submitSurveyResponseSchema = z.object({
  responderRef: z.string().trim().max(120).optional(),
  answers: z.record(z.string(), z.union([z.string(), z.number(), z.array(z.string())]))
});

export const createSurveyFollowUpTicketSchema = z.object({
  responseId: z.string().trim().min(1).optional(),
  inbox: z.string().trim().min(2).max(80).optional(),
  priority: z.enum(["LOW", "MEDIUM", "HIGH", "URGENT"]).optional(),
  note: z.string().trim().max(1000).optional(),
  requesterEmail: z.string().trim().email().optional()
});

export const exportSurveyQuerySchema = z.object({
  format: z.enum(["json", "csv"]).default("json")
});

export const surveyOpsQuerySchema = z.object({
  surveyId: z.string().trim().min(1).optional()
});

export type CreateSurveyInput = z.infer<typeof createSurveySchema>;
export type UpdateSurveyInput = z.infer<typeof updateSurveySchema>;
export type SubmitSurveyResponseInput = z.infer<typeof submitSurveyResponseSchema>;
export type CreateSurveyFollowUpTicketInput = z.infer<typeof createSurveyFollowUpTicketSchema>;
export type ExportSurveyQueryInput = z.infer<typeof exportSurveyQuerySchema>;
export type SurveyOpsQueryInput = z.infer<typeof surveyOpsQuerySchema>;
