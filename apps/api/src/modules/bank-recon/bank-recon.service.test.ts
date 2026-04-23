import { describe, expect, it } from "vitest";
import { classifyBankReconException } from "./bank-recon.service";

describe("bank reconciliation exception control", () => {
  it("flags missing-reference lines", () => {
    expect(
      classifyBankReconException({
        status: "OPEN",
        reference: "",
        amount: 1200,
        txnDate: "2026-04-01T00:00:00.000Z"
      })
    ).toMatchObject({
      exceptionCategory: "MISSING_REFERENCE"
    });
  });

  it("flags low-confidence auto matches for review", () => {
    expect(
      classifyBankReconException({
        status: "REVIEW",
        reference: "INV-1001",
        amount: 1200,
        autoMatchConfidence: 0.6,
        txnDate: "2026-04-01T00:00:00.000Z"
      })
    ).toMatchObject({
      exceptionCategory: "LOW_CONFIDENCE",
      autoMatchConfidence: 0.6
    });
  });

  it("flags amount variances when matched amount differs", () => {
    expect(
      classifyBankReconException({
        status: "REVIEW",
        reference: "INV-1001",
        amount: 1200,
        matchedAmount: 1000,
        txnDate: "2026-04-01T00:00:00.000Z"
      })
    ).toMatchObject({
      exceptionCategory: "AMOUNT_VARIANCE",
      varianceAmount: 200
    });
  });
});
