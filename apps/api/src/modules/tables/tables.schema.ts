import { z } from "zod";

const tableRowViewSchema = z.enum(["all", "recent", "filtered"]);
const sortDirectionSchema = z.enum(["asc", "desc"]);
const tableFieldTypeSchema = z.enum([
  "text",
  "number",
  "boolean",
  "date",
  "email",
  "url",
  "select",
  "multiselect",
  "relation",
  "formula",
]);

const fieldSchema = z.object({
  name: z.string().trim().min(1).max(80),
  key: z
    .string()
    .trim()
    .min(1)
    .max(80)
    .regex(/^[a-z0-9_]+$/),
  type: tableFieldTypeSchema,
  description: z.string().trim().max(240).optional(),
  isRequired: z.boolean().default(false),
  options: z.record(z.string(), z.unknown()).optional(),
});

export const createTableSchema = z.object({
  name: z.string().trim().min(3).max(120),
  slug: z
    .string()
    .trim()
    .min(2)
    .max(80)
    .regex(/^[a-z0-9-]+$/),
  description: z.string().trim().max(400).optional(),
  fields: z.array(fieldSchema).min(1).max(30),
});

export const createTableRowSchema = z.object({
  data: z.record(z.string(), z.unknown()),
});

export const updateTableRowSchema = z.object({
  data: z.record(z.string(), z.unknown()),
});

export const listTableRowsQuerySchema = z.object({
  q: z.string().trim().max(120).optional(),
  view: tableRowViewSchema.default("all"),
  filterField: z.string().trim().min(1).max(80).optional(),
  filterValue: z.string().trim().max(120).optional(),
  sortField: z.string().trim().min(1).max(80).optional(),
  sortDirection: sortDirectionSchema.default("desc"),
  limit: z.coerce.number().int().min(1).max(50).default(50),
});

export const exportTableQuerySchema = z.object({
  format: z.enum(["json", "csv"]).default("json"),
});

export const importTableRowsSchema = z.object({
  csv: z.string().trim().min(1).max(200000),
});

export const tablePresetSchema = z.object({
  id: z.string().trim().min(1).optional(),
  name: z.string().trim().min(1).max(80),
  filters: z.array(z.record(z.any())).max(10).default([]),
  sortField: z.string().trim().max(80).optional(),
  sortDirection: sortDirectionSchema.default("desc"),
  visibleFieldKeys: z
    .array(z.string().trim().min(1).max(80))
    .max(30)
    .default([]),
});

export const updateTableConfigSchema = z.object({
  publicForm: z.object({
    enabled: z.boolean().default(false),
    title: z.string().trim().max(160).optional(),
    description: z.string().trim().max(320).optional(),
    submitLabel: z.string().trim().max(80).optional(),
    successMessage: z.string().trim().max(240).optional(),
    visibleFieldKeys: z
      .array(z.string().trim().min(1).max(80))
      .max(30)
      .default([]),
  }),
  generatedApi: z.object({
    enabled: z.boolean().default(false),
    allowCreate: z.boolean().default(false),
    allowRead: z.boolean().default(true),
  }),
  automation: z.object({
    enabled: z.boolean().default(false),
    staleAfterDays: z.coerce.number().int().min(1).max(365).default(30),
    requireRequiredFieldCoverage: z.boolean().default(true),
  }),
  presets: z.array(tablePresetSchema).max(20).default([]),
});

export const rotateTableAccessSchema = z.object({
  target: z.enum(["form", "api", "both", "clear"]),
});

export type CreateTableInput = z.infer<typeof createTableSchema>;
export type CreateTableRowInput = z.infer<typeof createTableRowSchema>;
export type UpdateTableRowInput = z.infer<typeof updateTableRowSchema>;
export type ListTableRowsQueryInput = z.infer<typeof listTableRowsQuerySchema>;
export type ExportTableQueryInput = z.infer<typeof exportTableQuerySchema>;
export type ImportTableRowsInput = z.infer<typeof importTableRowsSchema>;
export type UpdateTableConfigInput = z.infer<typeof updateTableConfigSchema>;
export type RotateTableAccessInput = z.infer<typeof rotateTableAccessSchema>;
export type TableFieldTypeInput = z.infer<typeof tableFieldTypeSchema>;
export type TablePresetInput = z.infer<typeof tablePresetSchema>;
