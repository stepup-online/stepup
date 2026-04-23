import { describe, it, expect } from "vitest";
import { determineQualityStatus } from "./manufacturing.service";

describe("manufacturing.service", () => {
  describe("determineQualityStatus", () => {
    it("should return NEEDS_ATTENTION if there are open non-conformances", () => {
      const summary = {
        inspectionCount: 1,
        openInspectionCount: 0,
        passedInspectionCount: 0,
        failedInspectionCount: 0,
        openNonConformanceCount: 1,
        criticalNonConformanceCount: 0,
        latestInspectionAt: new Date()
      };
      const stages: any[] = [];
      expect(determineQualityStatus(summary, stages)).toBe("NEEDS_ATTENTION");
    });

    it("should return NEEDS_ATTENTION if there are failed inspections", () => {
      const summary = {
        inspectionCount: 1,
        openInspectionCount: 0,
        passedInspectionCount: 0,
        failedInspectionCount: 1,
        openNonConformanceCount: 0,
        criticalNonConformanceCount: 0,
        latestInspectionAt: new Date()
      };
      const stages: any[] = [];
      expect(determineQualityStatus(summary, stages)).toBe("NEEDS_ATTENTION");
    });

    it("should return NEEDS_ATTENTION if any stage is BLOCKED", () => {
      const summary = {
        inspectionCount: 1,
        openInspectionCount: 0,
        passedInspectionCount: 0,
        failedInspectionCount: 0,
        openNonConformanceCount: 0,
        criticalNonConformanceCount: 0,
        latestInspectionAt: new Date()
      };
      const stages: any[] = [{ status: "BLOCKED" }];
      expect(determineQualityStatus(summary, stages)).toBe("NEEDS_ATTENTION");
    });

    it("should return UNDER_REVIEW if there are open inspections (and no needs attention condition)", () => {
      const summary = {
        inspectionCount: 1,
        openInspectionCount: 1,
        passedInspectionCount: 0,
        failedInspectionCount: 0,
        openNonConformanceCount: 0,
        criticalNonConformanceCount: 0,
        latestInspectionAt: new Date()
      };
      const stages: any[] = [];
      expect(determineQualityStatus(summary, stages)).toBe("UNDER_REVIEW");
    });

    it("should return READY if there are passed inspections (and no needs attention or under review conditions)", () => {
      const summary = {
        inspectionCount: 1,
        openInspectionCount: 0,
        passedInspectionCount: 1,
        failedInspectionCount: 0,
        openNonConformanceCount: 0,
        criticalNonConformanceCount: 0,
        latestInspectionAt: new Date()
      };
      const stages: any[] = [];
      expect(determineQualityStatus(summary, stages)).toBe("READY");
    });

    it("should return READY if any stage is COMPLETED (and no needs attention or under review conditions)", () => {
      const summary = {
        inspectionCount: 0,
        openInspectionCount: 0,
        passedInspectionCount: 0,
        failedInspectionCount: 0,
        openNonConformanceCount: 0,
        criticalNonConformanceCount: 0,
        latestInspectionAt: null
      };
      const stages: any[] = [{ status: "COMPLETED" }];
      expect(determineQualityStatus(summary, stages)).toBe("READY");
    });

    it("should return PLANNED if all counts are 0 and no stages are BLOCKED or COMPLETED", () => {
      const summary = {
        inspectionCount: 0,
        openInspectionCount: 0,
        passedInspectionCount: 0,
        failedInspectionCount: 0,
        openNonConformanceCount: 0,
        criticalNonConformanceCount: 0,
        latestInspectionAt: null
      };
      const stages: any[] = [{ status: "IN_PROGRESS" }];
      expect(determineQualityStatus(summary, stages)).toBe("PLANNED");
    });

    it("should return PLANNED if all counts are 0 and stages is empty", () => {
      const summary = {
        inspectionCount: 0,
        openInspectionCount: 0,
        passedInspectionCount: 0,
        failedInspectionCount: 0,
        openNonConformanceCount: 0,
        criticalNonConformanceCount: 0,
        latestInspectionAt: null
      };
      const stages: any[] = [];
      expect(determineQualityStatus(summary, stages)).toBe("PLANNED");
    });
  });
});
