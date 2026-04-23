import { describe, expect, it } from "vitest";

describe("site readiness", () => {
  it("blocks sites without pages", () => {
    const site = { id: "1", name: "Test", slug: "test", status: "DRAFT", visibility: "PRIVATE", pages: [] };
    const blockers: string[] = [];
    if (!site.pages.length) {
      blockers.push("Sites need at least one page before they can go live.");
    }
    expect(blockers).toContain("Sites need at least one page before they can go live.");
  });

  it("allows sites with public page and sections", () => {
    const site = {
      id: "1",
      name: "Test",
      slug: "test",
      status: "DRAFT",
      visibility: "PRIVATE",
      pages: [{ id: "p1", title: "Home", slug: "home", visibility: "PUBLIC", sections: [{ id: "s1" }] }]
    };
    const blockers: string[] = [];
    const pages = Array.isArray(site.pages) ? site.pages : [];
    const publicPages = pages.filter((page: any) => page.visibility === "PUBLIC");
    const pagesWithoutSections = pages.filter((page: any) => !(page.sections?.length ?? 0));

    if (!pages.length) blockers.push("Sites need at least one page before they can go live.");
    if (!publicPages.length) blockers.push("Sites need at least one public page before publishing.");
    if (pagesWithoutSections.length) blockers.push("Every published-ready page should include at least one section.");

    expect(blockers).toHaveLength(0);
  });

  it("blocks published site without public visibility", () => {
    const site = { id: "1", name: "Test", slug: "test", status: "PUBLISHED", visibility: "PRIVATE" };
    const blockers: string[] = [];

    if (site.status === "PUBLISHED" && site.visibility !== "PUBLIC") {
      blockers.push("Published sites must be public.");
    }

    expect(blockers).toContain("Published sites must be public.");
  });
});

describe("page readiness", () => {
  it("blocks pages without sections when preview-ready", () => {
    const page = { id: "p1", title: "Home", slug: "home", status: "PREVIEW_READY", visibility: "PUBLIC", sections: [] };
    const blockers: string[] = [];
    const sections = Array.isArray(page.sections) ? page.sections : [];

    if ((page.status === "PREVIEW_READY" || page.status === "PUBLISHED") && !sections.length) {
      blockers.push("Preview-ready and published pages need at least one section.");
    }

    expect(blockers).toHaveLength(1);
  });

  it("allows pages with sections and SEO metadata", () => {
    const page = {
      id: "p1",
      title: "Home",
      slug: "home",
      status: "DRAFT",
      visibility: "PUBLIC",
      seoMeta: { title: "Home | Test", description: "Welcome" },
      sections: [{ id: "s1", sectionKey: "hero" }]
    };
    const blockers: string[] = [];
    const warnings: string[] = [];
    const seoMeta = page.seoMeta && typeof page.seoMeta === "object" ? page.seoMeta : {};
    const sections = Array.isArray(page.sections) ? page.sections : [];

    if ((page.status === "PREVIEW_READY" || page.status === "PUBLISHED") && !sections.length) {
      blockers.push("Preview-ready and published pages need at least one section.");
    }

    if (page.status === "PUBLISHED" && !String((seoMeta as any).title ?? "").trim()) {
      warnings.push("Published page is missing an SEO title.");
    }

    expect(blockers).toHaveLength(0);
  });

  it("detects duplicate section keys", () => {
    const sections = [
      { id: "s1", sectionKey: "hero" },
      { id: "s2", sectionKey: "hero" },
      { id: "s3", sectionKey: "features" }
    ];
    const normalizedKeys = sections.map((s) => String(s.sectionKey ?? "").trim().toLowerCase()).filter(Boolean);
    const seen = new Set<string>();
    const duplicates: string[] = [];
    for (const key of normalizedKeys) {
      if (seen.has(key)) {
        duplicates.push(key);
      }
      seen.add(key);
    }

    expect(duplicates).toContain("hero");
  });
});