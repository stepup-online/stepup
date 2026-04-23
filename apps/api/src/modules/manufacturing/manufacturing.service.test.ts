import { describe, it, expect } from "vitest";
import { determineQualityStatus, collectInspectionStats } from "./manufacturing.service";

describe("Manufacturing Service", () => {
  describe("determineQualityStatus", () => {
    const baseSummary = {
      inspectionCount: 0,
      openInspectionCount: 0,
      passedInspectionCount: 0,
      failedInspectionCount: 0,
      openNonConformanceCount: 0,
      criticalNonConformanceCount: 0,
      latestInspectionAt: null
    };

    it("should return PLANNED when there are no inspections and no stages", () => {
      expect(determineQualityStatus(baseSummary, [])).toBe("PLANNED");
    });

    it("should return NEEDS_ATTENTION if there are open non-conformances", () => {
      const summary = { ...baseSummary, openNonConformanceCount: 1 };
      expect(determineQualityStatus(summary, [])).toBe("NEEDS_ATTENTION");
    });

    it("should return NEEDS_ATTENTION if there are failed inspections", () => {
      const summary = { ...baseSummary, failedInspectionCount: 1 };
      expect(determineQualityStatus(summary, [])).toBe("NEEDS_ATTENTION");
    });

    it("should return NEEDS_ATTENTION if any stage is BLOCKED", () => {
      expect(determineQualityStatus(baseSummary, [{ status: "BLOCKED" }])).toBe("NEEDS_ATTENTION");
    });

    it("should return UNDER_REVIEW if there are open inspections and no blocking conditions", () => {
      const summary = { ...baseSummary, openInspectionCount: 1 };
      expect(determineQualityStatus(summary, [{ status: "IN_PROGRESS" }])).toBe("UNDER_REVIEW");
    });

    it("should return READY if there are passed inspections and no blocking/review conditions", () => {
      const summary = { ...baseSummary, passedInspectionCount: 1 };
      expect(determineQualityStatus(summary, [])).toBe("READY");
    });

    it("should return READY if any stage is COMPLETED and no blocking/review conditions", () => {
      expect(determineQualityStatus(baseSummary, [{ status: "COMPLETED" }])).toBe("READY");
    });

    it("should prioritize NEEDS_ATTENTION over UNDER_REVIEW and READY", () => {
      const summary = {
        ...baseSummary,
        openNonConformanceCount: 1, // NEEDS_ATTENTION
        openInspectionCount: 1, // UNDER_REVIEW
        passedInspectionCount: 1 // READY
      };
      expect(determineQualityStatus(summary, [{ status: "COMPLETED" }])).toBe("NEEDS_ATTENTION");
    });

    it("should prioritize UNDER_REVIEW over READY", () => {
      const summary = {
        ...baseSummary,
        openInspectionCount: 1, // UNDER_REVIEW
        passedInspectionCount: 1 // READY
      };
      expect(determineQualityStatus(summary, [{ status: "COMPLETED" }])).toBe("UNDER_REVIEW");
    });

    it("should handle multiple stages with different statuses correctly", () => {
      const stages = [{ status: "IN_PROGRESS" }, { status: "COMPLETED" }];
      expect(determineQualityStatus(baseSummary, stages)).toBe("READY");

      const stagesWithBlocked = [{ status: "COMPLETED" }, { status: "BLOCKED" }];
      expect(determineQualityStatus(baseSummary, stagesWithBlocked)).toBe("NEEDS_ATTENTION");
    });
  });
});
