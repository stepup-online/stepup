import { prisma } from "../../lib/prisma";
import type { RequestSession } from "../../types/fastify";
import type {
  CreateQualityInspectionInput,
  CreateQualityNonConformanceInput,
  ExportQualityQueryInput,
  ListQualityInspectionsQueryInput,
  ListQualityNonConformancesQueryInput,
  UpdateQualityInspectionStatusInput,
  UpdateQualityNonConformanceInput
} from "./quality.schema";

const db = prisma as any;

function stringifyExportValue(value: unknown) {
  if (value === null || value === undefined) return "";
  if (typeof value === "string") return value;
  if (typeof value === "number" || typeof value === "boolean") return String(value);
  return JSON.stringify(value);
}

function toCsv(rows: Array<Record<string, unknown>>) {
  if (!rows.length) return "";
  const headers = Array.from(
    rows.reduce((set, row) => {
      Object.keys(row).forEach((key) => set.add(key));
      return set;
    }, new Set<string>())
  );
  const escape = (value: unknown) => `"${stringifyExportValue(value).replace(/"/g, "\"\"")}"`;
  return [headers.join(","), ...rows.map((row) => headers.map((header) => escape(row[header])).join(","))].join("\n");
}

function collectInspectionStats(inspections: any[]) {
  const openInspections = inspections.filter((inspection: any) => !["PASSED", "CLOSED"].includes(inspection.status));
  const passedInspections = inspections.filter((inspection: any) => inspection.status === "PASSED");
  const failedInspections = inspections.filter((inspection: any) => inspection.status === "FAILED");
  const openNonConformances = inspections.flatMap((inspection: any) => inspection.nonConformances ?? []).filter(
    (nonConformance: any) => !["RESOLVED", "CLOSED"].includes(nonConformance.status)
  );
  const criticalNonConformances = inspections.flatMap((inspection: any) => inspection.nonConformances ?? []).filter(
    (nonConformance: any) => nonConformance.severity === "CRITICAL"
  );

  return {
    inspectionCount: inspections.length,
    openInspectionCount: openInspections.length,
    passedInspectionCount: passedInspections.length,
    failedInspectionCount: failedInspections.length,
    openNonConformanceCount: openNonConformances.length,
    criticalNonConformanceCount: criticalNonConformances.length,
    latestInspectionAt:
      inspections
        .map((inspection: any) => inspection.inspectedAt ?? inspection.updatedAt ?? inspection.createdAt ?? null)
        .filter(Boolean)
        .sort((a: Date, b: Date) => b.getTime() - a.getTime())[0] ?? null
  };
}

function determineInspectionStatus(summary: ReturnType<typeof collectInspectionStats>) {
  if (summary.openNonConformanceCount > 0 || summary.failedInspectionCount > 0) {
    return "AT_RISK";
  }

  if (summary.openInspectionCount > 0) {
    return "UNDER_REVIEW";
  }

  if (summary.passedInspectionCount > 0) {
    return "READY";
  }

  return "OPEN";
}

function mapInspection(inspection: any) {
  const stats = collectInspectionStats([inspection]);
  const openQueue = (inspection.nonConformances ?? []).filter(
    (nonConformance: any) => !["RESOLVED", "CLOSED"].includes(nonConformance.status)
  );
  return {
    ...inspection,
    ...stats,
    qualityStatus: determineInspectionStatus(stats),
    closeReadiness: {
      canClose: openQueue.length === 0,
      blockingNonConformanceCount: openQueue.length,
      blockingCriticalCount: openQueue.filter((item: any) => item.severity === "CRITICAL").length,
      blockingReasons:
        openQueue.length > 0
          ? [
              `Resolve ${openQueue.length} open non-conformance${openQueue.length === 1 ? "" : "s"} before closing this inspection.`
            ]
          : []
    }
  };
}

function mapNonConformance(nonConformance: any) {
  return {
    ...nonConformance,
    workOrder: nonConformance.inspection?.workOrder ?? null,
    workflowState: buildNonConformanceWorkflowState(nonConformance)
  };
}

function buildNonConformanceWorkflowState(nonConformance: any) {
  const needsAssignment = !nonConformance.assignedTo?.trim();
  const needsCorrectiveAction = !nonConformance.correctiveAction?.trim();
  const canAssign = !needsAssignment;
  const canResolve = !needsAssignment && !needsCorrectiveAction;
  const canClose = ["RESOLVED", "CLOSED"].includes(nonConformance.status) && !needsAssignment && !needsCorrectiveAction;

  const blockers: string[] = [];
  if (needsAssignment) {
    blockers.push("Assign an owner before progressing this non-conformance.");
  }
  if (needsCorrectiveAction) {
    blockers.push("Capture a corrective action before resolving or closing this non-conformance.");
  }

  return {
    canAssign,
    canResolve,
    canClose,
    blockers
  };
}

async function syncManufacturingWorkOrderState(session: RequestSession, workOrderId: string) {
  const workOrder = await db.manufacturingWorkOrder.findFirst({
    where: { id: workOrderId, tenantId: session.tenant.id },
    include: {
      stages: { orderBy: { orderIndex: "asc" } },
      inspections: { include: { nonConformances: true }, orderBy: { updatedAt: "desc" } }
    }
  });
  if (!workOrder || ["COMPLETED", "CANCELLED"].includes(workOrder.status)) {
    return;
  }

  const stageSummary = workOrder.stages.reduce(
    (acc: any, stage: any) => {
      if (stage.status === "COMPLETED") acc.completed += 1;
      if (stage.status === "ACTIVE") acc.active += 1;
      if (stage.status === "BLOCKED") acc.blocked += 1;
      return acc;
    },
    { completed: 0, active: 0, blocked: 0 }
  );
  const inspectionSummary = collectInspectionStats(workOrder.inspections);
  const allStagesCompleted = workOrder.stages.length > 0 && stageSummary.completed === workOrder.stages.length;
  const allInspectionsClosed = workOrder.inspections.every((inspection: any) => ["PASSED", "CLOSED"].includes(inspection.status));

  let nextState: Record<string, unknown> = {
    status: workOrder.status,
    completedAt: workOrder.completedAt,
    startedAt: workOrder.startedAt,
    completedQuantity: workOrder.completedQuantity
  };

  if (inspectionSummary.openNonConformanceCount > 0 || inspectionSummary.failedInspectionCount > 0 || stageSummary.blocked > 0) {
    nextState = {
      status: "BLOCKED",
      completedAt: null,
      startedAt: workOrder.startedAt ?? (stageSummary.active > 0 || stageSummary.completed > 0 ? new Date() : null),
      completedQuantity: workOrder.completedQuantity
    };
  } else if (allStagesCompleted && allInspectionsClosed && inspectionSummary.openNonConformanceCount === 0) {
    nextState = {
      status: "COMPLETED",
      completedAt: workOrder.completedAt ?? new Date(),
      startedAt: workOrder.startedAt ?? new Date(),
      completedQuantity: workOrder.quantity
    };
  } else if (stageSummary.active > 0 || stageSummary.completed > 0 || inspectionSummary.openInspectionCount > 0) {
    nextState = {
      status: "IN_PROGRESS",
      completedAt: null,
      startedAt: workOrder.startedAt ?? new Date(),
      completedQuantity: workOrder.completedQuantity
    };
  }

  if (JSON.stringify(nextState) === JSON.stringify({
    status: workOrder.status,
    completedAt: workOrder.completedAt,
    startedAt: workOrder.startedAt,
    completedQuantity: workOrder.completedQuantity
  })) {
    return;
  }

  await db.manufacturingWorkOrder.update({
    where: { id: workOrder.id },
    data: nextState
  });
}

function buildWhere(session: RequestSession, query?: ListQualityInspectionsQueryInput) {
  const search = query?.q?.trim();
  return {
    AND: [
      { tenantId: session.tenant.id },
      query?.status ? { status: query.status } : {},
      search
        ? {
            OR: [
              { inspectionNo: { contains: search, mode: "insensitive" } },
              { checkpoint: { contains: search, mode: "insensitive" } },
              { inspectorName: { contains: search, mode: "insensitive" } }
            ]
          }
        : {}
    ]
  };
}

export const qualityService = {
  async listInspections(session: RequestSession, query: ListQualityInspectionsQueryInput) {
    const page = query.page ?? 1;
    const pageSize = query.pageSize ?? 12;
    const where = buildWhere(session, query);
    const [items, total] = await Promise.all([
      db.qualityInspection.findMany({
        where,
        include: {
          workOrder: true,
          nonConformances: { orderBy: { updatedAt: "desc" } }
        },
        orderBy: { updatedAt: "desc" },
        skip: (page - 1) * pageSize,
        take: pageSize
      }),
      db.qualityInspection.count({ where })
    ]); 

    return {
      items: items.map(mapInspection),
      meta: {
        page,
        pageSize,
        total,
        hasNextPage: page * pageSize < total
      }
    };
  },

  async listNonConformances(session: RequestSession, query: ListQualityNonConformancesQueryInput) {
    const page = query.page ?? 1;
    const pageSize = query.pageSize ?? 12;
    const search = query.q?.trim();
    const where = {
      AND: [
        { tenantId: session.tenant.id },
        query.status ? { status: query.status } : {},
        query.severity ? { severity: query.severity } : {},
        search
          ? {
              OR: [
                { description: { contains: search, mode: "insensitive" } },
                { correctiveAction: { contains: search, mode: "insensitive" } },
                { assignedTo: { contains: search, mode: "insensitive" } }
              ]
            }
          : {}
      ]
    };

    const [items, total] = await Promise.all([
      db.qualityNonConformance.findMany({
        where,
        include: {
          inspection: {
            include: {
              workOrder: true
            }
          }
        },
        orderBy: { updatedAt: "desc" },
        skip: (page - 1) * pageSize,
        take: pageSize
      }),
      db.qualityNonConformance.count({ where })
    ]);

    return {
      items: items.map(mapNonConformance),
      meta: {
        page,
        pageSize,
        total,
        hasNextPage: page * pageSize < total
      }
    };
  },

  async getSummary(session: RequestSession) {
    const tenantId = session.tenant.id;

    const [
      totalInspections,
      inspectionStatusGroups,
      totalNonConformances,
      nonConformanceStatusGroups,
      criticalNonConformances,
      linkedWorkOrdersRows,
      auditLogs
    ] = await Promise.all([
      db.qualityInspection.count({ where: { tenantId } }),
      db.qualityInspection.groupBy({
        by: ["status"],
        where: { tenantId },
        _count: { _all: true }
      }),
      db.qualityNonConformance.count({ where: { tenantId } }),
      db.qualityNonConformance.groupBy({
        by: ["status"],
        where: { tenantId },
        _count: { _all: true }
      }),
      db.qualityNonConformance.count({
        where: { tenantId, severity: "CRITICAL" }
      }),
      db.qualityInspection.findMany({
        where: { tenantId, manufacturingWorkOrderId: { not: null } },
        select: { manufacturingWorkOrderId: true },
        distinct: ["manufacturingWorkOrderId"]
      }),
      db.auditLog.findMany({
        where: { tenantId, action: { startsWith: "quality." } },
        orderBy: { createdAt: "desc" },
        take: 8
      })
    ]);

    const getInspectionCount = (status: string) =>
      inspectionStatusGroups.find((g: any) => g.status === status)?._count._all ?? 0;

    const getNcCount = (status: string) =>
      nonConformanceStatusGroups.find((g: any) => g.status === status)?._count._all ?? 0;

    const passedInspections = getInspectionCount("PASSED");
    const failedInspections = getInspectionCount("FAILED");
    const closedInspections = getInspectionCount("CLOSED");
    const openInspections = totalInspections - passedInspections - closedInspections;

    const resolvedNonConformances = getNcCount("RESOLVED") + getNcCount("CLOSED");
    const openNonConformances = totalNonConformances - resolvedNonConformances;

    return {
      totalInspections,
      openInspections,
      passedInspections,
      failedInspections,
      openNonConformances,
      criticalNonConformances,
      resolvedNonConformances,
      linkedWorkOrders: linkedWorkOrdersRows.length,
      recentEvents: auditLogs.map((entry: any) => ({
        id: entry.id,
        action: entry.action,
        entityType: entry.entityType,
        entityId: entry.entityId,
        createdAt: entry.createdAt.toISOString()
      }))
    };
  },
  async getInspectionReadiness(session: RequestSession, inspectionId: string) {
    const inspection = await db.qualityInspection.findFirst({
      where: { id: inspectionId, tenantId: session.tenant.id },
      include: {
        workOrder: true,
        nonConformances: { orderBy: { updatedAt: "desc" } }
      }
    });
    if (!inspection) {
      throw new Error("Quality inspection not found.");
    }

    const openQueue = inspection.nonConformances.filter(
      (nonConformance: any) => !["RESOLVED", "CLOSED"].includes(nonConformance.status)
    );
    const blockingCritical = openQueue.filter((item: any) => item.severity === "CRITICAL");

    return {
      inspectionId: inspection.id,
      inspectionNo: inspection.inspectionNo,
      status: inspection.status,
      workOrderNo: inspection.workOrder?.workOrderNo ?? null,
      openNonConformanceCount: openQueue.length,
      blockingCriticalCount: blockingCritical.length,
      canPassOrClose: openQueue.length === 0,
      blockers:
        openQueue.length > 0
          ? [
              `Resolve ${openQueue.length} open non-conformance${openQueue.length === 1 ? "" : "s"} before passing or closing this inspection.`
            ]
          : []
    };
  },
  async exportData(session: RequestSession, query: ExportQualityQueryInput) {
    const [inspections, queue, summary] = await Promise.all([
      this.listInspections(session, { page: 1, pageSize: 50 }),
      this.listNonConformances(session, { page: 1, pageSize: 100 }),
      this.getSummary(session)
    ]);

    if (query.format === "json") {
      return {
        format: "json",
        generatedAt: new Date().toISOString(),
        data: { summary, inspections, queue }
      };
    }

    const rows = [
      ...inspections.items.map((inspection: any) => ({
        section: "inspection",
        inspectionNo: inspection.inspectionNo,
        checkpoint: inspection.checkpoint,
        inspectorName: inspection.inspectorName,
        status: inspection.status,
        qualityStatus: inspection.qualityStatus,
        workOrderNo: inspection.workOrder?.workOrderNo ?? ""
      })),
      ...queue.items.map((nc: any) => ({
        section: "non_conformance",
        inspectionNo: nc.inspection?.inspectionNo ?? "",
        checkpoint: "",
        inspectorName: "",
        status: nc.status,
        qualityStatus: nc.severity,
        workOrderNo: nc.workOrder?.workOrderNo ?? "",
        description: nc.description,
        assignedTo: nc.assignedTo ?? ""
      }))
    ];

    return {
      format: "csv",
      generatedAt: new Date().toISOString(),
      data: toCsv(rows)
    };
  },

  async createInspection(session: RequestSession, input: CreateQualityInspectionInput) {
    if (input.manufacturingWorkOrderId) {
      const workOrder = await db.manufacturingWorkOrder.findFirst({
        where: { id: input.manufacturingWorkOrderId, tenantId: session.tenant.id }
      });
      if (!workOrder) {
        throw new Error("Manufacturing work order not found.");
      }
    }

    return db.qualityInspection.create({
      data: {
        tenantId: session.tenant.id,
        createdBy: session.user.id,
        inspectionNo: input.inspectionNo,
        manufacturingWorkOrderId: input.manufacturingWorkOrderId ?? null,
        checkpoint: input.checkpoint,
        inspectorName: input.inspectorName,
        status: input.status,
        notes: input.notes,
        inspectedAt: input.status === "PASSED" ? new Date() : null
      }
    });
  },

  async updateInspectionStatus(
    session: RequestSession,
    inspectionId: string,
    input: UpdateQualityInspectionStatusInput
  ) {
    const existing = await db.qualityInspection.findFirst({
      where: { id: inspectionId, tenantId: session.tenant.id },
      include: { nonConformances: true, workOrder: true }
    });
    if (!existing) {
      throw new Error("Quality inspection not found.");
    }

    if (["PASSED", "CLOSED"].includes(input.status)) {
      const openNonConformances = existing.nonConformances.filter(
        (nonConformance: any) => !["RESOLVED", "CLOSED"].includes(nonConformance.status)
      );
      if (openNonConformances.length > 0) {
        throw new Error("Resolve all non-conformances before marking the inspection passed or closed.");
      }
    }

    const updated = await db.qualityInspection.update({
      where: { id: existing.id },
      data: {
        status: input.status,
        notes: input.notes ?? existing.notes,
        inspectedAt: input.status === "PASSED" || input.status === "CLOSED" ? new Date() : existing.inspectedAt
      }
    });

    await db.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "quality.inspection.status.update",
        entityType: "quality_inspection",
        entityId: updated.id,
        payload: JSON.stringify({ status: input.status, notes: input.notes ?? null })
      }
    });

    if (existing.workOrder?.id) {
      await syncManufacturingWorkOrderState(session, existing.workOrder.id);
    }

    return updated;
  },

  async addNonConformance(
    session: RequestSession,
    inspectionId: string,
    input: CreateQualityNonConformanceInput
  ) {
    const inspection = await db.qualityInspection.findFirst({
      where: { id: inspectionId, tenantId: session.tenant.id }
    });
    if (!inspection) {
      throw new Error("Quality inspection not found.");
    }

    const created = await db.qualityNonConformance.create({
      data: {
        tenantId: session.tenant.id,
        qualityInspectionId: inspection.id,
        severity: input.severity,
        description: input.description,
        correctiveAction: input.correctiveAction ?? null,
        assignedTo: input.assignedTo ?? null,
        createdBy: session.user.id
      }
    });

    await db.qualityInspection.update({
      where: { id: inspection.id },
      data: { status: "FAILED", inspectedAt: new Date() }
    });

    await db.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "quality.non_conformance.create",
        entityType: "quality_non_conformance",
        entityId: created.id,
        payload: JSON.stringify({ inspectionId: inspection.id, severity: input.severity })
      }
    });

    if (inspection.manufacturingWorkOrderId) {
      await db.manufacturingWorkOrder.update({
        where: { id: inspection.manufacturingWorkOrderId },
        data: { status: "BLOCKED", completedAt: null }
      });
      await syncManufacturingWorkOrderState(session, inspection.manufacturingWorkOrderId);
    }

    return created;
  },

  async updateNonConformance(
    session: RequestSession,
    nonConformanceId: string,
    input: UpdateQualityNonConformanceInput
  ) {
    const existing = await db.qualityNonConformance.findFirst({
      where: { id: nonConformanceId, tenantId: session.tenant.id }
    });
    if (!existing) {
      throw new Error("Quality non-conformance not found.");
    }

    const nextAssignedTo = input.assignedTo ?? existing.assignedTo;
    const nextCorrectiveAction = input.correctiveAction ?? existing.correctiveAction;

    if (input.status === "ASSIGNED" && !nextAssignedTo?.trim()) {
      throw new Error("Assign an owner before marking the non-conformance assigned.");
    }

    if (["RESOLVED", "CLOSED"].includes(input.status)) {
      if (!nextAssignedTo?.trim()) {
        throw new Error("Assign an owner before resolving or closing the non-conformance.");
      }
      if (!nextCorrectiveAction?.trim()) {
        throw new Error("Capture a corrective action before resolving or closing the non-conformance.");
      }
    }

    const updated = await db.qualityNonConformance.update({
      where: { id: existing.id },
      data: {
        status: input.status,
        correctiveAction: input.correctiveAction ?? existing.correctiveAction,
        assignedTo: input.assignedTo ?? existing.assignedTo,
        closedAt: input.status === "CLOSED" || input.status === "RESOLVED" ? new Date() : existing.closedAt
      }
    });

    const inspection = await db.qualityInspection.findFirst({
      where: { id: existing.qualityInspectionId, tenantId: session.tenant.id },
      include: { workOrder: true, nonConformances: true }
    });
    const openOthers = await db.qualityNonConformance.count({
      where: {
        tenantId: session.tenant.id,
        qualityInspectionId: existing.qualityInspectionId,
        status: { notIn: ["RESOLVED", "CLOSED"] }
      }
    });

    if (openOthers === 0) {
      await db.qualityInspection.update({
        where: { id: existing.qualityInspectionId },
        data: { status: "CLOSED" }
      });
    }

    await db.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "quality.non_conformance.status.update",
        entityType: "quality_non_conformance",
        entityId: updated.id,
        payload: JSON.stringify({ status: input.status })
      }
    });

    if (inspection?.workOrder?.id) {
      await syncManufacturingWorkOrderState(session, inspection.workOrder.id);
    }

    return updated;
  }
};
