import { describe, expect, it } from "vitest";
import { buildLeaveBalanceSummary } from "./leave.service";

describe("leave balance summary", () => {
  it("aggregates approved and pending leave days by employee and policy", () => {
    const items = buildLeaveBalanceSummary(
      [
        { id: "policy-1", name: "Annual Leave", annualDays: 12, category: "ANNUAL" }
      ],
      [
        {
          employeeId: "emp-1",
          employeeName: "Asha",
          policyId: "policy-1",
          fromDate: "2026-04-01T00:00:00.000Z",
          toDate: "2026-04-03T00:00:00.000Z",
          status: "APPROVED"
        },
        {
          employeeId: "emp-1",
          employeeName: "Asha",
          policyId: "policy-1",
          fromDate: "2026-05-10T00:00:00.000Z",
          toDate: "2026-05-11T00:00:00.000Z",
          status: "PENDING"
        }
      ],
      [{ id: "emp-1", fullName: "Asha" }]
    );

    expect(items).toHaveLength(1);
    expect(items[0].policies[0]).toMatchObject({
      policyName: "Annual Leave",
      approvedDays: 3,
      pendingDays: 2,
      remainingDays: 9
    });
  });
});
