import { SocialPostType, SpaceMode } from "@prisma/client";
import { z } from "zod";

const imageUrlSchema = z.string().trim().min(1).max(512);

export const createSpaceSchema = z.object({
  name: z.string().trim().min(2).max(120),
  slug: z.string().trim().min(2).max(80).regex(/^[a-z0-9-]+$/),
  description: z.string().trim().max(500).optional(),
  icon: imageUrlSchema.optional(),
  coverImage: imageUrlSchema.optional(),
  mode: z.nativeEnum(SpaceMode).default(SpaceMode.INTERNAL),
  isPublic: z.boolean().default(false),
  requireApproval: z.boolean().default(false)
});

export const createPostSchema = z.object({
  spaceId: z.string().trim().min(1),
  type: z.nativeEnum(SocialPostType).default(SocialPostType.TEXT),
  content: z.string().trim().min(1).max(5000),
  mediaUrls: z.array(imageUrlSchema).max(10).default([]),
  linkMeta: z
    .object({
      url: imageUrlSchema,
      title: z.string().trim().min(1).max(160),
      description: z.string().trim().max(320).optional(),
      image: imageUrlSchema.optional()
    })
    .optional(),
  pollOptions: z
    .array(
      z.object({
        id: z.string().trim().min(1).max(40),
        text: z.string().trim().min(1).max(120),
        votes: z.number().int().min(0).default(0)
      })
    )
    .max(8)
    .optional(),
  visibility: z.string().trim().min(1).max(40).default("ALL"),
  isPinned: z.boolean().default(false),
  isAnnouncement: z.boolean().default(false),
  requiresAck: z.boolean().default(false),
  tags: z.array(z.string().trim().min(1).max(40)).max(12).default([])
});

export const createCommentSchema = z.object({
  content: z.string().trim().min(1).max(1500),
  parentId: z.string().trim().min(1).optional()
});

export const reactToPostSchema = z.object({
  emoji: z.string().trim().min(1).max(16)
});

export const voteOnPollSchema = z.object({
  optionId: z.string().trim().min(1).max(40)
});

export const createKudosSchema = z.object({
  toUserId: z.string().trim().min(1),
  message: z.string().trim().min(3).max(300),
  badge: z.string().trim().max(40).optional(),
  isPublic: z.boolean().default(true)
});

export const reportPostSchema = z.object({
  reason: z.string().trim().min(2).max(80),
  details: z.string().trim().max(500).optional()
});

export const moderatePostSchema = z.object({
  isPinned: z.boolean().optional(),
  remove: z.boolean().optional()
});

export const banMemberSchema = z.object({
  userId: z.string().trim().min(1),
  reason: z.string().trim().max(300).optional()
});

export const requestMembershipSchema = z.object({
  note: z.string().trim().max(300).optional()
});

export const reviewMembershipSchema = z.object({
  status: z.enum(["ACTIVE", "REJECTED"]),
  note: z.string().trim().max(300).optional()
});

export const updateMembershipRoleSchema = z.object({
  role: z.enum(["MEMBER", "SUPPORTER", "MODERATOR"]).default("MEMBER")
});

export const leaveMembershipSchema = z.object({
  note: z.string().trim().max(300).optional()
});

export const shareEventToSpaceSchema = z.object({
  eventId: z.string().trim().min(1),
  pin: z.boolean().default(false)
});

export const reviewReportSchema = z.object({
  status: z.enum(["OPEN", "RESOLVED", "DISMISSED"]),
  resolution: z.string().trim().max(500).optional(),
  removePost: z.boolean().default(false)
});

export const exportSpaceQuerySchema = z.object({
  spaceId: z.string().trim().min(1).optional(),
  format: z.enum(["json", "csv"]).default("json")
});

export const spaceOpsQuerySchema = z.object({
  spaceId: z.string().trim().min(1).optional()
});

export const spaceAnalyticsQuerySchema = z.object({
  spaceId: z.string().trim().min(1).optional(),
  days: z.coerce.number().int().min(1).max(365).default(30)
});

export const spaceMonetizationQuerySchema = z.object({
  spaceId: z.string().trim().min(1).optional()
});

export type CreateSpaceInput = z.infer<typeof createSpaceSchema>;
export type CreatePostInput = z.infer<typeof createPostSchema>;
export type CreateCommentInput = z.infer<typeof createCommentSchema>;
export type ReactToPostInput = z.infer<typeof reactToPostSchema>;
export type VoteOnPollInput = z.infer<typeof voteOnPollSchema>;
export type CreateKudosInput = z.infer<typeof createKudosSchema>;
export type ReportPostInput = z.infer<typeof reportPostSchema>;
export type ModeratePostInput = z.infer<typeof moderatePostSchema>;
export type BanMemberInput = z.infer<typeof banMemberSchema>;
export type RequestMembershipInput = z.infer<typeof requestMembershipSchema>;
export type ReviewMembershipInput = z.infer<typeof reviewMembershipSchema>;
export type UpdateMembershipRoleInput = z.infer<typeof updateMembershipRoleSchema>;
export type LeaveMembershipInput = z.infer<typeof leaveMembershipSchema>;
export type ShareEventToSpaceInput = z.infer<typeof shareEventToSpaceSchema>;
export type ReviewReportInput = z.infer<typeof reviewReportSchema>;
export type ExportSpaceQueryInput = z.infer<typeof exportSpaceQuerySchema>;
export type SpaceOpsQueryInput = z.infer<typeof spaceOpsQuerySchema>;
export type SpaceAnalyticsQueryInput = z.infer<typeof spaceAnalyticsQuerySchema>;
export type SpaceMonetizationQueryInput = z.infer<typeof spaceMonetizationQuerySchema>;
