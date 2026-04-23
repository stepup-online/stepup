import { z } from "zod";

export const uploadChatPublicKeySchema = z.object({
  publicKey: z.string().trim().min(1).max(5000)
});

export const createCommunitySchema = z.object({
  name: z.string().trim().min(2).max(120),
  slug: z.string().trim().min(2).max(120),
  description: z.string().trim().max(600).optional(),
  mode: z.enum(["INTERNAL", "COMMUNITY"]).default("COMMUNITY"),
  isPublic: z.boolean().default(false),
  requireApproval: z.boolean().default(false)
});

export const createChatRoomSchema = z.object({
  name: z.string().trim().min(2).max(120).optional(),
  type: z.string().trim().min(2).max(40).default("GROUP"),
  chatMode: z.string().trim().min(2).max(40).default("TEAM"),
  description: z.string().trim().max(300).optional(),
  members: z.array(z.string().trim().min(1)).default([]),
  backupEnabled: z.boolean().default(false),
  backupProvider: z.string().trim().min(2).max(80).optional(),
  backupTarget: z.string().trim().max(200).optional(),
  encryptionMode: z.string().trim().min(2).max(40).default("E2E_READY"),
  communitySpaceId: z.string().trim().min(1).optional()
});

export const createChatMessageSchema = z.object({
  roomId: z.string().trim().min(1),
  type: z.string().trim().min(2).max(40).default("TEXT"),
  content: z.string().trim().min(1).max(4000)
});

export const markChatMessageReadSchema = z.object({
  messageId: z.string().trim().min(1)
});

export const reactToChatMessageSchema = z.object({
  messageId: z.string().trim().min(1),
  emoji: z.string().trim().min(1).max(8)
});

export const updateChatRoomSchema = z.object({
  name: z.string().trim().min(2).max(120).optional(),
  description: z.string().trim().max(300).optional(),
  backupEnabled: z.boolean().optional(),
  backupProvider: z.string().trim().min(2).max(80).optional(),
  backupTarget: z.string().trim().max(200).optional(),
  encryptionMode: z.string().trim().min(2).max(40).optional(),
  members: z.array(z.string().trim().min(1)).optional()
});

export const listChatRoomsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(25)
});

export const listChatMessagesQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(50)
});

export const chatOpsQueueQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(50).default(12)
});

export const exportChatRoomQuerySchema = z.object({
  format: z.enum(["json", "txt"]).default("json")
});

export const exportChatSuiteQuerySchema = z.object({
  format: z.enum(["json", "csv"]).default("json")
});

export const replyToChatMessageSchema = z.object({
  roomId: z.string().trim().min(1),
  parentMessageId: z.string().trim().min(1),
  content: z.string().trim().min(1).max(4000)
});

export const searchChatMessagesQuerySchema = z.object({
  q: z.string().trim().min(1).max(120),
  roomId: z.string().trim().min(1).optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(25)
});

export const moderateChatMemberSchema = z.object({
  roomId: z.string().trim().min(1),
  userId: z.string().trim().min(1),
  action: z.enum(["ban", "unban", "mute", "unmute"])
});

export const reportChatMessageSchema = z.object({
  messageId: z.string().trim().min(1),
  reason: z.string().trim().min(2).max(400)
});

export type CreateChatRoomInput = z.infer<typeof createChatRoomSchema>;
export type CreateChatMessageInput = z.infer<typeof createChatMessageSchema>;
export type UpdateChatRoomInput = z.infer<typeof updateChatRoomSchema>;
export type MarkChatMessageReadInput = z.infer<typeof markChatMessageReadSchema>;
export type ReactToChatMessageInput = z.infer<typeof reactToChatMessageSchema>;
export type ListChatRoomsQueryInput = z.infer<typeof listChatRoomsQuerySchema>;
export type ListChatMessagesQueryInput = z.infer<typeof listChatMessagesQuerySchema>;
export type ChatOpsQueueQueryInput = z.infer<typeof chatOpsQueueQuerySchema>;
export type ExportChatRoomQueryInput = z.infer<typeof exportChatRoomQuerySchema>;
export type ExportChatSuiteQueryInput = z.infer<typeof exportChatSuiteQuerySchema>;
export type UploadChatPublicKeyInput = z.infer<typeof uploadChatPublicKeySchema>;
export type CreateCommunityInput = z.infer<typeof createCommunitySchema>;
export type ReplyToChatMessageInput = z.infer<typeof replyToChatMessageSchema>;
export type SearchChatMessagesQueryInput = z.infer<typeof searchChatMessagesQuerySchema>;
export type ModerateChatMemberInput = z.infer<typeof moderateChatMemberSchema>;
export type ReportChatMessageInput = z.infer<typeof reportChatMessageSchema>;
