import { prisma } from "../../lib/prisma";
import type { RequestSession } from "../../types/fastify";
import type {
  AttendanceExportQueryInput,
  CreateAttendanceInput,
  CreateAttendanceRegularizationInput,
  CreateAttendanceShiftInput,
  UpdateAttendanceInput,
  UpdateAttendanceRegularizationInput
} from "./attendance.schema";

const db = prisma;

function toRadians(value: number) {
  return (value * Math.PI) / 180;
}

function calculateDistanceMeters(
  leftLatitude: number,
  leftLongitude: number,
  rightLatitude: number,
  rightLongitude: number
) {
  const earthRadiusMeters = 6_371_000;
  const deltaLatitude = toRadians(rightLatitude - leftLatitude);
  const deltaLongitude = toRadians(rightLongitude - leftLongitude);
  const latitudeA = toRadians(leftLatitude);
  const latitudeB = toRadians(rightLatitude);

  const haversine =
    Math.sin(deltaLatitude / 2) ** 2 +
    Math.cos(latitudeA) * Math.cos(latitudeB) * Math.sin(deltaLongitude / 2) ** 2;

  return Math.round(2 * earthRadiusMeters * Math.asin(Math.sqrt(haversine)));
}

export function buildGeofenceEvaluation(input: {
  shift?: {
    geofenceLatitude?: number | null;
    geofenceLongitude?: number | null;
    geofenceRadiusMeters?: number | null;
  } | null;
  latitude?: number | null;
  longitude?: number | null;
}) {
  if (!input.shift?.geofenceLatitude || !input.shift?.geofenceLongitude || !input.shift?.geofenceRadiusMeters) {
    return {
      status: "NOT_CONFIGURED",
      distanceMeters: null
    };
  }

  if (input.latitude === null || input.latitude === undefined || input.longitude === null || input.longitude === undefined) {
    return {
      status: "NOT_CAPTURED",
      distanceMeters: null
    };
  }

  const distanceMeters = calculateDistanceMeters(
    input.latitude,
    input.longitude,
    input.shift.geofenceLatitude,
    input.shift.geofenceLongitude
  );

  return {
    status: distanceMeters <= input.shift.geofenceRadiusMeters ? "IN_GEOFENCE" : "OUT_OF_GEOFENCE",
    distanceMeters
  };
}

function buildWorkflowState(record: any) {
  const hasCheckIn = Boolean(record.checkInAt);
  const hasCheckOut = Boolean(record.checkOutAt);
  const hasMissingCheckout =
    ["PRESENT", "LATE", "WFH"].includes(record.status) && hasCheckIn && !hasCheckOut;
  const hasMissingCheckIn =
    ["PRESENT", "LATE", "WFH"].includes(record.status) && !hasCheckIn;
  const requiresLeaveFollowUp = ["ABSENT", "HALF_DAY"].includes(record.status) && !record.leaveRequest;
  const needsRegularization = record.regularizationStatus !== "NONE" || hasMissingCheckIn || hasMissingCheckout;
  const payrollReady = ["PRESENT", "LATE", "WFH"].includes(record.status)
    ? hasCheckIn && !hasMissingCheckout && record.regularizationStatus !== "REQUESTED"
    : record.regularizationStatus === "APPROVED";

  const blockers = [];
  if (hasMissingCheckIn) {
    blockers.push("Missing check-in time.");
  }
  if (hasMissingCheckout) {
    blockers.push("Missing check-out time.");
  }
  if (requiresLeaveFollowUp) {
    blockers.push("Missing linked leave follow-up.");
  }
  if (record.regularizationStatus === "REQUESTED") {
    blockers.push("Regularization is still pending review.");
  }

  return {
    hasException: blockers.length > 0,
    hasMissingCheckIn,
    hasMissingCheckout,
    requiresLeaveFollowUp,
    needsRegularization,
    payrollReady,
    blockers
  };
}

function validateAttendanceWindow(input: {
  status: string;
  checkInAt?: string | Date | null;
  checkOutAt?: string | Date | null;
}) {
  const checkIn = input.checkInAt ? new Date(input.checkInAt) : null;
  const checkOut = input.checkOutAt ? new Date(input.checkOutAt) : null;

  if (checkIn && checkOut && checkOut <= checkIn) {
    throw new Error("Check-out time must be later than check-in time.");
  }

  if (["PRESENT", "LATE", "WFH"].includes(input.status) && !checkIn) {
    throw new Error("Check-in time is required for present, late, or WFH attendance.");
  }
}

function buildShiftWindowSummary(shift: any) {
  return `${shift.startTime} - ${shift.endTime} (+${shift.graceMinutes}m grace)`;
}

function buildShiftGeofenceSummary(shift: any) {
  if (!shift.geofenceLatitude || !shift.geofenceLongitude || !shift.geofenceRadiusMeters) {
    return null;
  }

  return `${shift.geofenceLabel ?? "Geofence"} @ ${shift.geofenceLatitude.toFixed(5)}, ${shift.geofenceLongitude.toFixed(5)} (${shift.geofenceRadiusMeters}m)`;
}

async function attachLeaveWorkflow(tenantId: string, items: any[]) {
  if (!items.length) {
    return [];
  }

  const employeeIds = Array.from(new Set(items.map((item: any) => item.employeeId)));
  const minWorkDate = new Date(
    Math.min(...items.map((item: any) => new Date(item.workDate).getTime()))
  );
  const maxWorkDate = new Date(
    Math.max(...items.map((item: any) => new Date(item.workDate).getTime()))
  );

  const leaves = await db.leaveRequest.findMany({
    where: {
      tenantId,
      employeeId: { in: employeeIds },
      fromDate: { lte: maxWorkDate },
      toDate: { gte: minWorkDate }
    }
  });

  return items.map((item: any) => {
    const workDate = new Date(item.workDate);
    const leaveRequest =
      leaves.find(
        (leave: any) =>
          leave.employeeId === item.employeeId &&
          new Date(leave.fromDate) <= workDate &&
          new Date(leave.toDate) >= workDate &&
          ["PENDING", "APPROVED"].includes(leave.status)
      ) ?? null;

    return {
      ...item,
      leaveRequest,
      workflow: buildWorkflowState({
        ...item,
        leaveRequest
      })
    };
  });
}

function serializeRecord(record: any) {
  return {
    ...record,
    shift: record.shift
      ? {
          id: record.shift.id,
          name: record.shift.name,
          startTime: record.shift.startTime,
          endTime: record.shift.endTime,
          graceMinutes: record.shift.graceMinutes,
          summary: buildShiftWindowSummary(record.shift),
          geofenceSummary: buildShiftGeofenceSummary(record.shift)
        }
      : null
  };
}

function buildAttendanceTxtExport(report: any) {
  return [
    `Total: ${report.meta.total}`,
    `Present: ${report.meta.present}`,
    `Absent: ${report.meta.absent}`,
    `Late: ${report.meta.late}`,
    `Half day: ${report.meta.halfDay}`,
    `Regularization requests: ${report.meta.regularizationRequests}`,
    `Payroll ready: ${report.meta.payrollReady}`,
    `In geofence: ${report.meta.inGeofence}`,
    `Out of geofence: ${report.meta.outOfGeofence}`,
    "",
    "Recent records",
    ...report.recentRecords.map(
      (record: any) =>
        `- ${record.employeeName} | ${record.employeeId} | ${record.status} | ${new Date(record.workDate).toISOString()} | ${record.source} | ${record.regularizationStatus} | ${record.payrollSyncStatus} | ${record.geofenceStatus}`
    )
  ].join("\n");
}

function buildAttendanceCsvExport(report: any) {
  const rows = report.items.map((record: any) => ({
    employeeName: record.employeeName,
    employeeId: record.employeeId,
    workDate: new Date(record.workDate).toISOString(),
    status: record.status,
    source: record.source,
    shift: record.shift?.name ?? "",
    geofenceStatus: record.geofenceStatus ?? "",
    geofenceDistanceMeters: record.geofenceDistanceMeters ?? "",
    regularizationStatus: record.regularizationStatus,
    payrollSyncStatus: record.payrollSyncStatus
  }));

  const headers = ["employeeName", "employeeId", "workDate", "status", "source", "shift", "geofenceStatus", "geofenceDistanceMeters", "regularizationStatus", "payrollSyncStatus"];
  const escape = (value: unknown) => `"${String(value ?? "").replace(/"/g, "\"\"")}"`;
  return [headers.join(","), ...rows.map((row: any) => headers.map((header) => escape(row[header])).join(","))].join("\n");
}

function groupByPeriod(records: any[]) {
  return records.reduce<Record<string, any[]>>((accumulator, record) => {
    const period = new Date(record.workDate).toISOString().slice(0, 7);
    accumulator[period] = accumulator[period] ?? [];
    accumulator[period].push(record);
    return accumulator;
  }, {});
}

export function buildAttendancePayrollSync(records: any[], payrollRuns: any[]) {
  const grouped = groupByPeriod(records);
  return Object.entries(grouped)
    .sort(([left], [right]) => right.localeCompare(left))
    .map(([period, periodRecords]) => {
      const payrollRun = payrollRuns.find((run: any) => run.period === period) ?? null;
      const exceptions = periodRecords.filter((record: any) => record.workflow.hasException);
      const payrollReady = periodRecords.filter((record: any) => record.workflow.payrollReady);

      return {
        period,
        payrollRun: payrollRun
          ? {
              id: payrollRun.id,
              status: payrollRun.status,
              disbursementStatus: payrollRun.disbursementStatus,
              paidAt: payrollRun.paidAt,
              processedAt: payrollRun.processedAt
            }
          : null,
        totalRecords: periodRecords.length,
        payrollReady: payrollReady.length,
        unresolvedExceptions: exceptions.length,
        payrollSynced: periodRecords.filter((record: any) => record.payrollSyncStatus === "SYNCED").length,
        linked: Boolean(payrollRun),
        syncState: payrollRun ? "LINKED" : "UNLINKED"
      };
    });
}

export function buildAttendanceRegularizationWorkflow(regularization: any) {
  return {
    isActionable: regularization.status === "PENDING",
    isApproved: regularization.status === "APPROVED",
    isRejected: regularization.status === "REJECTED",
    isEscalated: regularization.status === "ESCALATED",
    blockers:
      regularization.status === "PENDING" ? ["Waiting for manager review."] : []
  };
}

export const attendanceService = {
  async listRecords(
    session: RequestSession,
    filters: { q?: string; status?: string }
  ) {
    const query = filters.q?.trim();
    const items = await db.attendanceRecord.findMany({
      where: {
        tenantId: session.tenant.id,
        status: filters.status || undefined,
        ...(query
          ? {
              OR: [
                { employeeName: { contains: query } },
                { employeeId: { contains: query } }
              ]
            }
          : {})
      },
      include: {
        shift: true
      },
      orderBy: [{ workDate: "desc" }, { updatedAt: "desc" }]
    });
    const enrichedItems = await attachLeaveWorkflow(session.tenant.id, items);
    const serialized = enrichedItems.map(serializeRecord);
    return {
      items: serialized,
      meta: {
        total: serialized.length,
        present: serialized.filter((item: any) => item.status === "PRESENT").length,
        absent: serialized.filter((item: any) => item.status === "ABSENT").length,
        late: serialized.filter((item: any) => item.status === "LATE").length,
        halfDay: serialized.filter((item: any) => item.status === "HALF_DAY").length,
        regularizationRequests: serialized.filter((item: any) => item.regularizationStatus !== "NONE").length,
        payrollReady: serialized.filter((item: any) => item.workflow.payrollReady).length,
        inGeofence: serialized.filter((item: any) => item.geofenceStatus === "IN_GEOFENCE").length,
        outOfGeofence: serialized.filter((item: any) => item.geofenceStatus === "OUT_OF_GEOFENCE").length
      }
    };
  },

  async getReport(session: RequestSession, filters: { q?: string; status?: string }) {
    const overview = await attendanceService.listRecords(session, filters);
    const sourceMix = overview.items.reduce<Record<string, number>>((accumulator, item: any) => {
      accumulator[item.source] = (accumulator[item.source] ?? 0) + 1;
      return accumulator;
    }, {});
    const shiftMix = overview.items.reduce<Record<string, number>>((accumulator, item: any) => {
      const key = item.shift?.name ?? "UNASSIGNED";
      accumulator[key] = (accumulator[key] ?? 0) + 1;
      return accumulator;
    }, {});
    const regularizationMix = overview.items.reduce<Record<string, number>>((accumulator, item: any) => {
      const key = item.regularizationStatus ?? "NONE";
      accumulator[key] = (accumulator[key] ?? 0) + 1;
      return accumulator;
    }, {});
    const geofenceMix = overview.items.reduce<Record<string, number>>((accumulator, item: any) => {
      const key = item.geofenceStatus ?? "UNKNOWN";
      accumulator[key] = (accumulator[key] ?? 0) + 1;
      return accumulator;
    }, {});

    return {
      ...overview,
      sourceMix,
      shiftMix,
      regularizationMix,
      geofenceMix,
      recentRecords: overview.items.slice(0, 10)
    };
  },

  async exportRecords(session: RequestSession, filters: { q?: string; status?: string }, input: AttendanceExportQueryInput) {
    const report = await attendanceService.getReport(session, filters);
    if (input.format === "json") {
      return JSON.stringify(report, null, 2);
    }
    if (input.format === "csv") {
      return buildAttendanceCsvExport(report);
    }
    return buildAttendanceTxtExport(report);
  },

  async getExceptionQueue(session: RequestSession) {
    const items = await db.attendanceRecord.findMany({
      where: {
        tenantId: session.tenant.id
      },
      include: {
        shift: true
      },
      orderBy: [{ workDate: "desc" }, { updatedAt: "desc" }],
      take: 50
    });

    const queue = (await attachLeaveWorkflow(session.tenant.id, items))
      .filter((item: any) => item.workflow.hasException);

    return {
      items: queue.map(serializeRecord),
      meta: {
        total: queue.length,
        missingCheckIn: queue.filter((item: any) => item.workflow.hasMissingCheckIn).length,
        missingCheckOut: queue.filter((item: any) => item.workflow.hasMissingCheckout).length,
        leaveFollowUps: queue.filter((item: any) => item.workflow.requiresLeaveFollowUp).length,
        regularizationPending: queue.filter((item: any) => item.regularizationStatus === "REQUESTED").length
      }
    };
  },

  async listShifts(session: RequestSession) {
    const shifts = await db.attendanceShift.findMany({
      where: { tenantId: session.tenant.id },
      include: {
        _count: {
          select: {
            attendanceRecords: true,
            regularizations: true
          }
        }
      },
      orderBy: [{ updatedAt: "desc" }]
    });

    return {
      items: shifts.map((shift: any) => ({
        ...shift,
        summary: buildShiftWindowSummary(shift),
        geofenceSummary: buildShiftGeofenceSummary(shift)
      })),
      meta: {
        total: shifts.length,
        readyForPayrollSync: shifts.filter((shift: any) => shift.payrollSyncState === "READY").length
      }
    };
  },

  async createShift(session: RequestSession, input: CreateAttendanceShiftInput) {
    const created = await db.attendanceShift.create({
      data: {
        tenantId: session.tenant.id,
        name: input.name,
        startTime: input.startTime,
        endTime: input.endTime,
        graceMinutes: input.graceMinutes,
        geofenceLabel: input.geofenceLabel,
        geofenceLatitude: input.geofenceLatitude,
        geofenceLongitude: input.geofenceLongitude,
        geofenceRadiusMeters: input.geofenceRadiusMeters,
        createdBy: session.user.id
      }
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "attendance.shift.create",
        entityType: "attendance_shift",
        entityId: created.id
      }
    });

    return created;
  },

  async deleteShift(session: RequestSession, shiftId: string) {
    const existing = await db.attendanceShift.findFirst({
      where: { id: shiftId, tenantId: session.tenant.id }
    });
    if (!existing) {
      throw new Error("Attendance shift not found.");
    }

    await db.attendanceShift.delete({
      where: { id: existing.id }
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "attendance.shift.delete",
        entityType: "attendance_shift",
        entityId: existing.id
      }
    });
  },

  async listRegularizations(session: RequestSession) {
    const items = await db.attendanceRegularization.findMany({
      where: { tenantId: session.tenant.id },
      include: {
        record: {
          include: {
            shift: true
          }
        },
        shift: true
      },
      orderBy: [{ updatedAt: "desc" }]
    });

    return {
      items: items.map((item: any) => ({
        ...item,
        workflow: buildAttendanceRegularizationWorkflow(item),
        record: serializeRecord(item.record),
        shift: item.shift
          ? {
              id: item.shift.id,
              name: item.shift.name,
              summary: buildShiftWindowSummary(item.shift),
              geofenceSummary: buildShiftGeofenceSummary(item.shift)
            }
          : null
      })),
      meta: {
        total: items.length,
        pending: items.filter((item: any) => item.status === "PENDING").length,
        approved: items.filter((item: any) => item.status === "APPROVED").length,
        rejected: items.filter((item: any) => item.status === "REJECTED").length,
        escalated: items.filter((item: any) => item.status === "ESCALATED").length
      }
    };
  },

  async createRegularization(session: RequestSession, input: CreateAttendanceRegularizationInput) {
    const record = await db.attendanceRecord.findFirst({
      where: { id: input.recordId, tenantId: session.tenant.id },
      include: {
        shift: true
      }
    });

    if (!record) {
      throw new Error("Attendance record not found.");
    }

    const existingOpen = await db.attendanceRegularization.findFirst({
      where: {
        tenantId: session.tenant.id,
        recordId: record.id,
        status: "PENDING"
      }
    });
    if (existingOpen) {
      throw new Error("A regularization request is already pending for this attendance record.");
    }

    const created = await db.attendanceRegularization.create({
      data: {
        tenantId: session.tenant.id,
        recordId: record.id,
        shiftId: record.shiftId,
        employeeId: record.employeeId,
        employeeName: record.employeeName,
        requestedStatus: input.requestedStatus,
        requestedCheckInAt: input.requestedCheckInAt ? new Date(input.requestedCheckInAt) : null,
        requestedCheckOutAt: input.requestedCheckOutAt ? new Date(input.requestedCheckOutAt) : null,
        reason: input.reason,
        status: "PENDING",
        createdBy: session.user.id
      }
    });

    await db.attendanceRecord.update({
      where: { id: record.id },
      data: {
        regularizationStatus: "REQUESTED",
        regularizationNote: input.reason
      }
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "attendance.regularization.create",
        entityType: "attendance_regularization",
        entityId: created.id,
        payload: JSON.stringify({ recordId: record.id, requestedStatus: input.requestedStatus })
      }
    });

    return created;
  },

  async updateRegularization(session: RequestSession, regularizationId: string, input: UpdateAttendanceRegularizationInput) {
    const existing = await db.attendanceRegularization.findFirst({
      where: { id: regularizationId, tenantId: session.tenant.id },
      include: {
        record: true
      }
    });
    if (!existing) {
      throw new Error("Attendance regularization not found.");
    }

    const nextDecisionNote = input.decisionNote ?? existing.decisionNote;
    const updated = await db.attendanceRegularization.update({
      where: { id: existing.id },
      data: {
        status: input.status,
        decisionNote: nextDecisionNote,
        decidedBy: input.status === "PENDING" ? null : session.user.id,
        decidedAt: input.status === "PENDING" ? null : new Date()
      }
    });

    const recordData: Record<string, unknown> = {
      regularizationStatus:
        input.status === "APPROVED"
          ? "APPROVED"
          : input.status === "REJECTED"
            ? "REJECTED"
            : input.status === "ESCALATED"
              ? "ESCALATED"
              : "REQUESTED",
      regularizationNote: nextDecisionNote ?? existing.record.regularizationNote
    };

    if (input.status === "APPROVED") {
      recordData.status = existing.requestedStatus;
      recordData.checkInAt = existing.requestedCheckInAt ?? existing.record.checkInAt;
      recordData.checkOutAt = existing.requestedCheckOutAt ?? existing.record.checkOutAt;
      recordData.payrollSyncStatus = "READY";
      recordData.payrollSyncAt = new Date();
    }

    if (input.status === "REJECTED" || input.status === "ESCALATED") {
      recordData.payrollSyncStatus = existing.record.payrollSyncStatus ?? "PENDING";
    }

    await db.attendanceRecord.update({
      where: { id: existing.recordId },
      data: recordData
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "attendance.regularization.update",
        entityType: "attendance_regularization",
        entityId: updated.id,
        payload: JSON.stringify(input)
      }
    });

    return updated;
  },

  async getPayrollSync(session: RequestSession) {
    const records = await db.attendanceRecord.findMany({
      where: {
        tenantId: session.tenant.id
      },
      include: {
        shift: true
      },
      orderBy: [{ workDate: "desc" }, { updatedAt: "desc" }]
    });
    const payrollRuns = await db.payrollRun.findMany({
      where: {
        tenantId: session.tenant.id
      },
      orderBy: [{ period: "desc" }]
    });

    const enriched = await attachLeaveWorkflow(session.tenant.id, records);
    const serialized = enriched.map(serializeRecord);
    const periods = buildAttendancePayrollSync(serialized, payrollRuns);

    return {
      items: periods,
      meta: {
        periods: periods.length,
        linked: periods.filter((period) => period.linked).length,
        payrollReady: periods.reduce((sum, period) => sum + period.payrollReady, 0),
        unresolvedExceptions: periods.reduce((sum, period) => sum + period.unresolvedExceptions, 0)
      }
    };
  },

  async createRecord(session: RequestSession, input: CreateAttendanceInput) {
    validateAttendanceWindow(input);
    const shift = input.shiftId
      ? await db.attendanceShift.findFirst({
          where: { id: input.shiftId, tenantId: session.tenant.id }
        })
      : null;
    const geofence = buildGeofenceEvaluation({
      shift,
      latitude: input.latitude,
      longitude: input.longitude
    });

    const created = await db.attendanceRecord.create({
      data: {
        tenantId: session.tenant.id,
        employeeId: input.employeeId,
        employeeName: input.employeeName,
        workDate: new Date(input.workDate),
        checkInAt: input.checkInAt ? new Date(input.checkInAt) : null,
        checkOutAt: input.checkOutAt ? new Date(input.checkOutAt) : null,
        status: input.status,
        source: input.source,
        shiftId: shift?.id ?? null,
        latitude: input.latitude,
        longitude: input.longitude,
        geofenceStatus: geofence.status,
        geofenceDistanceMeters: geofence.distanceMeters,
        geofenceCheckedAt: input.latitude !== undefined && input.longitude !== undefined ? new Date() : null,
        regularizationStatus: "NONE",
        payrollSyncStatus: ["PRESENT", "LATE", "WFH"].includes(input.status) ? "READY" : "PENDING",
        createdBy: session.user.id
      }
    });
    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "attendance.record.create",
        entityType: "attendance_record",
        entityId: created.id
      }
    });

    if (input.status === "ABSENT" || input.status === "HALF_DAY") {
      const workDate = new Date(input.workDate);
      const existingLeave = await db.leaveRequest.findFirst({
        where: {
          tenantId: session.tenant.id,
          employeeId: input.employeeId,
          fromDate: { lte: workDate },
          toDate: { gte: workDate },
          status: { in: ["PENDING", "APPROVED"] }
        }
      });

      if (!existingLeave) {
        await db.leaveRequest.create({
          data: {
            tenantId: session.tenant.id,
            employeeId: input.employeeId,
            employeeName: input.employeeName,
            fromDate: workDate,
            toDate: workDate,
            reason: `Auto-created from attendance status ${input.status}.`,
            status: "PENDING"
          }
        });
      }
    }

    return created;
  },

  async updateRecord(
    session: RequestSession,
    recordId: string,
    input: UpdateAttendanceInput
  ) {
    const existing = await db.attendanceRecord.findFirst({
      where: { id: recordId, tenantId: session.tenant.id }
    });
    if (!existing) {
      throw new Error("Attendance record not found.");
    }

    validateAttendanceWindow({
      status: input.status,
      checkInAt: input.checkInAt ?? existing.checkInAt,
      checkOutAt: input.checkOutAt ?? existing.checkOutAt
    });

    const shift = input.shiftId
      ? await db.attendanceShift.findFirst({
          where: { id: input.shiftId, tenantId: session.tenant.id }
        })
      : null;
    const nextLatitude = input.latitude === undefined ? existing.latitude : input.latitude;
    const nextLongitude = input.longitude === undefined ? existing.longitude : input.longitude;
    const effectiveShift = input.shiftId === undefined ? await db.attendanceShift.findFirst({
      where: { id: existing.shiftId ?? "", tenantId: session.tenant.id }
    }) : shift;
    const geofence = buildGeofenceEvaluation({
      shift: effectiveShift,
      latitude: nextLatitude,
      longitude: nextLongitude
    });

    const updated = await db.attendanceRecord.update({
      where: { id: existing.id },
      data: {
        status: input.status,
        checkInAt: input.checkInAt ? new Date(input.checkInAt) : existing.checkInAt,
        checkOutAt: input.checkOutAt ? new Date(input.checkOutAt) : existing.checkOutAt,
        shiftId: input.shiftId === undefined ? existing.shiftId : shift?.id ?? null,
        latitude: nextLatitude,
        longitude: nextLongitude,
        geofenceStatus: geofence.status,
        geofenceDistanceMeters: geofence.distanceMeters,
        geofenceCheckedAt: nextLatitude !== undefined && nextLongitude !== undefined ? new Date() : existing.geofenceCheckedAt,
        payrollSyncStatus: ["PRESENT", "LATE", "WFH"].includes(input.status) ? "READY" : "PENDING"
      }
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "attendance.record.update",
        entityType: "attendance_record",
        entityId: updated.id,
        payload: JSON.stringify(input)
      }
    });

    return updated;
  },

  async deleteRecord(session: RequestSession, recordId: string) {
    const existing = await db.attendanceRecord.findFirst({
      where: { id: recordId, tenantId: session.tenant.id }
    });
    if (!existing) {
      throw new Error("Attendance record not found.");
    }

    await db.attendanceRecord.delete({
      where: { id: existing.id }
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "attendance.record.delete",
        entityType: "attendance_record",
        entityId: existing.id,
        payload: JSON.stringify({ employeeId: existing.employeeId, status: existing.status })
      }
    });
  }
};
