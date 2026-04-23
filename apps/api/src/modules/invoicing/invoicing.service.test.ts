import { describe, expect, it } from "vitest";
import { buildInvoiceCollectionControl } from "./invoicing.service";

describe("invoice collection control", () => {
  it("marks sent invoices overdue after the configured threshold", () => {
    expect(
      buildInvoiceCollectionControl({
        status: "SENT",
        dueDate: "2026-03-20T00:00:00.000Z",
        outstandingAmount: 1200,
        overdueDays: 7,
        now: new Date("2026-04-01T00:00:00.000Z")
      })
    ).toMatchObject({
      stage: "OVERDUE",
      shouldMarkOverdue: true,
      shouldScheduleReminder: true
    });
  });

  it("flags expired payment links on still-open invoices", () => {
    expect(
      buildInvoiceCollectionControl({
        status: "OVERDUE",
        dueDate: "2026-03-28T00:00:00.000Z",
        paymentLinkExpiresAt: "2026-03-30T00:00:00.000Z",
        outstandingAmount: 1200,
        now: new Date("2026-04-01T00:00:00.000Z")
      })
    ).toMatchObject({
      stage: "LINK_EXPIRED"
    });
  });

  it("stops reminders once no outstanding amount remains", () => {
    expect(
      buildInvoiceCollectionControl({
        status: "PAID",
        dueDate: "2026-03-20T00:00:00.000Z",
        outstandingAmount: 0,
        now: new Date("2026-04-01T00:00:00.000Z")
      })
    ).toEqual({
      stage: "SETTLED",
      shouldMarkOverdue: false,
      shouldScheduleReminder: false,
      nextReminderAt: null,
      reasons: []
    });
  });
});
