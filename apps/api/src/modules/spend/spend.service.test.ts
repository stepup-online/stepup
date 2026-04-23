import { describe, expect, it } from "vitest";
import {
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
