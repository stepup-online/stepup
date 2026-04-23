import { describe, expect, it, vi } from "vitest";
import { buildPurchasePaymentControl, normalizePurchaseApprovalRequired } from "./purchase.service";

describe("purchase approval normalization", () => {
  it("treats only truthy approval flags as required", () => {
    expect(normalizePurchaseApprovalRequired(true)).toBe(true);
    expect(normalizePurchaseApprovalRequired(false)).toBe(false);
    expect(normalizePurchaseApprovalRequired(undefined)).toBe(false);
  });
});

describe("purchase payment control", () => {
  it("counts payable and overdue verified bills", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-04-01T00:00:00.000Z"));

    expect(
      buildPurchasePaymentControl([
        {
          status: "VERIFIED",
          matchingStatus: "MATCHED",
          paymentStatus: "UNPAID",
          paymentDueDate: "2026-03-25T00:00:00.000Z"
        },
        {
          status: "VERIFIED",
          matchingStatus: "MATCHED",
          paymentStatus: "PAID",
          paymentDueDate: "2026-03-20T00:00:00.000Z"
        },
        {
          status: "REVIEW",
          matchingStatus: "EXCEPTION",
          paymentStatus: "UNPAID"
        }
      ])
    ).toMatchObject({
      liveBills: 3,
      payableBills: 2,
      unpaidBills: 1,
      overdueBills: 1,
      readyToPay: true
    });

    vi.useRealTimers();
  });
});
