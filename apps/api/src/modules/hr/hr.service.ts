import { prisma } from "../../lib/prisma";
import { atmaIngestService } from "../atma/atma-ingest.service";
import type { RequestSession } from "../../types/fastify";
import type { CreateEmployeeInput, UpdateEmployeeInput } from "./hr.schema";

const db = prisma;

function normalizeStringArray(value: unknown) {
  if (!Array.isArray(value)) {
    return [];
  }

  return Array.from(new Set(value.filter((item): item is string => typeof item === "string").map((item) => item.trim()).filter(Boolean)));
}

export function buildEmployeeWorkflow(employee: any) {
  const blockers: string[] = [];
  if (!employee.managerName?.trim()) {
    blockers.push("Manager assignment missing.");
  }
  if (!employee.location?.trim()) {
    blockers.push("Location missing.");
  }
  if (!employee.phone?.trim()) {
    blockers.push("Phone number missing.");
  }
  if (!employee.emergencyContactName?.trim() || !employee.emergencyContactPhone?.trim()) {
    blockers.push("Emergency contact missing.");
  }
  if (!normalizeStringArray(employee.documents).length) {
    blockers.push("Employee documents missing.");
  }

  return {
    onboardingReady: blockers.length === 0,
    blockers
  };
}

type LifecycleEvent =
  | { type: "CREATED"; note?: string | null }
  | { type: "STATUS_CHANGED"; status: string; note?: string | null }
  | { type: "PROFILE_UPDATED"; note?: string | null }
  | { type: "DELETED"; note?: string | null };

async function recordLifecycleEvent(session: RequestSession, employeeId: string, event: LifecycleEvent) {
  let action = "";
  let note = event.note?.trim() || null;

  switch (event.type) {
    case "CREATED":
      action = "CREATED";
      break;
    case "STATUS_CHANGED":
      action = `STATUS_${event.status}`;
      break;
    case "PROFILE_UPDATED":
      action = "PROFILE_UPDATED";
      break;
    case "DELETED":
      action = "DELETED";
      break;
  }

  await prisma.hrEmployeeLifecycleEvent.create({
    data: {
      tenantId: session.tenant.id,
      employeeId,
      action,
      note,
      actorId: session.user.id
    }
  });
}

export const hrService = {
  async listEmployees(
    session: RequestSession,
    filters: { q?: string; department?: string; status?: string }
  ) {
    const query = filters.q?.trim();
    const items = await db.hrEmployee.findMany({
      where: {
        tenantId: session.tenant.id,
        department: filters.department || undefined,
        status: filters.status || undefined,
        ...(query
          ? {
              OR: [
                { fullName: { contains: query } },
                { email: { contains: query } },
                { employeeCode: { contains: query } },
                { title: { contains: query } }
              ]
            }
          : {})
      },
      orderBy: [{ updatedAt: "desc" }]
    });

    return {
      items: items.map((item: any) => ({
        ...item,
        documents: normalizeStringArray(item.documents),
        workflow: buildEmployeeWorkflow(item)
      })),
      meta: {
        total: items.length,
        active: items.filter((item: any) => item.status === "ACTIVE").length,
        departments: new Set(items.map((item: any) => item.department)).size,
        onboarding: items.filter((item: any) => item.status === "ONBOARDING").length,
        onLeave: items.filter((item: any) => item.status === "ON_LEAVE").length
      }
    };
  },

  async createEmployee(session: RequestSession, input: CreateEmployeeInput) {
    const normalizedEmail = input.email.toLowerCase();
    const existing = await db.hrEmployee.findFirst({
      where: {
        tenantId: session.tenant.id,
        email: normalizedEmail
      }
    });

    if (existing) {
      throw new Error("An employee with this email already exists in the tenant.");
    }

    const created = await db.hrEmployee.create({
      data: {
        tenantId: session.tenant.id,
        ...input,
        email: normalizedEmail,
        joinDate: new Date(input.joinDate),
        documents: normalizeStringArray(input.documents),
        lifecycleNote: input.lifecycleNote?.trim() || null,
        lastLifecycleActionAt: new Date(),
        lastLifecycleActionBy: session.user.id,
        createdBy: session.user.id
      }
    });
    await recordLifecycleEvent(session, created.id, { type: "CREATED", note: input.lifecycleNote });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "hr.employee.create",
        entityType: "hr_employee",
        entityId: created.id
      }
    });

    await atmaIngestService.addCompanyKnowledge(session, {
      sourceModule: "hr",
      sourceRef: created.id,
      title: `Employee added: ${created.fullName}`,
      content: `${created.fullName} joined ${created.department} as ${created.title}.`,
      tags: ["hr", created.department.toLowerCase()]
    });

    return created;
  },

  async updateEmployee(
    session: RequestSession,
    employeeId: string,
    input: UpdateEmployeeInput
  ) {
    const existing = await db.hrEmployee.findFirst({
      where: { id: employeeId, tenantId: session.tenant.id }
    });

    if (!existing) {
      throw new Error("Employee not found.");
    }

    const nextEmployee = {
      ...existing,
      department: input.department ?? existing.department,
      title: input.title ?? existing.title,
      managerName: input.managerName ?? existing.managerName,
      location: input.location ?? existing.location,
      phone: input.phone ?? existing.phone,
      emergencyContactName: input.emergencyContactName ?? existing.emergencyContactName,
      emergencyContactPhone: input.emergencyContactPhone ?? existing.emergencyContactPhone,
      documents: input.documents ?? existing.documents,
      status: input.status ?? existing.status
    };

    if (input.status === "ACTIVE") {
      const workflow = buildEmployeeWorkflow(nextEmployee);
      if (!workflow.onboardingReady) {
        throw new Error("Complete manager, location, and phone details before activating this employee.");
      }
    }

    const updated = await db.hrEmployee.update({
      where: { id: existing.id },
      data: {
        department: input.department ?? existing.department,
        title: input.title ?? existing.title,
        managerName: input.managerName ?? existing.managerName,
        location: input.location ?? existing.location,
        phone: input.phone ?? existing.phone,
        personalEmail: input.personalEmail ?? existing.personalEmail,
        emergencyContactName: input.emergencyContactName ?? existing.emergencyContactName,
        emergencyContactPhone: input.emergencyContactPhone ?? existing.emergencyContactPhone,
        documents: input.documents ? normalizeStringArray(input.documents) : normalizeStringArray(existing.documents),
        lifecycleNote: input.lifecycleNote?.trim() || existing.lifecycleNote,
        status: input.status ?? existing.status,
        lastLifecycleActionAt: input.status && input.status !== existing.status ? new Date() : existing.lastLifecycleActionAt,
        lastLifecycleActionBy: input.status && input.status !== existing.status ? session.user.id : existing.lastLifecycleActionBy
      }
    });
    if (input.status && input.status !== existing.status) {
      await recordLifecycleEvent(session, updated.id, { type: "STATUS_CHANGED", status: input.status, note: input.lifecycleNote });
    } else if (input.lifecycleNote?.trim()) {
      await recordLifecycleEvent(session, updated.id, { type: "PROFILE_UPDATED", note: input.lifecycleNote });
    }

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "hr.employee.update",
        entityType: "hr_employee",
        entityId: updated.id,
        payload: JSON.stringify(input)
      }
    });

    return updated;
  },
  async getReadinessQueue(session: RequestSession) {
    const employees = await db.hrEmployee.findMany({
      where: {
        tenantId: session.tenant.id,
        status: { in: ["ONBOARDING", "ACTIVE"] }
      },
      orderBy: [{ updatedAt: "desc" }]
    });

    const items = employees
      .map((employee: any) => ({
        ...employee,
        documents: normalizeStringArray(employee.documents),
        workflow: buildEmployeeWorkflow(employee)
      }))
      .filter((employee: any) => employee.status === "ONBOARDING" || !employee.workflow.onboardingReady);

    return {
      items,
      meta: {
        total: items.length,
        onboarding: items.filter((item: any) => item.status === "ONBOARDING").length,
        missingManager: items.filter((item: any) => item.workflow.blockers.includes("Manager assignment missing.")).length,
        missingLocation: items.filter((item: any) => item.workflow.blockers.includes("Location missing.")).length
      }
    };
  },

  async getOrgChart(session: RequestSession) {
    const employees = await db.hrEmployee.findMany({
      where: {
        tenantId: session.tenant.id
      },
      orderBy: [{ department: "asc" }, { fullName: "asc" }]
    });

    const managerMap = employees.reduce((accumulator: Record<string, { managerName: string; directReports: number; departments: string[] }>, employee: any) => {
      const managerName = employee.managerName?.trim();
      if (!managerName) {
        return accumulator;
      }

      if (!accumulator[managerName]) {
        accumulator[managerName] = {
          managerName,
          directReports: 0,
          departments: []
        };
      }

      accumulator[managerName].directReports += 1;
      if (!accumulator[managerName].departments.includes(employee.department)) {
        accumulator[managerName].departments.push(employee.department);
      }
      return accumulator;
    }, {});

    const locationMix = employees.reduce((accumulator: Record<string, number>, employee: any) => {
      const key = employee.location?.trim() || "Unassigned";
      accumulator[key] = (accumulator[key] ?? 0) + 1;
      return accumulator;
    }, {});

    return {
      totalEmployees: employees.length,
      managerGroups: Object.values(managerMap).sort((left, right) => right.directReports - left.directReports),
      locationMix: Object.entries(locationMix)
        .sort((left, right) => right[1] - left[1])
        .map(([location, count]) => ({ location, count })),
      recentJoiners: employees
        .slice()
        .sort((left: any, right: any) => new Date(right.joinDate).getTime() - new Date(left.joinDate).getTime())
        .slice(0, 6)
    };
  },

  async getDirectorySyncReport(session: RequestSession) {
    const [employees, users] = await Promise.all([
      db.hrEmployee.findMany({
        where: { tenantId: session.tenant.id },
        orderBy: [{ updatedAt: "desc" }]
      }),
      prisma.user.findMany({
        where: { tenantId: session.tenant.id },
        select: {
          id: true,
          fullName: true,
          email: true,
          role: true,
          isActive: true
        }
      })
    ]);

    const usersByEmail = new Map(users.map((user) => [user.email.toLowerCase(), user]));
    const matched = employees
      .map((employee: any) => {
        const user = usersByEmail.get(employee.email.toLowerCase()) ?? null;
        return {
          employeeId: employee.id,
          fullName: employee.fullName,
          email: employee.email,
          department: employee.department,
          status: employee.status,
          userId: user?.id ?? null,
          userRole: user?.role ?? null,
          userActive: user?.isActive ?? null,
          syncState: user ? "MATCHED" : "MISSING_USER"
        };
      });

    return {
      totals: {
        employees: employees.length,
        users: users.length,
        matched: matched.filter((item) => item.syncState === "MATCHED").length,
        missingUsers: matched.filter((item) => item.syncState === "MISSING_USER").length
      },
      items: matched
    };
  },

  async getLifecycleFeed(session: RequestSession) {
    const events = await prisma.hrEmployeeLifecycleEvent.findMany({
      where: {
        tenantId: session.tenant.id
      },
      orderBy: [{ createdAt: "desc" }],
      take: 30
    });
    const employeeIds = Array.from(new Set(events.map((item) => item.employeeId)));
    const actorIds = Array.from(new Set(events.map((item) => item.actorId)));
    const [employees, users] = await Promise.all([
      db.hrEmployee.findMany({
        where: {
          tenantId: session.tenant.id,
          id: { in: employeeIds }
        }
      }),
      prisma.user.findMany({
        where: {
          tenantId: session.tenant.id,
          id: { in: actorIds }
        },
        select: {
          id: true,
          fullName: true,
          email: true
        }
      })
    ]);
    const employeesById = new Map(employees.map((item: any) => [item.id, item]));
    const usersById = new Map(users.map((item) => [item.id, item]));

    return events.map((event) => ({
      id: event.id,
      action: event.action,
      note: event.note,
      createdAt: event.createdAt,
      employee: employeesById.get(event.employeeId)
        ? {
            id: event.employeeId,
            fullName: employeesById.get(event.employeeId).fullName,
            department: employeesById.get(event.employeeId).department,
            status: employeesById.get(event.employeeId).status
          }
        : null,
      actor: usersById.get(event.actorId) ?? null
    }));
  },

  async getWorkforceReport(session: RequestSession) {
    const employees = await db.hrEmployee.findMany({
      where: {
        tenantId: session.tenant.id
      },
      orderBy: [{ updatedAt: "desc" }]
    });

    const employmentMix = employees.reduce((accumulator: Record<string, number>, employee: any) => {
      accumulator[employee.employmentType] = (accumulator[employee.employmentType] ?? 0) + 1;
      return accumulator;
    }, {});

    const statusMix = employees.reduce((accumulator: Record<string, number>, employee: any) => {
      accumulator[employee.status] = (accumulator[employee.status] ?? 0) + 1;
      return accumulator;
    }, {});

    return {
      totals: {
        employees: employees.length,
        active: employees.filter((item: any) => item.status === "ACTIVE").length,
        onboarding: employees.filter((item: any) => item.status === "ONBOARDING").length,
        onLeave: employees.filter((item: any) => item.status === "ON_LEAVE").length,
        exited: employees.filter((item: any) => item.status === "EXITED").length,
        documentReady: employees.filter((item: any) => normalizeStringArray(item.documents).length > 0).length
      },
      employmentMix,
      statusMix,
      recentEmployees: employees.slice(0, 8)
    };
  },

  async exportRoster(session: RequestSession) {
    const employees = await db.hrEmployee.findMany({
      where: {
        tenantId: session.tenant.id
      },
      orderBy: [{ department: "asc" }, { fullName: "asc" }]
    });

    const header = ["Employee Code", "Full Name", "Email", "Department", "Title", "Manager", "Location", "Employment Type", "Status", "Join Date"];
    const rows = employees.map((employee: any) => [
      employee.employeeCode,
      employee.fullName,
      employee.email,
      employee.personalEmail ?? "",
      employee.department,
      employee.title,
      employee.managerName ?? "",
      employee.location ?? "",
      employee.emergencyContactName ?? "",
      employee.emergencyContactPhone ?? "",
      normalizeStringArray(employee.documents).join(" | "),
      employee.employmentType,
      employee.status,
      new Date(employee.joinDate).toISOString().slice(0, 10)
    ]);

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "hr.employee.export",
        entityType: "hr_employee",
        entityId: session.tenant.id,
        payload: JSON.stringify({ rowCount: employees.length })
      }
    });

    return [header, ...rows]
      .map((row) => row.map((cell) => `"${String(cell).replace(/"/g, "\"\"")}"`).join(","))
      .join("\n");
  },

  async deleteEmployee(session: RequestSession, employeeId: string) {
    const existing = await db.hrEmployee.findFirst({
      where: { id: employeeId, tenantId: session.tenant.id }
    });

    if (!existing) {
      throw new Error("Employee not found.");
    }

    await db.hrEmployee.delete({
      where: { id: existing.id }
    });
    await recordLifecycleEvent(session, existing.id, { type: "DELETED", note: `Deleted employee ${existing.fullName}.` });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "hr.employee.delete",
        entityType: "hr_employee",
        entityId: existing.id,
        payload: JSON.stringify({ fullName: existing.fullName, department: existing.department })
      }
    });
  }
};
