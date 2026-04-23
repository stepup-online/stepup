import { describe, expect, it } from "vitest";
import {
  appCategories,
  appRegistry,
  appSummary,
  buildModuleRegistry,
  buildSectionRegistry,
  buildStarterPackRegistry,
  buildTemplateRegistry,
  getAppBySlug,
  getBuildRuntimeRegistry
} from "./index";

describe("app registry", () => {
  it("keeps summary counts in sync with registry data", () => {
    expect(appSummary.totalApps).toBe(appRegistry.length);
    expect(appSummary.totalCategories).toBe(appCategories.length);
  });

  it("keeps app slugs unique", () => {
    const slugs = appRegistry.map((app) => app.slug);
    expect(new Set(slugs).size).toBe(slugs.length);
  });

  it("resolves key apps by slug", () => {
    expect(getAppBySlug("automate")?.name).toBe("StepUp Automate");
    expect(getAppBySlug("voice")?.status).toBe("foundation");
    expect(getAppBySlug("spend")?.status).toBe("foundation");
    expect(getAppBySlug("budget")?.status).toBe("foundation");
    expect(getAppBySlug("bank-recon")?.status).toBe("foundation");
    expect(getAppBySlug("checkout")?.status).toBe("foundation");
    expect(getAppBySlug("billing")?.status).toBe("foundation");
    expect(getAppBySlug("does-not-exist")).toBeUndefined();
  });

  it("keeps the build runtime registry summary in sync", () => {
    const registry = getBuildRuntimeRegistry();

    expect(registry.summary.moduleCount).toBe(buildModuleRegistry.length);
    expect(registry.summary.templateCount).toBe(buildTemplateRegistry.length);
    expect(registry.summary.sectionCount).toBe(buildSectionRegistry.length);
    expect(registry.summary.starterPackCount).toBe(buildStarterPackRegistry.length);
  });

  it("keeps starter pack references aligned with declared modules, templates, and sections", () => {
    const moduleKeys = new Set(buildModuleRegistry.map((module) => module.moduleKey));
    const templateTypes = new Set(buildTemplateRegistry.map((template) => template.templateType));
    const sectionKeys = new Set(buildSectionRegistry.map((section) => section.sectionKey));

    for (const starterPack of buildStarterPackRegistry) {
      expect(starterPack.moduleKeys.every((moduleKey) => moduleKeys.has(moduleKey))).toBe(true);
      expect(starterPack.templateTypes.every((templateType) => templateTypes.has(templateType))).toBe(true);
      expect(starterPack.sectionKeys.every((sectionKey) => sectionKeys.has(sectionKey))).toBe(true);
    }
  });
});
