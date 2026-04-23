import { z } from "zod";

export const createMailAccountSchema = z.object({
  email: z.string().trim().email(),
  name: z.string().trim().min(2).max(120),
  provider: z.string().trim().min(2).max(40),
  username: z.string().trim().max(120).optional(),
  imapHost: z.string().trim().max(120).optional(),
  imapPort: z.number().int().min(1).max(65535).optional(),
  smtpHost: z.string().trim().max(120).optional(),
  smtpPort: z.number().int().min(1).max(65535).optional(),
  passwordEnc: z.string().trim().max(240).optional(),
  signatureText: z.string().trim().max(4000).optional()
});

export const updateMailAccountSchema = z.object({
  name: z.string().trim().min(2).max(120).optional(),
  provider: z.string().trim().min(2).max(40).optional(),
  username: z.string().trim().max(120).nullable().optional(),
  smtpHost: z.string().trim().max(120).nullable().optional(),
  smtpPort: z.number().int().min(1).max(65535).nullable().optional(),
  passwordEnc: z.string().trim().max(240).nullable().optional(),
  signatureText: z.string().trim().max(4000).nullable().optional(),
  isActive: z.boolean().optional()
});

export const createMailMessageSchema = z.object({
  accountId: z.string().trim().min(1),
  subject: z.string().trim().min(1).max(240),
  fromEmail: z.string().trim().email(),
  fromName: z.string().trim().max(120).optional(),
  toAddresses: z.array(z.object({ email: z.string().trim().email(), name: z.string().trim().max(120).optional() })).min(1),
  ccAddresses: z.array(z.object({ email: z.string().trim().email(), name: z.string().trim().max(120).optional() })).optional(),
  attachments: z
    .array(
      z.object({
        name: z.string().trim().min(1).max(240),
        url: z.string().trim().url().max(2000).optional(),
        contentType: z.string().trim().min(3).max(120).optional(),
        sizeBytes: z.number().int().min(0).max(25_000_000).optional(),
        inline: z.boolean().optional()
      })
    )
    .max(10)
    .optional(),
  bodyText: z.string().trim().min(1).max(10000),
  folder: z.string().trim().min(1).max(40).default("INBOX"),
  scheduledFor: z.string().datetime().optional(),
  aiCategory: z.string().trim().max(40).optional(),
  templateId: z.string().trim().min(1).optional()
});

export const updateMailMessageSchema = z.object({
  folder: z.string().trim().min(1).max(40).optional(),
  isRead: z.boolean().optional(),
  isStarred: z.boolean().optional(),
  aiCategory: z.string().trim().max(40).optional(),
  snoozedUntil: z.string().datetime().nullable().optional(),
  sendNow: z.boolean().optional()
});

export const listMailMessagesQuerySchema = z.object({
  accountId: z.string().trim().min(1).optional(),
  folder: z.string().trim().min(1).max(40).optional(),
  q: z.string().trim().max(120).optional(),
  unread: z.enum(["true", "false"]).optional(),
  starred: z.enum(["true", "false"]).optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(25)
});

export const listMailThreadsQuerySchema = z.object({
  accountId: z.string().trim().min(1).optional(),
  folder: z.string().trim().min(1).max(40).optional(),
  q: z.string().trim().max(120).optional(),
  unread: z.enum(["true", "false"]).optional(),
  starred: z.enum(["true", "false"]).optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(25)
});

export const mailFollowUpQueueQuerySchema = z.object({
  accountId: z.string().trim().min(1).optional(),
  limit: z.coerce.number().int().min(1).max(50).default(12)
});

export const mailExportQuerySchema = z.object({
  format: z.enum(["txt", "html", "json"]).default("txt")
});

export const mailSuiteExportQuerySchema = z.object({
  format: z.enum(["json", "csv"]).default("json")
});

export const createMailThreadDeskTicketSchema = z.object({
  inbox: z.string().trim().min(2).max(80).optional(),
  priority: z.enum(["LOW", "MEDIUM", "HIGH", "URGENT"]).optional(),
  sourceLabel: z.string().trim().max(80).optional()
});

export const createMailTemplateSchema = z.object({
  name: z.string().trim().min(2).max(120),
  category: z.string().trim().min(2).max(40).default("GENERAL"),
  subject: z.string().trim().min(1).max(240),
  bodyText: z.string().trim().min(1).max(10000)
});

export const updateMailTemplateSchema = createMailTemplateSchema.partial();

export const createMailRuleSchema = z.object({
  accountId: z.string().trim().min(1).optional(),
  name: z.string().trim().min(2).max(120),
  fromContains: z.string().trim().max(120).optional(),
  subjectContains: z.string().trim().max(120).optional(),
  bodyContains: z.string().trim().max(240).optional(),
  hasAttachments: z.boolean().optional(),
  aiCategory: z.string().trim().max(40).optional(),
  actionFolder: z.string().trim().min(1).max(40).optional(),
  actionMarkRead: z.boolean().optional(),
  actionStar: z.boolean().optional(),
  actionAiCategory: z.string().trim().max(40).optional(),
  actionSnoozeHours: z.number().int().min(1).max(24 * 30).optional(),
  orderIndex: z.number().int().min(0).max(999).default(0),
  isActive: z.boolean().optional()
});

export const updateMailRuleSchema = createMailRuleSchema.partial();

export const listMailRulesQuerySchema = z.object({
  accountId: z.string().trim().min(1).optional()
});

export const runMailRulesSchema = z.object({
  accountId: z.string().trim().min(1).optional(),
  limit: z.number().int().min(1).max(100).default(50)
});

export type CreateMailAccountInput = z.infer<typeof createMailAccountSchema>;
export type UpdateMailAccountInput = z.infer<typeof updateMailAccountSchema>;
export type CreateMailMessageInput = z.infer<typeof createMailMessageSchema>;
export type UpdateMailMessageInput = z.infer<typeof updateMailMessageSchema>;
export type CreateMailTemplateInput = z.infer<typeof createMailTemplateSchema>;
export type UpdateMailTemplateInput = z.infer<typeof updateMailTemplateSchema>;
export type CreateMailRuleInput = z.infer<typeof createMailRuleSchema>;
export type UpdateMailRuleInput = z.infer<typeof updateMailRuleSchema>;
export type ListMailMessagesQueryInput = z.infer<typeof listMailMessagesQuerySchema>;
export type ListMailThreadsQueryInput = z.infer<typeof listMailThreadsQuerySchema>;
export type MailFollowUpQueueQueryInput = z.infer<typeof mailFollowUpQueueQuerySchema>;
export type MailExportQueryInput = z.infer<typeof mailExportQuerySchema>;
export type MailSuiteExportQueryInput = z.infer<typeof mailSuiteExportQuerySchema>;
export type CreateMailThreadDeskTicketInput = z.infer<typeof createMailThreadDeskTicketSchema>;
export type ListMailRulesQueryInput = z.infer<typeof listMailRulesQuerySchema>;
export type RunMailRulesInput = z.infer<typeof runMailRulesSchema>;
