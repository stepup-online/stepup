import { z } from "zod";

export const createJobSchema = z.object({
  title: z.string().trim().min(2).max(160),
  department: z.string().trim().min(2).max(120),
  location: z.string().trim().max(120).optional(),
  employmentType: z.enum(["FULL_TIME", "PART_TIME", "CONTRACT", "INTERN"]).default("FULL_TIME"),
  description: z.string().trim().max(4000).optional()
});

export const createCandidateSchema = z.object({
  jobId: z.string().trim().min(1),
  fullName: z.string().trim().min(2).max(160),
  email: z.string().trim().email(),
  phone: z.string().trim().max(30).optional(),
  source: z.string().trim().max(80).default("DIRECT"),
  notes: z.string().trim().max(2000).optional(),
  resumeText: z.string().trim().max(12000).optional()
});

export const updateCandidateStageSchema = z.object({
  stage: z.enum(["APPLIED", "SCREENING", "INTERVIEW", "OFFER", "HIRED", "REJECTED"]),
  notes: z.string().trim().max(2000).optional()
});

export const scheduleInterviewSchema = z.object({
  interviewAt: z.string().datetime(),
  interviewMode: z.enum(["PHONE", "VIDEO", "ONSITE"]).default("VIDEO"),
  interviewerName: z.string().trim().min(2).max(160),
  interviewerEmail: z.string().trim().email().optional(),
  interviewNotes: z.string().trim().max(2000).optional()
});

export const updateJobStatusSchema = z.object({
  status: z.enum(["OPEN", "PAUSED", "CLOSED"])
});

export const parseCandidateResumeSchema = z.object({
  resumeText: z.string().trim().max(12000).optional()
});

export const updateCandidateScorecardSchema = z.object({
  communication: z.number().int().min(1).max(5),
  technical: z.number().int().min(1).max(5),
  ownership: z.number().int().min(1).max(5),
  culture: z.number().int().min(1).max(5),
  recommendation: z.enum(["STRONG_YES", "YES", "MAYBE", "NO"]),
  notes: z.string().trim().max(2000).optional()
});

export const updateCandidateOfferSchema = z.object({
  status: z.enum(["DRAFT", "SENT", "ACCEPTED", "DECLINED"]),
  compensation: z.string().trim().max(160).optional(),
  notes: z.string().trim().max(2000).optional()
});

export const syncJobSourcesSchema = z.object({
  channels: z.array(z.string().trim().min(2).max(80)).min(1).max(8),
  note: z.string().trim().max(500).optional()
});

export const exportRecruitPipelineQuerySchema = z.object({
  format: z.enum(["json", "csv"]).default("json")
});

export type CreateJobInput = z.infer<typeof createJobSchema>;
export type CreateCandidateInput = z.infer<typeof createCandidateSchema>;
export type UpdateCandidateStageInput = z.infer<typeof updateCandidateStageSchema>;
export type ScheduleInterviewInput = z.infer<typeof scheduleInterviewSchema>;
export type UpdateJobStatusInput = z.infer<typeof updateJobStatusSchema>;
export type ExportRecruitPipelineQueryInput = z.infer<typeof exportRecruitPipelineQuerySchema>;
export type ParseCandidateResumeInput = z.infer<typeof parseCandidateResumeSchema>;
export type UpdateCandidateScorecardInput = z.infer<typeof updateCandidateScorecardSchema>;
export type UpdateCandidateOfferInput = z.infer<typeof updateCandidateOfferSchema>;
export type SyncJobSourcesInput = z.infer<typeof syncJobSourcesSchema>;
