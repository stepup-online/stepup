import { z } from "zod";

export const createContractSchema = z.object({
  title: z.string().min(1, "Title is required"),
  status: z.enum(["DRAFT", "ACTIVE", "EXPIRED", "CANCELLED"]).optional(),
  body: z.string().optional(),
  partyName: z.string().optional(),
  partyEmail: z.string().email("Invalid email").optional().or(z.literal("")),
  startDate: z.coerce.date().optional(),
  endDate: z.coerce.date().optional(),
  value: z.number().min(0).optional(),
});

export type CreateContractInput = z.infer<typeof createContractSchema>;

export const updateContractSchema = z.object({
  title: z.string().min(1, "Title is required").optional(),
  status: z.enum(["DRAFT", "ACTIVE", "EXPIRED", "CANCELLED"]).optional(),
  body: z.string().optional(),
  partyName: z.string().optional(),
  partyEmail: z.string().email("Invalid email").optional().or(z.literal("")),
  startDate: z.coerce.date().optional(),
  endDate: z.coerce.date().optional(),
  value: z.number().min(0).optional(),
});

export type UpdateContractInput = z.infer<typeof updateContractSchema>;

export const queryContractsSchema = z.object({
  status: z.enum(["DRAFT", "ACTIVE", "EXPIRED", "CANCELLED"]).optional(),
  q: z.string().optional(),
  limit: z.coerce.number().min(1).max(100).optional().default(50),
  offset: z.coerce.number().min(0).optional().default(0),
});

export type QueryContractsInput = z.infer<typeof queryContractsSchema>;
