import { describe, expect, it } from "vitest";
import {
  assertValidTransition,
  buildSpendReceiptExtraction,
  deriveSpendAutomationState,
  evaluateSpendPolicy
} from "./spend.service";

describe("spend policy evaluation", () => {
  it("requires card identity on card spend", () => {
    expect(
      evaluateSpendPolicy({
        amount: 500,
        category: "Travel",
        spendMode: "CARD",
        receiptAssetId: "asset-1"
      })
    ).toMatchObject({
      policyStatus: "REVIEW"
    });
  });
});

describe("spend receipt extraction", () => {
  it("builds extracted receipt metadata from the uploaded asset context", () => {
    expect(
      buildSpendReceiptExtraction({
        name: "uber-trip-april.pdf",
        contentType: "application/pdf",
        merchant: "Uber",
        amount: 2450,
        category: "Travel"
      })
    ).toMatchObject({
      sourceName: "uber-trip-april.pdf",
      extractedMerchant: "Uber",
      extractedAmount: 2450,
      extractedCategory: "TRAVEL"
    });
  });
});

describe("spend automation state", () => {
  it("moves to ready for reimbursement after approval", () => {
    expect(
      deriveSpendAutomationState({
        status: "APPROVED",
        policyStatus: "CLEAR",
        receiptAssetId: "asset-1",
        approvedAt: "2026-04-01T00:00:00.000Z"
      })
    ).toBe("READY_FOR_REIMBURSEMENT");
  });
});

describe("assertValidTransition", () => {
  it("allows transition from PENDING to APPROVED", () => {
    expect(() => assertValidTransition("PENDING", "APPROVED")).not.toThrow();
  });

  it("allows transition from PENDING to FLAGGED", () => {
    expect(() => assertValidTransition("PENDING", "FLAGGED")).not.toThrow();
  });

  it("allows transition from FLAGGED to PENDING", () => {
    expect(() => assertValidTransition("FLAGGED", "PENDING")).not.toThrow();
  });

  it("allows transition from FLAGGED to APPROVED", () => {
    expect(() => assertValidTransition("FLAGGED", "APPROVED")).not.toThrow();
  });

  it("allows transition from APPROVED to FLAGGED", () => {
    expect(() => assertValidTransition("APPROVED", "FLAGGED")).not.toThrow();
  });

  it("allows transition from APPROVED to REIMBURSED", () => {
    expect(() => assertValidTransition("APPROVED", "REIMBURSED")).not.toThrow();
  });

  it("allows same status transition", () => {
    expect(() => assertValidTransition("PENDING", "PENDING")).not.toThrow();
    expect(() => assertValidTransition("APPROVED", "APPROVED")).not.toThrow();
  });

  it("throws error for invalid transition from REIMBURSED to PENDING", () => {
    expect(() => assertValidTransition("REIMBURSED", "PENDING")).toThrow(
      "Spend request cannot move from REIMBURSED to PENDING."
    );
  });

  it("throws error for invalid transition from PENDING to REIMBURSED", () => {
    expect(() => assertValidTransition("PENDING", "REIMBURSED")).toThrow(
      "Spend request cannot move from PENDING to REIMBURSED."
    );
  });

  it("throws error for unknown status", () => {
    expect(() => assertValidTransition("UNKNOWN", "APPROVED")).toThrow();
  });
});
