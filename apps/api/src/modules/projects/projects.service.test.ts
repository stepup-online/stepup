import { describe, expect, it } from "vitest";
import { buildProjectPlanningAutomation, buildProjectsResourcePlan } from "./projects.service";

describe("projects resource plan", () => {
  it("marks overloaded assignees and surfaces rebalance pressure", () => {
    const plan = buildProjectsResourcePlan([
      {
        id: "project-a",
        name: "Project A",
        tasks: [
          { id: "1", status: "TODO", priority: "URGENT", assigneeId: "u1", assignee: { fullName: "Asha" }, dueDate: "2026-03-30T00:00:00.000Z" },
          { id: "2", status: "IN_PROGRESS", priority: "HIGH", assigneeId: "u1", assignee: { fullName: "Asha" }, dueDate: "2026-03-31T00:00:00.000Z" },
          { id: "3", status: "TODO", priority: "MEDIUM", assigneeId: "u1", assignee: { fullName: "Asha" }, dueDate: null },
          { id: "4", status: "TODO", priority: "MEDIUM", assigneeId: "u1", assignee: { fullName: "Asha" }, dueDate: null },
          { id: "5", status: "TODO", priority: "MEDIUM", assigneeId: "u1", assignee: { fullName: "Asha" }, dueDate: null },
          { id: "6", status: "TODO", priority: "MEDIUM", assigneeId: null, assignee: null, dueDate: null }
        ]
      }
    ], new Date("2026-04-01T00:00:00.000Z"));

    expect(plan.totals.overCapacityAssignees).toBe(1);
    expect(plan.totals.unassignedOpenTasks).toBe(1);
    expect(plan.assignees[0]).toMatchObject({
      name: "Asha",
      loadState: "overloaded"
    });
    expect(plan.rebalanceQueue[0]).toMatchObject({
      projectId: "project-a",
      unassignedOpenTasks: 1,
      overdueOpenTasks: 2
    });
  });

  it("builds planning automation suggestions from project state", () => {
    const automation = buildProjectPlanningAutomation(
      {
        tasks: [
          { id: "1", status: "TODO", priority: "URGENT", assigneeId: null, dueDate: "2026-03-30T00:00:00.000Z", labels: [] },
          { id: "2", status: "TODO", priority: "MEDIUM", assigneeId: "u1", dueDate: null, labels: [] },
          { id: "3", status: "TODO", priority: "HIGH", assigneeId: "u1", dueDate: "2026-04-02T00:00:00.000Z", labels: ["dep:2"] }
        ]
      },
      new Date("2026-04-03T00:00:00.000Z")
    );

    expect(automation.totalSuggestions).toBeGreaterThan(0);
    expect(automation.suggestions.some((item) => item.type === "ASSIGN_OWNERS")).toBe(true);
    expect(automation.suggestions.some((item) => item.type === "SET_DUE_DATES")).toBe(true);
    expect(automation.suggestions.some((item) => item.type === "UNBLOCK_DEPENDENCIES")).toBe(true);
  });
});
