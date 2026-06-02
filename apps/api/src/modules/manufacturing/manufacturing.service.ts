import { prisma } from "../../lib/prisma";
import type { RequestSession } from "../../types/fastify";

const roundMetric = (value: number) => Math.round(value * 100) / 100;

import type {
  AppendManufacturingWorkOrderStageInput,
  CreateManufacturingWorkOrderInput,
  CreateProductionCostingInput,
  ExportManufacturingQueryInput,
  ListManufacturingWorkOrdersQueryInput,
  RecordManufacturingOutputInput,
  UpdateManufacturingStageStatusInput,
  UpdateManufacturingWorkOrderStatusInput,
} from "./manufacturing.schema";

const db = prisma as any;

export function stringifyExportValue(value: unknown) {
  if (value === null || value === undefined) return "";
  if (typeof value === "string") return value;
  if (typeof value === "number" || typeof value === "boolean")
    return String(value);
  return JSON.stringify(value);
}

export function toCsv(rows: Array<Record<string, unknown>>) {
  if (!rows.length) return "";
  const headers = Array.from(
    rows.reduce((set, row) => {
      Object.keys(row).forEach((key) => set.add(key));
      return set;
    }, new Set<string>()),
  );
  const escape = (value: unknown) =>
    `"${stringifyExportValue(value).replace(/"/g, '""')}"`;
  return [
    headers.join(","),
    ...rows.map((row) =>
      headers.map((header) => escape(row[header])).join(","),
    ),
  ].join("\n");
}

export function collectInspectionStats(inspections: any[]) {
  const openInspections = inspections.filter(
    (inspection: any) => !["PASSED", "CLOSED"].includes(inspection.status),
  );
  const passedInspections = inspections.filter(
    (inspection: any) => inspection.status === "PASSED",
  );
  const failedInspections = inspections.filter(
    (inspection: any) => inspection.status === "FAILED",
  );
  const openNonConformances = inspections
    .flatMap((inspection: any) => inspection.nonConformances ?? [])
    .filter(
      (nonConformance: any) =>
        !["RESOLVED", "CLOSED"].includes(nonConformance.status),
    );
  const criticalNonConformances = inspections
    .flatMap((inspection: any) => inspection.nonConformances ?? [])
    .filter((nonConformance: any) => nonConformance.severity === "CRITICAL");

  return {
    inspectionCount: inspections.length,
    openInspectionCount: openInspections.length,
    passedInspectionCount: passedInspections.length,
    failedInspectionCount: failedInspections.length,
    openNonConformanceCount: openNonConformances.length,
    criticalNonConformanceCount: criticalNonConformances.length,
    latestInspectionAt:
      inspections
        .map(
          (inspection: any) =>
            inspection.inspectedAt ??
            inspection.updatedAt ??
            inspection.createdAt ??
            null,
        )
        .filter(Boolean)
        .sort((a: Date, b: Date) => b.getTime() - a.getTime())[0] ?? null,
  };
}

export function determineQualityStatus(
  summary: ReturnType<typeof collectInspectionStats>,
  stages: any[],
) {
  if (
    summary.openNonConformanceCount > 0 ||
    summary.failedInspectionCount > 0 ||
    stages.some((stage: any) => stage.status === "BLOCKED")
  ) {
    return "NEEDS_ATTENTION";
  }

  if (summary.openInspectionCount > 0) {
    return "UNDER_REVIEW";
  }

  if (
    summary.passedInspectionCount > 0 ||
    stages.some((stage: any) => stage.status === "COMPLETED")
  ) {
    return "READY";
  }

  return "PLANNED";
}

function buildWhere(
  session: RequestSession,
  query?: ListManufacturingWorkOrdersQueryInput,
) {
  const search = query?.q?.trim();
  return {
    AND: [
      { tenantId: session.tenant.id },
      query?.status ? { status: query.status } : {},
      search
        ? {
            OR: [
              { workOrderNo: { contains: search, mode: "insensitive" } },
              { batchCode: { contains: search, mode: "insensitive" } },
              { productName: { contains: search, mode: "insensitive" } },
            ],
          }
        : {},
    ],
  };
}

function mapWorkOrder(order: any) {
  const stages = [...(order.stages ?? [])].sort(
    (a: any, b: any) => a.orderIndex - b.orderIndex,
  );
  const completedStages = stages.filter(
    (stage: any) => stage.status === "COMPLETED",
  ).length;
  const inspectionSummary = collectInspectionStats(order.inspections ?? []);
  const readiness = buildReadiness(order, stages, order.inspections ?? []);
  return {
    ...order,
    stages,
    stageCount: stages.length,
    completedStages,
    stageProgress: stages.length ? completedStages / stages.length : 0,
    ...inspectionSummary,
    qualityStatus: determineQualityStatus(inspectionSummary, stages),
    readiness,
  };
}

export function buildReadiness(order: any, stages: any[], inspections: any[]) {
  const blockedReasons: string[] = [];
  const sortedStages = [...stages].sort(
    (a: any, b: any) => a.orderIndex - b.orderIndex,
  );
  const nextStage =
    sortedStages.find((stage: any) => stage.status !== "COMPLETED") ?? null;
  const activeStage =
    sortedStages.find((stage: any) => stage.status === "ACTIVE") ?? null;
  const blockedStages = sortedStages.filter(
    (stage: any) => stage.status === "BLOCKED",
  );
  const openInspections = inspections.filter(
    (inspection: any) => !["PASSED", "CLOSED"].includes(inspection.status),
  );
  const openCriticalNc = inspections
    .flatMap((inspection: any) => inspection.nonConformances ?? [])
    .filter(
      (nonConformance: any) =>
        !["RESOLVED", "CLOSED"].includes(nonConformance.status) &&
        nonConformance.severity === "CRITICAL",
    );

  if (!sortedStages.length) {
    blockedReasons.push(
      "Define at least one manufacturing stage before release.",
    );
  }
  if (blockedStages.length) {
    blockedReasons.push(
      "Resolve blocked stages before releasing the work order.",
    );
  }
  if (openCriticalNc.length) {
    blockedReasons.push(
      "Close critical non-conformances before restarting production.",
    );
  }
  if (order.status === "CANCELLED") {
    blockedReasons.push(
      "Cancelled work orders must be recreated or reopened before release.",
    );
  }

  const releasable = blockedReasons.length === 0;
  return {
    releasable,
    nextStageId: nextStage?.id ?? null,
    nextStageName: nextStage?.name ?? null,
    activeStageId: activeStage?.id ?? null,
    activeStageName: activeStage?.name ?? null,
    blockedStageCount: blockedStages.length,
    openInspectionCount: openInspections.length,
    openCriticalNonConformanceCount: openCriticalNc.length,
    blockedReasons,
  };
}

function deriveWorkOrderState(order: any, stages: any[], inspections: any[]) {
  const stageSummary = stages.reduce(
    (acc: any, stage: any) => {
      if (stage.status === "COMPLETED") acc.completed += 1;
      if (stage.status === "ACTIVE") acc.active += 1;
      if (stage.status === "BLOCKED") acc.blocked += 1;
      return acc;
    },
    { completed: 0, active: 0, blocked: 0 },
  );
  const inspectionSummary = collectInspectionStats(inspections);
  const hasOpenQualityIssues =
    inspectionSummary.openNonConformanceCount > 0 ||
    inspectionSummary.failedInspectionCount > 0;
  const allStagesCompleted =
    stages.length > 0 && stageSummary.completed === stages.length;
  const allInspectionsResolved =
    inspections.length === 0 ||
    inspections.every((inspection: any) =>
      ["PASSED", "CLOSED"].includes(inspection.status),
    );

  if (order.status === "CANCELLED") {
    return {
      status: order.status,
      completedAt: order.completedAt,
      startedAt: order.startedAt,
      completedQuantity: order.completedQuantity,
    };
  }

  if (allStagesCompleted && allInspectionsResolved && !hasOpenQualityIssues) {
    return {
      status: "COMPLETED",
      completedAt: order.completedAt ?? new Date(),
      startedAt: order.startedAt ?? new Date(),
      completedQuantity: order.quantity,
    };
  }

  if (stageSummary.blocked > 0 || hasOpenQualityIssues) {
    return {
      status: "BLOCKED",
      completedAt: null,
      startedAt:
        order.startedAt ??
        (stageSummary.active > 0 || stageSummary.completed > 0
          ? new Date()
          : null),
      completedQuantity: order.completedQuantity,
    };
  }

  if (
    stageSummary.active > 0 ||
    stageSummary.completed > 0 ||
    inspectionSummary.openInspectionCount > 0
  ) {
    return {
      status: "IN_PROGRESS",
      completedAt: null,
      startedAt: order.startedAt ?? new Date(),
      completedQuantity: order.completedQuantity,
    };
  }

  return {
    status: order.status,
    completedAt: order.completedAt,
    startedAt: order.startedAt,
    completedQuantity: order.completedQuantity,
  };
}

async function refreshWorkOrderState(
  session: RequestSession,
  workOrderId: string,
) {
  const order = await db.manufacturingWorkOrder.findFirst({
    where: { id: workOrderId, tenantId: session.tenant.id },
    include: {
      stages: { orderBy: { orderIndex: "asc" } },
      inspections: {
        include: { nonConformances: true },
        orderBy: { updatedAt: "desc" },
      },
    },
  });
  if (!order) {
    return null;
  }

  const nextState = deriveWorkOrderState(
    order,
    order.stages,
    order.inspections,
  );
  return db.manufacturingWorkOrder.update({
    where: { id: order.id },
    data: nextState,
    include: {
      stages: { orderBy: { orderIndex: "asc" } },
      inspections: {
        include: { nonConformances: true },
        orderBy: { updatedAt: "desc" },
      },
    },
  });
}

function ensureStageTransitionAllowed(
  stages: any[],
  stageId: string,
  nextStatus: string,
) {
  const sortedStages = [...stages].sort(
    (a: any, b: any) => a.orderIndex - b.orderIndex,
  );
  const stageIndex = sortedStages.findIndex(
    (stage: any) => stage.id === stageId,
  );
  if (stageIndex === -1) {
    return;
  }
  const stage = sortedStages[stageIndex];
  const previousStages = sortedStages.slice(0, stageIndex);
  const previousIncomplete = previousStages.find(
    (candidate: any) => candidate.status !== "COMPLETED",
  );

  if (
    ["ACTIVE", "COMPLETED", "BLOCKED"].includes(nextStatus) &&
    previousIncomplete
  ) {
    throw new Error(
      `Complete stage "${previousIncomplete.name}" before advancing "${stage.name}".`,
    );
  }

  if (
    nextStatus === "COMPLETED" &&
    !["ACTIVE", "COMPLETED"].includes(stage.status)
  ) {
    throw new Error(
      `Activate stage "${stage.name}" before marking it complete.`,
    );
  }
}

export const manufacturingService = {
  async listWorkOrders(
    session: RequestSession,
    query: ListManufacturingWorkOrdersQueryInput,
  ) {
    const page = query.page ?? 1;
    const pageSize = query.pageSize ?? 12;
    const where = buildWhere(session, query);
    const [items, total] = await Promise.all([
      db.manufacturingWorkOrder.findMany({
        where,
        include: {
          stages: { orderBy: { orderIndex: "asc" } },
          inspections: {
            include: { nonConformances: true },
            orderBy: { updatedAt: "desc" },
            take: 2,
          },
        },
        orderBy: { updatedAt: "desc" },
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      db.manufacturingWorkOrder.count({ where }),
    ]);

    return {
      items: items.map(mapWorkOrder),
      meta: {
        page,
        pageSize,
        total,
        hasNextPage: page * pageSize < total,
      },
    };
  },

  async getSummary(session: RequestSession) {
    const [orders, stages, auditEntries] = await Promise.all([
      db.manufacturingWorkOrder.findMany({
        where: { tenantId: session.tenant.id },
        include: { inspections: { include: { nonConformances: true } } },
      }),
      db.manufacturingStage.findMany({
        where: { tenantId: session.tenant.id },
      }),
      db.auditLog.findMany({
        where: {
          tenantId: session.tenant.id,
          action: { startsWith: "manufacturing." },
        },
        orderBy: { createdAt: "desc" },
        take: 8,
      }),
    ]);

    const completed = orders.filter(
      (order: any) => order.status === "COMPLETED",
    );
    const inProgress = orders.filter(
      (order: any) => order.status === "IN_PROGRESS",
    );
    const blocked = orders.filter((order: any) => order.status === "BLOCKED");
    const overdue = orders.filter(
      (order: any) =>
        order.dueDate &&
        order.dueDate < new Date() &&
        order.status !== "COMPLETED",
    );
    const inspectionSummary = collectInspectionStats(
      orders.flatMap((order: any) => order.inspections ?? []),
    );

    return {
      totalWorkOrders: orders.length,
      completedWorkOrders: completed.length,
      inProgressWorkOrders: inProgress.length,
      blockedWorkOrders: blocked.length,
      overdueWorkOrders: overdue.length,
      totalStages: stages.length,
      completedStages: stages.filter(
        (stage: any) => stage.status === "COMPLETED",
      ).length,
      linkedInspections: inspectionSummary.inspectionCount,
      openInspections: inspectionSummary.openInspectionCount,
      openNonConformances: inspectionSummary.openNonConformanceCount,
      criticalNonConformances: inspectionSummary.criticalNonConformanceCount,
      recentEvents: auditEntries.map((entry: any) => ({
        id: entry.id,
        action: entry.action,
        entityType: entry.entityType,
        entityId: entry.entityId,
        createdAt: entry.createdAt.toISOString(),
      })),
    };
  },
  async getReadiness(session: RequestSession, workOrderId: string) {
    const order = await db.manufacturingWorkOrder.findFirst({
      where: { id: workOrderId, tenantId: session.tenant.id },
      include: {
        stages: { orderBy: { orderIndex: "asc" } },
        inspections: {
          include: { nonConformances: true },
          orderBy: { updatedAt: "desc" },
        },
      },
    });

    if (!order) {
      throw new Error("Manufacturing work order not found.");
    }

    return {
      workOrderId: order.id,
      workOrderNo: order.workOrderNo,
      status: order.status,
      completedQuantity: order.completedQuantity,
      targetQuantity: order.quantity,
      ...buildReadiness(order, order.stages, order.inspections),
    };
  },
  async exportData(
    session: RequestSession,
    query: ExportManufacturingQueryInput,
  ) {
    const { format, ...filters } = query;
    const [orders, summary] = await Promise.all([
      this.listWorkOrders(session, filters),
      this.getSummary(session),
    ]);

    if (format === "json") {
      return {
        format: "json",
        generatedAt: new Date().toISOString(),
        data: { summary, orders },
      };
    }

    const rows = orders.items.flatMap((order: any) => {
      if (!order.stages.length) {
        return [
          {
            workOrderNo: order.workOrderNo,
            batchCode: order.batchCode,
            productName: order.productName,
            status: order.status,
            priority: order.priority,
            quantity: order.quantity,
            completedQuantity: order.completedQuantity,
            qualityStatus: order.qualityStatus,
            stageName: "",
            stageStatus: "",
          },
        ];
      }

      return order.stages.map((stage: any) => ({
        workOrderNo: order.workOrderNo,
        batchCode: order.batchCode,
        productName: order.productName,
        status: order.status,
        priority: order.priority,
        quantity: order.quantity,
        completedQuantity: order.completedQuantity,
        qualityStatus: order.qualityStatus,
        stageName: stage.name,
        stageStatus: stage.status,
      }));
    });

    return {
      format: "csv",
      generatedAt: new Date().toISOString(),
      data: toCsv(rows),
    };
  },

  async createWorkOrder(
    session: RequestSession,
    input: CreateManufacturingWorkOrderInput,
  ) {
    const created = await db.manufacturingWorkOrder.create({
      data: {
        tenantId: session.tenant.id,
        createdBy: session.user.id,
        workOrderNo: input.workOrderNo,
        batchCode: input.batchCode,
        productName: input.productName,
        quantity: input.quantity,
        priority: input.priority,
        dueDate: input.dueDate ? new Date(input.dueDate) : null,
        notes: input.notes,
        stages: {
          create: input.stages.map((stage) => ({
            tenantId: session.tenant.id,
            name: stage.name,
            assignee: stage.assignee ?? null,
            notes: stage.notes ?? null,
            orderIndex: stage.orderIndex,
          })),
        },
      },
      include: {
        stages: { orderBy: { orderIndex: "asc" } },
        inspections: { include: { nonConformances: true } },
      },
    });

    await db.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "manufacturing.work_order.create",
        entityType: "manufacturing_work_order",
        entityId: created.id,
      },
    });

    return mapWorkOrder(created);
  },

  async updateWorkOrderStatus(
    session: RequestSession,
    workOrderId: string,
    input: UpdateManufacturingWorkOrderStatusInput,
  ) {
    const existing = await db.manufacturingWorkOrder.findFirst({
      where: { id: workOrderId, tenantId: session.tenant.id },
      include: {
        stages: { orderBy: { orderIndex: "asc" } },
        inspections: {
          include: { nonConformances: true },
          orderBy: { updatedAt: "desc" },
        },
      },
    });
    if (!existing) {
      throw new Error("Manufacturing work order not found.");
    }

    if (input.status === "COMPLETED") {
      const stageSummary = existing.stages.reduce(
        (acc: any, stage: any) => {
          if (stage.status === "COMPLETED") acc.completed += 1;
          return acc;
        },
        { completed: 0 },
      );
      const hasOpenInspections = existing.inspections.some(
        (inspection: any) => !["PASSED", "CLOSED"].includes(inspection.status),
      );
      const hasOpenNonConformances = existing.inspections.some(
        (inspection: any) =>
          (inspection.nonConformances ?? []).some(
            (nonConformance: any) =>
              !["RESOLVED", "CLOSED"].includes(nonConformance.status),
          ),
      );
      if (
        existing.stages.length &&
        stageSummary.completed !== existing.stages.length
      ) {
        throw new Error(
          "Complete all manufacturing stages before marking the work order complete.",
        );
      }
      if (hasOpenInspections || hasOpenNonConformances) {
        throw new Error(
          "Close linked inspections and non-conformances before completing the work order.",
        );
      }
      if (existing.completedQuantity < existing.quantity) {
        throw new Error(
          "Record full production output before completing the work order.",
        );
      }
    }

    if (input.status === "IN_PROGRESS") {
      const readiness = buildReadiness(
        existing,
        existing.stages,
        existing.inspections,
      );
      if (!readiness.releasable) {
        throw new Error(
          readiness.blockedReasons[0] ??
            "This work order is not ready to release.",
        );
      }
    }

    const updated = await db.manufacturingWorkOrder.update({
      where: { id: existing.id },
      data: {
        status: input.status,
        startedAt:
          input.status === "IN_PROGRESS"
            ? (existing.startedAt ?? new Date())
            : existing.startedAt,
        completedAt:
          input.status === "COMPLETED"
            ? new Date()
            : input.status === "BLOCKED" || input.status === "CANCELLED"
              ? null
              : existing.completedAt,
        completedQuantity:
          input.status === "COMPLETED"
            ? existing.quantity
            : existing.completedQuantity,
      },
      include: {
        stages: { orderBy: { orderIndex: "asc" } },
        inspections: {
          include: { nonConformances: true },
          orderBy: { updatedAt: "desc" },
        },
      },
    });

    await db.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "manufacturing.work_order.status.update",
        entityType: "manufacturing_work_order",
        entityId: updated.id,
        payload: JSON.stringify({ status: input.status }),
      },
    });

    return mapWorkOrder(updated);
  },

  async updateStageStatus(
    session: RequestSession,
    stageId: string,
    input: UpdateManufacturingStageStatusInput,
  ) {
    const existing = await db.manufacturingStage.findFirst({
      where: { id: stageId, tenantId: session.tenant.id },
      include: { workOrder: true },
    });
    if (!existing) {
      throw new Error("Manufacturing stage not found.");
    }

    const siblingStages = await db.manufacturingStage.findMany({
      where: {
        tenantId: session.tenant.id,
        manufacturingWorkOrderId: existing.manufacturingWorkOrderId,
      },
      orderBy: { orderIndex: "asc" },
    });
    ensureStageTransitionAllowed(siblingStages, existing.id, input.status);

    const stage = await db.manufacturingStage.update({
      where: { id: existing.id },
      data: {
        status: input.status,
        notes: input.notes ?? existing.notes,
        startedAt:
          input.status === "ACTIVE"
            ? (existing.startedAt ?? new Date())
            : existing.startedAt,
        completedAt:
          input.status === "COMPLETED"
            ? (existing.completedAt ?? new Date())
            : input.status === "PENDING"
              ? null
              : existing.completedAt,
      },
    });

    await db.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "manufacturing.stage.status.update",
        entityType: "manufacturing_stage",
        entityId: stage.id,
        payload: JSON.stringify({
          status: input.status,
          notes: input.notes ?? null,
        }),
      },
    });

    await refreshWorkOrderState(session, existing.manufacturingWorkOrderId);

    return stage;
  },

  async appendStage(
    session: RequestSession,
    workOrderId: string,
    input: AppendManufacturingWorkOrderStageInput,
  ) {
    const workOrder = await db.manufacturingWorkOrder.findFirst({
      where: { id: workOrderId, tenantId: session.tenant.id },
      include: { stages: { orderBy: { orderIndex: "asc" } } },
    });
    if (!workOrder) {
      throw new Error("Manufacturing work order not found.");
    }

    const nextOrderIndex = workOrder.stages.length
      ? Math.max(...workOrder.stages.map((stage: any) => stage.orderIndex)) + 1
      : 0;
    const created = await db.manufacturingStage.create({
      data: {
        tenantId: session.tenant.id,
        manufacturingWorkOrderId: workOrder.id,
        name: input.name,
        assignee: input.assignee ?? null,
        notes: input.notes ?? null,
        orderIndex: nextOrderIndex,
      },
    });

    await db.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "manufacturing.stage.create",
        entityType: "manufacturing_stage",
        entityId: created.id,
        payload: JSON.stringify({ workOrderId: workOrder.id }),
      },
    });

    if (workOrder.status === "COMPLETED") {
      await db.manufacturingWorkOrder.update({
        where: { id: workOrder.id },
        data: {
          status: "IN_PROGRESS",
          completedAt: null,
          completedQuantity: workOrder.completedQuantity,
        },
      });
    }

    await refreshWorkOrderState(session, workOrder.id);

    return created;
  },

  async recordOutput(
    session: RequestSession,
    workOrderId: string,
    input: RecordManufacturingOutputInput,
  ) {
    const existing = await db.manufacturingWorkOrder.findFirst({
      where: { id: workOrderId, tenantId: session.tenant.id },
      include: {
        stages: { orderBy: { orderIndex: "asc" } },
        inspections: {
          include: { nonConformances: true },
          orderBy: { updatedAt: "desc" },
        },
      },
    });
    if (!existing) {
      throw new Error("Manufacturing work order not found.");
    }

    if (input.completedQuantity > existing.quantity) {
      throw new Error(
        "Completed quantity cannot exceed the planned work order quantity.",
      );
    }

    const updated = await db.manufacturingWorkOrder.update({
      where: { id: existing.id },
      data: {
        completedQuantity: input.completedQuantity,
        startedAt:
          input.completedQuantity > 0
            ? (existing.startedAt ?? new Date())
            : existing.startedAt,
      },
      include: {
        stages: { orderBy: { orderIndex: "asc" } },
        inspections: {
          include: { nonConformances: true },
          orderBy: { updatedAt: "desc" },
        },
      },
    });

    await db.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "manufacturing.output.record",
        entityType: "manufacturing_work_order",
        entityId: updated.id,
        payload: JSON.stringify({
          completedQuantity: input.completedQuantity,
          notes: input.notes ?? null,
        }),
      },
    });

    return mapWorkOrder(updated);
  },
  async calculateProductionCost(
    session: RequestSession,
    workOrderId: string,
    input: CreateProductionCostingInput,
  ) {
    const existing = await db.manufacturingWorkOrder.findFirst({
      where: { id: workOrderId, tenantId: session.tenant.id },
    });
    if (!existing) {
      throw new Error("Manufacturing work order not found.");
    }

    const materialsCost = input.materials.reduce(
      (sum, m) => sum + m.quantity * m.unitCost,
      0,
    );
    const totalCost = materialsCost + input.laborCost + input.overheadCost;
    const effectiveYield = input.yieldPercent / 100;
    const plannedQuantity = Math.max(existing.quantity, 1);
    const costPerUnit =
      effectiveYield > 0
        ? totalCost / (plannedQuantity * effectiveYield)
        : totalCost / plannedQuantity;

    await db.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "manufacturing.costing.calculate",
        entityType: "manufacturing_work_order",
        entityId: existing.id,
        payload: JSON.stringify({
          materialsCost,
          laborCost: input.laborCost,
          overheadCost: input.overheadCost,
          totalCost,
          yieldPercent: input.yieldPercent,
        }),
      },
    });

    return {
      workOrderId: existing.id,
      workOrderNo: existing.workOrderNo,
      materialsCost: roundMetric(materialsCost),
      laborCost: roundMetric(input.laborCost),
      overheadCost: roundMetric(input.overheadCost),
      totalCost: roundMetric(totalCost),
      costPerUnit: roundMetric(costPerUnit),
      yieldPercent: input.yieldPercent,
      materialLines: input.materials.map((m) => ({
        ...m,
        lineCost: roundMetric(m.quantity * m.unitCost),
      })),
    };
  },
};
