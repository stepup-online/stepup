import { prisma } from "../../lib/prisma";
import type { RequestSession } from "../../types/fastify";
import type {
  CreateCycleInput,
  CreateReviewInput,
  ExportCycleQueryInput,
  UpdateCycleInput,
  UpdateCycleStatusInput,
  UpdateReviewInput,
} from "./appraisals.schema";

const db = prisma;

type RubricInput = {
  execution: number;
  collaboration: number;
  ownership: number;
  growth: number;
};

function normalizeStringList(value: unknown) {
  if (!Array.isArray(value)) {
    return [] as string[];
  }

  return value
    .map((item) => (typeof item === "string" ? item.trim() : ""))
    .filter(Boolean);
}

function normalizeRubric(value: unknown): RubricInput | null {
  if (!value || typeof value !== "object") {
    return null;
  }

  const rubric = value as Record<string, unknown>;
  const execution = Number(rubric.execution ?? 0);
  const collaboration = Number(rubric.collaboration ?? 0);
  const ownership = Number(rubric.ownership ?? 0);
  const growth = Number(rubric.growth ?? 0);

  if (
    ![execution, collaboration, ownership, growth].every(
      (item) => Number.isFinite(item) && item > 0,
    )
  ) {
    return null;
  }

  return {
    execution,
    collaboration,
    ownership,
    growth,
  };
}

export function buildAppraisalRubric(input: RubricInput) {
  const rubric = {
    execution: input.execution,
    collaboration: input.collaboration,
    ownership: input.ownership,
    growth: input.growth,
  };
  const average = Number(
    (
      (rubric.execution +
        rubric.collaboration +
        rubric.ownership +
        rubric.growth) /
      4
    ).toFixed(2),
  );
  return { rubric, average };
}

export function buildReviewWorkflow(review: any) {
  const hasNarrative =
    Boolean(review.strengths?.trim()) && Boolean(review.improvements?.trim());
  const goals = normalizeStringList(review.goals);
  const goalOutcomes = normalizeStringList(review.goalOutcomes);
  const hasRubric =
    Boolean(normalizeRubric(review.rubric)) ||
    typeof review.rubricAverage === "number";
  const isCompleted = review.status === "COMPLETED";
  const calibrationStatus = String(review.calibrationStatus ?? "PENDING");
  const payrollSyncStatus = String(review.payrollSyncStatus ?? "NOT_REQUIRED");
  const compensationRecommended =
    Boolean(review.compensationAction) ||
    typeof review.compensationChangePct === "number";

  return {
    hasNarrative,
    hasGoals: goals.length > 0,
    hasGoalOutcomes: goalOutcomes.length > 0,
    hasRubric,
    compensationRecommended,
    isReadyForCalibration: isCompleted && calibrationStatus !== "CALIBRATED",
    isLinkedToPayroll: payrollSyncStatus === "SYNCED",
    canComplete:
      review.status === "IN_REVIEW" &&
      hasNarrative &&
      goals.length > 0 &&
      hasRubric,
    blocker:
      review.status === "IN_REVIEW" && !hasNarrative
        ? "Add both strengths and improvements before completing this review."
        : review.status === "IN_REVIEW" && !goals.length
          ? "Add at least one goal before completing this review."
          : review.status === "IN_REVIEW" && !hasRubric
            ? "Capture rubric scores before completing this review."
            : null,
  };
}

// ⚡ Bolt: Single-pass metrics calculation to reduce array allocations
export function buildCycleAnalytics(reviews: any[]) {
  let completedCount = 0;
  let goalSum = 0,
    goalCount = 0;
  let compCount = 0;
  let syncReady = 0,
    syncSynced = 0;
  let calibReady = 0,
    calibCalibrated = 0;

  let rubricCount = 0;
  let execSum = 0,
    collabSum = 0,
    ownSum = 0,
    growthSum = 0;

  const calibrationMix: Record<string, number> = {};
  const payrollSyncMix: Record<string, number> = {};

  for (const review of reviews) {
    if (review.status === "COMPLETED") completedCount++;

    if (typeof review.goalCompletionPct === "number") {
      goalSum += review.goalCompletionPct;
      goalCount++;
    }

    if (
      Boolean(review.compensationAction) ||
      typeof review.compensationChangePct === "number"
    ) {
      compCount++;
      if (review.payrollSyncStatus === "SYNCED") syncSynced++;
      if (review.payrollSyncStatus === "READY") syncReady++;
    }

    if (review.calibrationStatus === "CALIBRATED") calibCalibrated++;
    if (review.calibrationStatus === "READY") calibReady++;

    const rubric = normalizeRubric(review.rubric);
    if (rubric) {
      rubricCount++;
      execSum += rubric.execution;
      collabSum += rubric.collaboration;
      ownSum += rubric.ownership;
      growthSum += rubric.growth;
    }

    const calKey = String(review.calibrationStatus ?? "PENDING");
    calibrationMix[calKey] = (calibrationMix[calKey] ?? 0) + 1;

    const payKey = String(review.payrollSyncStatus ?? "NOT_REQUIRED");
    payrollSyncMix[payKey] = (payrollSyncMix[payKey] ?? 0) + 1;
  }

  return {
    completionRate: reviews.length
      ? Number(((completedCount / reviews.length) * 100).toFixed(1))
      : 0,
    averageGoalCompletionPct: goalCount
      ? Number((goalSum / goalCount).toFixed(1))
      : 0,
    compensationRecommendations: compCount,
    payrollLinkedRecommendations: syncSynced,
    readyForPayrollSync: syncReady,
    calibratedReviews: calibCalibrated,
    readyForCalibration: calibReady,
    rubricAverages: rubricCount
      ? {
          execution: Number((execSum / rubricCount).toFixed(1)),
          collaboration: Number((collabSum / rubricCount).toFixed(1)),
          ownership: Number((ownSum / rubricCount).toFixed(1)),
          growth: Number((growthSum / rubricCount).toFixed(1)),
        }
      : { execution: 0, collaboration: 0, ownership: 0, growth: 0 },
    calibrationMix,
    payrollSyncMix,
  };
}

function buildCompensationAction(input: {
  compensationAction?: string | null;
  compensationChangePct?: number | null;
}) {
  if (input.compensationAction) {
    return input.compensationAction;
  }
  if (
    typeof input.compensationChangePct !== "number" ||
    input.compensationChangePct === 0
  ) {
    return null;
  }
  return input.compensationChangePct > 0 ? "RAISE" : "HOLD";
}

function buildDerivedReviewState(input: {
  status: string;
  calibrationStatus?: string | null;
  compensationAction?: string | null;
  compensationEffectiveMonth?: string | null;
  payrollSyncStatus?: string | null;
}) {
  const compensationRecommended = Boolean(input.compensationAction);
  const calibrationStatus =
    input.calibrationStatus ??
    (input.status === "COMPLETED" ? "READY" : "PENDING");
  const payrollSyncStatus =
    input.payrollSyncStatus ??
    (!compensationRecommended
      ? "NOT_REQUIRED"
      : input.status === "COMPLETED" && input.compensationEffectiveMonth
        ? "READY"
        : "PENDING");

  return {
    calibrationStatus,
    payrollSyncStatus,
  };
}

function serializeReview(review: any) {
  return {
    ...review,
    goals: normalizeStringList(review.goals),
    goalOutcomes: normalizeStringList(review.goalOutcomes),
    rubric: normalizeRubric(review.rubric),
    workflow: buildReviewWorkflow(review),
  };
}

function csvEscape(value: unknown) {
  return `"${String(value ?? "").replace(/"/g, '""')}"`;
}

function buildCycleExport(
  cycle: any,
  report: any,
  format: ExportCycleQueryInput["format"],
) {
  const payload = {
    cycle: {
      id: cycle.id,
      name: cycle.name,
      reviewPeriod: cycle.reviewPeriod,
      status: cycle.status,
    },
    report,
  };

  if (format === "json") {
    return JSON.stringify(payload, null, 2);
  }

  if (format === "csv") {
    const rows = [
      [
        "type",
        "name",
        "reviewPeriod",
        "status",
        "reviews",
        "completed",
        "averageRating",
        "averageRubric",
        "completionRate",
      ],
      [
        "cycle",
        cycle.name,
        cycle.reviewPeriod,
        cycle.status,
        report.totals.reviews,
        report.totals.completedReviews,
        report.totals.averageRating,
        report.totals.averageRubric,
        report.totals.completionRate,
      ],
      [
        "type",
        "employeeName",
        "reviewerName",
        "rating",
        "status",
        "goalCompletionPct",
        "compensationAction",
        "calibrationStatus",
        "payrollSyncStatus",
      ],
      ...report.reviews.map((review: any) => [
        "review",
        review.employeeName,
        review.reviewerName,
        review.rating,
        review.status,
        review.goalCompletionPct ?? "",
        review.compensationAction ?? "",
        review.calibrationStatus ?? "",
        review.payrollSyncStatus ?? "",
      ]),
    ];

    return rows.map((row) => row.map(csvEscape).join(",")).join("\n");
  }

  return [
    `Cycle: ${cycle.name}`,
    `Review period: ${cycle.reviewPeriod}`,
    `Status: ${cycle.status}`,
    `Reviews: ${report.totals.reviews}`,
    `Completed reviews: ${report.totals.completedReviews}`,
    `Average rating: ${report.totals.averageRating}`,
    `Average rubric: ${report.totals.averageRubric}`,
    `Completion rate: ${report.totals.completionRate}%`,
    `Goal completion: ${report.totals.averageGoalCompletionPct}%`,
    `Comp recommendations: ${report.totals.compensationRecommendations}`,
    `Payroll linked: ${report.totals.payrollLinkedRecommendations}`,
    "",
    ...report.reviews.map(
      (review: any) =>
        `${review.employeeName} | ${review.reviewerName} | ${review.rating}/5 | ${review.status} | ${review.calibrationStatus} | ${review.payrollSyncStatus}`,
    ),
  ].join("\n");
}

export const appraisalsService = {
  async listOverview(session: RequestSession, filters: { status?: string }) {
    const cycles = await db.appraisalCycle.findMany({
      where: {
        tenantId: session.tenant.id,
        status: filters.status || undefined,
      },
      include: {
        reviews: {
          orderBy: { updatedAt: "desc" },
        },
      },
      orderBy: [{ updatedAt: "desc" }],
    });

    const serializedCycles = cycles.map((cycle: any) => ({
      ...cycle,
      reviews: cycle.reviews.map(serializeReview),
    }));

    const reviews = serializedCycles.flatMap((cycle) => cycle.reviews);
    const analytics = buildCycleAnalytics(reviews);

    return {
      items: serializedCycles,
      meta: {
        cycles: serializedCycles.length,
        reviews: reviews.length,
        completedReviews: reviews.filter(
          (review) => review.status === "COMPLETED",
        ).length,
        readyForCalibration: analytics.readyForCalibration,
        payrollLinkedRecommendations: analytics.payrollLinkedRecommendations,
      },
    };
  },

  async getCycleReport(session: RequestSession, cycleId: string) {
    const cycle = await db.appraisalCycle.findFirst({
      where: { id: cycleId, tenantId: session.tenant.id },
      include: {
        reviews: {
          orderBy: [{ updatedAt: "desc" }, { createdAt: "desc" }],
        },
      },
    });

    if (!cycle) {
      throw new Error("Appraisal cycle not found.");
    }

    const serializedReviews = cycle.reviews.map(serializeReview);
    const averageRating = serializedReviews.length
      ? Number(
          (
            serializedReviews.reduce(
              (sum: number, review: any) => sum + review.rating,
              0,
            ) / serializedReviews.length
          ).toFixed(1),
        )
      : 0;
    const averageRubric = serializedReviews.filter(
      (review: any) => typeof review.rubricAverage === "number",
    ).length
      ? Number(
          (
            serializedReviews
              .filter((review: any) => typeof review.rubricAverage === "number")
              .reduce(
                (sum: number, review: any) =>
                  sum + Number(review.rubricAverage ?? 0),
                0,
              ) /
            serializedReviews.filter(
              (review: any) => typeof review.rubricAverage === "number",
            ).length
          ).toFixed(1),
        )
      : 0;
    const analytics = buildCycleAnalytics(serializedReviews);

    return {
      cycle: {
        id: cycle.id,
        name: cycle.name,
        reviewPeriod: cycle.reviewPeriod,
        status: cycle.status,
      },
      totals: {
        reviews: serializedReviews.length,
        pendingReviews: serializedReviews.filter(
          (review: any) => review.status === "PENDING",
        ).length,
        inReview: serializedReviews.filter(
          (review: any) => review.status === "IN_REVIEW",
        ).length,
        completedReviews: serializedReviews.filter(
          (review: any) => review.status === "COMPLETED",
        ).length,
        averageRating,
        averageRubric,
        completionRate: analytics.completionRate,
        averageGoalCompletionPct: analytics.averageGoalCompletionPct,
        compensationRecommendations: analytics.compensationRecommendations,
        recommendedChangePct: analytics.compensationRecommendations
          ? Number(
              (
                serializedReviews
                  .filter(
                    (review: any) =>
                      typeof review.compensationChangePct === "number",
                  )
                  .reduce(
                    (sum: number, review: any) =>
                      sum + Number(review.compensationChangePct ?? 0),
                    0,
                  ) / analytics.compensationRecommendations
              ).toFixed(1),
            )
          : 0,
        payrollLinkedRecommendations: analytics.payrollLinkedRecommendations,
        readyForPayrollSync: analytics.readyForPayrollSync,
        calibratedReviews: analytics.calibratedReviews,
        readyForCalibration: analytics.readyForCalibration,
      },
      ratingMix: {
        one: serializedReviews.filter((review: any) => review.rating === 1)
          .length,
        two: serializedReviews.filter((review: any) => review.rating === 2)
          .length,
        three: serializedReviews.filter((review: any) => review.rating === 3)
          .length,
        four: serializedReviews.filter((review: any) => review.rating === 4)
          .length,
        five: serializedReviews.filter((review: any) => review.rating === 5)
          .length,
      },
      bandMix: serializedReviews.reduce(
        (accumulator: Record<string, number>, review: any) => {
          const key = review.recommendedBand ?? "UNSPECIFIED";
          accumulator[key] = (accumulator[key] ?? 0) + 1;
          return accumulator;
        },
        {},
      ),
      rubricAverages: analytics.rubricAverages,
      calibrationMix: analytics.calibrationMix,
      payrollSyncMix: analytics.payrollSyncMix,
      reviews: serializedReviews.slice(0, 20),
    };
  },

  async exportCycle(
    session: RequestSession,
    cycleId: string,
    format: ExportCycleQueryInput["format"],
  ) {
    const report = await this.getCycleReport(session, cycleId);
    return buildCycleExport(report.cycle, report, format);
  },

  async createCycle(session: RequestSession, input: CreateCycleInput) {
    const created = await db.appraisalCycle.create({
      data: {
        tenantId: session.tenant.id,
        ...input,
        createdBy: session.user.id,
      },
    });
    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "appraisals.cycle.create",
        entityType: "appraisal_cycle",
        entityId: created.id,
      },
    });
    return created;
  },

  async updateCycle(
    session: RequestSession,
    cycleId: string,
    input: UpdateCycleInput,
  ) {
    const existing = await db.appraisalCycle.findFirst({
      where: { id: cycleId, tenantId: session.tenant.id },
    });
    if (!existing) {
      throw new Error("Appraisal cycle not found.");
    }

    const updated = await db.appraisalCycle.update({
      where: { id: existing.id },
      data: {
        name: input.name ?? existing.name,
        reviewPeriod: input.reviewPeriod ?? existing.reviewPeriod,
      },
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "appraisals.cycle.update",
        entityType: "appraisal_cycle",
        entityId: updated.id,
        payload: JSON.stringify(input),
      },
    });

    return updated;
  },

  async updateCycleStatus(
    session: RequestSession,
    cycleId: string,
    input: UpdateCycleStatusInput,
  ) {
    const existing = await db.appraisalCycle.findFirst({
      where: { id: cycleId, tenantId: session.tenant.id },
      include: {
        reviews: true,
      },
    });
    if (!existing) {
      throw new Error("Appraisal cycle not found.");
    }

    if (input.status === "COMPLETED") {
      const incompleteReviews = existing.reviews.filter(
        (review: any) => review.status !== "COMPLETED",
      );
      if (incompleteReviews.length > 0) {
        throw new Error(
          "Complete all appraisal reviews before closing this cycle.",
        );
      }
    }

    const updated = await db.appraisalCycle.update({
      where: { id: existing.id },
      data: { status: input.status },
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "appraisals.cycle.status",
        entityType: "appraisal_cycle",
        entityId: updated.id,
        payload: JSON.stringify(input),
      },
    });

    return updated;
  },

  async duplicateCycle(session: RequestSession, cycleId: string) {
    const existing = await db.appraisalCycle.findFirst({
      where: { id: cycleId, tenantId: session.tenant.id },
    });
    if (!existing) {
      throw new Error("Appraisal cycle not found.");
    }

    const created = await db.appraisalCycle.create({
      data: {
        tenantId: session.tenant.id,
        name: `${existing.name} Copy`,
        reviewPeriod: existing.reviewPeriod,
        status: "DRAFT",
        createdBy: session.user.id,
      },
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "appraisals.cycle.duplicate",
        entityType: "appraisal_cycle",
        entityId: created.id,
        payload: JSON.stringify({ sourceCycleId: existing.id }),
      },
    });

    return created;
  },

  async deleteCycle(session: RequestSession, cycleId: string) {
    const existing = await db.appraisalCycle.findFirst({
      where: { id: cycleId, tenantId: session.tenant.id },
    });
    if (!existing) {
      throw new Error("Appraisal cycle not found.");
    }

    await db.appraisalCycle.delete({
      where: { id: existing.id },
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "appraisals.cycle.delete",
        entityType: "appraisal_cycle",
        entityId: existing.id,
      },
    });
  },

  async createReview(session: RequestSession, input: CreateReviewInput) {
    const cycle = await db.appraisalCycle.findFirst({
      where: { id: input.cycleId, tenantId: session.tenant.id },
    });
    if (!cycle) {
      throw new Error("Appraisal cycle not found.");
    }

    const rubricPayload = input.rubric
      ? buildAppraisalRubric(input.rubric)
      : null;
    const compensationAction = buildCompensationAction({
      compensationAction: input.compensationAction,
      compensationChangePct: input.compensationChangePct,
    });
    const derivedState = buildDerivedReviewState({
      status: "PENDING",
      calibrationStatus: input.calibrationStatus,
      compensationAction,
      compensationEffectiveMonth: input.compensationEffectiveMonth,
      payrollSyncStatus: input.payrollSyncStatus,
    });

    const created = await db.appraisalReview.create({
      data: {
        tenantId: session.tenant.id,
        cycleId: input.cycleId,
        employeeName: input.employeeName,
        reviewerName: input.reviewerName,
        rating: input.rating,
        strengths: input.strengths,
        improvements: input.improvements,
        goals: input.goals ?? [],
        goalOutcomes: input.goalOutcomes ?? [],
        goalCompletionPct: input.goalCompletionPct,
        rubric: rubricPayload?.rubric,
        rubricAverage: rubricPayload?.average,
        compensationChangePct: input.compensationChangePct,
        compensationAction,
        compensationNote: input.compensationNote,
        compensationEffectiveMonth: input.compensationEffectiveMonth,
        payrollSyncStatus: derivedState.payrollSyncStatus,
        recommendedBand: input.recommendedBand,
        calibrationNote: input.calibrationNote,
        calibrationStatus: derivedState.calibrationStatus,
      },
    });
    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "appraisals.review.create",
        entityType: "appraisal_review",
        entityId: created.id,
      },
    });
    return created;
  },

  async deleteReview(session: RequestSession, reviewId: string) {
    const existing = await db.appraisalReview.findFirst({
      where: { id: reviewId, tenantId: session.tenant.id },
    });
    if (!existing) {
      throw new Error("Appraisal review not found.");
    }

    await db.appraisalReview.delete({
      where: { id: existing.id },
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "appraisals.review.delete",
        entityType: "appraisal_review",
        entityId: existing.id,
      },
    });
  },

  async updateReview(
    session: RequestSession,
    reviewId: string,
    input: UpdateReviewInput,
  ) {
    const existing = await db.appraisalReview.findFirst({
      where: { id: reviewId, tenantId: session.tenant.id },
    });
    if (!existing) {
      throw new Error("Appraisal review not found.");
    }

    const nextStatus = input.status ?? existing.status;
    const nextStrengths = input.strengths ?? existing.strengths;
    const nextImprovements = input.improvements ?? existing.improvements;
    const nextGoals = input.goals ?? normalizeStringList(existing.goals);
    const nextGoalOutcomes =
      input.goalOutcomes ?? normalizeStringList(existing.goalOutcomes);
    const nextRubric = input.rubric ?? normalizeRubric(existing.rubric);
    const nextCompensationChangePct =
      typeof input.compensationChangePct === "number"
        ? input.compensationChangePct
        : existing.compensationChangePct;
    const nextCompensationAction = buildCompensationAction({
      compensationAction:
        input.compensationAction ?? existing.compensationAction,
      compensationChangePct: nextCompensationChangePct,
    });

    if (nextStatus === "COMPLETED") {
      if (!nextStrengths?.trim() || !nextImprovements?.trim()) {
        throw new Error(
          "Add both strengths and improvements before completing the appraisal review.",
        );
      }
      if (!nextGoals.length) {
        throw new Error(
          "Add at least one goal before completing the appraisal review.",
        );
      }
      if (!nextRubric) {
        throw new Error(
          "Capture rubric scores before completing the appraisal review.",
        );
      }
    }

    const rubricPayload = nextRubric ? buildAppraisalRubric(nextRubric) : null;
    const derivedState = buildDerivedReviewState({
      status: nextStatus,
      calibrationStatus: input.calibrationStatus ?? existing.calibrationStatus,
      compensationAction: nextCompensationAction,
      compensationEffectiveMonth:
        input.compensationEffectiveMonth ?? existing.compensationEffectiveMonth,
      payrollSyncStatus: input.payrollSyncStatus ?? existing.payrollSyncStatus,
    });

    const updated = await db.appraisalReview.update({
      where: { id: existing.id },
      data: {
        status: nextStatus,
        rating: input.rating ?? existing.rating,
        strengths: nextStrengths,
        improvements: nextImprovements,
        goals: nextGoals,
        goalOutcomes: nextGoalOutcomes,
        goalCompletionPct:
          typeof input.goalCompletionPct === "number"
            ? input.goalCompletionPct
            : existing.goalCompletionPct,
        rubric: rubricPayload?.rubric ?? existing.rubric ?? undefined,
        rubricAverage: rubricPayload?.average ?? existing.rubricAverage,
        compensationChangePct: nextCompensationChangePct,
        compensationAction: nextCompensationAction,
        compensationNote: input.compensationNote ?? existing.compensationNote,
        compensationEffectiveMonth:
          input.compensationEffectiveMonth ??
          existing.compensationEffectiveMonth,
        payrollSyncStatus: derivedState.payrollSyncStatus,
        recommendedBand: input.recommendedBand ?? existing.recommendedBand,
        calibrationNote: input.calibrationNote ?? existing.calibrationNote,
        calibrationStatus: derivedState.calibrationStatus,
      },
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "appraisals.review.update",
        entityType: "appraisal_review",
        entityId: updated.id,
        payload: JSON.stringify(input),
      },
    });

    return updated;
  },

  async getCalibrationQueue(session: RequestSession) {
    const reviews = await db.appraisalReview.findMany({
      where: {
        tenantId: session.tenant.id,
        OR: [
          { status: { in: ["PENDING", "IN_REVIEW"] } },
          { calibrationStatus: { in: ["READY", "PENDING"] } },
          { payrollSyncStatus: { in: ["PENDING", "READY"] } },
        ],
      },
      include: {
        cycle: true,
      },
      orderBy: [{ updatedAt: "desc" }],
    });

    const items = reviews.map(serializeReview);
    const analytics = buildCycleAnalytics(items);

    return {
      items,
      meta: {
        total: items.length,
        pending: items.filter((item: any) => item.status === "PENDING").length,
        readyToComplete: items.filter((item: any) => item.workflow.canComplete)
          .length,
        readyForCalibration: analytics.readyForCalibration,
        withCompRecommendation: analytics.compensationRecommendations,
        readyForPayrollSync: analytics.readyForPayrollSync,
      },
    };
  },
};
