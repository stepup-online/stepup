import { describe, expect, it } from "vitest";
import { buildNormalizedRowData, buildTableAutomation, normalizeTableConfig } from "./tables.service";

describe("tables helpers", () => {
  it("normalizes config defaults", () => {
    const config = normalizeTableConfig({});

    expect(config.publicForm.enabled).toBe(false);
    expect(config.generatedApi.allowRead).toBe(true);
    expect(config.automation.staleAfterDays).toBe(30);
  });

  it("coerces typed row values and computes formulas", () => {
    const row = buildNormalizedRowData(
      [
        { key: "amount", name: "Amount", type: "number", isRequired: true },
        { key: "active", name: "Active", type: "boolean", isRequired: false },
        { key: "contact_email", name: "Contact email", type: "email", isRequired: false },
        { key: "labels", name: "Labels", type: "multiselect", isRequired: false, options: { choices: ["A", "B"] } },
        { key: "summary", name: "Summary", type: "formula", isRequired: false, options: { formula: "{amount} units" } }
      ],
      {
        amount: "42",
        active: "yes",
        contact_email: "USER@EXAMPLE.COM",
        labels: "A,B"
      }
    );

    expect(row).toMatchObject({
      amount: 42,
      active: true,
      contact_email: "user@example.com",
      labels: ["A", "B"],
      summary: "42 units"
    });
  });

  it("builds automation suggestions from config and stale rows", () => {
    const automation = buildTableAutomation(
      {
        id: "table-1",
        name: "Leads",
        slug: "leads",
        description: "Lead capture",
        publicFormToken: null,
        generatedApiToken: null,
        configJson: {
          publicForm: { enabled: true, visibleFieldKeys: [] },
          generatedApi: { enabled: false, allowCreate: false, allowRead: true },
          automation: { enabled: true, staleAfterDays: 7, requireRequiredFieldCoverage: true }
        },
        fields: [{ key: "name", name: "Name", type: "text", isRequired: true }],
        rows: []
      },
      [
        {
          id: "row-1",
          updatedAt: "2026-03-01T00:00:00.000Z",
          data: { name: "Asha" }
        }
      ],
      new Date("2026-04-14T00:00:00.000Z")
    );

    expect(automation.suggestions.some((item) => item.type === "ADD_FORM_FIELDS")).toBe(true);
    expect(automation.suggestions.some((item) => item.type === "ENABLE_API")).toBe(true);
    expect(automation.suggestions.some((item) => item.type === "REFRESH_STALE_ROWS")).toBe(true);
  });
});
