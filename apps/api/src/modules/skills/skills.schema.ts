import { z } from "zod";

export const executeSkillSchema = z.object({
  name: z.string().trim().min(1).max(80),
  payload: z.record(z.unknown()),
  tenantId: z.string().trim().min(1).optional()
});

export const listSkillsQuerySchema = z.object({
  category: z.string().trim().min(1).max(40).optional()
});

export type ExecuteSkillInput = z.infer<typeof executeSkillSchema>;
export type ListSkillsQuery = z.infer<typeof listSkillsQuerySchema>;
