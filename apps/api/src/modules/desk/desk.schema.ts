import { z } from "zod";

const deskChannelSchema = z.enum(["WEB", "EMAIL", "CHAT", "WHATSAPP", "PHONE", "SOCIAL"]);
const deskPrioritySchema = z.enum(["LOW", "MEDIUM", "HIGH", "URGENT"]);
const deskStatusSchema = z.enum(["OPEN", "IN_PROGRESS", "WAITING", "RESOLVED", "CLOSED"]);
const deskFollowUpTypeSchema = z.enum([
  "FIRST_RESPONSE_PENDING",
  "CUSTOMER_WAITING",
  "STALE_ACTIVE",
  "RESOLVED_WITHOUT_CSAT",
  "MISSING_CUSTOMER_FOLLOW_UP"
]);
const deskFollowUpChannelSchema = z.enum(["EMAIL", "LIVE_CHAT", "ORIGIN_MAIL_SEND"]);
const deskFollowUpStateSchema = z.enum(["ALL", "ACTIONABLE", "PREPARED", "EXECUTED"]);
const deskAssignmentStateSchema = z.enum(["ALL", "UNASSIGNED", "REASSIGN_RECOMMENDED"]);
const deskAutomationPolicyStatusSchema = z.enum(["ACTIVE", "PAUSED"]);
const deskRoutingContextSchema = z.enum(["MANUAL", "MAIL", "LIVE_CHAT", "PUBLIC_LIVE_CHAT", "SYSTEM"]);

export const createTicketSchema = z.object({
  title: z.string().trim().min(3).max(160),
  description: z.string().trim().min(10).max(5000),
  channel: deskChannelSchema.default("WEB"),
  priority: deskPrioritySchema.default("MEDIUM"),
  requesterEmail: z.string().trim().email(),
  requesterName: z.string().trim().max(120).optional(),
  inbox: z.string().trim().min(2).max(80).default("Support"),
  sourceLabel: z.string().trim().max(80).optional(),
  slaPolicy: z.string().trim().max(80).optional(),
  tags: z.array(z.string().trim().min(1).max(40)).max(10).default([])
});

export const updateTicketSchema = z.object({
  status: deskStatusSchema.optional(),
  priority: deskPrioritySchema.optional(),
  assignedTo: z.string().trim().min(1).optional(),
  inbox: z.string().trim().min(2).max(80).optional(),
  aiSummary: z.string().trim().max(500).optional(),
  sourceLabel: z.string().trim().max(80).optional(),
  slaPolicy: z.string().trim().max(80).optional(),
  csatScore: z.number().int().min(1).max(5).optional(),
  csatFeedback: z.string().trim().max(500).optional(),
  resolutionNote: z.string().trim().min(3).max(2000).optional()
});

export const createTicketCommentSchema = z.object({
  body: z.string().trim().min(1).max(2000),
  isInternal: z.boolean().default(false)
});

export const createWorkOrderFromTicketSchema = z.object({
  siteAddress: z.string().trim().min(10).max(300),
  assignedTo: z.string().trim().min(1).optional(),
  scheduledFor: z.string().datetime().optional(),
  priority: z.enum(["LOW", "MEDIUM", "HIGH", "URGENT"]).optional(),
  notes: z.string().trim().max(2000).optional()
});

export const shareArticleFromTicketSchema = z.object({
  articleId: z.string().trim().min(1).optional(),
  articleTitle: z.string().trim().min(2).max(160),
  articleSlug: z.string().trim().min(1).max(200),
  audience: z.enum(["CUSTOMER", "INTERNAL"]).default("CUSTOMER")
});

export const submitPublicCsatSchema = z.object({
  requesterEmail: z.string().trim().email(),
  score: z.number().int().min(1).max(5),
  feedback: z.string().trim().max(500).optional()
});

export const accessPublicTicketSchema = z.object({
  requesterEmail: z.string().trim().email()
});

export const createPublicTicketCommentSchema = z.object({
  requesterEmail: z.string().trim().email(),
  body: z.string().trim().min(1).max(2000)
});

export const sendTicketUpdateSchema = z.object({
  body: z.string().trim().min(1).max(3000).optional(),
  includeFeedbackLink: z.boolean().default(true),
  channel: z.enum(["AUTO", "EMAIL", "LIVE_CHAT", "ORIGIN_MAIL_DRAFT", "ORIGIN_MAIL_SEND"]).default("AUTO")
});

export const replyToOriginMailSchema = z.object({
  body: z.string().trim().min(1).max(3000).optional(),
  includeFeedbackLink: z.boolean().default(true),
  sendNow: z.boolean().default(false)
});

export const prepareDeskFollowUpSchema = z.object({
  claimIfUnassigned: z.boolean().default(true)
});

export const followUpQueueQuerySchema = z.object({
  type: deskFollowUpTypeSchema.optional(),
  channel: deskFollowUpChannelSchema.optional(),
  state: deskFollowUpStateSchema.default("ALL"),
  assigned: z.enum(["ALL", "ASSIGNED", "UNASSIGNED"]).default("ALL"),
  limit: z.coerce.number().int().min(1).max(50).default(20)
});

export const exportFollowUpQueueQuerySchema = z.object({
  format: z.enum(["json", "csv"]).default("json"),
  type: deskFollowUpTypeSchema.optional(),
  channel: deskFollowUpChannelSchema.optional(),
  state: deskFollowUpStateSchema.default("ALL"),
  assigned: z.enum(["ALL", "ASSIGNED", "UNASSIGNED"]).default("ALL"),
  limit: z.coerce.number().int().min(1).max(200).default(100)
});

export const executeDeskFollowUpBatchSchema = z.object({
  claimIfUnassigned: z.boolean().default(true),
  type: deskFollowUpTypeSchema.optional(),
  channel: deskFollowUpChannelSchema.optional(),
  state: deskFollowUpStateSchema.default("ALL"),
  assigned: z.enum(["ALL", "ASSIGNED", "UNASSIGNED"]).default("ALL"),
  limit: z.number().int().min(1).max(20).default(5),
  ids: z.array(z.string().trim().min(1)).max(20).optional()
});

export const assignmentQueueQuerySchema = z.object({
  state: deskAssignmentStateSchema.default("ALL"),
  limit: z.coerce.number().int().min(1).max(50).default(20)
});

export const applyDeskAssignmentBatchSchema = z.object({
  state: deskAssignmentStateSchema.default("ALL"),
  limit: z.number().int().min(1).max(20).default(5),
  ids: z.array(z.string().trim().min(1)).max(20).optional(),
  forceReassign: z.boolean().default(false)
});

export const runDeskAutomationSweepSchema = z.object({
  assignmentState: deskAssignmentStateSchema.default("UNASSIGNED"),
  assignmentLimit: z.number().int().min(0).max(20).default(5),
  forceReassign: z.boolean().default(false),
  followUpState: deskFollowUpStateSchema.default("ACTIONABLE"),
  followUpType: deskFollowUpTypeSchema.optional(),
  followUpChannel: deskFollowUpChannelSchema.optional(),
  followUpAssigned: z.enum(["ALL", "ASSIGNED", "UNASSIGNED"]).default("ALL"),
  followUpLimit: z.number().int().min(0).max(20).default(5),
  claimIfUnassigned: z.boolean().default(true),
  executeFollowUps: z.boolean().default(false)
});

export const deskAutomationSweepPreviewQuerySchema = z.object({
  assignmentState: deskAssignmentStateSchema.default("UNASSIGNED"),
  assignmentLimit: z.coerce.number().int().min(0).max(20).default(5),
  followUpState: deskFollowUpStateSchema.default("ACTIONABLE"),
  followUpType: deskFollowUpTypeSchema.optional(),
  followUpChannel: deskFollowUpChannelSchema.optional(),
  followUpAssigned: z.enum(["ALL", "ASSIGNED", "UNASSIGNED"]).default("ALL"),
  followUpLimit: z.coerce.number().int().min(0).max(20).default(5)
});

export const exportDeskAutomationSweepHistoryQuerySchema = z.object({
  format: z.enum(["json", "csv"]).default("json")
});

export const exportDeskAutomationPolicyHistoryQuerySchema = z.object({
  format: z.enum(["json", "csv"]).default("json")
});

export const resolveLinkedSupportSchema = z.object({
  note: z.string().trim().min(3).max(2000)
});

export const applyDeskMacroSchema = z.object({
  macro: z.enum([
    "FIRST_RESPONSE",
    "REQUEST_LOGS",
    "BILLING_ESCALATION",
    "RESOLVE_WITH_GUIDE",
    "FIELD_VISIT_READY",
    "CLOSE_AFTER_CONFIRMATION"
  ])
});

export const deskRoutingRuleSchema = z.object({
  id: z.string().trim().min(1),
  title: z.string().trim().min(2).max(120),
  matchAny: z.array(z.string().trim().min(2).max(80)).min(1).max(12),
  inbox: z.string().trim().min(2).max(80),
  priority: deskPrioritySchema.default("MEDIUM"),
  assignedToHint: z.string().trim().max(120).optional(),
  assigneePool: z.array(z.string().trim().min(1).max(120)).max(12).default([]),
  maxOpenTicketsPerAssignee: z.number().int().min(1).max(100).optional(),
  slaPolicy: z.string().trim().max(80).optional(),
  tags: z.array(z.string().trim().min(1).max(40)).max(10).default([])
});

export const deskRoutingPolicySettingsSchema = z.object({
  autoApplyOnManualCreate: z.boolean().default(false),
  autoApplyOnMailEscalation: z.boolean().default(true),
  autoApplyOnLiveChatEscalation: z.boolean().default(true),
  autoApplyOnPublicEscalation: z.boolean().default(true)
});

export const updateDeskRoutingPolicySchema = z.object({
  rules: z.array(deskRoutingRuleSchema).max(20).default([]),
  settings: deskRoutingPolicySettingsSchema.default({})
});

export const deskAutomationPolicySchema = z.object({
  status: deskAutomationPolicyStatusSchema.default("ACTIVE"),
  assignmentState: deskAssignmentStateSchema.exclude(["ALL"]).default("UNASSIGNED"),
  assignmentLimit: z.number().int().min(0).max(20).default(5),
  forceReassign: z.boolean().default(false),
  followUpState: deskFollowUpStateSchema.exclude(["ALL"]).default("ACTIONABLE"),
  followUpType: deskFollowUpTypeSchema.optional(),
  followUpChannel: deskFollowUpChannelSchema.optional(),
  followUpAssigned: z.enum(["ALL", "ASSIGNED", "UNASSIGNED"]).default("ALL"),
  followUpLimit: z.number().int().min(0).max(20).default(5),
  claimIfUnassigned: z.boolean().default(true),
  executeFollowUps: z.boolean().default(false),
  updatedAt: z.string().datetime().optional(),
  updatedBy: z.string().trim().min(1).max(160).optional(),
  lastPromotedFromHistoryId: z.string().trim().min(1).optional()
});

export const updateDeskAutomationPolicySchema = deskAutomationPolicySchema;

export const exportDeskQuerySchema = z.object({
  format: z.enum(["json", "csv"]).default("json")
});

export type CreateTicketInput = z.infer<typeof createTicketSchema>;
export type UpdateTicketInput = z.infer<typeof updateTicketSchema>;
export type CreateTicketCommentInput = z.infer<typeof createTicketCommentSchema>;
export type CreateWorkOrderFromTicketInput = z.infer<typeof createWorkOrderFromTicketSchema>;
export type ShareArticleFromTicketInput = z.infer<typeof shareArticleFromTicketSchema>;
export type SubmitPublicCsatInput = z.infer<typeof submitPublicCsatSchema>;
export type AccessPublicTicketInput = z.infer<typeof accessPublicTicketSchema>;
export type CreatePublicTicketCommentInput = z.infer<typeof createPublicTicketCommentSchema>;
export type SendTicketUpdateInput = z.infer<typeof sendTicketUpdateSchema>;
export type ReplyToOriginMailInput = z.infer<typeof replyToOriginMailSchema>;
export type PrepareDeskFollowUpInput = z.infer<typeof prepareDeskFollowUpSchema>;
export type FollowUpQueueQueryInput = z.infer<typeof followUpQueueQuerySchema>;
export type ExportFollowUpQueueQueryInput = z.infer<typeof exportFollowUpQueueQuerySchema>;
export type ExecuteDeskFollowUpBatchInput = z.infer<typeof executeDeskFollowUpBatchSchema>;
export type AssignmentQueueQueryInput = z.infer<typeof assignmentQueueQuerySchema>;
export type ApplyDeskAssignmentBatchInput = z.infer<typeof applyDeskAssignmentBatchSchema>;
export type RunDeskAutomationSweepInput = z.infer<typeof runDeskAutomationSweepSchema>;
export type DeskAutomationSweepPreviewQueryInput = z.infer<typeof deskAutomationSweepPreviewQuerySchema>;
export type ExportDeskAutomationSweepHistoryQueryInput = z.infer<typeof exportDeskAutomationSweepHistoryQuerySchema>;
export type ExportDeskAutomationPolicyHistoryQueryInput = z.infer<typeof exportDeskAutomationPolicyHistoryQuerySchema>;
export type ResolveLinkedSupportInput = z.infer<typeof resolveLinkedSupportSchema>;
export type ApplyDeskMacroInput = z.infer<typeof applyDeskMacroSchema>;
export type DeskRoutingRuleInput = z.infer<typeof deskRoutingRuleSchema>;
export type DeskRoutingPolicySettingsInput = z.infer<typeof deskRoutingPolicySettingsSchema>;
export type UpdateDeskRoutingPolicyInput = z.infer<typeof updateDeskRoutingPolicySchema>;
export type DeskAutomationPolicyInput = z.infer<typeof deskAutomationPolicySchema>;
export type UpdateDeskAutomationPolicyInput = z.infer<typeof updateDeskAutomationPolicySchema>;
export type ExportDeskQueryInput = z.infer<typeof exportDeskQuerySchema>;
export type DeskRoutingContextInput = z.infer<typeof deskRoutingContextSchema>;

export const createDeskInboxSchema = z.object({
  name: z.string().trim().min(2).max(80),
  channels: z.array(deskChannelSchema).min(1),
  defaultAssignee: z.string().trim().min(1).optional(),
  autoReplyEnabled: z.boolean().default(false)
});

export const updateDeskInboxSchema = createDeskInboxSchema.partial().extend({
  id: z.string().trim().min(1)
});

export const exportDeskCsatQuerySchema = z.object({
  format: z.enum(["json", "csv"]).default("json")
});

export const runDeskAutomationBatchSchema = z.object({
  ticketIds: z.array(z.string().trim().min(1)).max(50).optional(),
  action: z.enum(["ASSIGN", "TAG", "ESCALATE_SLA", "SEND_CSAT"]).default("ASSIGN")
});

export const getDeskTicketTrailSchema = z.object({
  includeInternal: z.boolean().default(false)
});

export type CreateDeskInboxInput = z.infer<typeof createDeskInboxSchema>;
export type UpdateDeskInboxInput = z.infer<typeof updateDeskInboxSchema>;
export type ExportDeskCsatQueryInput = z.infer<typeof exportDeskCsatQuerySchema>;
export type RunDeskAutomationBatchInput = z.infer<typeof runDeskAutomationBatchSchema>;
export type GetDeskTicketTrailInput = z.infer<typeof getDeskTicketTrailSchema>;
