import { describe, expect, it } from "vitest";
import {
  buildPeriodWorkflow,
  getPeriodRange,
  getWeekStartKey
} from "./timesheets.service";

describe("timesheets helper workflows", () => {
  it("derives a Monday week key", () => {
    expect(getWeekStartKey("2026-04-09T10:00:00.000Z")).toBe("2026-04-06");
  });

  it("builds a 7-day period range from a week key", () => {
    const range = getPeriodRange("2026-04-06");

    expect(range?.startDate.toISOString().slice(0, 10)).toBe("2026-04-06");
    expect(range?.endDate.toISOString().slice(0, 10)).toBe("2026-04-12");
  });

  it("blocks locking and sync while approvals are outstanding", () => {
    const workflow = buildPeriodWorkflow(
      {
        status: "OPEN",
        reminderState: "NONE",
        payrollSyncState: "PENDING",
        projectBillingSyncState: "PENDING"
      },
      5,
      2
    );

    expect(workflow.canLock).toBe(false);
    expect(workflow.canSyncPayroll).toBe(false);
    expect(workflow.canSyncProjectBilling).toBe(false);
    expect(workflow.blocker).toBe("Some entries in this period are still waiting on approval.");
  });
});
