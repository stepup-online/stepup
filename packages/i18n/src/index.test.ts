import { describe, expect, it } from "vitest";
import { isLocale, translate } from "./index";

describe("i18n", () => {
  it("recognizes supported locales", () => {
    expect(isLocale("en")).toBe(true);
    expect(isLocale("hi")).toBe(true);
    expect(isLocale("fr")).toBe(false);
  });

  it("falls back to English or the key when a translation is missing", () => {
    expect(translate("hi", "platform.brand")).toBe("StepUp");
    expect(translate("en", "missing.key")).toBe("missing.key");
  });

  it("interpolates tokens in translation strings", () => {
    expect(translate("en", "dashboard.browse_apps", { count: 79 })).toContain("79");
  });
});
