import { describe, expect, it } from "vitest";
import {
  applyMailRuleToMessage,
  buildMailThreadReplyAssist,
  doesMailRuleMatch,
  normalizeMailAttachments
} from "./mail.service";
import { applySignatureToMailBodies } from "./mail.transport";

describe("mail attachment normalization", () => {
  it("drops invalid attachments and keeps metadata", () => {
    expect(
      normalizeMailAttachments([
        null,
        { name: "Invoice.pdf", url: "https://example.com/invoice.pdf", contentType: "application/pdf", sizeBytes: 1200, inline: false },
        { name: "" }
      ])
    ).toEqual([
      {
        name: "Invoice.pdf",
        url: "https://example.com/invoice.pdf",
        contentType: "application/pdf",
        sizeBytes: 1200,
        inline: false
      }
    ]);
  });
});

describe("mail rule automation", () => {
  it("matches inbox rules against sender and attachment posture", () => {
    expect(
      doesMailRuleMatch(
        {
          isActive: true,
          fromContains: "billing@vendor.com",
          hasAttachments: true
        },
        {
          accountId: "acc_1",
          fromEmail: "billing@vendor.com",
          subject: "April invoice",
          bodyText: "Please review the attached invoice",
          attachments: [{ name: "Invoice.pdf" }]
        }
      )
    ).toBe(true);
  });

  it("builds message updates from a matching rule", () => {
    const applied = applyMailRuleToMessage(
      {
        actionFolder: "BILLING",
        actionMarkRead: true,
        actionStar: true,
        actionAiCategory: "Billing",
        actionSnoozeHours: 6
      },
      {
        folder: "INBOX",
        isRead: false,
        isStarred: false,
        aiCategory: "General"
      },
      new Date("2026-04-01T00:00:00.000Z")
    );

    expect(applied.actions).toEqual(["move:BILLING", "mark_read", "star", "categorize:Billing", "snooze:6h"]);
    expect(applied.data).toMatchObject({
      folder: "BILLING",
      isRead: true,
      isStarred: true,
      aiCategory: "Billing",
      snoozedUntil: new Date("2026-04-01T06:00:00.000Z")
    });
  });
});

describe("mail reply assistance", () => {
  it("builds a reply draft from thread context and knowledge hits", () => {
    expect(
      buildMailThreadReplyAssist({
        thread: {
          subject: "Access issue after password reset",
          participants: ["support@stepup.test"],
          items: [
            { fromEmail: "user@example.com", bodyText: "I still cannot sign in after resetting my password." }
          ]
        },
        knowledge: [
          { title: "Password reset troubleshooting", category: "Account", score: 14, slug: "password-reset" }
        ]
      })
    ).toMatchObject({
      subject: "Re: Access issue after password reset"
    });
  });
});

describe("mail transport signature handling", () => {
  it("appends the current mailbox signature at send time", () => {
    expect(
      applySignatureToMailBodies({
        bodyText: "Hello there",
        bodyHtml: "<p>Hello there</p>",
        signatureText: "StepUp Support"
      })
    ).toMatchObject({
      text: "Hello there\n\nStepUp Support"
    });
  });
});
