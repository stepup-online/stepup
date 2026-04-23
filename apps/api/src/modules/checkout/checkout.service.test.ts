import { describe, expect, it } from "vitest";
import {
  buildCheckoutCollectionFollowUp,
  buildCheckoutReconciliationAssessment
} from "./checkout.service";

describe("checkout reconciliation assessment", () => {
  it("flags provider-paid amounts that are not fully posted internally", () => {
    expect(
      buildCheckoutReconciliationAssessment({
        status: "LIVE",
        paymentProvider: "RAZORPAY",
        paymentReference: "plink_123",
        paymentLinkStatus: "PAID",
        providerAmountPaid: 1000,
        collectedAmount: 0,
        outstandingAmount: 1000,
        providerLastSyncedAt: "2026-04-01T00:00:00.000Z"
      })
    ).toEqual({
      status: "ATTENTION",
      reasons: ["Provider reports paid funds beyond the receipts recorded in Checkout."],
      suggestedAction: "SYNC_PROVIDER"
    });
  });

  it("marks live unpaid pages without provider linkage as unlinked", () => {
    expect(
      buildCheckoutReconciliationAssessment({
        status: "LIVE",
        paymentProvider: null,
        paymentReference: null,
        paymentLinkStatus: null,
        providerAmountPaid: 0,
        collectedAmount: 0,
        outstandingAmount: 850
      })
    ).toEqual({
      status: "UNLINKED",
      reasons: ["Open collection is not linked to a provider-backed payment reference."],
      suggestedAction: "REVIEW_COLLECTION"
    });
  });
});

describe("checkout collection follow-up", () => {
  it("queues immediate refresh for expired open payment links", () => {
    const now = new Date("2026-04-01T00:00:00.000Z");
    expect(
      buildCheckoutCollectionFollowUp({
        status: "LIVE",
        collectedAmount: 0,
        outstandingAmount: 1000,
        createdAt: "2026-03-25T00:00:00.000Z",
        paymentLinkExpiresAt: "2026-03-31T00:00:00.000Z",
        now
      })
    ).toEqual({
      stage: "REFRESH_LINK",
      nextFollowUpAt: now,
      shouldQueueNow: true
    });
  });

  it("marks stale live collections for manual follow-up", () => {
    expect(
      buildCheckoutCollectionFollowUp({
        status: "LIVE",
        collectedAmount: 0,
        outstandingAmount: 1000,
        createdAt: "2026-03-20T00:00:00.000Z",
        paymentLinkExpiresAt: "2026-04-20T00:00:00.000Z",
        staleCollectionDays: 7,
        followUpLeadDays: 2,
        now: new Date("2026-04-01T00:00:00.000Z")
      })
    ).toMatchObject({
      stage: "COLLECTION_FOLLOW_UP",
      shouldQueueNow: true
    });
  });

  it("stops follow-up once the collection is settled", () => {
    expect(
      buildCheckoutCollectionFollowUp({
        status: "PAID",
        collectedAmount: 1000,
        outstandingAmount: 0,
        createdAt: "2026-03-20T00:00:00.000Z",
        now: new Date("2026-04-01T00:00:00.000Z")
      })
    ).toEqual({
      stage: "SETTLED",
      nextFollowUpAt: null,
      shouldQueueNow: false
    });
  });
});
