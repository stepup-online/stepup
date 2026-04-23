import { prisma } from "../../lib/prisma";
import { UserRole } from "@prisma/client";
import type { RequestSession } from "../../types/fastify";
import type {
  CreateLeaveHolidayInput,
  CreateLeavePolicyInput,
  CreateLeaveRequestInput,
  LeaveExportQueryInput,
  UpdateLeaveRequestInput
} from "./leave.schema";

const db = prisma;

function isPrivilegedReviewer(session: RequestSession) {
  return session.user.role === UserRole.OWNER || session.user.role === UserRole.ADMIN;
}

async function enrichLeaveRequests(session: RequestSession, requests: any[]) {
  if (!requests.length) {
    return [];
  }

  const employeeIds = Array.from(new Set(requests.map((request: any) => request.employeeId)));
  const approverIds = Array.from(new Set(requests.map((request: any) => request.approvedBy).filter(Boolean)));
  const users = await db.user.findMany({
    where: {
      tenantId: session.tenant.id,
      id: { in: [...employeeIds, ...approverIds] }
    },
    select: {
      id: true,
      fullName: true,
      managerId: true
    }
  });

  const userById = new Map(users.map((user: any) => [user.id, user]));

  return requests.map((request: any) => {
    const employee = userById.get(request.employeeId) ?? null;
    const approver = request.approvedBy ? userById.get(request.approvedBy) ?? null : null;
    const canReview = isPrivilegedReviewer(session) || employee?.managerId === session.user.id;
    const canCancel = request.employeeId === session.user.id || canReview;
    const locked = ["APPROVED", "REJECTED"].includes(request.status);

    return {
      ...request,
      employee,
      approver,
      workflow: {
        canReview: canReview && request.status === "PENDING",
        canCancel: canCancel && request.status !== "CANCELLED",
        locked,
        blocker:
          request.status === "PENDING" && !canReview
            ? "Awaiting assigned manager or admin review."
            : locked
              ? "Decision recorded. Only cancellation remains available where permitted."
              : null
      }
    };
  });
}

function ensureLeaveWindow(fromDate: string | Date, toDate: string | Date) {
  const from = new Date(fromDate);
  const to = new Date(toDate);
  if (to < from) {
    throw new Error("Leave end date must be on or after the start date.");
  }
}

function buildLeaveTxtExport(report: any) {
  return [
    `Policies: ${report.meta.totalPolicies}`,
    `Pending: ${report.meta.pending}`,
    `Approved: ${report.meta.approved}`,
    `Rejected: ${report.meta.rejected}`,
    `Cancelled: ${report.meta.cancelled}`,
    `Annual capacity: ${report.meta.annualCapacity}`,
    "",
    "Policies",
    ...report.policies.map((policy: any) => `- ${policy.name} | ${policy.category} | ${policy.annualDays} days`),
    "",
    "Requests",
    ...report.requests.map(
      (request: any) =>
        `- ${request.employeeName} | ${request.employeeId} | ${request.status} | ${new Date(request.fromDate).toISOString()} -> ${new Date(request.toDate).toISOString()}`
    )
  ].join("\n");
}

function getLeaveDaysInclusive(fromDate: string | Date, toDate: string | Date) {
  const from = new Date(fromDate);
  const to = new Date(toDate);
  return Math.max(1, Math.floor((to.getTime() - from.getTime()) / (24 * 60 * 60 * 1000)) + 1);
}

export function buildLeaveBalanceSummary(policies: any[], requests: any[], users: any[]) {
  const policyById = new Map(
    policies.map((policy: any) => [
      policy.id,
      { id: policy.id, name: policy.name, annualDays: Number(policy.annualDays ?? 0), category: policy.category }
    ])
  );

  const grouped = new Map<string, {
    employeeId: string;
    employeeName: string;
    policies: Array<{
      policyId: string;
      policyName: string;
      annualDays: number;
      approvedDays: number;
      pendingDays: number;
      remainingDays: number;
    }>;
  }>();

  for (const request of requests as any[]) {
    if (!request.policyId || !policyById.has(request.policyId)) {
      continue;
    }
    const policy = policyById.get(request.policyId)!;
    const key = request.employeeId;
    if (!grouped.has(key)) {
      const user = users.find((item: any) => item.id === request.employeeId);
      grouped.set(key, {
        employeeId: request.employeeId,
        employeeName: user?.fullName ?? request.employeeName,
        policies: []
      });
    }
    const employee = grouped.get(key)!;
    let target = employee.policies.find((item) => item.policyId === policy.id);
    if (!target) {
      target = {
        policyId: policy.id,
        policyName: policy.name,
        annualDays: policy.annualDays,
        approvedDays: 0,
        pendingDays: 0,
        remainingDays: policy.annualDays
      };
      employee.policies.push(target);
    }
    const days = getLeaveDaysInclusive(request.fromDate, request.toDate);
    if (request.status === "APPROVED") {
      target.approvedDays += days;
    } else if (request.status === "PENDING") {
      target.pendingDays += days;
    }
    target.remainingDays = Math.max(0, target.annualDays - target.approvedDays);
  }

  return Array.from(grouped.values()).sort((left, right) => left.employeeName.localeCompare(right.employeeName));
}

export const leaveService = {
  async listOverview(session: RequestSession, filters: { status?: string }) {
    const [policies, requests, holidays, users] = await Promise.all([
      db.leavePolicy.findMany({ where: { tenantId: session.tenant.id }, orderBy: [{ updatedAt: "desc" }] }),
      db.leaveRequest.findMany({
        where: { tenantId: session.tenant.id, status: filters.status || undefined },
        orderBy: [{ updatedAt: "desc" }]
      }),
      db.leaveHoliday.findMany({ where: { tenantId: session.tenant.id }, orderBy: [{ holidayDate: "asc" }] }),
      db.user.findMany({
        where: { tenantId: session.tenant.id },
        select: { id: true, fullName: true }
      })
    ]);
    const enrichedRequests = await enrichLeaveRequests(session, requests);
    const annualCapacity = policies.reduce((sum: number, policy: any) => sum + policy.annualDays, 0);
    const balances = buildLeaveBalanceSummary(policies, enrichedRequests, users);
    return {
      policies,
      holidays,
      balances,
      requests: enrichedRequests,
      meta: {
        totalPolicies: policies.length,
        totalHolidays: holidays.length,
        pending: enrichedRequests.filter((item: any) => item.status === "PENDING").length,
        approved: enrichedRequests.filter((item: any) => item.status === "APPROVED").length,
        rejected: enrichedRequests.filter((item: any) => item.status === "REJECTED").length,
        cancelled: enrichedRequests.filter((item: any) => item.status === "CANCELLED").length,
        annualCapacity
      }
    };
  },

  async getReport(session: RequestSession, filters: { status?: string }) {
    const overview = await leaveService.listOverview(session, filters);
    const statusMix = overview.requests.reduce<Record<string, number>>((accumulator, item: any) => {
      accumulator[item.status] = (accumulator[item.status] ?? 0) + 1;
      return accumulator;
    }, {});
    return {
      ...overview,
      statusMix,
      latestRequests: overview.requests.slice(0, 10)
    };
  },

  async listHolidays(session: RequestSession) {
    const items = await db.leaveHoliday.findMany({
      where: { tenantId: session.tenant.id },
      orderBy: [{ holidayDate: "asc" }]
    });
    return {
      items,
      meta: {
        total: items.length,
        upcoming: items.filter((item: any) => new Date(item.holidayDate) >= new Date()).length
      }
    };
  },

  async getBalances(session: RequestSession) {
    const [policies, requests, users] = await Promise.all([
      db.leavePolicy.findMany({ where: { tenantId: session.tenant.id } }),
      db.leaveRequest.findMany({
        where: {
          tenantId: session.tenant.id,
          status: { in: ["PENDING", "APPROVED"] }
        }
      }),
      db.user.findMany({
        where: { tenantId: session.tenant.id },
        select: { id: true, fullName: true }
      })
    ]);

    const items = buildLeaveBalanceSummary(policies, requests, users);
    return {
      items,
      meta: {
        employees: items.length,
        policies: policies.length,
        approvedDays: items.reduce(
          (sum, employee) => sum + employee.policies.reduce((inner, item) => inner + item.approvedDays, 0),
          0
        ),
        pendingDays: items.reduce(
          (sum, employee) => sum + employee.policies.reduce((inner, item) => inner + item.pendingDays, 0),
          0
        )
      }
    };
  },

  async getPayrollSync(session: RequestSession) {
    const [approvedRequests, runs] = await Promise.all([
      db.leaveRequest.findMany({
        where: { tenantId: session.tenant.id, status: "APPROVED" },
        orderBy: [{ fromDate: "desc" }]
      }),
      db.payrollRun.findMany({
        where: { tenantId: session.tenant.id },
        orderBy: [{ period: "desc" }]
      })
    ]);

    const payrollPeriods = new Set((runs as any[]).map((run) => String(run.period)));
    const monthlyUsage = new Map<string, { period: string; approvedDays: number; employees: Set<string> }>();

    for (const request of approvedRequests as any[]) {
      const cursor = new Date(request.fromDate);
      const end = new Date(request.toDate);
      while (cursor <= end) {
        const period = `${cursor.getUTCFullYear()}-${String(cursor.getUTCMonth() + 1).padStart(2, "0")}`;
        if (!monthlyUsage.has(period)) {
          monthlyUsage.set(period, { period, approvedDays: 0, employees: new Set() });
        }
        const item = monthlyUsage.get(period)!;
        item.approvedDays += 1;
        item.employees.add(request.employeeId);
        cursor.setUTCDate(cursor.getUTCDate() + 1);
      }
    }

    const items = Array.from(monthlyUsage.values())
      .map((item) => ({
        period: item.period,
        approvedDays: item.approvedDays,
        employeeCount: item.employees.size,
        payrollLinked: payrollPeriods.has(item.period),
        workflow: {
          blocker: payrollPeriods.has(item.period)
            ? null
            : "No payroll run exists yet for this leave period."
        }
      }))
      .sort((left, right) => right.period.localeCompare(left.period));

    return {
      items,
      meta: {
        total: items.length,
        linked: items.filter((item) => item.payrollLinked).length,
        pending: items.filter((item) => !item.payrollLinked).length
      }
    };
  },

  async exportOverview(session: RequestSession, filters: { status?: string }, input: LeaveExportQueryInput) {
    const report = await leaveService.getReport(session, filters);
    if (input.format === "json") {
      return JSON.stringify(report, null, 2);
    }
    return buildLeaveTxtExport(report);
  },
  async getPendingQueue(session: RequestSession) {
    const pendingRequests = await db.leaveRequest.findMany({
      where: {
        tenantId: session.tenant.id,
        status: "PENDING"
      },
      orderBy: [{ fromDate: "asc" }, { updatedAt: "desc" }]
    });

    const enriched = (await enrichLeaveRequests(session, pendingRequests)).filter(
      (request: any) => request.workflow.canReview
    );

    return {
      items: enriched,
      meta: {
        total: enriched.length,
        employees: new Set(enriched.map((item: any) => item.employeeId)).size,
        totalDays: enriched.reduce((sum: number, item: any) => {
          const from = new Date(item.fromDate).getTime();
          const to = new Date(item.toDate).getTime();
          return sum + Math.max(1, Math.floor((to - from) / (24 * 60 * 60 * 1000)) + 1);
        }, 0)
      }
    };
  },

  async createPolicy(session: RequestSession, input: CreateLeavePolicyInput) {
    const created = await db.leavePolicy.create({
      data: { tenantId: session.tenant.id, ...input, createdBy: session.user.id }
    });
    await prisma.auditLog.create({ data: { tenantId: session.tenant.id, actorId: session.user.id, action: "leave.policy.create", entityType: "leave_policy", entityId: created.id } });
    return created;
  },

  async createHoliday(session: RequestSession, input: CreateLeaveHolidayInput) {
    const created = await db.leaveHoliday.create({
      data: {
        tenantId: session.tenant.id,
        name: input.name,
        holidayDate: new Date(input.holidayDate),
        location: input.location,
        createdBy: session.user.id
      }
    });
    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "leave.holiday.create",
        entityType: "leave_holiday",
        entityId: created.id
      }
    });
    return created;
  },

  async createRequest(session: RequestSession, input: CreateLeaveRequestInput) {
    ensureLeaveWindow(input.fromDate, input.toDate);
    const [employee, policy] = await Promise.all([
      db.user.findFirst({
        where: {
          id: input.employeeId,
          tenantId: session.tenant.id
        }
      }),
      input.policyId
        ? db.leavePolicy.findFirst({
            where: {
              id: input.policyId,
              tenantId: session.tenant.id
            }
          })
        : Promise.resolve(null)
    ]);

    if (!employee) {
      throw new Error("Employee not found for this tenant.");
    }

    if (input.policyId && !policy) {
      throw new Error("Leave policy not found for this tenant.");
    }

    const overlappingRequest = await db.leaveRequest.findFirst({
      where: {
        tenantId: session.tenant.id,
        employeeId: employee.id,
        status: { in: ["PENDING", "APPROVED"] },
        fromDate: { lte: new Date(input.toDate) },
        toDate: { gte: new Date(input.fromDate) }
      }
    });

    if (overlappingRequest) {
      throw new Error("This employee already has an overlapping pending or approved leave request.");
    }

    const created = await db.leaveRequest.create({
      data: {
        tenantId: session.tenant.id,
        employeeId: employee.id,
        employeeName: input.employeeName || employee.fullName,
        policyId: policy?.id,
        fromDate: new Date(input.fromDate),
        toDate: new Date(input.toDate),
        reason: input.reason
      }
    });
    await prisma.auditLog.create({ data: { tenantId: session.tenant.id, actorId: session.user.id, action: "leave.request.create", entityType: "leave_request", entityId: created.id } });
    return created;
  },

  async updateRequest(session: RequestSession, requestId: string, input: UpdateLeaveRequestInput) {
    const existing = await db.leaveRequest.findFirst({ where: { id: requestId, tenantId: session.tenant.id } });
    if (!existing) {
      throw new Error("Leave request not found.");
    }
    const [enriched] = await enrichLeaveRequests(session, [existing]);
    const approved = input.status === "APPROVED";
    const rejected = input.status === "REJECTED";
    const cancelled = input.status === "CANCELLED";

    if ((approved || rejected) && !enriched.workflow.canReview) {
      throw new Error("Only the assigned manager, admin, or owner can decide this leave request.");
    }

    if (cancelled && !enriched.workflow.canCancel) {
      throw new Error("Only the requester, assigned manager, admin, or owner can cancel this leave request.");
    }

    if ((approved || rejected) && existing.status !== "PENDING") {
      throw new Error("Only pending leave requests can be approved or rejected.");
    }

    if ((rejected || cancelled) && !input.decisionNote?.trim()) {
      throw new Error("A decision note is required when rejecting or cancelling a leave request.");
    }

    const updated = await db.leaveRequest.update({
      where: { id: existing.id },
      data: {
        status: input.status,
        approvedBy: approved ? session.user.id : rejected || cancelled ? null : existing.approvedBy,
        decisionNote: input.decisionNote ?? existing.decisionNote,
        decidedAt: approved || rejected || cancelled ? new Date() : existing.decidedAt
      }
    });
    await prisma.auditLog.create({ data: { tenantId: session.tenant.id, actorId: session.user.id, action: "leave.request.update", entityType: "leave_request", entityId: updated.id, payload: JSON.stringify(input) } });
    return updated;
  },

  async deleteRequest(session: RequestSession, requestId: string) {
    const existing = await db.leaveRequest.findFirst({ where: { id: requestId, tenantId: session.tenant.id } });
    if (!existing) {
      throw new Error("Leave request not found.");
    }
    await db.leaveRequest.delete({ where: { id: existing.id } });
    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "leave.request.delete",
        entityType: "leave_request",
        entityId: existing.id,
        payload: JSON.stringify({ employeeId: existing.employeeId, status: existing.status })
      }
    });
  },

  async deletePolicy(session: RequestSession, policyId: string) {
    const existing = await db.leavePolicy.findFirst({ where: { id: policyId, tenantId: session.tenant.id } });
    if (!existing) {
      throw new Error("Leave policy not found.");
    }
    await db.leavePolicy.delete({ where: { id: existing.id } });
    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "leave.policy.delete",
        entityType: "leave_policy",
        entityId: existing.id,
        payload: JSON.stringify({ name: existing.name, category: existing.category })
      }
    });
  },
  async deleteHoliday(session: RequestSession, holidayId: string) {
    const existing = await db.leaveHoliday.findFirst({ where: { id: holidayId, tenantId: session.tenant.id } });
    if (!existing) {
      throw new Error("Leave holiday not found.");
    }
    await db.leaveHoliday.delete({ where: { id: existing.id } });
    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "leave.holiday.delete",
        entityType: "leave_holiday",
        entityId: existing.id,
        payload: JSON.stringify({ name: existing.name, holidayDate: existing.holidayDate.toISOString() })
      }
    });
  }
};
