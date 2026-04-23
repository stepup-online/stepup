import { z } from "zod";

export const createTenantRoleSchema = z.object({
  key: z.string().trim().min(2).max(60).regex(/^[a-z0-9-_.]+$/),
  name: z.string().trim().min(2).max(120),
  description: z.string().trim().min(2).max(240).optional()
});

export const updateTenantRoleSchema = z.object({
  name: z.string().trim().min(2).max(120).optional(),
  description: z.string().trim().max(240).optional()
});

export const assignRolePermissionsSchema = z.object({
  permissionKeys: z.array(z.string().trim().min(2).max(120)).min(1).max(100)
});

export const assignUserTenantRoleSchema = z.object({
  userId: z.string().trim().min(1)
});

export const checkPermissionsSchema = z.object({
  permissionKeys: z.array(z.string().trim().min(2).max(120)).min(1)
});

export type CreateTenantRoleInput = z.infer<typeof createTenantRoleSchema>;
export type UpdateTenantRoleInput = z.infer<typeof updateTenantRoleSchema>;
export type AssignRolePermissionsInput = z.infer<typeof assignRolePermissionsSchema>;
export type AssignUserTenantRoleInput = z.infer<typeof assignUserTenantRoleSchema>;
export type CheckPermissionsInput = z.infer<typeof checkPermissionsSchema>;
