import { prisma } from "../../lib/prisma";
import type { RequestSession } from "../../types/fastify";
import type {
  CreateSiteInput,
  CreateSitePageInput,
  DuplicateSiteInput,
  ExportSitesInput,
  PreviewThemeInput,
  PublicSiteFormSubmitInput,
  ReorderSectionsInput,
  SearchSitesInput,
  SiteAnalyticsInput,
  SiteRuntimeConfigInput,
  UpdateSiteInput,
  UpdateSitePageInput,
} from "./sites.schema";
import {
  buildPageReadiness,
  buildPublicFormDefinition,
  buildSiteReadiness,
  buildSubmissionNotificationSummary,
  buildSubmissionRows,
  getPageSeoMeta,
  getSiteRuntimeConfig,
  mergeSiteRuntimeConfig,
} from "./sites.runtime";

const db = prisma as any;

function stringifyExportValue(value: unknown): string {
  if (value === null || value === undefined) return "";
  if (typeof value === "string") return value;
  if (typeof value === "number" || typeof value === "boolean")
    return String(value);
  return JSON.stringify(value);
}

function toCsv(rows: Array<Record<string, unknown>>): string {
  type Row = Record<string, unknown>;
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

export const sitesService = {
  async listSites(session: RequestSession, buildProjectId?: string) {
    return db.site.findMany({
      where: {
        tenantId: session.tenant.id,
        ...(buildProjectId ? { buildProjectId } : {}),
      },
      include: {
        buildProject: {
          select: {
            id: true,
            name: true,
            slug: true,
          },
        },
        verticalPack: {
          select: {
            id: true,
            name: true,
            slug: true,
          },
        },
        pages: {
          include: {
            sections: {
              orderBy: { sortOrder: "asc" },
            },
          },
          orderBy: { sortOrder: "asc" },
        },
      },
      orderBy: { updatedAt: "desc" },
    });
  },

  async getSite(session: RequestSession, siteId: string) {
    const site = await db.site.findFirst({
      where: {
        id: siteId,
        tenantId: session.tenant.id,
      },
      include: {
        pages: {
          include: {
            sections: {
              orderBy: { sortOrder: "asc" },
            },
          },
          orderBy: { sortOrder: "asc" },
        },
      },
    });

    if (!site) {
      throw new Error("Site not found.");
    }

    return site;
  },

  async getRuntimeConfig(session: RequestSession, siteId: string) {
    const site = await this.getSite(session, siteId);
    return getSiteRuntimeConfig(site);
  },

  async getReadiness(session: RequestSession, siteId: string) {
    const site = await this.getSite(session, siteId);
    return buildSiteReadiness(site);
  },

  async getPageReadiness(session: RequestSession, pageId: string) {
    const page = await db.sitePage.findFirst({
      where: {
        id: pageId,
        tenantId: session.tenant.id,
      },
      include: {
        site: true,
        sections: {
          orderBy: { sortOrder: "asc" },
        },
      },
    });

    if (!page) {
      throw new Error("Site page not found.");
    }

    return buildPageReadiness(page, page.site);
  },

  async listPageSubmissions(session: RequestSession, pageId: string) {
    const page = await db.sitePage.findFirst({
      where: {
        id: pageId,
        tenantId: session.tenant.id,
      },
    });

    if (!page) {
      throw new Error("Site page not found.");
    }

    const logs = await prisma.auditLog.findMany({
      where: {
        tenantId: session.tenant.id,
        action: "sites.page.form.submit",
        entityType: "site_page",
        entityId: page.id,
      },
      orderBy: { createdAt: "desc" },
      take: 50,
    });

    return {
      pageId: page.id,
      pageTitle: page.title,
      submissions: buildSubmissionRows(logs),
    };
  },

  async getOpsQueue(session: RequestSession, siteId?: string) {
    const sites = await db.site.findMany({
      where: {
        tenantId: session.tenant.id,
        ...(siteId ? { id: siteId } : {}),
      },
      include: {
        pages: {
          include: {
            sections: {
              orderBy: { sortOrder: "asc" },
            },
          },
          orderBy: { sortOrder: "asc" },
        },
      },
      orderBy: { updatedAt: "desc" },
    });

    const items = sites.flatMap((site: any) => {
      const readiness = buildSiteReadiness(site);
      const queue: Array<{
        id: string;
        type: string;
        priority: "critical" | "high" | "medium";
        title: string;
        summary: string;
        reasons: string[];
        actionLabel: string;
        site: {
          id: string;
          name: string;
          slug: string;
          status: string;
        };
      }> = [];

      if (readiness.blockers.length) {
        queue.push({
          id: `site-blocked-${site.id}`,
          type: "READINESS",
          priority: "critical",
          title: "Site is blocked from publishing",
          summary: `${site.name} still has publish blockers.`,
          reasons: readiness.blockers,
          actionLabel: "Fix site",
          site: {
            id: site.id,
            name: site.name,
            slug: site.slug,
            status: site.status,
          },
        });
      }

      if (readiness.warnings.length) {
        queue.push({
          id: `site-warning-${site.id}`,
          type: "READINESS_WARNING",
          priority: "medium",
          title: "Site needs editorial review",
          summary: `${site.name} can move forward, but some quality gaps remain.`,
          reasons: readiness.warnings,
          actionLabel: "Review site",
          site: {
            id: site.id,
            name: site.name,
            slug: site.slug,
            status: site.status,
          },
        });
      }

      for (const page of site.pages) {
        const pageReadiness = buildPageReadiness(page, site);
        if (pageReadiness.blockers.length) {
          queue.push({
            id: `page-blocked-${page.id}`,
            type: "PAGE_READINESS",
            priority: "high",
            title: "Page is blocked from publishing",
            summary: `${site.name}/${page.slug} has publish blockers.`,
            reasons: pageReadiness.blockers,
            actionLabel: "Fix page",
            site: {
              id: site.id,
              name: site.name,
              slug: site.slug,
              status: site.status,
            },
          });
        }

        if (pageReadiness.warnings.length) {
          queue.push({
            id: `page-warning-${page.id}`,
            type: "PAGE_READINESS_WARNING",
            priority: "medium",
            title: "Page needs editorial review",
            summary: `${site.name}/${page.slug} can move forward, but quality gaps remain.`,
            reasons: pageReadiness.warnings,
            actionLabel: "Review page",
            site: {
              id: site.id,
              name: site.name,
              slug: site.slug,
              status: site.status,
            },
          });
        }
      }

      return queue;
    });

    return {
      counts: {
        total: items.length,
        critical: items.filter(
          (item: { priority: string }) => item.priority === "critical",
        ).length,
        high: items.filter(
          (item: { priority: string }) => item.priority === "high",
        ).length,
        medium: items.filter(
          (item: { priority: string }) => item.priority === "medium",
        ).length,
      },
      items,
    };
  },

  async createSite(session: RequestSession, input: CreateSiteInput) {
    const created = await db.site.create({
      data: {
        tenantId: session.tenant.id,
        buildProjectId: input.buildProjectId,
        verticalPackId: input.verticalPackId,
        name: input.name,
        slug: input.slug,
        status: input.status,
        visibility: input.visibility,
        themeConfig: input.themeConfig,
        brandingJson: input.brandingJson,
        createdBy: session.user.id,
        updatedBy: session.user.id,
      },
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "sites.site.create",
        entityType: "site",
        entityId: created.id,
        payload: JSON.stringify({
          slug: created.slug,
          buildProjectId: created.buildProjectId,
        }),
      },
    });

    return created;
  },

  async updateSite(
    session: RequestSession,
    siteId: string,
    input: UpdateSiteInput,
  ) {
    const existing = await db.site.findFirst({
      where: {
        id: siteId,
        tenantId: session.tenant.id,
      },
      include: {
        pages: {
          include: {
            sections: true,
          },
        },
      },
    });

    if (!existing) {
      throw new Error("Site not found.");
    }

    const nextSite = {
      ...existing,
      ...input,
    };
    const readiness = buildSiteReadiness(nextSite);

    if (
      (input.status ?? existing.status) === "PUBLISHED" &&
      readiness.blockers.length
    ) {
      throw new Error(readiness.blockers[0]);
    }

    const updated = await db.site.update({
      where: { id: existing.id },
      data: {
        name: input.name,
        status: input.status,
        visibility: input.visibility,
        themeConfig: input.themeConfig,
        brandingJson: input.brandingJson,
        updatedBy: session.user.id,
      },
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "sites.site.update",
        entityType: "site",
        entityId: updated.id,
        payload: JSON.stringify(input),
      },
    });

    return updated;
  },

  async updateRuntimeConfig(
    session: RequestSession,
    siteId: string,
    input: SiteRuntimeConfigInput,
  ) {
    const existing = await db.site.findFirst({
      where: {
        id: siteId,
        tenantId: session.tenant.id,
      },
    });

    if (!existing) {
      throw new Error("Site not found.");
    }

    const merged = mergeSiteRuntimeConfig(existing, input);
    const updated = await db.site.update({
      where: { id: existing.id },
      data: {
        themeConfig: merged.themeConfig,
        brandingJson: merged.brandingJson,
        updatedBy: session.user.id,
      },
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "sites.site.runtime.update",
        entityType: "site",
        entityId: updated.id,
        payload: JSON.stringify(input),
      },
    });

    return getSiteRuntimeConfig(updated);
  },

  async publishSite(session: RequestSession, siteId: string) {
    const site = await this.getSite(session, siteId);
    const readiness = buildSiteReadiness(site);

    if (readiness.blockers.length) {
      throw new Error(readiness.blockers[0]);
    }

    const now = new Date();
    await prisma.$transaction(async (tx) => {
      await (tx as any).site.update({
        where: { id: site.id },
        data: {
          status: "PUBLISHED",
          visibility: "PUBLIC",
          publishedAt: now,
          updatedBy: session.user.id,
        },
      });

      await (tx as any).sitePage.updateMany({
        where: { siteId: site.id, tenantId: session.tenant.id },
        data: {
          status: "PUBLISHED",
          publishedAt: now,
          updatedBy: session.user.id,
        },
      });

      await tx.auditLog.create({
        data: {
          tenantId: session.tenant.id,
          actorId: session.user.id,
          action: "sites.site.publish",
          entityType: "site",
          entityId: site.id,
          payload: JSON.stringify({ publishedAt: now.toISOString() }),
        },
      });
    });

    return this.getSite(session, site.id);
  },

  async syncSiteFromBuild(session: RequestSession, siteId: string) {
    const site = await db.site.findFirst({
      where: {
        id: siteId,
        tenantId: session.tenant.id,
      },
    });

    if (!site) {
      throw new Error("Site not found.");
    }

    if (!site.buildProjectId) {
      throw new Error("This site is not linked to a Build project.");
    }

    const artifact = await db.buildArtifact.findFirst({
      where: {
        tenantId: session.tenant.id,
        buildProjectId: site.buildProjectId,
        artifactType: "site",
        artifactRefId: site.id,
      },
      orderBy: [{ version: "desc" }],
    });

    if (!artifact) {
      throw new Error("No linked site artifact was found for this site.");
    }

    return {
      message: "Build service sync simulated.",
      syncedAt: new Date(),
      artifactId: artifact.id,
      success: true,
    };
  },

  async createPage(
    session: RequestSession,
    siteId: string,
    input: CreateSitePageInput,
  ) {
    const site = await db.site.findFirst({
      where: {
        id: siteId,
        tenantId: session.tenant.id,
      },
    });

    if (!site) {
      throw new Error("Site not found.");
    }

    const candidatePage = {
      ...input,
      siteId: site.id,
    };
    const readiness = buildPageReadiness(candidatePage, site);
    if (
      (input.status === "PREVIEW_READY" || input.status === "PUBLISHED") &&
      readiness.blockers.length
    ) {
      throw new Error(readiness.blockers[0]);
    }

    const created = await prisma.$transaction(async (tx) => {
      const page = await (tx as any).sitePage.create({
        data: {
          tenantId: session.tenant.id,
          siteId: site.id,
          title: input.title,
          slug: input.slug,
          pageType: input.pageType,
          status: input.status,
          visibility: input.visibility,
          sortOrder: input.sortOrder,
          seoMeta: input.seoMeta,
          createdBy: session.user.id,
          updatedBy: session.user.id,
        },
      });

      if (input.sections.length) {
        await (tx as any).siteSection.createMany({
          data: input.sections.map((section) => ({
            tenantId: session.tenant.id,
            pageId: page.id,
            sectionKey: section.sectionKey,
            title: section.title,
            sortOrder: section.sortOrder,
            configJson: section.configJson,
            createdBy: session.user.id,
            updatedBy: session.user.id,
          })),
        });
      }

      await tx.auditLog.create({
        data: {
          tenantId: session.tenant.id,
          actorId: session.user.id,
          action: "sites.page.create",
          entityType: "site_page",
          entityId: page.id,
          payload: JSON.stringify({ siteId: site.id, slug: page.slug }),
        },
      });

      return page;
    });

    return created;
  },

  async updatePage(
    session: RequestSession,
    pageId: string,
    input: UpdateSitePageInput,
  ) {
    const existing = await db.sitePage.findFirst({
      where: {
        id: pageId,
        tenantId: session.tenant.id,
      },
      include: {
        site: true,
        sections: {
          orderBy: { sortOrder: "asc" },
        },
      },
    });

    if (!existing) {
      throw new Error("Site page not found.");
    }

    const nextPage = {
      ...existing,
      title: input.title ?? existing.title,
      status: input.status ?? existing.status,
      visibility: input.visibility ?? existing.visibility,
      sortOrder: input.sortOrder ?? existing.sortOrder,
      seoMeta: input.seoMeta ?? existing.seoMeta,
      sections: input.sections ?? existing.sections,
    };
    const readiness = buildPageReadiness(nextPage, existing.site);

    if (
      (nextPage.status === "PREVIEW_READY" ||
        nextPage.status === "PUBLISHED") &&
      readiness.blockers.length
    ) {
      throw new Error(readiness.blockers[0]);
    }

    const updated = await prisma.$transaction(async (tx) => {
      const page = await (tx as any).sitePage.update({
        where: { id: existing.id },
        data: {
          title: input.title,
          status: input.status,
          visibility: input.visibility,
          sortOrder: input.sortOrder,
          seoMeta: input.seoMeta,
          updatedBy: session.user.id,
        },
      });

      if (input.sections) {
        await (tx as any).siteSection.deleteMany({
          where: {
            tenantId: session.tenant.id,
            pageId: existing.id,
          },
        });

        if (input.sections.length) {
          await (tx as any).siteSection.createMany({
            data: input.sections.map((section) => ({
              tenantId: session.tenant.id,
              pageId: existing.id,
              sectionKey: section.sectionKey,
              title: section.title,
              sortOrder: section.sortOrder,
              configJson: section.configJson,
              createdBy: session.user.id,
              updatedBy: session.user.id,
            })),
          });
        }
      }

      return page;
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "sites.page.update",
        entityType: "site_page",
        entityId: updated.id,
        payload: JSON.stringify(input),
      },
    });

    return updated;
  },

  async duplicateSite(
    session: RequestSession,
    siteId: string,
    input: DuplicateSiteInput,
  ) {
    const existing = await db.site.findFirst({
      where: {
        id: siteId,
        tenantId: session.tenant.id,
      },
      include: {
        pages: {
          include: {
            sections: { orderBy: { sortOrder: "asc" } },
          },
          orderBy: { sortOrder: "asc" },
        },
      },
    });

    if (!existing) {
      throw new Error("Site not found.");
    }

    const duplicateSlug = await db.site.findFirst({
      where: {
        tenantId: session.tenant.id,
        slug: input.slug,
      },
      select: { id: true },
    });
    if (duplicateSlug) {
      throw new Error("Another site already uses this slug.");
    }

    const created = await prisma.$transaction(async (tx) => {
      const site = await (tx as any).site.create({
        data: {
          tenantId: session.tenant.id,
          buildProjectId: existing.buildProjectId,
          verticalPackId: existing.verticalPackId,
          name: input.name,
          slug: input.slug,
          status: "DRAFT",
          visibility: "PRIVATE",
          themeConfig: existing.themeConfig,
          brandingJson: existing.brandingJson,
          createdBy: session.user.id,
          updatedBy: session.user.id,
        },
      });

      for (const page of existing.pages) {
        const newPage = await (tx as any).sitePage.create({
          data: {
            tenantId: session.tenant.id,
            siteId: site.id,
            title: page.title,
            slug: page.slug,
            pageType: page.pageType,
            status: "DRAFT",
            visibility: page.visibility,
            sortOrder: page.sortOrder,
            seoMeta: page.seoMeta,
            createdBy: session.user.id,
            updatedBy: session.user.id,
          },
        });

        if (page.sections?.length) {
          await (tx as any).siteSection.createMany({
            data: page.sections.map((section: any) => ({
              tenantId: session.tenant.id,
              pageId: newPage.id,
              sectionKey: section.sectionKey,
              title: section.title,
              sortOrder: section.sortOrder,
              configJson: section.configJson,
              createdBy: session.user.id,
              updatedBy: session.user.id,
            })),
          });
        }
      }

      await tx.auditLog.create({
        data: {
          tenantId: session.tenant.id,
          actorId: session.user.id,
          action: "sites.site.duplicate",
          entityType: "site",
          entityId: site.id,
          payload: JSON.stringify({ sourceSiteId: existing.id }),
        },
      });

      return site;
    });

    return this.getSite(session, created.id);
  },

  async previewTheme(
    session: RequestSession,
    siteId: string,
    input: PreviewThemeInput,
  ) {
    const existing = await db.site.findFirst({
      where: {
        id: siteId,
        tenantId: session.tenant.id,
      },
    });

    if (!existing) {
      throw new Error("Site not found.");
    }

    return {
      siteId: existing.id,
      currentTheme: existing.themeConfig,
      currentBranding: existing.brandingJson,
      previewTheme: input.themeConfig ?? null,
      previewBranding: input.brandingJson ?? null,
      merged: {
        ...(existing.themeConfig as Record<string, unknown>),
        ...(input.themeConfig as Record<string, unknown>),
      },
    };
  },

  async reorderSections(
    session: RequestSession,
    pageId: string,
    input: ReorderSectionsInput,
  ) {
    const page = await db.sitePage.findFirst({
      where: {
        id: pageId,
        tenantId: session.tenant.id,
      },
    });

    if (!page) {
      throw new Error("Site page not found.");
    }

    const existingSections = await db.siteSection.findMany({
      where: {
        pageId: page.id,
        tenantId: session.tenant.id,
      },
      orderBy: { sortOrder: "asc" },
    });

    const existingIds = new Set(
      existingSections.map((section: { id: string }) => section.id),
    );
    for (const id of input.sectionIds) {
      if (!existingIds.has(id)) {
        throw new Error(`Section ${id} does not belong to this page.`);
      }
    }

    await prisma.$transaction(
      input.sectionIds.map((sectionId, index) =>
        (db as any).siteSection.update({
          where: { id: sectionId },
          data: { sortOrder: index },
        }),
      ),
    );

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "sites.page.sections.reorder",
        entityType: "site_page",
        entityId: page.id,
        payload: JSON.stringify({ sectionIds: input.sectionIds }),
      },
    });

    return db.sitePage.findFirst({
      where: { id: page.id },
      include: {
        sections: { orderBy: { sortOrder: "asc" } },
      },
    });
  },

  async searchSites(session: RequestSession, input: SearchSitesInput) {
    const items = await db.site.findMany({
      where: {
        tenantId: session.tenant.id,
        OR: [{ name: { contains: input.q } }, { slug: { contains: input.q } }],
        ...(input.status ? { status: input.status } : {}),
      },
      include: {
        pages: {
          select: { id: true, title: true, slug: true, status: true },
        },
      },
      orderBy: { updatedAt: "desc" },
    });

    return items;
  },

  async exportSite(
    session: RequestSession,
    siteId: string,
    input: ExportSitesInput,
  ) {
    const site = await db.site.findFirst({
      where: {
        id: siteId,
        tenantId: session.tenant.id,
      },
      include: {
        pages: {
          include: {
            sections: { orderBy: { sortOrder: "asc" } },
          },
          orderBy: { sortOrder: "asc" },
        },
      },
    });

    if (!site) {
      throw new Error("Site not found.");
    }

    if (input.format === "json") {
      return {
        format: "json",
        generatedAt: new Date().toISOString(),
        data: {
          ...site,
          runtime: getSiteRuntimeConfig(site),
        },
      };
    }

    const runtime = getSiteRuntimeConfig(site);
    const rows = site.pages.map((page: any) => ({
      siteName: site.name,
      siteSlug: site.slug,
      primaryDomain: runtime.domain.primaryDomain,
      subdomain: runtime.domain.subdomain,
      pageTitle: page.title,
      pageSlug: page.slug,
      pageStatus: page.status,
      pageVisibility: page.visibility,
      canonicalUrl: getPageSeoMeta(page).canonicalUrl,
      formFieldCount: getPageSeoMeta(page).form?.fields.length ?? 0,
      sectionCount: page.sections?.length ?? 0,
      sections: page.sections?.map((s: any) => s.sectionKey).join("; "),
    }));

    return {
      format: "csv",
      generatedAt: new Date().toISOString(),
      data: toCsv(rows),
    };
  },

  async getAnalytics(
    session: RequestSession,
    siteId: string,
    input: SiteAnalyticsInput,
  ) {
    const site = await db.site.findFirst({
      where: {
        id: siteId,
        tenantId: session.tenant.id,
      },
      include: {
        pages: {
          select: {
            id: true,
            title: true,
            slug: true,
            status: true,
            publishedAt: true,
          },
        },
      },
    });

    if (!site) {
      throw new Error("Site not found.");
    }

    const now = new Date();
    let startDate = new Date();
    if (input.period === "day") {
      startDate.setDate(now.getDate() - 1);
    } else if (input.period === "week") {
      startDate.setDate(now.getDate() - 7);
    } else {
      startDate.setMonth(now.getMonth() - 1);
    }

    return {
      siteId: site.id,
      siteName: site.name,
      period: input.period,
      generatedAt: now.toISOString(),
      metrics: {
        totalPages: site.pages.length,
        publishedPages: site.pages.filter((p: any) => p.status === "PUBLISHED")
          .length,
        draftPages: site.pages.filter((p: any) => p.status === "DRAFT").length,
        lastPublished:
          site.pages
            .filter((p: any) => p.publishedAt)
            .sort(
              (a: any, b: any) =>
                new Date(b.publishedAt).getTime() -
                new Date(a.publishedAt).getTime(),
            )[0]?.publishedAt ?? null,
      },
    };
  },

  async getPublicSite(slug: string) {
    const site = await db.site.findFirst({
      where: {
        slug,
        status: "PUBLISHED",
        visibility: "PUBLIC",
      },
      include: {
        pages: {
          where: { status: "PUBLISHED" },
          include: {
            sections: { orderBy: { sortOrder: "asc" } },
          },
          orderBy: { sortOrder: "asc" },
        },
      },
    });

    if (!site) {
      throw new Error("Public site not found.");
    }

    return site;
  },

  async submitPublicForm(
    slug: string,
    pageSlug: string,
    input: PublicSiteFormSubmitInput,
  ) {
    const site = await db.site.findFirst({
      where: {
        slug,
        status: "PUBLISHED",
        visibility: "PUBLIC",
      },
      include: {
        pages: {
          where: {
            slug: pageSlug,
            status: "PUBLISHED",
            visibility: "PUBLIC",
          },
        },
      },
    });

    if (!site) {
      throw new Error("Public site not found.");
    }

    const page = site.pages[0];
    const form = page ? buildPublicFormDefinition(site, page) : null;
    if (!page || !form) {
      throw new Error("Public site form not found.");
    }

    for (const field of form.form.fields) {
      const raw = input.data[field.key];
      const value = raw === undefined || raw === null ? "" : String(raw).trim();
      if (field.required && !value) {
        throw new Error(`Field ${field.label} is required.`);
      }
    }

    const submittedAt = new Date().toISOString();
    await prisma.auditLog.create({
      data: {
        tenantId: site.tenantId,
        actorId: null,
        action: "sites.page.form.submit",
        entityType: "site_page",
        entityId: page.id,
        payload: JSON.stringify({
          submittedAt,
          submitter: input.submitter ?? null,
          pageSlug,
          siteSlug: slug,
          data: input.data,
        }),
      },
    });

    if (form.form.notifyEmail) {
      await prisma.auditLog.create({
        data: {
          tenantId: site.tenantId,
          actorId: null,
          action: "sites.page.form.notify",
          entityType: "site_page",
          entityId: page.id,
          payload: JSON.stringify({
            notifyEmail: form.form.notifyEmail,
            summary: buildSubmissionNotificationSummary(form.form, input.data),
          }),
        },
      });
    }

    return {
      message: form.form.successMessage,
      pageSlug,
      submittedAt,
    };
  },
};
