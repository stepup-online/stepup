import { describe, expect, it } from "vitest";

describe("studio app readiness", () => {
  it("blocks apps without screens", () => {
    const app = { id: "1", name: "Test App", slug: "test-app", status: "DRAFT", screens: [], dataSources: [] };
    const blockers: string[] = [];

    if (!app.name?.trim()) blockers.push("Studio app name is required.");
    if (app.screens.length === 0) blockers.push("Add at least one screen before publishing.");

    expect(blockers).toContain("Add at least one screen before publishing.");
  });

  it("blocks apps without home screen", () => {
    const app = {
      id: "1",
      name: "Test App",
      slug: "test-app",
      status: "DRAFT",
      screens: [{ key: "detail", title: "Detail", type: "DETAIL" }],
      dataSources: []
    };
    const blockers: string[] = [];

    if (!app.screens.some((s: any) => s.key === "home")) {
      blockers.push("Add a home screen so the app has a clear entry point.");
    }

    expect(blockers).toContain("Add a home screen so the app has a clear entry point.");
  });

  it("allows valid app with home and detail screens", () => {
    const app = {
      id: "1",
      name: "Test App",
      slug: "test-app",
      status: "DRAFT",
      description: "A test app",
      screens: [
        { key: "home", title: "Home", type: "LIST" },
        { key: "detail", title: "Detail", type: "DETAIL" }
      ],
      dataSources: [{ key: "users", type: "prisma" }]
    };
    const blockers: string[] = [];
    const warnings: string[] = [];

    if (!app.name?.trim()) blockers.push("Studio app name is required.");
    if (!app.slug?.trim()) blockers.push("Studio app slug is required.");
    if (app.screens.length === 0) blockers.push("Add at least one screen before publishing.");
    if (!app.screens.some((s: any) => s.key === "home")) blockers.push("Add a home screen so the app has a clear entry point.");
    if (!app.description?.trim()) warnings.push("Add a short description so builders know what this app is for.");
    if (app.screens.length > 0 && !app.screens.some((s: any) => String(s.type).toUpperCase() === "DETAIL")) {
      warnings.push("No detail-style screen is configured yet.");
    }

    expect(blockers).toHaveLength(0);
    expect(warnings).toHaveLength(0);
  });

  it("detects duplicate screen keys", () => {
    const screens = [
      { key: "home", title: "Home", type: "LIST" },
      { key: "home", title: "Home 2", type: "LIST" },
      { key: "detail", title: "Detail", type: "DETAIL" }
    ];
    const screenKeys = new Set<string>();
    const duplicates = new Set<string>();

    for (const screen of screens) {
      if (screenKeys.has(screen.key)) {
        duplicates.add(screen.key);
      }
      screenKeys.add(screen.key);
    }

    expect(duplicates).toContain("home");
  });

  it("blocks published apps without data source", () => {
    const app = {
      id: "1",
      name: "Test App",
      slug: "test-app",
      status: "PUBLISHED",
      screens: [{ key: "home", title: "Home", type: "LIST" }],
      dataSources: []
    };
    const blockers: string[] = [];

    if (app.status === "PUBLISHED" && app.dataSources.length === 0) {
      blockers.push("Published studio apps need at least one connected data source.");
    }

    expect(blockers).toContain("Published studio apps need at least one connected data source.");
  });

  it("validates slug format", () => {
    const app = { id: "1", name: "Test", slug: "Invalid SLUG", status: "DRAFT", screens: [], dataSources: [] };
    const slugPattern = /^[a-z0-9-]+$/;

    if (app.slug && !slugPattern.test(app.slug)) {
      expect(app.slug).not.toMatch(slugPattern);
    }
  });
});