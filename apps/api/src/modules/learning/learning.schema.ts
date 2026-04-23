import { z } from "zod";

const learningLevelSchema = z.enum(["BEGINNER", "INTERMEDIATE", "ADVANCED"]);
const learningStatusSchema = z.enum(["DRAFT", "ACTIVE", "ARCHIVED"]);

export const createCourseSchema = z.object({
  title: z.string().trim().min(2).max(180),
  category: z.string().trim().min(2).max(120),
  level: learningLevelSchema.default("BEGINNER"),
  description: z.string().trim().max(4000).optional(),
  durationMins: z.number().int().min(10).max(10000).default(60)
});

export const createEnrollmentSchema = z.object({
  courseId: z.string().trim().min(1),
  learnerName: z.string().trim().min(2).max(160),
  learnerEmail: z.string().trim().email().optional()
});

export const updateCourseStatusSchema = z.object({
  status: learningStatusSchema.exclude(["DRAFT"])
});

export const updateCourseSchema = z.object({
  title: z.string().trim().min(2).max(180).optional(),
  category: z.string().trim().min(2).max(120).optional(),
  level: learningLevelSchema.optional(),
  description: z.string().trim().max(4000).optional(),
  durationMins: z.number().int().min(10).max(10000).optional()
});

export const updateEnrollmentSchema = z.object({
  progress: z.number().int().min(0).max(100),
  status: z.enum(["ENROLLED", "IN_PROGRESS", "COMPLETED", "DROPPED"]),
  learnerEmail: z.string().trim().email().optional()
});

export const createLessonSchema = z.object({
  title: z.string().trim().min(2).max(180),
  summary: z.string().trim().max(500).optional(),
  content: z.string().trim().max(6000).optional(),
  orderIndex: z.number().int().min(0).max(1000).default(0),
  durationMins: z.number().int().min(5).max(1000).default(30),
  status: learningStatusSchema.default("DRAFT")
});

export const updateLessonSchema = createLessonSchema.partial();

export const createQuizSchema = z.object({
  title: z.string().trim().min(2).max(180),
  description: z.string().trim().max(1000).optional(),
  passScore: z.number().int().min(0).max(100).default(70),
  status: learningStatusSchema.default("DRAFT"),
  questions: z.array(z.object({
    prompt: z.string().trim().min(2).max(240),
    options: z.array(z.string().trim().min(1).max(240)).min(2).max(6),
    correctIndex: z.number().int().min(0).max(5),
    explanation: z.string().trim().max(500).optional()
  })).min(1).max(25)
});

export const updateQuizSchema = createQuizSchema.partial();

export const recordQuizAttemptSchema = z.object({
  enrollmentId: z.string().trim().min(1),
  learnerName: z.string().trim().min(2).max(160),
  learnerEmail: z.string().trim().email().optional(),
  score: z.number().int().min(0).max(100),
  notes: z.string().trim().max(500).optional()
});

export const createAssignmentSchema = z.object({
  enrollmentId: z.string().trim().min(1),
  title: z.string().trim().min(2).max(180),
  instructions: z.string().trim().max(4000).optional(),
  dueAt: z.string().datetime().optional(),
  maxScore: z.number().int().min(1).max(1000).default(100),
  status: z.enum(["ASSIGNED", "SUBMITTED", "GRADED", "OVERDUE"]).default("ASSIGNED")
});

export const updateAssignmentSchema = createAssignmentSchema.partial();

export const createCertificateSchema = z.object({
  enrollmentId: z.string().trim().min(1),
  learnerName: z.string().trim().min(2).max(160),
  learnerEmail: z.string().trim().email().optional(),
  certificateNumber: z.string().trim().min(3).max(80).optional(),
  templateName: z.string().trim().min(2).max(80).default("STANDARD")
});

export const revokeCertificateSchema = z.object({
  reason: z.string().trim().max(500).optional()
});

export const exportCourseQuerySchema = z.object({
  format: z.enum(["json", "txt", "csv"]).default("json")
});

export type CreateCourseInput = z.infer<typeof createCourseSchema>;
export type CreateEnrollmentInput = z.infer<typeof createEnrollmentSchema>;
export type UpdateCourseInput = z.infer<typeof updateCourseSchema>;
export type UpdateCourseStatusInput = z.infer<typeof updateCourseStatusSchema>;
export type UpdateEnrollmentInput = z.infer<typeof updateEnrollmentSchema>;
export type CreateLessonInput = z.infer<typeof createLessonSchema>;
export type UpdateLessonInput = z.infer<typeof updateLessonSchema>;
export type CreateQuizInput = z.infer<typeof createQuizSchema>;
export type UpdateQuizInput = z.infer<typeof updateQuizSchema>;
export type RecordQuizAttemptInput = z.infer<typeof recordQuizAttemptSchema>;
export type CreateAssignmentInput = z.infer<typeof createAssignmentSchema>;
export type UpdateAssignmentInput = z.infer<typeof updateAssignmentSchema>;
export type CreateCertificateInput = z.infer<typeof createCertificateSchema>;
export type RevokeCertificateInput = z.infer<typeof revokeCertificateSchema>;
export type ExportCourseQueryInput = z.infer<typeof exportCourseQuerySchema>;
