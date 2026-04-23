import { z } from "zod";

export const searchQuerySchema = z.object({
  q: z.string().trim().min(2).max(120),
  limit: z.coerce.number().int().min(1).max(50).default(20),
  mode: z.enum(["keyword", "blended"]).default("blended")
});

export type SearchQueryInput = z.infer<typeof searchQuerySchema>;
