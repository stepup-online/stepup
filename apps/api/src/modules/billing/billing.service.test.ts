import { describe, expect, it } from "vitest";
import {
  buildBillingRevenueRecognition,
  normalizeDunningReminderDays
} from "./billing.service";

describe("billing dunning policy helpers", () => {
  it("normalizes and sorts reminder days", () => {
    expect(normalizeDunningReminderDays([7, 0, 3, 7, null as any])).toEqual([0, 3, 7]);
  });
});

describe("billing revenue recognition", () => {
  it("fully recognizes one-time revenue immediately", () => {
    expect(
      buildBillingRevenueRecognition({
        interval: "One-time",
        amount: 1200,
        collectedAt: "2026-03-01T00:00:00.000Z",
        now: new Date("2026-03-15T00:00:00.000Z")
      })
    ).toMatchObject({
      recognizedRevenue: 1200,
      deferredRevenue: 0
    });
  });

  it("spreads annual revenue over the recognition schedule", () => {
    expect(
      buildBillingRevenueRecognition({
        interval: "Annual",
        amount: 1200,
        collectedAt: "2026-01-10T00:00:00.000Z",
        now: new Date("2026-03-20T00:00:00.000Z")
      })
    ).toMatchObject({
      recognizedRevenue: 300,
      deferredRevenue: 900
    });
  });
});
