import { describe, expect, it } from "vitest";
import {
  buildAttendancePayrollSync,
  buildAttendanceRegularizationWorkflow,
  buildGeofenceEvaluation
} from "./attendance.service";

describe("attendance helper workflows", () => {
  it("summarizes payroll sync posture by period", () => {
    const posture = buildAttendancePayrollSync(
      [
        {
          workDate: "2026-04-01T00:00:00.000Z",
          workflow: { hasException: false, payrollReady: true },
          payrollSyncStatus: "READY"
        },
        {
          workDate: "2026-04-02T00:00:00.000Z",
          workflow: { hasException: true, payrollReady: false },
          payrollSyncStatus: "PENDING"
        }
      ],
      [
        {
          period: "2026-04",
          status: "PROCESSED",
          disbursementStatus: "CONFIRMED",
          paidAt: null,
          processedAt: null
        }
      ]
    );

    expect(posture).toHaveLength(1);
    expect(posture[0].period).toBe("2026-04");
    expect(posture[0].linked).toBe(true);
    expect(posture[0].payrollReady).toBe(1);
    expect(posture[0].unresolvedExceptions).toBe(1);
  });

  it("marks pending regularizations as actionable", () => {
    const workflow = buildAttendanceRegularizationWorkflow({
      status: "PENDING"
    });

    expect(workflow.isActionable).toBe(true);
    expect(workflow.blockers).toContain("Waiting for manager review.");
  });

  it("evaluates geofence posture for captured coordinates", () => {
    const evaluation = buildGeofenceEvaluation({
      shift: {
        geofenceLatitude: 28.6139,
        geofenceLongitude: 77.209,
        geofenceRadiusMeters: 250
      },
      latitude: 28.614,
      longitude: 77.2091
    });

    expect(evaluation.status).toBe("IN_GEOFENCE");
    expect(evaluation.distanceMeters).toBeTypeOf("number");
  });

  it("returns not captured when shift has geofence but record has no coordinates", () => {
    const evaluation = buildGeofenceEvaluation({
      shift: {
        geofenceLatitude: 28.6139,
        geofenceLongitude: 77.209,
        geofenceRadiusMeters: 250
      }
    });

    expect(evaluation.status).toBe("NOT_CAPTURED");
    expect(evaluation.distanceMeters).toBeNull();
  });
});
