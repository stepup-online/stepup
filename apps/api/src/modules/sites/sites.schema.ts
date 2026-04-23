import { z } from "zod";

export const createSiteSchema = z.object({
  name: z.string().trim().min(3).max(160),
  slug: z.string().trim().min(2).max(120).regex(/^[a-z0-9-]+$/),
  buildProjectId: z.string().trim().min(1).optional(),
  verticalPackId: z.string().trim().min(1).optional(),
  status: z.string().trim().min(2).max(40).default("DRAFT"),
  visibility: z.string().trim().min(2).max(40).default("PRIVATE"),
  themeConfig: z.record(z.string(), z.unknown()).optional(),
  brandingJson: z.record(z.string(), z.unknown()).optional()
});

export const createSitePageSchema = z.object({
  title: z.string().trim().min(2).max(160),
  slug: z.string().trim().min(1).max(120).regex(/^[a-z0-9-]+$/),
  pageType: z.string().trim().min(2).max(40).default("CONTENT"),
  status: z.string().trim().min(2).max(40).default("DRAFT"),
  visibility: z.string().trim().min(2).max(40).default("PUBLIC"),
  sortOrder: z.number().int().min(0).max(100000).default(0),
  seoMeta: z.record(z.string(), z.unknown()).optional(),
  sections: z.array(
    z.object({
      sectionKey: z.string().trim().min(2).max(120),
      title: z.string().trim().max(160).optional(),
      sortOrder: z.number().int().min(0).max(100000).default(0),
      configJson: z.record(z.string(), z.unknown()).optional()
    })
  ).default([])
});

export const updateSitePageSchema = z.object({
  title: z.string().trim().min(2).max(160).optional(),
  status: z.string().trim().min(2).max(40).optional(),
  visibility: z.string().trim().min(2).max(40).optional(),
  sortOrder: z.number().int().min(0).max(100000).optional(),
  seoMeta: z.record(z.string(), z.unknown()).optional(),
  sections: z.array(
    z.object({
      sectionKey: z.string().trim().min(2).max(120),
      title: z.string().trim().max(160).optional(),
      sortOrder: z.number().int().min(0).max(100000).default(0),
      configJson: z.record(z.string(), z.unknown()).optional()
    })
  ).optional()
});

export const updateSiteSchema = z.object({
  name: z.string().trim().min(3).max(160).optional(),
  status: z.string().trim().min(2).max(40).optional(),
  visibility: z.string().trim().min(2).max(40).optional(),
  themeConfig: z.record(z.string(), z.unknown()).optional(),
  brandingJson: z.record(z.string(), z.unknown()).optional()
});

export const sitesOpsQuerySchema = z.object({
  siteId: z.string().trim().min(1).optional()
});

export const duplicateSiteSchema = z.object({
  name: z.string().trim().min(3).max(160),
  slug: z.string().trim().min(2).max(120).regex(/^[a-z0-9-]+$/)
});

export const previewThemeSchema = z.object({
  themeConfig: z.record(z.string(), z.unknown()).optional(),
  brandingJson: z.record(z.string(), z.unknown()).optional()
});

export const siteNavigationItemSchema = z.object({
  label: z.string().trim().min(1).max(120),
  pageSlug: z.string().trim().min(1).max(120).optional(),
  kind: z.enum(["PAGE", "EXTERNAL"]).default("PAGE"),
  url: z.string().trim().max(240).optional(),
  sortOrder: z.number().int().min(0).max(100000).default(0)
});

export const siteRuntimeConfigSchema = z.object({
  navigation: z.array(siteNavigationItemSchema).optional(),
  preview: z.object({
    status: z.enum(["DRAFT", "READY"]).default("DRAFT"),
    path: z.string().trim().max(240).optional(),
    lastGeneratedAt: z.string().trim().max(80).optional()
  }).optional(),
  domain: z.object({
    primaryDomain: z.string().trim().max(160).optional(),
    subdomain: z.string().trim().max(160).optional(),
    sslStatus: z.enum(["PENDING", "READY", "ERROR"]).default("PENDING"),
    dnsStatus: z.enum(["PENDING", "READY", "ERROR"]).default("PENDING")
  }).optional()
});

export const publicSiteFormSubmitSchema = z.object({
  submitter: z.string().trim().max(160).optional(),
  data: z.record(z.string().trim().min(1).max(120), z.union([z.string(), z.number(), z.boolean()]))
});

export const reorderSectionsSchema = z.object({
  sectionIds: z.array(z.string().trim().min(1)).min(1)
});

export const searchSitesSchema = z.object({
  q: z.string().trim().min(1).max(120),
  status: z.string().trim().min(2).max(40).optional()
});

export const exportSitesSchema = z.object({
  format: z.enum(["json", "csv"]).default("json"),
  status: z.string().trim().min(2).max(40).optional()
});

export const siteAnalyticsSchema = z.object({
  period: z.enum(["day", "week", "month"]).default("week")
});

export type CreateSiteInput = z.infer<typeof createSiteSchema>;
export type CreateSitePageInput = z.infer<typeof createSitePageSchema>;
export type UpdateSitePageInput = z.infer<typeof updateSitePageSchema>;
export type UpdateSiteInput = z.infer<typeof updateSiteSchema>;
export type SitesOpsQueryInput = z.infer<typeof sitesOpsQuerySchema>;
export type DuplicateSiteInput = z.infer<typeof duplicateSiteSchema>;
export type PreviewThemeInput = z.infer<typeof previewThemeSchema>;
export type SiteRuntimeConfigInput = z.infer<typeof siteRuntimeConfigSchema>;
export type ReorderSectionsInput = z.infer<typeof reorderSectionsSchema>;
export type SearchSitesInput = z.infer<typeof searchSitesSchema>;
export type ExportSitesInput = z.infer<typeof exportSitesSchema>;
export type SiteAnalyticsInput = z.infer<typeof siteAnalyticsSchema>;
export type PublicSiteFormSubmitInput = z.infer<typeof publicSiteFormSubmitSchema>;

export const siteDomainVerificationSchema = z.object({
  domain: z.string().trim().max(160)
});
export type SiteDomainVerificationInput = z.infer<typeof siteDomainVerificationSchema>;
