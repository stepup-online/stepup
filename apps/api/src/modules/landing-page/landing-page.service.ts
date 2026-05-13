import { prisma } from "../../lib/prisma";
import type { RequestSession } from "../../types/fastify";
import type {
  CreateLandingPageBlockInput,
  CreateLandingPageInput,
  ExportLandingPagesQuery,
  ListLandingPagesQuery,
  UpdateLandingPageInput,
} from "./landing-page.schema";

const db = prisma as any;

function buildPublicPath(tenantSlug: string, slug: string) {
  return `/landing/${slug}?tenant=${encodeURIComponent(tenantSlug)}`;
}

function buildSeoPreview(page: any) {
  const seoTitle =
    typeof page.seoMeta?.title === "string" && page.seoMeta.title.trim()
      ? String(page.seoMeta.title).trim()
      : page.headline;
  const seoDescription =
    typeof page.seoMeta?.description === "string" &&
    page.seoMeta.description.trim()
      ? String(page.seoMeta.description).trim()
      : (page.subheadline ?? page.goal ?? null);

  return {
    title: seoTitle,
    description: seoDescription,
    titleLength: seoTitle.length,
    descriptionLength: seoDescription?.length ?? 0,
  };
}

function buildReadiness(page: any) {
  const blocks = Array.isArray(page.blocks) ? page.blocks : [];
  const seo = buildSeoPreview(page);
  const blockKeys = blocks.map((block: any) =>
    String(block.blockKey).toLowerCase(),
  );
  const readinessItems = [
    {
      key: "headline",
      label: "Clear headline",
      complete: Boolean(page.headline?.trim()),
      detail: page.headline?.trim()
        ? page.headline
        : "Add a headline that communicates the offer.",
    },
    {
      key: "subheadline",
      label: "Supporting subheadline",
      complete: Boolean(page.subheadline?.trim()),
      detail: page.subheadline?.trim()
        ? page.subheadline
        : "Add a short supporting explanation.",
    },
    {
      key: "cta",
      label: "Primary CTA",
      complete: Boolean(page.ctaLabel?.trim() && page.ctaUrl?.trim()),
      detail:
        page.ctaLabel?.trim() && page.ctaUrl?.trim()
          ? `${page.ctaLabel} -> ${page.ctaUrl}`
          : "Add a CTA label and destination.",
    },
    {
      key: "seo",
      label: "SEO metadata",
      complete: Boolean(seo.title && seo.description),
      detail: seo.description
        ? `${seo.title} | ${seo.description}`
        : "Add SEO title and description.",
    },
    {
      key: "social-proof",
      label: "Proof or credibility block",
      complete: blockKeys.some((key: string) =>
        [
          "proof",
          "testimonial",
          "testimonials",
          "logos",
          "stats",
          "results",
        ].includes(key),
      ),
      detail: blockKeys.length
        ? `Blocks: ${blockKeys.join(", ")}`
        : "Add a proof, stats, or testimonial block.",
    },
    {
      key: "depth",
      label: "Page depth",
      complete: blocks.length >= 3,
      detail: `${blocks.length} configured blocks`,
    },
  ];

  const completed = readinessItems.filter((item) => item.complete).length;

  return {
    score: completed,
    maxScore: readinessItems.length,
    missing: readinessItems
      .filter((item) => !item.complete)
      .map((item) => item.label),
    items: readinessItems,
  };
}

function buildConversionDetail(page: any) {
  const blocks = Array.isArray(page.blocks) ? page.blocks : [];
  const blockKeys = blocks.map((block: any) =>
    String(block.blockKey).toLowerCase(),
  );
  const strengths: string[] = [];
  const recommendations: string[] = [];

  if (page.ctaLabel?.trim() && page.ctaUrl?.trim()) {
    strengths.push("Primary CTA is configured.");
  } else {
    recommendations.push(
      "Set a CTA label and URL so the page has one clear next step.",
    );
  }

  if (blockKeys.includes("hero")) {
    strengths.push("Hero block is present.");
  } else {
    recommendations.push("Add a hero block to lead with the offer and CTA.");
  }

  if (
    blockKeys.some((key: string) =>
      [
        "proof",
        "testimonial",
        "testimonials",
        "logos",
        "stats",
        "results",
      ].includes(key),
    )
  ) {
    strengths.push("Proof content is present.");
  } else {
    recommendations.push(
      "Add proof, logos, or stats to reduce visitor hesitation.",
    );
  }

  if (blockKeys.some((key: string) => ["faq", "questions"].includes(key))) {
    strengths.push("FAQ coverage is present.");
  } else {
    recommendations.push(
      "Add an FAQ block to handle objections before publish.",
    );
  }

  if (blocks.length < 3) {
    recommendations.push(
      "Add more structured blocks so the page tells a fuller story.",
    );
  }

  const recommendedNextBlock = !blockKeys.includes("hero")
    ? "hero"
    : !blockKeys.some((key: string) =>
          [
            "proof",
            "testimonial",
            "testimonials",
            "logos",
            "stats",
            "results",
          ].includes(key),
        )
      ? "proof"
      : !blockKeys.some((key: string) => ["faq", "questions"].includes(key))
        ? "faq"
        : "cta";

  return {
    blockCount: blocks.length,
    strengths,
    recommendations,
    recommendedNextBlock,
  };
}

function buildPreviewPayload(
  page: any,
  tenant: { id: string; slug: string; name: string },
) {
  const publicPath = buildPublicPath(tenant.slug, page.slug);
  const readiness = buildReadiness(page);
  const conversion = buildConversionDetail(page);
  const seo = buildSeoPreview(page);

  return {
    tenant,
    landingPage: page,
    preview: {
      status: page.status,
      isPubliclyViewable:
        page.status === "PREVIEW" || page.status === "PUBLISHED",
      previewPath: publicPath,
      publishedPath: page.status === "PUBLISHED" ? publicPath : null,
      publishedAt: page.publishedAt,
      seo,
    },
    readiness,
    conversion,
  };
}

function stringifyExportValue(value: unknown) {
  if (value === null || value === undefined) return "";
  if (typeof value === "string") return value;
  if (typeof value === "number" || typeof value === "boolean")
    return String(value);
  return JSON.stringify(value);
}

function toCsv(rows: Array<Record<string, unknown>>) {
  if (!rows.length) return "";
  const headers = Array.from(
    rows.reduce((set, row) => {
      Object.keys(row).forEach((key) => set.add(key));
      return set;
    }, new Set<string>()),
  );
  const escape = (value: unknown) =>
    `"${stringifyExportValue(value).replace(/"/g, '""')}"`;
  return [
    headers.join(","),
    ...rows.map((row) =>
      headers.map((header) => escape(row[header])).join(","),
    ),
  ].join("\n");
}

export const landingPageService = {
  async exportData(session: RequestSession, query: ExportLandingPagesQuery) {
    const [summary, pages, tenant] = await Promise.all([
      this.getSummary(session),
      this.listLandingPages(session),
      this.getTenantMeta(session.tenant.id),
    ]);

    if (query.format === "json") {
      return {
        format: "json",
        generatedAt: new Date().toISOString(),
        data: {
          summary,
          pages: pages.map((page: any) => ({
            ...page,
            preview: buildPreviewPayload(page, tenant),
          })),
        },
      };
    }

    const rows = pages.map((page: any) => {
      const readiness = buildReadiness(page);
      const seo = buildSeoPreview(page);

      return {
        pageId: page.id,
        name: page.name,
        slug: page.slug,
        status: page.status,
        goal: page.goal ?? "",
        audience: page.audience ?? "",
        headline: page.headline,
        ctaLabel: page.ctaLabel ?? "",
        ctaUrl: page.ctaUrl ?? "",
        blockCount: Array.isArray(page.blocks) ? page.blocks.length : 0,
        readinessScore: `${readiness.score}/${readiness.maxScore}`,
        missing: readiness.missing.join(" | "),
        seoTitleLength: seo.titleLength,
        seoDescriptionLength: seo.descriptionLength,
        publishedAt: page.publishedAt
          ? new Date(page.publishedAt).toISOString()
          : "",
      };
    });

    return {
      format: "csv",
      generatedAt: new Date().toISOString(),
      data: toCsv(rows),
    };
  },

  async getTenantMeta(tenantId: string) {
    const tenant = await prisma.tenant.findUnique({
      where: { id: tenantId },
      select: {
        id: true,
        slug: true,
        name: true,
      },
    });

    if (!tenant) {
      throw new Error("Tenant not found.");
    }

    return tenant;
  },

  async getSummary(session: RequestSession) {
    const [totalPages, draftPages, previewPages, publishedPages, pagesData] =
      await Promise.all([
        db.landingPage.count({ where: { tenantId: session.tenant.id } }),
        db.landingPage.count({
          where: { tenantId: session.tenant.id, status: "DRAFT" },
        }),
        db.landingPage.count({
          where: { tenantId: session.tenant.id, status: "PREVIEW" },
        }),
        db.landingPage.count({
          where: { tenantId: session.tenant.id, status: "PUBLISHED" },
        }),
        db.landingPage.findMany({
          where: { tenantId: session.tenant.id },
          select: { _count: { select: { blocks: true } } },
        }),
      ]);

    return {
      totalPages,
      draftPages,
      previewPages,
      publishedPages,
      totalBlocks: pagesData.reduce(
        (sum: number, page: any) => sum + page._count.blocks,
        0,
      ),
    };
  },

  async listLandingPages(
    session: RequestSession,
    filters?: ListLandingPagesQuery,
  ) {
    const q = filters?.q?.trim();
    const where: Record<string, unknown> = {
      tenantId: session.tenant.id,
    };

    if (filters?.status) {
      where.status = filters.status;
    }

    if (q) {
      where.OR = [
        { name: { contains: q, mode: "insensitive" } },
        { slug: { contains: q, mode: "insensitive" } },
        { headline: { contains: q, mode: "insensitive" } },
        { goal: { contains: q, mode: "insensitive" } },
        { audience: { contains: q, mode: "insensitive" } },
        { subheadline: { contains: q, mode: "insensitive" } },
        { ctaLabel: { contains: q, mode: "insensitive" } },
      ];
    }

    return db.landingPage.findMany({
      where,
      include: {
        blocks: {
          orderBy: { sortOrder: "asc" },
        },
      },
      orderBy: { updatedAt: "desc" },
    });
  },

  async getLandingPage(session: RequestSession, landingPageId: string) {
    const landingPage = await db.landingPage.findFirst({
      where: {
        id: landingPageId,
        tenantId: session.tenant.id,
      },
      include: {
        blocks: {
          orderBy: { sortOrder: "asc" },
        },
      },
    });

    if (!landingPage) {
      throw new Error("Landing page not found.");
    }

    return landingPage;
  },

  async getPreview(session: RequestSession, landingPageId: string) {
    const [tenant, landingPage] = await Promise.all([
      this.getTenantMeta(session.tenant.id),
      this.getLandingPage(session, landingPageId),
    ]);

    return buildPreviewPayload(landingPage, tenant);
  },

  async getPublicLandingPage(tenantSlug: string, slug: string) {
    const tenant = await prisma.tenant.findFirst({
      where: { slug: tenantSlug },
      select: {
        id: true,
        slug: true,
        name: true,
      },
    });

    if (!tenant) {
      throw new Error("Tenant not found.");
    }

    const landingPage = await db.landingPage.findFirst({
      where: {
        tenantId: tenant.id,
        slug,
        status: {
          in: ["PREVIEW", "PUBLISHED"],
        },
      },
      include: {
        blocks: {
          orderBy: { sortOrder: "asc" },
        },
      },
    });

    if (!landingPage) {
      throw new Error("Landing page not found.");
    }

    return {
      ...buildPreviewPayload(landingPage, tenant),
      mode: landingPage.status === "PUBLISHED" ? "published" : "preview",
    };
  },

  async createLandingPage(
    session: RequestSession,
    input: CreateLandingPageInput,
  ) {
    const created = await db.landingPage.create({
      data: {
        tenantId: session.tenant.id,
        name: input.name,
        slug: input.slug,
        goal: input.goal,
        audience: input.audience,
        headline: input.headline,
        subheadline: input.subheadline,
        ctaLabel: input.ctaLabel,
        ctaUrl: input.ctaUrl,
        status: input.status,
        seoMeta: input.seoMeta,
        publishedAt: input.status === "PUBLISHED" ? new Date() : null,
        createdBy: session.user.id,
      },
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "landing-page.page.create",
        entityType: "landing_page",
        entityId: created.id,
        payload: JSON.stringify({ slug: created.slug, status: created.status }),
      },
    });

    return this.getLandingPage(session, created.id);
  },

  async updateLandingPage(
    session: RequestSession,
    landingPageId: string,
    input: UpdateLandingPageInput,
  ) {
    const landingPage = await db.landingPage.findFirst({
      where: {
        id: landingPageId,
        tenantId: session.tenant.id,
      },
    });

    if (!landingPage) {
      throw new Error("Landing page not found.");
    }

    const data: Record<string, unknown> = {};

    if (input.name !== undefined) data.name = input.name;
    if (input.slug !== undefined) data.slug = input.slug;
    if (input.goal !== undefined) data.goal = input.goal;
    if (input.audience !== undefined) data.audience = input.audience;
    if (input.headline !== undefined) data.headline = input.headline;
    if (input.subheadline !== undefined) data.subheadline = input.subheadline;
    if (input.ctaLabel !== undefined) data.ctaLabel = input.ctaLabel;
    if (input.ctaUrl !== undefined) data.ctaUrl = input.ctaUrl;
    if (input.status !== undefined) {
      data.status = input.status;
      data.publishedAt = input.status === "PUBLISHED" ? new Date() : null;
    }
    if (input.seoMeta !== undefined) data.seoMeta = input.seoMeta;

    await db.landingPage.update({
      where: { id: landingPage.id },
      data,
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "landing-page.page.update",
        entityType: "landing_page",
        entityId: landingPage.id,
        payload: JSON.stringify({ updatedFields: Object.keys(data) }),
      },
    });

    return this.getLandingPage(session, landingPage.id);
  },

  async createBlock(
    session: RequestSession,
    landingPageId: string,
    input: CreateLandingPageBlockInput,
  ) {
    const landingPage = await db.landingPage.findFirst({
      where: {
        id: landingPageId,
        tenantId: session.tenant.id,
      },
    });

    if (!landingPage) {
      throw new Error("Landing page not found.");
    }

    const created = await db.landingPageBlock.create({
      data: {
        tenantId: session.tenant.id,
        landingPageId: landingPage.id,
        blockKey: input.blockKey,
        title: input.title,
        sortOrder: input.sortOrder,
        configJson: input.configJson,
        createdBy: session.user.id,
        updatedBy: session.user.id,
      },
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "landing-page.block.create",
        entityType: "landing_page_block",
        entityId: created.id,
        payload: JSON.stringify({
          landingPageId: landingPage.id,
          blockKey: created.blockKey,
        }),
      },
    });

    return created;
  },

  async publishLandingPage(session: RequestSession, landingPageId: string) {
    const landingPage = await db.landingPage.findFirst({
      where: {
        id: landingPageId,
        tenantId: session.tenant.id,
      },
    });

    if (!landingPage) {
      throw new Error("Landing page not found.");
    }

    const updated = await db.landingPage.update({
      where: { id: landingPage.id },
      data: {
        status: "PUBLISHED",
        publishedAt: new Date(),
      },
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "landing-page.page.publish",
        entityType: "landing_page",
        entityId: updated.id,
        payload: JSON.stringify({
          status: updated.status,
          publishedAt: updated.publishedAt,
        }),
      },
    });

    return this.getLandingPage(session, updated.id);
  },
};
