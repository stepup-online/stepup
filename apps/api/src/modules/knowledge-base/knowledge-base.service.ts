import { Prisma } from "@prisma/client";
import { prisma } from "../../lib/prisma";
import { atmaIngestService } from "../atma/atma-ingest.service";
import { buildDeskRoutingRecommendationFromSupportText, deskService } from "../desk/desk.service";
import type { RequestSession } from "../../types/fastify";
import type {
  CreateArticleInput,
  ExportKnowledgeBaseQueryInput,
  KnowledgeBaseOpsQueueQueryInput,
  RestoreArticleVersionInput,
  UpdateHelpCenterThemeInput,
  UpdateArticleInput
} from "./knowledge-base.schema";

const db = prisma;

function asJsonInput(
  value: unknown
): Prisma.InputJsonValue | Prisma.NullableJsonNullValueInput | undefined {
  if (value === undefined) {
    return undefined;
  }

  if (value === null) {
    return Prisma.JsonNull;
  }

  if (
    typeof value === "string" ||
    typeof value === "number" ||
    typeof value === "boolean" ||
    Array.isArray(value)
  ) {
    return value as Prisma.InputJsonValue;
  }

  if (typeof value === "object") {
    return value as Prisma.InputJsonValue;
  }

  return undefined;
}

async function createArticleVersion(input: {
  articleId: string;
  tenantId: string;
  title: string;
  summary?: string | null;
  body: string;
  category: string;
  tags?: unknown;
  status: string;
  visibility: string;
  createdBy?: string | null;
}) {
  const latestVersion = await db.knowledgeBaseArticleVersion.findFirst({
    where: { articleId: input.articleId },
    orderBy: { versionNo: "desc" },
    select: { versionNo: true }
  });

  return db.knowledgeBaseArticleVersion.create({
    data: {
      articleId: input.articleId,
      tenantId: input.tenantId,
      title: input.title,
      summary: input.summary,
      body: input.body,
      category: input.category,
      tags: asJsonInput(input.tags),
      status: input.status,
      visibility: input.visibility,
      versionNo: (latestVersion?.versionNo ?? 0) + 1,
      createdBy: input.createdBy ?? null
    }
  });
}

async function resolvePublicTenantId(tenantSlug?: string) {
  const normalizedSlug = tenantSlug?.trim().toLowerCase();

  if (!normalizedSlug) {
    throw new Error("Tenant is required.");
  }

  const tenant = await prisma.tenant.findUnique({
    where: { slug: normalizedSlug },
    select: { id: true, slug: true }
  });

  if (!tenant) {
    throw new Error("Tenant not found.");
  }

  return tenant;
}

function countMatches(haystack: string, queryTokens: string[]) {
  const normalized = haystack.toLowerCase();
  return queryTokens.reduce((score, token) => {
    if (!token) {
      return score;
    }

    return score + (normalized.includes(token) ? 1 : 0);
  }, 0);
}

function scoreArticle(article: any, query?: string) {
  if (!query?.trim()) {
    return 0;
  }

  const queryTokens = query
    .toLowerCase()
    .split(/\s+/)
    .map((token) => token.trim())
    .filter((token) => token.length > 1)
    .slice(0, 12);

  if (!queryTokens.length) {
    return 0;
  }

  return (
    countMatches(article.title ?? "", queryTokens) * 5 +
    countMatches(article.summary ?? "", queryTokens) * 4 +
    countMatches(article.category ?? "", queryTokens) * 3 +
    countMatches(Array.isArray(article.tags) ? article.tags.join(" ") : "", queryTokens) * 3 +
    countMatches(article.body ?? "", queryTokens) * 2 +
    (article.status === "PUBLISHED" ? 2 : 0) +
    (article.visibility === "PUBLIC" ? 1 : 0) +
    Math.min(Number(article.helpfulCount ?? 0), 10)
  );
}

function buildRelatedArticleScore(baseArticle: any, candidate: any) {
  let score = 0;

  if (baseArticle.category && candidate.category === baseArticle.category) {
    score += 4;
  }

  const baseTags = Array.isArray(baseArticle.tags) ? baseArticle.tags.map((tag: string) => tag.toLowerCase()) : [];
  const candidateTags = Array.isArray(candidate.tags)
    ? candidate.tags.map((tag: string) => tag.toLowerCase())
    : [];

  score += candidateTags.reduce((count: number, tag: string) => {
    return count + (baseTags.includes(tag) ? 2 : 0);
  }, 0);

  const articleTitle = String(baseArticle.title ?? "");
  const articleSummary = String(baseArticle.summary ?? "");
  const articleQuery = `${articleTitle} ${articleSummary}`.trim();

  score += scoreArticle(candidate, articleQuery);

  return score;
}

function wordCount(value: string | null | undefined) {
  return String(value ?? "")
    .trim()
    .split(/\s+/)
    .filter(Boolean).length;
}

function estimateReadingMinutes(value: string | null | undefined) {
  return Math.max(1, Math.ceil(wordCount(value) / 220));
}

const defaultHelpCenterTheme = {
  brandName: "StepUp Help",
  heroTitle: "Browse public help articles shared from support.",
  heroDescription: "Find answers, review related articles, and escalate to support when self-serve guidance is not enough.",
  primaryColor: "#165DFF",
  accentColor: "#0F172A",
  supportLabel: "Support team",
  chatCtaLabel: "Contact support"
};

export function normalizeHelpCenterTheme(configJson: unknown) {
  const source =
    configJson && typeof configJson === "object" && !Array.isArray(configJson)
      ? ((configJson as Record<string, unknown>).helpCenterTheme as Record<string, unknown> | undefined)
      : undefined;

  return {
    brandName: typeof source?.brandName === "string" && source.brandName.trim() ? source.brandName.trim() : defaultHelpCenterTheme.brandName,
    heroTitle: typeof source?.heroTitle === "string" && source.heroTitle.trim() ? source.heroTitle.trim() : defaultHelpCenterTheme.heroTitle,
    heroDescription:
      typeof source?.heroDescription === "string" && source.heroDescription.trim()
        ? source.heroDescription.trim()
        : defaultHelpCenterTheme.heroDescription,
    primaryColor:
      typeof source?.primaryColor === "string" && source.primaryColor.trim()
        ? source.primaryColor.trim()
        : defaultHelpCenterTheme.primaryColor,
    accentColor:
      typeof source?.accentColor === "string" && source.accentColor.trim()
        ? source.accentColor.trim()
        : defaultHelpCenterTheme.accentColor,
    supportLabel:
      typeof source?.supportLabel === "string" && source.supportLabel.trim()
        ? source.supportLabel.trim()
        : defaultHelpCenterTheme.supportLabel,
    chatCtaLabel:
      typeof source?.chatCtaLabel === "string" && source.chatCtaLabel.trim()
        ? source.chatCtaLabel.trim()
        : defaultHelpCenterTheme.chatCtaLabel
  };
}

export function buildArticleInsights(article: any, relatedArticles: any[] = []) {
  const readiness = getArticleReadiness(article);
  const titleLength = String(article.title ?? "").trim().length;
  const summaryLength = String(article.summary ?? "").trim().length;
  const bodyWords = wordCount(article.body);
  const tagCount = Array.isArray(article.tags) ? article.tags.length : 0;
  const publicReady = article.visibility === "PUBLIC" && readiness.isReady;
  const seoScore = Math.max(
    0,
    Math.min(
      100,
      35 +
        Math.min(titleLength >= 12 && titleLength <= 70 ? 20 : 8, 20) +
        Math.min(summaryLength >= 60 && summaryLength <= 220 ? 20 : summaryLength > 0 ? 12 : 0, 20) +
        Math.min(bodyWords >= 300 ? 20 : bodyWords >= 120 ? 14 : 6, 20) +
        Math.min(tagCount >= 3 ? 15 : tagCount > 0 ? 10 : 0, 15) +
        (publicReady ? 10 : 0)
    )
  );

  return {
    readiness,
    seoScore,
    readingMinutes: estimateReadingMinutes(article.body),
    bodyWords,
    tagCount,
    publicReady,
    articleAngles: {
      titleLength,
      summaryLength
    },
    relatedArticles: relatedArticles.slice(0, 4).map((item: any) => ({
      id: item.id,
      title: item.title,
      slug: item.slug,
      category: item.category,
      visibility: item.visibility,
      status: item.status,
      helpfulCount: item.helpfulCount,
      relatedScore: buildRelatedArticleScore(article, item)
    })),
    supportPrompt: publicReady
      ? `Public article ${article.title} is ready for self-serve sharing.`
      : `Article ${article.title} still needs editorial cleanup before public sharing.`
  };
}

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

function hoursSince(value: string | Date | null | undefined) {
  if (!value) {
    return 0;
  }

  return Math.max(0, (Date.now() - new Date(value).getTime()) / (1000 * 60 * 60));
}

function getArticleReadiness(article: any) {
  const tags = Array.isArray(article.tags) ? article.tags : [];
  const blockers: string[] = [];
  const warnings: string[] = [];

  if (!article.title?.trim() || article.title.trim().length < 8) blockers.push("title_too_short");
  if (!article.body?.trim() || article.body.trim().length < 120) blockers.push("body_too_short");
  if (article.visibility === "PUBLIC" && (!article.summary?.trim() || article.summary.trim().length < 40)) {
    blockers.push("public_summary_missing");
  }
  if (article.visibility === "PUBLIC" && tags.length === 0) warnings.push("tags_missing");
  if (article.status === "PUBLISHED" && article.visibility === "PUBLIC" && article.helpfulCount + article.notHelpfulCount === 0) {
    warnings.push("no_feedback_yet");
  }
  if (article.status === "DRAFT" && hoursSince(article.updatedAt) > 72) {
    warnings.push("stale_draft");
  }
  if (article.status === "PUBLISHED" && hoursSince(article.updatedAt) > 24 * 30) {
    warnings.push("stale_published_content");
  }

  return {
    isReady: blockers.length === 0,
    blockers,
    warnings
  };
}

type KnowledgeBaseOpsQueueItem = {
  articleId: string;
  title: string;
  status: string;
  visibility: string;
  category: string;
  blockerCount: number;
  warningCount: number;
  reasons: string[];
  priority: "critical" | "high" | "medium";
  updatedAt: string | Date;
};

export const knowledgeBaseService = {
  async getHelpCenterTheme(session: RequestSession) {
    const tenant = await db.tenant.findUnique({
      where: { id: session.tenant.id },
      select: { configJson: true, slug: true, name: true }
    });

    return {
      tenantSlug: tenant?.slug ?? session.tenant.slug,
      tenantName: tenant?.name ?? session.tenant.name,
      theme: normalizeHelpCenterTheme(tenant?.configJson)
    };
  },

  async updateHelpCenterTheme(session: RequestSession, input: UpdateHelpCenterThemeInput) {
    const tenant = await db.tenant.findUnique({
      where: { id: session.tenant.id },
      select: { configJson: true }
    });

    const config =
      tenant?.configJson && typeof tenant.configJson === "object" && !Array.isArray(tenant.configJson)
        ? { ...(tenant.configJson as Record<string, unknown>) }
        : {};

    config.helpCenterTheme = input;

    const updated = await db.tenant.update({
      where: { id: session.tenant.id },
      data: {
        configJson: config as Prisma.InputJsonValue
      },
      select: { slug: true, name: true, configJson: true }
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "knowledge.help_center_theme.update",
        entityType: "tenant",
        entityId: session.tenant.id,
        payload: JSON.stringify(input)
      }
    });

    return {
      tenantSlug: updated.slug,
      tenantName: updated.name,
      theme: normalizeHelpCenterTheme(updated.configJson)
    };
  },

  async exportData(session: RequestSession, query: ExportKnowledgeBaseQueryInput) {
    const [articlesResult, versions] = await Promise.all([
      this.listArticles(session),
      db.knowledgeBaseArticleVersion.findMany({
        where: { tenantId: session.tenant.id },
        orderBy: [{ createdAt: "desc" }]
      })
    ]);

    if (query.format === "json") {
      return {
        format: "json",
        generatedAt: new Date().toISOString(),
        data: {
          meta: articlesResult.meta,
          articles: articlesResult.items,
          versions
        }
      };
    }

    const rows = articlesResult.items.map((article: any) => ({
      articleId: article.id,
      title: article.title,
      slug: article.slug,
      category: article.category,
      status: article.status,
      visibility: article.visibility,
      helpfulCount: article.helpfulCount ?? 0,
      notHelpfulCount: article.notHelpfulCount ?? 0,
      publishedAt: article.publishedAt ? new Date(article.publishedAt).toISOString() : "",
      updatedAt: new Date(article.updatedAt).toISOString(),
      tagCount: Array.isArray(article.tags) ? article.tags.length : 0,
      tags: Array.isArray(article.tags) ? article.tags.join(" | ") : "",
      versionCount: versions.filter((version: any) => version.articleId === article.id).length
    }));

    return {
      format: "csv",
      generatedAt: new Date().toISOString(),
      data: toCsv(rows)
    };
  },

  async listArticles(
    session: RequestSession,
    options?: { query?: string; status?: string; visibility?: string }
  ) {
    const items = await db.knowledgeBaseArticle.findMany({
      where: {
        tenantId: session.tenant.id,
        status: options?.status,
        visibility: options?.visibility,
        ...(options?.query
          ? {
              OR: [
                { title: { contains: options.query } },
                { summary: { contains: options.query } },
                { body: { contains: options.query } },
                { category: { contains: options.query } }
              ]
            }
          : {})
      },
      orderBy: [{ updatedAt: "desc" }]
    });

    const rankedItems = [...items].sort((left: any, right: any) => {
      const scoreDifference = scoreArticle(right, options?.query) - scoreArticle(left, options?.query);
      if (scoreDifference !== 0) {
        return scoreDifference;
      }

      return new Date(right.updatedAt).getTime() - new Date(left.updatedAt).getTime();
    });

    return {
      items: rankedItems.map((item: any) => ({
        ...item,
        tenantSlug: session.tenant.slug
      })),
      meta: {
        total: rankedItems.length,
        published: rankedItems.filter((item: any) => item.status === "PUBLISHED").length,
        drafts: rankedItems.filter((item: any) => item.status === "DRAFT").length
      }
    };
  },
  async getOpsQueue(session: RequestSession, input: KnowledgeBaseOpsQueueQueryInput) {
    const articles = await db.knowledgeBaseArticle.findMany({
      where: { tenantId: session.tenant.id },
      orderBy: [{ updatedAt: "desc" }]
    });

    const items = articles
      .map((article: any) => {
        const readiness = getArticleReadiness(article);
        const reasons = [...readiness.blockers, ...readiness.warnings];
        if (!reasons.length) {
          return null;
        }

        const priorityScore =
          readiness.blockers.length * 30 +
          (reasons.includes("stale_published_content") ? 18 : 0) +
          (reasons.includes("stale_draft") ? 12 : 0) +
          (reasons.includes("no_feedback_yet") ? 8 : 0);

        return {
          articleId: article.id,
          title: article.title,
          status: article.status,
          visibility: article.visibility,
          category: article.category,
          blockerCount: readiness.blockers.length,
          warningCount: readiness.warnings.length,
          reasons,
          priority: (priorityScore >= 35 ? "critical" : priorityScore >= 18 ? "high" : "medium") as
            | "critical"
            | "high"
            | "medium",
          updatedAt: article.updatedAt
        };
      })
      .filter((item: KnowledgeBaseOpsQueueItem | null): item is KnowledgeBaseOpsQueueItem => Boolean(item))
      .slice(0, input.limit);

    return {
      totals: {
        items: items.length,
        critical: items.filter((item: KnowledgeBaseOpsQueueItem) => item.priority === "critical").length,
        high: items.filter((item: KnowledgeBaseOpsQueueItem) => item.priority === "high").length,
        blockedArticles: items.filter((item: KnowledgeBaseOpsQueueItem) => item.blockerCount > 0).length,
        staleArticles: items.filter((item: KnowledgeBaseOpsQueueItem) => item.reasons.includes("stale_draft") || item.reasons.includes("stale_published_content")).length
      },
      items
    };
  },

  async createArticle(session: RequestSession, input: CreateArticleInput) {
    const readiness = getArticleReadiness({
      ...input,
      updatedAt: new Date(),
      helpfulCount: 0,
      notHelpfulCount: 0
    });
    if (input.status === "PUBLISHED" && readiness.blockers.length) {
      throw new Error(`Article is not ready for publish: ${readiness.blockers.join(", ")}`);
    }

    const created = await db.knowledgeBaseArticle.create({
      data: {
        tenantId: session.tenant.id,
        title: input.title,
        slug: input.slug,
        summary: input.summary,
        body: input.body,
        category: input.category,
        tags: input.tags,
        status: input.status,
        visibility: input.visibility,
        authoredBy: session.user.id,
        publishedAt: input.status === "PUBLISHED" ? new Date() : null
      }
    });

    await createArticleVersion({
      articleId: created.id,
      tenantId: created.tenantId,
      title: created.title,
      summary: created.summary,
      body: created.body,
      category: created.category,
      tags: created.tags,
      status: created.status,
      visibility: created.visibility,
      createdBy: session.user.id
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "knowledge.article.create",
        entityType: "knowledge_article",
        entityId: created.id
      }
    });

    await atmaIngestService.addCompanyKnowledge(session, {
      sourceModule: "knowledge-base",
      sourceRef: created.id,
      title: created.title,
      content: created.summary ?? created.body.slice(0, 3000),
      tags: ["knowledge-base", created.category.toLowerCase()]
    });

    return created;
  },

  async listPublicArticles(tenantSlug: string | undefined, query?: string, limit = 50, category?: string) {
    const tenant = await resolvePublicTenantId(tenantSlug);
    const tenantRecord = await db.tenant.findUnique({
      where: { id: tenant.id },
      select: { configJson: true, name: true, slug: true }
    });
    const items = await db.knowledgeBaseArticle.findMany({
      where: {
        tenantId: tenant.id,
        status: "PUBLISHED",
        visibility: "PUBLIC",
        category: category?.trim() || undefined,
        ...(query
          ? {
              OR: [
                { title: { contains: query } },
                { summary: { contains: query } },
                { body: { contains: query } },
                { category: { contains: query } }
              ]
            }
          : {})
      },
      orderBy: [{ helpfulCount: "desc" }, { updatedAt: "desc" }],
      take: Math.min(Math.max(limit, 1), 50)
    });

    const rankedItems = [...items].sort((left: any, right: any) => {
      const scoreDifference = scoreArticle(right, query) - scoreArticle(left, query);
      if (scoreDifference !== 0) {
        return scoreDifference;
      }

      return new Date(right.updatedAt).getTime() - new Date(left.updatedAt).getTime();
    });

    return {
      items: rankedItems.map((item: any) => ({
        ...item,
        tenantSlug: tenant.slug
      })),
      meta: {
        total: rankedItems.length
      },
      theme: normalizeHelpCenterTheme(tenantRecord?.configJson),
      tenantName: tenantRecord?.name ?? tenant.slug
    };
  },

  async getPublicArticleBySlug(tenantSlug: string | undefined, slug: string) {
    const tenant = await resolvePublicTenantId(tenantSlug);
    const tenantRecord = await db.tenant.findUnique({
      where: { id: tenant.id },
      select: { configJson: true, name: true, slug: true }
    });
    const article = await db.knowledgeBaseArticle.findFirst({
      where: {
        tenantId: tenant.id,
        slug,
        status: "PUBLISHED",
        visibility: "PUBLIC"
      }
    });

    if (!article) {
      throw new Error("Article not found.");
    }

    const relatedPool = await db.knowledgeBaseArticle.findMany({
      where: {
        tenantId: tenant.id,
        id: { not: article.id },
        status: "PUBLISHED",
        visibility: "PUBLIC"
      },
      orderBy: [{ updatedAt: "desc" }],
      take: 12
    });

    const relatedArticles = [...relatedPool]
      .sort((left: any, right: any) => {
        const scoreDifference = buildRelatedArticleScore(article, right) - buildRelatedArticleScore(article, left);
        if (scoreDifference !== 0) {
          return scoreDifference;
        }

        return new Date(right.updatedAt).getTime() - new Date(left.updatedAt).getTime();
      })
      .slice(0, 4);

    return {
      article: {
        ...article,
        tenantSlug: tenant.slug
      },
      relatedArticles: relatedArticles.map((item: any) => ({
        ...item,
        tenantSlug: tenant.slug
      })),
      theme: normalizeHelpCenterTheme(tenantRecord?.configJson),
      tenantName: tenantRecord?.name ?? tenant.slug
    };
  },

  async submitPublicArticleFeedback(tenantSlug: string | undefined, slug: string, wasHelpful: boolean) {
    const tenant = await resolvePublicTenantId(tenantSlug);
    const article = await db.knowledgeBaseArticle.findFirst({
      where: {
        tenantId: tenant.id,
        slug,
        status: "PUBLISHED",
        visibility: "PUBLIC"
      }
    });

    if (!article) {
      throw new Error("Article not found.");
    }

    const updated = await db.knowledgeBaseArticle.update({
      where: { id: article.id },
      data: wasHelpful
        ? { helpfulCount: { increment: 1 } }
        : { notHelpfulCount: { increment: 1 } }
    });

    return {
      helpfulCount: updated.helpfulCount,
      notHelpfulCount: updated.notHelpfulCount
    };
  },

  async createPublicSupportRequest(
    tenantSlug: string | undefined,
    slug: string,
    input: {
      requesterName?: string;
      requesterEmail: string;
      requesterPhone?: string;
      message: string;
    }
  ) {
    const tenant = await resolvePublicTenantId(tenantSlug);
    const article = await db.knowledgeBaseArticle.findFirst({
      where: {
        tenantId: tenant.id,
        slug,
        status: "PUBLISHED",
        visibility: "PUBLIC"
      }
    });

    if (!article) {
      throw new Error("Article not found.");
    }

    const tenantRecord = await prisma.tenant.findUnique({
      where: { id: article.tenantId },
      select: { id: true, name: true, slug: true }
    });

    if (!tenantRecord) {
      throw new Error("Tenant not found.");
    }

    const routingRecommendation = buildDeskRoutingRecommendationFromSupportText({
      text: [
        article.title,
        article.category,
        article.summary ?? "",
        input.message,
        input.requesterEmail,
        input.requesterPhone ?? ""
      ]
        .filter(Boolean)
        .join(" "),
      sourceLabel: "public-help"
    });

    const created = await deskService.createSystemTicket({
      tenantId: tenantRecord.id,
      tenantName: tenantRecord.name,
      title: `Help article follow-up: ${article.title}`,
      description: [
        `Article: ${article.title}`,
        `Slug: ${article.slug}`,
        input.requesterPhone ? `Phone: ${input.requesterPhone}` : null,
        "",
        input.message
      ]
        .filter(Boolean)
        .join("\n"),
      channel: "WEB",
      priority: routingRecommendation.priority,
      requesterEmail: input.requesterEmail.toLowerCase(),
      requesterName: input.requesterName,
      inbox: routingRecommendation.inbox === "Support" ? "Help Center" : routingRecommendation.inbox,
      sourceLabel: "public-help",
      slaPolicy: routingRecommendation.slaPolicy ?? "24h-first-response",
      kbSuggestions: [article.title, article.slug, article.category],
      automationState: {
        routingReasons: routingRecommendation.reasons,
        origin: {
          type: "PUBLIC_HELP",
          articleId: article.id,
          articleTitle: article.title,
          articleSlug: article.slug,
          articleCategory: article.category
        }
      },
      tags: ["help-center", article.category.toLowerCase(), ...routingRecommendation.tags]
    });

    await prisma.auditLog.create({
      data: {
        tenantId: article.tenantId,
        actorId: null,
        action: "knowledge.article.public_contact",
        entityType: "desk_ticket",
        entityId: created.id,
        payload: JSON.stringify({
          articleId: article.id,
          articleSlug: article.slug,
          requesterEmail: created.requesterEmail
        })
      }
    });

    return {
      ticketId: created.id,
      inbox: created.inbox,
      status: created.status,
      publicToken: created.publicToken,
      statusUrl: tenantRecord.slug ? `/support/ticket/${created.publicToken}` : null
    };
  },

  async updateArticle(session: RequestSession, articleId: string, input: UpdateArticleInput) {
    const existing = await db.knowledgeBaseArticle.findFirst({
      where: { id: articleId, tenantId: session.tenant.id }
    });

    if (!existing) {
      throw new Error("Article not found.");
    }

    const prospectiveArticle = {
      ...existing,
      ...input
    };
    const readiness = getArticleReadiness(prospectiveArticle);
    if (input.status === "PUBLISHED" && readiness.blockers.length) {
      throw new Error(`Article is not ready for publish: ${readiness.blockers.join(", ")}`);
    }

    const updated = await db.knowledgeBaseArticle.update({
      where: { id: existing.id },
      data: {
        ...input,
        publishedAt:
          input.status === "PUBLISHED"
            ? input.publishedAt
              ? new Date(input.publishedAt)
              : existing.publishedAt ?? new Date()
            : input.status === "ARCHIVED"
              ? null
              : existing.publishedAt
      }
    });

    await createArticleVersion({
      articleId: updated.id,
      tenantId: updated.tenantId,
      title: updated.title,
      summary: updated.summary,
      body: updated.body,
      category: updated.category,
      tags: updated.tags,
      status: updated.status,
      visibility: updated.visibility,
      createdBy: session.user.id
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "knowledge.article.update",
        entityType: "knowledge_article",
        entityId: updated.id,
        payload: JSON.stringify(input)
      }
    });

    return updated;
  },

  async getReadiness(session: RequestSession, articleId: string) {
    const article = await db.knowledgeBaseArticle.findFirst({
      where: { id: articleId, tenantId: session.tenant.id }
    });

    if (!article) {
      throw new Error("Article not found.");
    }

    const readiness = getArticleReadiness(article);

    return {
      articleId: article.id,
      title: article.title,
      status: article.status,
      visibility: article.visibility,
      isReady: readiness.isReady,
      blockers: readiness.blockers,
      warnings: readiness.warnings,
      helpfulCount: article.helpfulCount,
      notHelpfulCount: article.notHelpfulCount,
      updatedHoursAgo: Number(hoursSince(article.updatedAt).toFixed(2))
    };
  },

  async getArticleInsights(session: RequestSession, articleId: string) {
    const article = await db.knowledgeBaseArticle.findFirst({
      where: { id: articleId, tenantId: session.tenant.id }
    });

    if (!article) {
      throw new Error("Article not found.");
    }

    const relatedPool = await db.knowledgeBaseArticle.findMany({
      where: {
        tenantId: session.tenant.id,
        id: { not: article.id },
        status: "PUBLISHED",
        visibility: "PUBLIC"
      },
      orderBy: [{ helpfulCount: "desc" }, { updatedAt: "desc" }],
      take: 8
    });

    const relatedArticles = [...relatedPool]
      .sort((left: any, right: any) => buildRelatedArticleScore(article, right) - buildRelatedArticleScore(article, left))
      .slice(0, 4);

    return {
      articleId: article.id,
      title: article.title,
      status: article.status,
      visibility: article.visibility,
      insights: buildArticleInsights(article, relatedArticles)
    };
  },

  async listArticleVersions(session: RequestSession, articleId: string) {
    const article = await db.knowledgeBaseArticle.findFirst({
      where: { id: articleId, tenantId: session.tenant.id }
    });

    if (!article) {
      throw new Error("Article not found.");
    }

    return db.knowledgeBaseArticleVersion.findMany({
      where: { articleId: article.id, tenantId: session.tenant.id },
      orderBy: [{ versionNo: "desc" }, { createdAt: "desc" }]
    });
  },

  async restoreArticleVersion(
    session: RequestSession,
    articleId: string,
    input: RestoreArticleVersionInput
  ) {
    const version = await db.knowledgeBaseArticleVersion.findFirst({
      where: {
        id: input.versionId,
        articleId,
        tenantId: session.tenant.id
      }
    });

    if (!version) {
      throw new Error("Article version not found.");
    }

    const updated = await db.knowledgeBaseArticle.update({
      where: { id: articleId },
      data: {
        title: version.title,
        summary: version.summary,
        body: version.body,
        category: version.category,
        tags: asJsonInput(version.tags),
        status: version.status,
        visibility: version.visibility
      }
    });

    await createArticleVersion({
      articleId: updated.id,
      tenantId: updated.tenantId,
      title: updated.title,
      summary: updated.summary,
      body: updated.body,
      category: updated.category,
      tags: updated.tags,
      status: updated.status,
      visibility: updated.visibility,
      createdBy: session.user.id
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "knowledge.article.restore_version",
        entityType: "knowledge_article",
        entityId: updated.id,
        payload: JSON.stringify({ versionId: version.id, versionNo: version.versionNo })
      }
    });

    return updated;
  }
};
