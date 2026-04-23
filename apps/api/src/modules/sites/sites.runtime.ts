export type SiteNavigationItem = {
  label: string;
  pageSlug: string | null;
  kind: "PAGE" | "EXTERNAL";
  url: string | null;
  sortOrder: number;
};

export type SitePreviewConfig = {
  status: "DRAFT" | "READY";
  path: string | null;
  lastGeneratedAt: string | null;
};

export type SiteDomainConfig = {
  primaryDomain: string | null;
  subdomain: string | null;
  sslStatus: "PENDING" | "READY" | "ERROR";
  dnsStatus: "PENDING" | "READY" | "ERROR";
};

export type SiteRuntimeConfig = {
  navigation: SiteNavigationItem[];
  preview: SitePreviewConfig;
  domain: SiteDomainConfig;
};

export type SiteFormField = {
  key: string;
  label: string;
  type: "text" | "email" | "phone" | "textarea" | "number";
  required: boolean;
  placeholder: string | null;
};

export type SiteFormConfig = {
  submitLabel: string;
  successMessage: string;
  notifyEmail: string | null;
  fields: SiteFormField[];
};

export type SiteSeoMeta = {
  title: string | null;
  description: string | null;
  canonicalUrl: string | null;
  ogTitle: string | null;
  ogDescription: string | null;
  robots: string | null;
  form: SiteFormConfig | null;
};

type SiteLike = {
  id?: string | null;
  name?: string | null;
  slug?: string | null;
  status?: string | null;
  visibility?: string | null;
  themeConfig?: unknown;
  brandingJson?: unknown;
  pages?: Array<any>;
};

type PageLike = {
  id?: string;
  title?: string | null;
  slug?: string | null;
  pageType?: string | null;
  status?: string | null;
  visibility?: string | null;
  siteId?: string | null;
  seoMeta?: unknown;
  sections?: Array<any>;
};

type SiteRuntimeInput = Partial<{
  navigation: Array<{
    label: string;
    pageSlug?: string | null;
    kind: "PAGE" | "EXTERNAL";
    url?: string | null;
    sortOrder: number;
  }>;
  preview: {
    status: "DRAFT" | "READY";
    path?: string | null;
    lastGeneratedAt?: string | null;
  };
  domain: {
    primaryDomain?: string | null;
    subdomain?: string | null;
    sslStatus: "PENDING" | "READY" | "ERROR";
    dnsStatus: "PENDING" | "READY" | "ERROR";
  };
}>;

function asObject(value: unknown) {
  return value && typeof value === "object" ? (value as Record<string, unknown>) : {};
}

function asTrimmedString(value: unknown) {
  return typeof value === "string" ? value.trim() || null : null;
}

function getStringArray(value: unknown) {
  return Array.isArray(value) ? value.filter((item): item is string => typeof item === "string") : [];
}

function normalizeNavigation(value: unknown): SiteNavigationItem[] {
  if (!Array.isArray(value)) {
    return [];
  }

  return value
    .map((item, index) => {
      const object = asObject(item);
      const label = asTrimmedString(object.label);
      if (!label) {
        return null;
      }
      const kind = object.kind === "EXTERNAL" ? "EXTERNAL" : "PAGE";
      return {
        label,
        pageSlug: asTrimmedString(object.pageSlug),
        kind,
        url: asTrimmedString(object.url),
        sortOrder: typeof object.sortOrder === "number" ? object.sortOrder : index
      } satisfies SiteNavigationItem;
    })
    .filter((item): item is SiteNavigationItem => Boolean(item))
    .sort((left, right) => left.sortOrder - right.sortOrder);
}

function normalizePreview(value: unknown, fallbackSlug?: string | null): SitePreviewConfig {
  const object = asObject(value);
  return {
    status: object.status === "READY" ? "READY" : "DRAFT",
    path: asTrimmedString(object.path) ?? (fallbackSlug ? `/preview/${fallbackSlug}` : null),
    lastGeneratedAt: asTrimmedString(object.lastGeneratedAt)
  };
}

function normalizeDomain(value: unknown): SiteDomainConfig {
  const object = asObject(value);
  const sslStatus = object.sslStatus === "READY" || object.sslStatus === "ERROR" ? object.sslStatus : "PENDING";
  const dnsStatus = object.dnsStatus === "READY" || object.dnsStatus === "ERROR" ? object.dnsStatus : "PENDING";
  return {
    primaryDomain: asTrimmedString(object.primaryDomain),
    subdomain: asTrimmedString(object.subdomain),
    sslStatus,
    dnsStatus
  };
}

function normalizeFormField(value: unknown): SiteFormField | null {
  const object = asObject(value);
  const key = asTrimmedString(object.key);
  const label = asTrimmedString(object.label);
  if (!key || !label) {
    return null;
  }
  const type = ["text", "email", "phone", "textarea", "number"].includes(String(object.type))
    ? (String(object.type) as SiteFormField["type"])
    : "text";
  return {
    key,
    label,
    type,
    required: Boolean(object.required),
    placeholder: asTrimmedString(object.placeholder)
  };
}

function normalizeFormFieldsArray(fields: unknown): SiteFormField[] {
  return Array.isArray(fields)
    ? fields.map(normalizeFormField).filter((item): item is SiteFormField => Boolean(item))
    : [];
}

function normalizeFormSubmitLabel(label: unknown): string {
  return asTrimmedString(label) ?? "Submit";
}

function normalizeFormSuccessMessage(message: unknown): string {
  return asTrimmedString(message) ?? "Submitted successfully.";
}

function normalizeForm(value: unknown): SiteFormConfig | null {
  const object = asObject(value);
  const fields = normalizeFormFieldsArray(object.fields);
  if (!fields.length) {
    return null;
  }
  return {
    submitLabel: normalizeFormSubmitLabel(object.submitLabel),
    successMessage: normalizeFormSuccessMessage(object.successMessage),
    notifyEmail: asTrimmedString(object.notifyEmail),
    fields
  };
}

export function getSiteRuntimeConfig(site: SiteLike): SiteRuntimeConfig {
  const themeConfig = asObject(site.themeConfig);
  const brandingJson = asObject(site.brandingJson);
  return {
    navigation: normalizeNavigation(themeConfig.navigation),
    preview: normalizePreview(themeConfig.preview, site.slug ?? null),
    domain: normalizeDomain(brandingJson.domain)
  };
}

export function mergeSiteRuntimeConfig(site: SiteLike, runtime: SiteRuntimeInput) {
  const themeConfig = asObject(site.themeConfig);
  const brandingJson = asObject(site.brandingJson);
  const current = getSiteRuntimeConfig(site);

  return {
    themeConfig: {
      ...themeConfig,
      navigation: runtime.navigation ?? current.navigation,
      preview: runtime.preview ?? current.preview
    },
    brandingJson: {
      ...brandingJson,
      domain: runtime.domain ?? current.domain
    }
  };
}

export function getPageSeoMeta(page: PageLike): SiteSeoMeta {
  const seoMeta = asObject(page.seoMeta);
  return {
    title: asTrimmedString(seoMeta.title),
    description: asTrimmedString(seoMeta.description),
    canonicalUrl: asTrimmedString(seoMeta.canonicalUrl),
    ogTitle: asTrimmedString(seoMeta.ogTitle),
    ogDescription: asTrimmedString(seoMeta.ogDescription),
    robots: asTrimmedString(seoMeta.robots),
    form: normalizeForm(seoMeta.form)
  };
}

export function mergePageSeoMeta(page: PageLike, next: Partial<SiteSeoMeta>) {
  const current = getPageSeoMeta(page);
  return {
    title: next.title ?? current.title ?? undefined,
    description: next.description ?? current.description ?? undefined,
    canonicalUrl: next.canonicalUrl ?? current.canonicalUrl ?? undefined,
    ogTitle: next.ogTitle ?? current.ogTitle ?? undefined,
    ogDescription: next.ogDescription ?? current.ogDescription ?? undefined,
    robots: next.robots ?? current.robots ?? undefined,
    form: next.form ?? current.form ?? undefined
  };
}

export function buildSiteReadiness(site: SiteLike) {
  const blockers: string[] = [];
  const warnings: string[] = [];
  const pages = Array.isArray(site.pages) ? site.pages : [];
  const runtime = getSiteRuntimeConfig(site);
  const publicPages = pages.filter((page: any) => page.visibility === "PUBLIC");
  const pagesWithoutSections = pages.filter((page: any) => !(page.sections?.length ?? 0));
  const pagesWithoutSeoTitle = pages.filter((page: any) => !getPageSeoMeta(page).title);
  const pagesNotPublished = pages.filter((page: any) => page.status !== "PUBLISHED");

  if (!pages.length) {
    blockers.push("Sites need at least one page before they can go live.");
  }

  if (!publicPages.length) {
    blockers.push("Sites need at least one public page before publishing.");
  }

  if (pagesWithoutSections.length) {
    blockers.push("Every published-ready page should include at least one section.");
  }

  if (!String(site.slug ?? "").trim()) {
    blockers.push("Sites need a valid slug before publishing.");
  }

  if (site.status === "PUBLISHED" && site.visibility !== "PUBLIC") {
    blockers.push("Published sites must be public.");
  }

  if (site.status === "PUBLISHED" && !runtime.domain.primaryDomain && !runtime.domain.subdomain) {
    blockers.push("Published sites need a primary domain or subdomain.");
  }

  if (site.status === "PUBLISHED" && runtime.preview.status !== "READY") {
    warnings.push("Preview runtime should be marked ready before or alongside publishing.");
  }

  if (publicPages.length && !runtime.navigation.length) {
    warnings.push("Public sites should define navigation links.");
  }

  if (pagesWithoutSeoTitle.length) {
    warnings.push("One or more pages are missing an SEO title.");
  }

  if (pagesNotPublished.length && site.status === "PUBLISHED") {
    warnings.push("This site is published while some pages are not yet published.");
  }

  if (runtime.domain.primaryDomain && runtime.domain.sslStatus !== "READY") {
    warnings.push("Primary domain SSL is not ready yet.");
  }

  if (runtime.domain.primaryDomain && runtime.domain.dnsStatus !== "READY") {
    warnings.push("Primary domain DNS is not ready yet.");
  }

  return {
    site: {
      id: String((site as any).id ?? ""),
      name: String((site as any).name ?? ""),
      slug: String(site.slug ?? ""),
      status: String(site.status ?? ""),
      visibility: String(site.visibility ?? "")
    },
    blockers,
    warnings,
    metrics: {
      pages: pages.length,
      publicPages: publicPages.length,
      pagesWithoutSections: pagesWithoutSections.length,
      pagesWithoutSeoTitle: pagesWithoutSeoTitle.length,
      publishedPages: pages.filter((page: any) => page.status === "PUBLISHED").length,
      navigationItems: runtime.navigation.length,
      hasDomain: Boolean(runtime.domain.primaryDomain || runtime.domain.subdomain),
      previewReady: runtime.preview.status === "READY"
    }
  };
}

export function buildPageReadiness(page: PageLike, site?: SiteLike) {
  const blockers: string[] = [];
  const warnings: string[] = [];
  const sections = Array.isArray(page.sections) ? page.sections : [];
  const seoMeta = getPageSeoMeta(page);
  const normalizedKeys = sections.map((section: any) => String(section.sectionKey ?? "").trim().toLowerCase()).filter(Boolean);
  const duplicateKeys = normalizedKeys.filter((key: string, index: number) => normalizedKeys.indexOf(key) !== index);

  if ((page.status === "PREVIEW_READY" || page.status === "PUBLISHED") && !sections.length) {
    blockers.push("Preview-ready and published pages need at least one section.");
  }

  if (page.status === "PUBLISHED" && page.visibility !== "PUBLIC") {
    blockers.push("Published pages must be public.");
  }

  if (duplicateKeys.length) {
    blockers.push("Page sections must use unique section keys.");
  }

  if (String(page.pageType ?? "").toUpperCase() === "FORM" && !seoMeta.form?.fields.length) {
    blockers.push("Form pages need at least one configured form field.");
  }

  if (page.status === "PUBLISHED" && !seoMeta.title) {
    warnings.push("Published page is missing an SEO title.");
  }

  if (page.visibility === "PUBLIC" && !seoMeta.description) {
    warnings.push("Public page is missing an SEO description.");
  }

  if (page.visibility === "PUBLIC" && !seoMeta.canonicalUrl) {
    warnings.push("Public page is missing a canonical URL.");
  }

  if (String(page.pageType ?? "").toUpperCase() === "FORM" && !seoMeta.form?.successMessage) {
    warnings.push("Form page is missing a success message.");
  }

  if (sections.length > 12) {
    warnings.push("Large pages should be reviewed for pacing and hierarchy.");
  }

  if (site?.status === "PUBLISHED" && page.status !== "PUBLISHED") {
    warnings.push("This page is still not published while the site is already public.");
  }

  return {
    page: {
      id: String(page.id ?? ""),
      title: String(page.title ?? ""),
      slug: String(page.slug ?? ""),
      status: String(page.status ?? ""),
      visibility: String(page.visibility ?? ""),
      siteId: String(page.siteId ?? "")
    },
    blockers,
    warnings,
    metrics: {
      sections: sections.length,
      duplicateSectionKeys: Array.from(new Set(duplicateKeys)).length,
      hasSeoTitle: Boolean(seoMeta.title),
      hasSeoDescription: Boolean(seoMeta.description),
      hasCanonicalUrl: Boolean(seoMeta.canonicalUrl),
      formFieldCount: seoMeta.form?.fields.length ?? 0
    }
  };
}

export function buildPublicFormDefinition(site: any, page: any) {
  const seoMeta = getPageSeoMeta(page);
  if (String(page.pageType ?? "").toUpperCase() !== "FORM" || !seoMeta.form) {
    return null;
  }

  return {
    site: {
      id: site.id,
      name: site.name,
      slug: site.slug
    },
    page: {
      id: page.id,
      title: page.title,
      slug: page.slug
    },
    form: seoMeta.form
  };
}

export function parseSiteSubmissionPayload(payload: string | null | undefined) {
  if (!payload) {
    return null;
  }
  try {
    const parsed = JSON.parse(payload) as Record<string, unknown>;
    const data = asObject(parsed.data);
    return {
      submittedAt: asTrimmedString(parsed.submittedAt),
      submitter: asTrimmedString(parsed.submitter),
      data
    };
  } catch {
    return null;
  }
}

export function buildSubmissionRows(logs: Array<{ id: string; createdAt: Date; payload: string | null }>) {
  return logs
    .map((log) => {
      const parsed = parseSiteSubmissionPayload(log.payload);
      return {
        id: log.id,
        createdAt: log.createdAt.toISOString(),
        submittedAt: parsed?.submittedAt ?? log.createdAt.toISOString(),
        submitter: parsed?.submitter ?? null,
        data: parsed?.data ?? {}
      };
    })
    .sort((left, right) => right.submittedAt.localeCompare(left.submittedAt));
}

export function buildSubmissionNotificationSummary(form: SiteFormConfig, data: Record<string, unknown>) {
  const summaryFields = form.fields.slice(0, 4).map((field) => {
    const value = data[field.key];
    return `${field.label}: ${value === undefined || value === null ? "" : String(value)}`;
  });
  return summaryFields.join(" | ");
}

export function getRobotsChoices() {
  return ["index,follow", "noindex,nofollow"];
}

export function getNavigationLabels(navigation: SiteNavigationItem[]) {
  return navigation.map((item) => item.label);
}

export function getFormFieldKeys(form: SiteFormConfig | null) {
  return form ? form.fields.map((field) => field.key) : [];
}
