import { describe, expect, it } from "vitest";
import {
  buildAppraisalRubric,
  buildCycleAnalytics,
  buildReviewWorkflow
} from "./appraisals.service";

describe("appraisals helper workflows", () => {
  it("builds a rounded rubric average", () => {
    const rubric = buildAppraisalRubric({
      execution: 4,
      collaboration: 5,
      ownership: 4,
      growth: 3
    });

    expect(rubric.average).toBe(4);
    expect(rubric.rubric.collaboration).toBe(5);
  });

  it("blocks completion when goals are missing", () => {
    const workflow = buildReviewWorkflow({
      status: "IN_REVIEW",
      strengths: "Strong execution",
      improvements: "Needs more delegation",
      goals: [],
      goalOutcomes: [],
      rubric: {
        execution: 4,
        collaboration: 4,
        ownership: 4,
        growth: 4
      },
      rubricAverage: 4
    });

    expect(workflow.canComplete).toBe(false);
    expect(workflow.blocker).toBe("Add at least one goal before completing this review.");
  });

  it("summarizes calibration and payroll analytics for a cycle", () => {
    const analytics = buildCycleAnalytics([
      {
        status: "COMPLETED",
        rating: 5,
        goals: ["Quota"],
        goalOutcomes: ["Delivered 112%"],
        goalCompletionPct: 95,
        rubric: {
          execution: 5,
          collaboration: 4,
          ownership: 5,
          growth: 4
        },
        compensationAction: "RAISE",
        compensationChangePct: 12,
        calibrationStatus: "CALIBRATED",
        payrollSyncStatus: "SYNCED"
      },
      {
        status: "COMPLETED",
        rating: 4,
        goals: ["Coaching"],
        goalOutcomes: ["Mentored 2 new hires"],
        goalCompletionPct: 80,
        rubric: {
          execution: 4,
          collaboration: 5,
          ownership: 4,
          growth: 5
        },
        compensationAction: "BONUS",
        compensationChangePct: 5,
        calibrationStatus: "READY",
        payrollSyncStatus: "READY"
      }
    ]);

    expect(analytics.completionRate).toBe(100);
    expect(analytics.averageGoalCompletionPct).toBe(87.5);
    expect(analytics.compensationRecommendations).toBe(2);
    expect(analytics.payrollLinkedRecommendations).toBe(1);
    expect(analytics.readyForPayrollSync).toBe(1);
    expect(analytics.calibratedReviews).toBe(1);
    expect(analytics.readyForCalibration).toBe(1);
    expect(analytics.rubricAverages.execution).toBe(4.5);
  });
});
