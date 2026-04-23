import { z } from "zod";

export const publicConversationAccessSchema = z.object({
  token: z.string().trim().min(8)
});

export const createInboxSchema = z.object({
  name: z.string().trim().min(2).max(120),
  channel: z.enum(["WEBSITE", "WHATSAPP", "INSTAGRAM"]).default("WEBSITE"),
  welcomeMessage: z.string().trim().max(300).optional(),
  awayMessage: z.string().trim().max(300).optional(),
  widgetTitle: z.string().trim().max(120).optional(),
  widgetSubtitle: z.string().trim().max(160).optional(),
  widgetPrimaryColor: z.string().trim().max(16).optional(),
  widgetAccentColor: z.string().trim().max(16).optional(),
  widgetLauncherLabel: z.string().trim().max(40).optional(),
  botTone: z.enum(["HELPFUL", "DIRECT", "CONCISE"]).default("HELPFUL"),
  autoRecommendationMode: z.enum(["MANUAL", "AUTO_REPLY", "AUTO_ESCALATE", "AUTO_ASSIST"]).default("MANUAL")
});

export const updateInboxSchema = createInboxSchema.partial().extend({
  isOnline: z.boolean().optional()
});

export const createConversationSchema = z.object({
  inboxId: z.string().trim().min(1),
  visitorName: z.string().trim().max(120).optional(),
  visitorEmail: z.string().trim().email().optional(),
  visitorPhone: z.string().trim().max(30).optional(),
  sourceUrl: z.string().trim().url().optional(),
  body: z.string().trim().min(1).max(2000)
});

export const sendLiveChatMessageSchema = z.object({
  body: z.string().trim().min(1).max(2000),
  senderType: z.enum(["AGENT", "VISITOR", "BOT"]).default("AGENT")
});

export const sendPublicLiveChatMessageSchema = z.object({
  body: z.string().trim().min(1).max(2000),
  token: z.string().trim().min(8)
});

export const publicEscalateConversationSchema = z.object({
  token: z.string().trim().min(8),
  body: z.string().trim().max(2000).optional(),
  articleTitle: z.string().trim().max(160).optional(),
  articleSlug: z.string().trim().max(200).optional(),
  articleCategory: z.string().trim().max(80).optional(),
  articleUrl: z.string().trim().url().optional()
});

export const publicRecommendationSchema = z
  .object({
    inboxId: z.string().trim().min(1).optional(),
    conversationId: z.string().trim().min(1).optional(),
    token: z.string().trim().min(8).optional(),
    body: z.string().trim().max(2000).optional(),
    sourceUrl: z.string().trim().url().optional(),
    articleTitle: z.string().trim().max(160).optional(),
    articleSlug: z.string().trim().max(200).optional(),
    articleCategory: z.string().trim().max(80).optional(),
    articleUrl: z.string().trim().url().optional()
  })
  .superRefine((value, context) => {
    if (value.conversationId) {
      if (!value.token) {
        context.addIssue({
          code: z.ZodIssueCode.custom,
          message: "A public token is required when requesting conversation recommendations.",
          path: ["token"]
        });
      }

      return;
    }

    if (!value.inboxId) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        message: "An inbox is required when requesting a draft recommendation.",
        path: ["inboxId"]
      });
    }
  });

export const updateConversationSchema = z.object({
  status: z.enum(["OPEN", "WAITING", "RESOLVED"]).optional(),
  assignedTo: z.string().trim().min(1).optional(),
  transitionNote: z.string().trim().min(3).max(2000).optional()
});

export const resolveLinkedSupportSchema = z.object({
  note: z.string().trim().min(3).max(2000)
});

export const escalateConversationSchema = z.object({
  inbox: z.string().trim().min(2).max(80).default("Live Chat"),
  priority: z.enum(["LOW", "MEDIUM", "HIGH", "URGENT"]).default("MEDIUM"),
  assignedTo: z.string().trim().min(1).optional()
});

export const shareArticleFromConversationSchema = z.object({
  articleId: z.string().trim().min(1).optional(),
  articleTitle: z.string().trim().min(2).max(160),
  articleSlug: z.string().trim().min(1).max(200),
  mode: z.enum(["HANDOFF", "SUMMARY", "DETAIL"]).default("HANDOFF")
});

export const applyLiveChatBotActionSchema = z.object({
  action: z.enum([
    "REQUEST_ERROR_CONTEXT",
    "REQUEST_BILLING_DETAILS",
    "SEND_GUIDE_AND_CHECK",
    "OFFER_ESCALATION",
    "CONFIRM_TICKET_TRACKING",
    "OFFER_CALLBACK"
  ])
});

export const exportLiveChatQuerySchema = z.object({
  format: z.enum(["json", "csv"]).default("json")
});

export const liveChatOpsQueueQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(50).default(12)
});

export type CreateInboxInput = z.infer<typeof createInboxSchema>;
export type UpdateInboxInput = z.infer<typeof updateInboxSchema>;
export type CreateConversationInput = z.infer<typeof createConversationSchema>;
export type PublicConversationAccessInput = z.infer<typeof publicConversationAccessSchema>;
export type SendLiveChatMessageInput = z.infer<typeof sendLiveChatMessageSchema>;
export type SendPublicLiveChatMessageInput = z.infer<typeof sendPublicLiveChatMessageSchema>;
export type PublicEscalateConversationInput = z.infer<typeof publicEscalateConversationSchema>;
export type PublicRecommendationInput = z.infer<typeof publicRecommendationSchema>;
export type UpdateConversationInput = z.infer<typeof updateConversationSchema>;
export type ResolveLinkedSupportInput = z.infer<typeof resolveLinkedSupportSchema>;
export type EscalateConversationInput = z.infer<typeof escalateConversationSchema>;
export type ShareArticleFromConversationInput = z.infer<typeof shareArticleFromConversationSchema>;
export type ApplyLiveChatBotActionInput = z.infer<typeof applyLiveChatBotActionSchema>;
export type ExportLiveChatQueryInput = z.infer<typeof exportLiveChatQuerySchema>;
export type LiveChatOpsQueueQueryInput = z.infer<typeof liveChatOpsQueueQuerySchema>;
