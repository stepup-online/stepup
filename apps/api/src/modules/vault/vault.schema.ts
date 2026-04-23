import { z } from "zod";

export const createVaultItemSchema = z.object({
  name: z.string().trim().min(2).max(160),
  category: z.string().trim().min(2).max(80),
  value: z.string().trim().min(1).max(4000),
  notes: z.string().trim().max(1000).optional()
});

export const updateVaultItemSchema = z.object({
  name: z.string().trim().min(2).max(160).optional(),
  category: z.string().trim().min(2).max(80).optional(),
  value: z.string().trim().min(1).max(4000).optional(),
  notes: z.string().trim().max(1000).nullable().optional()
});

export const exportVaultQuerySchema = z.object({
  format: z.enum(["json", "csv"]).default("json"),
  category: z.string().trim().min(1).max(80).optional(),
  q: z.string().trim().min(1).max(160).optional()
});

export const vaultFoldersSchema = z.object({
  folders: z.array(z.string().trim().min(1).max(80)).min(1)
});

export const shareVaultItemSchema = z.object({
  userId: z.string().trim().min(1),
  accessLevel: z.enum(["READ", "WRITE"]).default("READ")
});

export const vaultTotpSchema = z.object({
  name: z.string().trim().min(2).max(160),
  issuer: z.string().trim().min(1).max(120),
  account: z.string().trim().min(1).max(120)
});

export const verifyVaultTotpSchema = z.object({
  code: z.string().trim().length(6).regex(/^\d+$/)
});

export const vaultAccessPolicySchema = z.object({
  name: z.string().trim().min(2).max(160),
  allowedCategories: z.array(z.string().trim().min(1).max(80)).min(1).max(50),
  allowedRoles: z.array(z.string().trim().min(1).max(60)).min(1).max(20),
  requireApproval: z.boolean().default(false)
});

export const updateVaultAccessPolicySchema = vaultAccessPolicySchema.partial().extend({
  name: z.string().trim().min(2).max(160).optional()
});

export type CreateVaultItemInput = z.infer<typeof createVaultItemSchema>;
export type UpdateVaultItemInput = z.infer<typeof updateVaultItemSchema>;
export type ExportVaultQueryInput = z.infer<typeof exportVaultQuerySchema>;
export type VaultFoldersInput = z.infer<typeof vaultFoldersSchema>;
export type ShareVaultItemInput = z.infer<typeof shareVaultItemSchema>;
export type VaultTotpInput = z.infer<typeof vaultTotpSchema>;
export type VerifyVaultTotpInput = z.infer<typeof verifyVaultTotpSchema>;
export type VaultAccessPolicyInput = z.infer<typeof vaultAccessPolicySchema>;
export type UpdateVaultAccessPolicyInput = z.infer<typeof updateVaultAccessPolicySchema>;
