import { prisma } from "../../lib/prisma";
import type { RequestSession } from "../../types/fastify";
import type { DirectoryQueryInput, ExportDirectoryQueryInput } from "./directory.schema";

const db = prisma as any;

function toCsvValue(value: unknown) {
  const text = value === null || value === undefined ? "" : String(value);
  return `"${text.replaceAll('"', '""')}"`;
}

export const directoryService = {
  async listDirectory(session: RequestSession, filters: DirectoryQueryInput) {
    const where = {
      tenantId: session.tenant.id,
      ...(filters.department ? { department: filters.department } : {}),
      ...(filters.role ? { role: filters.role as any } : {}),
      ...(filters.q
        ? {
            OR: [
              { fullName: { contains: filters.q } },
              { email: { contains: filters.q } },
              { department: { contains: filters.q } },
              { title: { contains: filters.q } }
            ]
          }
        : {})
    };

    const users = await db.user.findMany({
      where,
      orderBy: [{ department: "asc" }, { fullName: "asc" }],
      select: {
        id: true,
        fullName: true,
        email: true,
        role: true,
        isActive: true,
        department: true,
        title: true,
        phone: true,
        managerId: true,
        lastLoginAt: true,
        createdAt: true,
        manager: {
          select: {
            id: true,
            fullName: true,
            email: true
          }
        },
        tenantRoleLinks: {
          include: {
            tenantRole: {
              select: {
                id: true,
                name: true,
                key: true
              }
            }
          }
        }
      }
    });

    const items = users.map((user: any) => ({
      ...user,
      tenantRoles: user.tenantRoleLinks.map((link: any) => link.tenantRole)
    }));

    const departments = Array.from(
      new Set(items.map((item: any) => item.department).filter(Boolean))
    ).sort();

    const orgChart = items.map((item: any) => ({
      id: item.id,
      fullName: item.fullName,
      title: item.title,
      department: item.department,
      manager: item.manager,
      reports: items
        .filter((candidate: any) => candidate.managerId === item.id)
        .map((candidate: any) => ({
          id: candidate.id,
          fullName: candidate.fullName,
          title: candidate.title,
          department: candidate.department
        }))
    }));

    return {
      items,
      meta: {
        total: items.length,
        departments
      },
      orgChart
    };
  },

  async getReport(session: RequestSession, filters: DirectoryQueryInput) {
    const result = await this.listDirectory(session, filters);
    const activeUsers = result.items.filter((item: any) => item.isActive).length;
    const inactiveUsers = result.items.length - activeUsers;
    const managers = result.orgChart.filter((item: any) => item.reports.length > 0).length;
    const departmentMix = result.items.reduce((accumulator: Record<string, number>, item: any) => {
      const key = item.department || "Unassigned";
      accumulator[key] = (accumulator[key] ?? 0) + 1;
      return accumulator;
    }, {});

    const roleMix = result.items.reduce((accumulator: Record<string, number>, item: any) => {
      accumulator[item.role] = (accumulator[item.role] ?? 0) + 1;
      return accumulator;
    }, {});

    return {
      totals: {
        people: result.items.length,
        activeUsers,
        inactiveUsers,
        departments: result.meta.departments.length,
        managers
      },
      departmentMix,
      roleMix,
      newestMembers: [...result.items]
        .sort(
          (left: any, right: any) =>
            new Date(right.createdAt).getTime() - new Date(left.createdAt).getTime()
        )
        .slice(0, 5)
        .map((item: any) => ({
          id: item.id,
          fullName: item.fullName,
          department: item.department,
          title: item.title,
          createdAt: item.createdAt
        }))
    };
  },

  async exportData(session: RequestSession, query: ExportDirectoryQueryInput) {
    const [result, report] = await Promise.all([
      this.listDirectory(session, query),
      this.getReport(session, query)
    ]);
    const generatedAt = new Date().toISOString();

    const rows = result.items.map((item: any) => ({
      fullName: item.fullName,
      email: item.email,
      role: item.role,
      department: item.department,
      title: item.title,
      phone: item.phone,
      manager: item.manager?.fullName ?? "",
      active: item.isActive ? "Yes" : "No",
      tenantRoles: item.tenantRoles.map((roleItem: any) => roleItem.name).join(" | "),
      lastLoginAt: item.lastLoginAt,
      createdAt: item.createdAt
    }));

    const summary = {
      generatedAt,
      tenantId: session.tenant.id,
      filters: {
        q: query.q ?? null,
        department: query.department ?? null,
        role: query.role ?? null
      },
      totals: report.totals
    };

    if (query.format === "json") {
      return {
        format: "json" as const,
        filename: `directory-${generatedAt.slice(0, 10)}.json`,
        content: JSON.stringify(
          {
            summary,
            report,
            items: rows
          },
          null,
          2
        ),
        summary
      };
    }

    const csv = [
      ["Full name", "Email", "Role", "Department", "Title", "Phone", "Manager", "Active", "Tenant roles", "Last login", "Created at"].join(","),
      ...rows.map((item: Record<string, unknown>) =>
        [
          toCsvValue(item.fullName),
          toCsvValue(item.email),
          toCsvValue(item.role),
          toCsvValue(item.department),
          toCsvValue(item.title),
          toCsvValue(item.phone),
          toCsvValue(item.manager),
          toCsvValue(item.active),
          toCsvValue(item.tenantRoles),
          toCsvValue(item.lastLoginAt),
          toCsvValue(item.createdAt)
        ].join(",")
      )
    ].join("\n");

    return {
      format: "csv" as const,
      filename: `directory-${generatedAt.slice(0, 10)}.csv`,
      content: csv,
      summary
    };
  }
};
