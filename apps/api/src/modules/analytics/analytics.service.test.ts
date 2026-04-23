import { describe, expect, it } from "vitest";
import { buildSemanticMetricCatalog, resolveMetricValue } from "./analytics.service";

describe("analytics helpers", () => {
  const summary = {
    totalDashboards: 3,
    totalWidgets: 9,
    openDeskTickets: 12,
    overdueInvoices: 4,
    pausedAutomations: 2
  };

  it("builds a shared semantic metric catalog", () => {
    const catalog = buildSemanticMetricCatalog(summary);

    expect(catalog).toHaveLength(5);
    expect(catalog[0].key).toBe("desk_open");
    expect(catalog.some((item) => item.key === "invoice_overdue")).toBe(true);
  });

  it("resolves metric values from the semantic layer", () => {
    const metric = resolveMetricValue("automation_paused", summary);

    expect(metric.metric).toBe("Paused automations");
    expect(metric.value).toBe(2);
    expect(metric.sourceModule).toBe("automate");
  });
});
