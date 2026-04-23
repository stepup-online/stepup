import { describe, expect, it } from "vitest";
import {
  buildPageReadiness,
  buildSiteReadiness,
  buildSubmissionRows,
  getPageSeoMeta,
  getSiteRuntimeConfig,
  mergeSiteRuntimeConfig
} from "./sites.runtime";

describe("sites runtime helpers", () => {
  it("reads navigation, preview, and domain config from JSON fields", () => {
    const runtime = getSiteRuntimeConfig({
      slug: "clinic-site",
      themeConfig: {
        navigation: [{ label: "Home", kind: "PAGE", pageSlug: "home", sortOrder: 0 }],
        preview: { status: "READY", path: "/preview/clinic-site" }
      },
      brandingJson: {
        domain: { primaryDomain: "www.example.com", sslStatus: "READY", dnsStatus: "READY" }
      }
    });

    expect(runtime.navigation).toHaveLength(1);
    expect(runtime.preview.status).toBe("READY");
    expect(runtime.domain.primaryDomain).toBe("www.example.com");
  });

  it("merges runtime updates into existing theme and branding JSON", () => {
    const merged = mergeSiteRuntimeConfig(
      {
        slug: "launch-site",
        themeConfig: { color: "copper" },
        brandingJson: { logo: "mark.svg" }
      },
      {
        preview: { status: "READY", path: "/preview/launch-site", lastGeneratedAt: null },
        domain: { primaryDomain: "launch.example.com", subdomain: null, sslStatus: "PENDING", dnsStatus: "READY" }
      }
    );

    expect((merged.themeConfig as Record<string, unknown>).color).toBe("copper");
    expect(((merged.themeConfig as Record<string, unknown>).preview as Record<string, unknown>).status).toBe("READY");
    expect((((merged.brandingJson as Record<string, unknown>).domain as Record<string, unknown>).primaryDomain)).toBe("launch.example.com");
  });

  it("warns when a public site lacks navigation and blocks publish without domain", () => {
    const readiness = buildSiteReadiness({
      id: "site_1",
      name: "Launch Site",
      slug: "launch-site",
      status: "PUBLISHED",
      visibility: "PUBLIC",
      pages: [
        {
          id: "page_1",
          slug: "home",
          visibility: "PUBLIC",
          status: "PUBLISHED",
          sections: [{ id: "section_1", sectionKey: "hero" }],
          seoMeta: { title: "Home", description: "Welcome", canonicalUrl: "https://example.com" }
        }
      ]
    });

    expect(readiness.blockers).toContain("Published sites need a primary domain or subdomain.");
    expect(readiness.warnings).toContain("Public sites should define navigation links.");
  });

  it("requires form fields on form pages", () => {
    const readiness = buildPageReadiness({
      id: "page_1",
      title: "Contact",
      slug: "contact",
      pageType: "FORM",
      status: "PREVIEW_READY",
      visibility: "PUBLIC",
      siteId: "site_1",
      sections: [{ id: "section_1", sectionKey: "hero" }],
      seoMeta: {
        title: "Contact",
        description: "Contact us",
        canonicalUrl: "https://example.com/contact"
      }
    });

    expect(readiness.blockers).toContain("Form pages need at least one configured form field.");
  });

  it("extracts page SEO and form config", () => {
    const seo = getPageSeoMeta({
      seoMeta: {
        title: "Pricing",
        description: "Pricing page",
        canonicalUrl: "https://example.com/pricing",
        form: {
          submitLabel: "Send",
          successMessage: "Thanks",
          fields: [{ key: "email", label: "Email", type: "email", required: true }]
        }
      }
    });

    expect(seo.title).toBe("Pricing");
    expect(seo.form?.fields).toHaveLength(1);
  });

  it("builds submission rows from audit payloads", () => {
    const rows = buildSubmissionRows([
      {
        id: "log_1",
        createdAt: new Date("2026-04-14T10:00:00.000Z"),
        payload: JSON.stringify({
          submittedAt: "2026-04-14T10:00:00.000Z",
          submitter: "lead@example.com",
          data: { email: "lead@example.com", company: "Acme" }
        })
      }
    ]);

    expect(rows).toHaveLength(1);
    expect(rows[0].submitter).toBe("lead@example.com");
    expect(rows[0].data.company).toBe("Acme");
  });
});
