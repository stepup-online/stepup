import { describe, expect, it } from "vitest";
import { selectBudgetAlertCandidates } from "./budget.alerts";

describe("budget alert selection", () => {
  it("selects high-risk, locked, over-allocated, and over-committed lines", () => {
    const candidates = selectBudgetAlertCandidates([
      { id: "1", team: "Ops", owner: "A", period: "MONTH", riskLevel: "LOW" },
      { id: "2", team: "Finance", owner: "B", period: "MONTH", riskLevel: "HIGH" },
      { id: "3", team: "Support", owner: "C", period: "MONTH", status: "LOCKED" },
      { id: "4", team: "Product", owner: "D", period: "MONTH", overAllocated: true },
      { id: "5", team: "Sales", owner: "E", period: "MONTH", overCommitted: true }
    ]);

    expect(candidates.map((item) => item.id)).toEqual(["2", "3", "4", "5"]);
  });

  it("ignores clean low-risk lines", () => {
    const candidates = selectBudgetAlertCandidates([
      {
        id: "1",
        team: "Ops",
        owner: "A",
        period: "MONTH",
        riskLevel: "MEDIUM",
        overAllocated: false,
        overCommitted: false,
        status: "ACTIVE"
      }
    ]);

    expect(candidates).toEqual([]);
  });
});
