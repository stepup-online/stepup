import { prisma } from "../../lib/prisma";
import type { RequestSession } from "../../types/fastify";
import type {
  CreateSocialMediaAccountInput,
  CreateSocialMediaPostInput,
  ExportSocialMediaQueryInput,
  SocialMediaOpsQueueQueryInput,
  UpdateSocialMediaPostInput,
  UpdateSocialMediaPostStatusInput
} from "./social-media.schema";

const db = prisma as any;

function stringifyExportValue(value: unknown) {
  if (value === null || value === undefined) return "";
  if (typeof value === "string") return value;
  if (typeof value === "number" || typeof value === "boolean") return String(value);
  return JSON.stringify(value);
}

function toCsv(rows: Array<Record<string, unknown>>) {
  if (!rows.length) return "";
  const headers = Array.from(
    rows.reduce((set, row) => {
      Object.keys(row).forEach((key) => set.add(key));
      return set;
    }, new Set<string>())
  );
  const escape = (value: unknown) => `"${stringifyExportValue(value).replace(/"/g, "\"\"")}"`;
  return [headers.join(","), ...rows.map((row) => headers.map((header) => escape(row[header])).join(","))].join("\n");
}

function hoursUntil(value: string | Date | null | undefined) {
  if (!value) return 0;
  return (new Date(value).getTime() - Date.now()) / (1000 * 60 * 60);
}

type PlatformCheck = (post: any, mediaUrls: string[], blockers: string[], warnings: string[]) => void;

const platformReadinessChecks: Record<string, PlatformCheck> = {
  INSTAGRAM: (post, mediaUrls, blockers, warnings) => {
    if (mediaUrls.length === 0) warnings.push("media_missing");
  },
  YOUTUBE: (post, mediaUrls, blockers, warnings) => {
    if (mediaUrls.length === 0) warnings.push("media_missing");
  }
};

function getPostReadiness(post: any, account: any) {
  const mediaUrls = Array.isArray(post.mediaUrls) ? post.mediaUrls : [];
  const blockers: string[] = [];
  const warnings: string[] = [];

  if (!account || account.status !== "CONNECTED") blockers.push("account_not_connected");
  if (!post.caption?.trim()) blockers.push("caption_missing");
  if (post.status === "SCHEDULED" && !post.scheduledAt) blockers.push("schedule_missing");
  if (post.scheduledAt && hoursUntil(post.scheduledAt) < 0 && post.status === "SCHEDULED") warnings.push("schedule_past_due");

  const platform = account?.platform ?? "";
  if (platformReadinessChecks[platform]) {
    platformReadinessChecks[platform](post, mediaUrls, blockers, warnings);
  }

  if (post.status === "PUBLISHED" && !post.publishedAt) warnings.push("publish_timestamp_missing");

  return { isReady: blockers.length === 0, blockers, warnings };
}

type SocialMediaOpsQueueItem = {
  postId: string;
  title: string;
  platform: string;
  handle: string;
  status: string;
  scheduledAt: string | Date | null;
  blockerCount: number;
  warningCount: number;
  reasons: string[];
  priority: "critical" | "high" | "medium";
};

export const socialMediaService = {
  async exportData(session: RequestSession, query: ExportSocialMediaQueryInput) {
    const [summary, accounts, posts] = await Promise.all([
      this.getSummary(session),
      this.listAccounts(session),
      this.listPosts(session)
    ]);

    if (query.format === "json") {
      return {
        format: "json",
        generatedAt: new Date().toISOString(),
        data: {
          summary,
          accounts,
          posts
        }
      };
    }

    const rows = posts.map((post: any) => ({
      postId: post.id,
      title: post.title,
      status: post.status,
      platform: post.account?.platform ?? "",
      accountHandle: post.account?.handle ?? "",
      accountName: post.account?.accountName ?? "",
      scheduledAt: post.scheduledAt ? new Date(post.scheduledAt).toISOString() : "",
      publishedAt: post.publishedAt ? new Date(post.publishedAt).toISOString() : "",
      likes: post.engagementJson?.likes ?? 0,
      comments: post.engagementJson?.comments ?? 0,
      shares: post.engagementJson?.shares ?? 0,
      mediaCount: Array.isArray(post.mediaUrls) ? post.mediaUrls.length : 0
    }));

    return {
      format: "csv",
      generatedAt: new Date().toISOString(),
      data: toCsv(rows)
    };
  },

  async listAccounts(session: RequestSession) {
    return db.socialMediaAccount.findMany({
      where: { tenantId: session.tenant.id },
      orderBy: { updatedAt: "desc" }
    });
  },

  async listPosts(session: RequestSession) {
    return db.socialMediaPost.findMany({
      where: { tenantId: session.tenant.id },
      include: { account: true },
      orderBy: { updatedAt: "desc" }
    });
  },

  async getSummary(session: RequestSession) {
    const [accounts, posts] = await Promise.all([
      db.socialMediaAccount.findMany({ where: { tenantId: session.tenant.id } }),
      db.socialMediaPost.findMany({ where: { tenantId: session.tenant.id } })
    ]);

    return {
      totalAccounts: accounts.length,
      connectedAccounts: accounts.filter((item: any) => item.status === "CONNECTED").length,
      totalFollowers: accounts.reduce((sum: number, item: any) => sum + item.followerCount, 0),
      totalPosts: posts.length,
      scheduledPosts: posts.filter((item: any) => item.status === "SCHEDULED").length,
      publishedPosts: posts.filter((item: any) => item.status === "PUBLISHED").length
    };
  },

  async getOpsQueue(session: RequestSession, query: SocialMediaOpsQueueQueryInput) {
    const posts = await db.socialMediaPost.findMany({
      where: { tenantId: session.tenant.id },
      include: { account: true },
      orderBy: { updatedAt: "desc" }
    });

    const items = posts
      .map((post: any) => {
        const readiness = getPostReadiness(post, post.account);
        const reasons = [...readiness.blockers, ...readiness.warnings];
        const engagement = (post.engagementJson as Record<string, number> | null) ?? {};
        if (post.status === "PUBLISHED" && (engagement.likes ?? 0) === 0 && (engagement.comments ?? 0) === 0 && (engagement.shares ?? 0) === 0) {
          reasons.push("no_engagement_yet");
        }
        if (!reasons.length) return null;

        const priorityScore =
          readiness.blockers.length * 30 +
          (reasons.includes("schedule_past_due") ? 18 : 0) +
          (reasons.includes("media_missing") ? 10 : 0) +
          (reasons.includes("no_engagement_yet") ? 8 : 0);

        return {
          postId: post.id,
          title: post.title,
          platform: post.account?.platform ?? "UNKNOWN",
          handle: post.account?.handle ?? "unknown",
          status: post.status,
          scheduledAt: post.scheduledAt,
          blockerCount: readiness.blockers.length,
          warningCount: reasons.length - readiness.blockers.length,
          reasons,
          priority: priorityScore >= 35 ? "critical" : priorityScore >= 18 ? "high" : "medium"
        };
      })
      .filter((item: SocialMediaOpsQueueItem | null): item is SocialMediaOpsQueueItem => Boolean(item))
      .slice(0, query.limit);

    return {
      totals: {
        items: items.length,
        critical: items.filter((item: SocialMediaOpsQueueItem) => item.priority === "critical").length,
        high: items.filter((item: SocialMediaOpsQueueItem) => item.priority === "high").length,
        blockedPosts: items.filter((item: SocialMediaOpsQueueItem) => item.blockerCount > 0).length,
        overduePosts: items.filter((item: SocialMediaOpsQueueItem) => item.reasons.includes("schedule_past_due")).length
      },
      items
    };
  },

  async createAccount(session: RequestSession, input: CreateSocialMediaAccountInput) {
    const created = await db.socialMediaAccount.create({
      data: {
        tenantId: session.tenant.id,
        platform: input.platform,
        accountName: input.accountName,
        handle: input.handle,
        status: input.status,
        followerCount: input.followerCount,
        connectedBy: session.user.id
      }
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "social_media.account.create",
        entityType: "social_media_account",
        entityId: created.id,
        payload: JSON.stringify({ platform: created.platform, handle: created.handle })
      }
    });

    return created;
  },

  async createPost(session: RequestSession, input: CreateSocialMediaPostInput) {
    const account = await db.socialMediaAccount.findFirst({
      where: { id: input.accountId, tenantId: session.tenant.id }
    });

    if (!account) {
      throw new Error("Social media account not found.");
    }
    if (input.status === "SCHEDULED" && !input.scheduledAt) {
      throw new Error("Set a schedule before creating a scheduled post.");
    }

    const created = await db.socialMediaPost.create({
      data: {
        tenantId: session.tenant.id,
        accountId: account.id,
        title: input.title,
        caption: input.caption,
        status: input.status,
        scheduledAt: input.scheduledAt ? new Date(input.scheduledAt) : null,
        mediaUrls: input.mediaUrls ?? [],
        engagementJson: { likes: 0, comments: 0, shares: 0 },
        createdBy: session.user.id
      }
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "social_media.post.create",
        entityType: "social_media_post",
        entityId: created.id,
        payload: JSON.stringify({ accountId: account.id, status: created.status })
      }
    });

    return created;
  },

  async updatePost(session: RequestSession, postId: string, input: UpdateSocialMediaPostInput) {
    const post = await db.socialMediaPost.findFirst({
      where: { id: postId, tenantId: session.tenant.id }
    });

    if (!post) {
      throw new Error("Social media post not found.");
    }
    const account = await db.socialMediaAccount.findFirst({
      where: { id: post.accountId, tenantId: session.tenant.id }
    });
    const nextPost = {
      ...post,
      ...input,
      scheduledAt: input.scheduledAt === undefined ? post.scheduledAt : input.scheduledAt ? new Date(input.scheduledAt) : null,
      mediaUrls: input.mediaUrls === undefined ? post.mediaUrls : input.mediaUrls
    };
    const readiness = getPostReadiness(nextPost, account);
    if (input.status && ["SCHEDULED", "PUBLISHED"].includes(input.status) && readiness.blockers.length) {
      throw new Error(`Post is not ready for ${input.status.toLowerCase()}: ${readiness.blockers.join(", ")}`);
    }

    const data: Record<string, unknown> = {};
    if (input.title !== undefined) data.title = input.title;
    if (input.caption !== undefined) data.caption = input.caption;
    if (input.status !== undefined) data.status = input.status;
    if (input.scheduledAt !== undefined) data.scheduledAt = input.scheduledAt ? new Date(input.scheduledAt) : null;
    if (input.mediaUrls !== undefined) data.mediaUrls = input.mediaUrls;

    const updated = await db.socialMediaPost.update({
      where: { id: post.id },
      data
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "social_media.post.update",
        entityType: "social_media_post",
        entityId: updated.id,
        payload: JSON.stringify({ updatedFields: Object.keys(data) })
      }
    });

    return updated;
  },

  async updatePostStatus(session: RequestSession, postId: string, input: UpdateSocialMediaPostStatusInput) {
    const post = await db.socialMediaPost.findFirst({
      where: { id: postId, tenantId: session.tenant.id }
    });

    if (!post) {
      throw new Error("Social media post not found.");
    }
    const account = await db.socialMediaAccount.findFirst({
      where: { id: post.accountId, tenantId: session.tenant.id }
    });
    const readiness = getPostReadiness(post, account);
    if ((input.status === "SCHEDULED" || input.status === "PUBLISHED") && readiness.blockers.length) {
      throw new Error(`Post is not ready for ${input.status.toLowerCase()}: ${readiness.blockers.join(", ")}`);
    }

    const engagement = (post.engagementJson as Record<string, number> | null) ?? {};
    const updated = await db.socialMediaPost.update({
      where: { id: post.id },
      data: {
        status: input.status,
        publishedAt: input.status === "PUBLISHED" ? post.publishedAt ?? new Date() : post.publishedAt,
        engagementJson: {
          likes: input.likes ?? engagement.likes ?? 0,
          comments: input.comments ?? engagement.comments ?? 0,
          shares: input.shares ?? engagement.shares ?? 0
        }
      }
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "social_media.post.status",
        entityType: "social_media_post",
        entityId: updated.id,
        payload: JSON.stringify({ status: updated.status, engagementJson: updated.engagementJson })
      }
    });

    return updated;
  },

  async getReadiness(session: RequestSession, postId: string) {
    const post = await db.socialMediaPost.findFirst({
      where: { id: postId, tenantId: session.tenant.id },
      include: { account: true }
    });

    if (!post) {
      throw new Error("Social media post not found.");
    }

    const readiness = getPostReadiness(post, post.account);

    return {
      postId: post.id,
      title: post.title,
      status: post.status,
      isReady: readiness.isReady,
      blockers: readiness.blockers,
      warnings: readiness.warnings,
      platform: post.account?.platform ?? "UNKNOWN",
      handle: post.account?.handle ?? "unknown",
      scheduledInHours: post.scheduledAt ? Number(hoursUntil(post.scheduledAt).toFixed(2)) : null
    };
  }
};
