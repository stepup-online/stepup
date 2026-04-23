import { describe, expect, it } from "vitest";
import { calculateBudgetForecastMetrics } from "./budget.service";

describe("budget forecast metrics", () => {
  it("marks forecast over commitment when committed plus actual exceeds allocation", () => {
    expect(
      calculateBudgetForecastMetrics({
        allocated: 100000,
        forecastCommitted: 55000,
        forecastActual: 50000
      })
    ).toMatchObject({
      forecastVariance: 50000,
      forecastUtilizationPercent: 105,
      forecastOverAllocated: false,
      forecastOverCommitted: true
    });
  });

  it("marks forecast over allocation when projected actuals exceed allocation", () => {
    expect(
      calculateBudgetForecastMetrics({
        allocated: 80000,
        forecastCommitted: 10000,
        forecastActual: 90000
      })
    ).toMatchObject({
      forecastVariance: -10000,
      forecastOverAllocated: true,
      forecastOverCommitted: true
    });
  });

  it("returns a stable zero posture for empty allocations", () => {
    expect(
      calculateBudgetForecastMetrics({
        allocated: 0,
        forecastCommitted: 0,
        forecastActual: 0
      })
    ).toMatchObject({
      forecastVariance: 0,
      forecastUtilizationPercent: 0,
      forecastOverAllocated: false,
      forecastOverCommitted: false
    });
  });
});
