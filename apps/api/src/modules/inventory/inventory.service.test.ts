import { describe, expect, it } from "vitest";
import { buildInventoryExecutionControl } from "./inventory.service";

describe("inventory execution control", () => {
  it("prioritizes replenishment when forecasted lead-time demand exceeds stock", () => {
    expect(
      buildInventoryExecutionControl({
        currentStock: 20,
        reorderLevel: 10,
        safetyStock: 5,
        avgDailyOutbound: 4,
        forecastDailyDemand: 6,
        leadTimeDays: 7,
        lastCycleCountAt: "2026-03-20T00:00:00.000Z",
        cycleCountCadenceDays: 30,
        now: new Date("2026-04-01T00:00:00.000Z")
      })
    ).toMatchObject({
      executionStage: "REPLENISH"
    });
  });

  it("prioritizes cycle count when the cadence is overdue", () => {
    expect(
      buildInventoryExecutionControl({
        currentStock: 100,
        reorderLevel: 20,
        safetyStock: 5,
        avgDailyOutbound: 1,
        forecastDailyDemand: 1,
        leadTimeDays: 7,
        lastCycleCountAt: "2026-01-01T00:00:00.000Z",
        cycleCountCadenceDays: 30,
        now: new Date("2026-04-01T00:00:00.000Z")
      })
    ).toMatchObject({
      executionStage: "CYCLE_COUNT"
    });
  });

  it("stays healthy when stock cover and cycle count are in good shape", () => {
    expect(
      buildInventoryExecutionControl({
        currentStock: 200,
        reorderLevel: 20,
        safetyStock: 10,
        avgDailyOutbound: 2,
        forecastDailyDemand: 2,
        leadTimeDays: 7,
        lastCycleCountAt: "2026-03-20T00:00:00.000Z",
        cycleCountCadenceDays: 30,
        now: new Date("2026-04-01T00:00:00.000Z")
      })
    ).toMatchObject({
      executionStage: "HEALTHY"
    });
  });
});
