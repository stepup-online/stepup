import { describe, expect, it } from "vitest";
import {
  assertRecipientDomainsAllowed,
  buildScheduleSummary,
  inferScheduleCadence,
  normalizeReportGovernance,
  validatePublicShareViewer
} from "./reports.service";

describe("reports scheduling helpers", () => {
  it("keeps legacy cadence inference for old phrase-based schedules", () => {
    expect(inferScheduleCadence("Every Monday 09:00").cadence).toBe("WEEKLY");
    expect(inferScheduleCadence("Monthly filing prep").cadence).toBe("MONTHLY");
    expect(inferScheduleCadence("Daily at 8 AM").cadence).toBe("DAILY");
    expect(inferScheduleCadence("").cadence).toBe("MANUAL");
  });

  it("marks structured scheduled reports due when there is no successful generation yet", () => {
    expect(
      buildScheduleSummary({
        scheduleEnabled: true,
        scheduleCadence: "WEEKLY",
        scheduleDayOfWeek: 5,
        scheduleHour: 17,
        scheduleMinute: 0,
        lastGeneratedAt: null
      })
    ).toMatchObject({
      enabled: true,
      cadence: "WEEKLY",
      isDue: true
    });
  });

  it("marks structured weekly reports as due after the scheduled slot passes", () => {
    const eightDaysAgo = new Date(Date.now() - 8 * 24 * 60 * 60 * 1000);
    const summary = buildScheduleSummary({
      scheduleEnabled: true,
      scheduleCadence: "WEEKLY",
      scheduleDayOfWeek: new Date().getDay(),
      scheduleHour: 0,
      scheduleMinute: 0,
      lastGeneratedAt: eightDaysAgo
    });

    expect(summary.enabled).toBe(true);
    expect(summary.cadence).toBe("WEEKLY");
    expect(summary.isDue).toBe(true);
  });

  it("does not mark recently generated structured daily reports as due", () => {
    const twoHoursAgo = new Date(Date.now() - 2 * 60 * 60 * 1000);
    const summary = buildScheduleSummary({
      scheduleEnabled: true,
      scheduleCadence: "DAILY",
      scheduleHour: 23,
      scheduleMinute: 59,
      lastGeneratedAt: twoHoursAgo
    });

    expect(summary.enabled).toBe(true);
    expect(summary.cadence).toBe("DAILY");
    expect(summary.isDue).toBe(false);
  });

  it("falls back to legacy schedules for older report definitions", () => {
    const summary = buildScheduleSummary({
      schedule: "Every Monday 09:00",
      lastGeneratedAt: null
    });

    expect(summary.enabled).toBe(true);
    expect(summary.cadence).toBe("WEEKLY");
    expect(summary.label).toBe("Every Monday 09:00");
  });

  it("returns next scheduled run metadata for structured schedules", () => {
    const summary = buildScheduleSummary({
      scheduleEnabled: true,
      scheduleCadence: "MONTHLY",
      scheduleDayOfMonth: 31,
      scheduleHour: 18,
      scheduleMinute: 0,
      lastGeneratedAt: new Date()
    });

    expect(summary.enabled).toBe(true);
    expect(summary.nextRunAt).toBeInstanceOf(Date);
    expect(summary.lastScheduledAt).toBeInstanceOf(Date);
  });

  it("does not mark schedules due before the configured start date", () => {
    const summary = buildScheduleSummary({
      scheduleEnabled: true,
      scheduleCadence: "DAILY",
      scheduleHour: 9,
      scheduleMinute: 0,
      scheduleStartDate: new Date(Date.now() + 2 * 24 * 60 * 60 * 1000),
      lastGeneratedAt: null
    });

    expect(summary.isDue).toBe(false);
    expect(summary.windowStatus).toBe("BEFORE_START");
    expect(summary.dueReason).toContain("Schedule starts on");
  });

  it("stops due scheduling after the configured end date", () => {
    const summary = buildScheduleSummary({
      scheduleEnabled: true,
      scheduleCadence: "WEEKLY",
      scheduleDayOfWeek: new Date().getDay(),
      scheduleHour: 9,
      scheduleMinute: 0,
      scheduleEndDate: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000),
      lastGeneratedAt: new Date(Date.now() - 10 * 24 * 60 * 60 * 1000)
    });

    expect(summary.isDue).toBe(false);
    expect(summary.windowStatus).toBe("ENDED");
    expect(summary.nextRunAt).toBeNull();
  });
});

describe("report recipient policy", () => {
  it("allows recipients inside the configured domain allowlist", () => {
    expect(
      assertRecipientDomainsAllowed(["ops@company.com", "finance@company.com"], ["company.com"]).allowed
    ).toEqual(["ops@company.com", "finance@company.com"]);
  });

  it("blocks recipients outside the configured domain allowlist", () => {
    expect(() => assertRecipientDomainsAllowed(["ops@gmail.com"], ["company.com"])).toThrow(
      "Recipient domain policy blocked"
    );
  });
});

describe("report governance helpers", () => {
  it("normalizes governance emails and flags", () => {
    expect(
      normalizeReportGovernance({
        approvalRequiredForDelivery: true,
        approvalEscalationEmails: [" Ops@Company.com ", "ops@company.com"],
        publicShareRequireRecipientMatch: true,
        publicShareAllowedViewerEmails: ["Board@company.com"]
      })
    ).toEqual({
      approvalRequiredForDelivery: true,
      approvalRequiredForPublicShare: false,
      approvalEscalationEmails: ["ops@company.com"],
      publicShareRequireRecipientMatch: true,
      publicShareAllowedViewerEmails: ["board@company.com"]
    });
  });

  it("requires exact viewer email matching for restricted public shares", () => {
    expect(() =>
      validatePublicShareViewer({
        recipientEmail: "unknown@company.com",
        requireRecipientMatch: true,
        configuredRecipients: ["finance@company.com"],
        allowedViewerEmails: ["board@company.com"],
        allowedRecipientDomains: ["company.com"]
      })
    ).toThrow("Shared report recipient email does not match.");
  });

  it("accepts allowed viewer emails for restricted public shares", () => {
    expect(
      validatePublicShareViewer({
        recipientEmail: "board@company.com",
        requireRecipientMatch: true,
        configuredRecipients: ["finance@company.com"],
        allowedViewerEmails: ["board@company.com"],
        allowedRecipientDomains: ["company.com"]
      })
    ).toMatchObject({
      recipientEmail: "board@company.com",
      matchedAgainst: "VIEWER_ALLOWLIST"
    });
  });
});
