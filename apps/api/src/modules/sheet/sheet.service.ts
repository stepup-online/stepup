import { prisma } from "../../lib/prisma";
import type { RequestSession } from "../../types/fastify";
import type { CreateWorkbookInput, UpdateWorkbookInput } from "./sheet.schema";

const db = prisma as any;

type CellValue = string | number | boolean | null;
type SheetRow = Record<string, CellValue>;

type WorkbookReadiness = {
  isReady: boolean;
  blockers: string[];
  warnings: string[];
  recommendedAction: string;
  workbook: {
    id: string;
    name: string;
    columnCount: number;
    rowCount: number;
    formulaCellCount: number;
    invalidRowCount: number;
    numericColumnCount: number;
    daysSinceUpdate: number;
  };
};

type SheetOpsItem = {
  id: string;
  name: string;
  priority: "critical" | "high" | "medium";
  reasons: string[];
  recommendedAction: string;
  updatedAt: string;
  blockerCount: number;
  warningCount: number;
};

function normalizeColumns(columns: unknown): string[] {
  return Array.isArray(columns)
    ? columns.map((column) => String(column).trim()).filter(Boolean)
    : [];
}

function normalizeRows(rows: unknown): SheetRow[] {
  return Array.isArray(rows)
    ? rows.filter((row): row is SheetRow => Boolean(row) && typeof row === "object" && !Array.isArray(row))
    : [];
}

function countFormulaCells(rows: SheetRow[]) {
  return rows.reduce((total, row) => {
    return total + Object.values(row).filter((value) => typeof value === "string" && value.trim().startsWith("=")).length;
  }, 0);
}

function countNumericColumns(columns: string[], rows: SheetRow[]) {
  return columns.filter((column) =>
    rows.some((row) => {
      const value = row[column];
      return typeof value === "number" || (typeof value === "string" && value.trim() !== "" && Number.isFinite(Number(value)));
    })
  ).length;
}

function getDaysSince(date: string) {
  return Math.max(0, Math.floor((Date.now() - new Date(date).getTime()) / 86_400_000));
}

function buildWorkbookReadiness(workbook: any): WorkbookReadiness {
  const columns = normalizeColumns(workbook.columns);
  const rows = normalizeRows(workbook.rows);
  const blockers: string[] = [];
  const warnings: string[] = [];
  const duplicateColumns = columns.filter((column, index) => columns.indexOf(column) !== index);
  const invalidRowCount = rows.filter((row) => {
    const keys = Object.keys(row);
    const unknownKeys = keys.filter((key) => !columns.includes(key));
    const missingColumns = columns.filter((column) => !(column in row));
    return unknownKeys.length > 0 || missingColumns.length > 0;
  }).length;
  const formulaCellCount = countFormulaCells(rows);
  const numericColumnCount = countNumericColumns(columns, rows);
  const daysSinceUpdate = getDaysSince(workbook.updatedAt);

  if (!columns.length) {
    blockers.push("Workbook has no columns.");
  }

  if (duplicateColumns.length) {
    blockers.push("Workbook has duplicate column names.");
  }

  if (rows.length > 500) {
    blockers.push("Workbook exceeds the supported row volume.");
  }

  if (invalidRowCount > 0) {
    blockers.push("Workbook contains rows that do not match the current columns.");
  }

  if (!rows.length) {
    warnings.push("Workbook has no rows yet.");
  }

  if (formulaCellCount > 0 && numericColumnCount === 0) {
    warnings.push("Workbook has formulas but no numeric source data.");
  }

  if ((workbook.description ?? "").trim().length < 12) {
    warnings.push("Workbook description is too thin.");
  }

  if (formulaCellCount >= 25) {
    warnings.push("Workbook is formula-heavy and should be reviewed for maintainability.");
  }

  if (daysSinceUpdate >= 30) {
    warnings.push("Workbook has gone stale.");
  }

  const recommendedAction = blockers.length
    ? blockers.some((item) => item.toLowerCase().includes("rows"))
      ? "repair_rows"
      : "repair_schema"
    : warnings.some((item) => item.toLowerCase().includes("stale"))
      ? "refresh_workbook"
      : warnings.some((item) => item.toLowerCase().includes("no rows"))
        ? "add_data"
        : warnings.some((item) => item.toLowerCase().includes("formula"))
          ? "review_formulas"
          : "monitor";

  return {
    isReady: blockers.length === 0,
    blockers,
    warnings,
    recommendedAction,
    workbook: {
      id: workbook.id,
      name: workbook.name,
      columnCount: columns.length,
      rowCount: rows.length,
      formulaCellCount,
      invalidRowCount,
      numericColumnCount,
      daysSinceUpdate
    }
  };
}

function toCsvCell(value: unknown) {
  if (value === null || value === undefined) {
    return "";
  }

  const text = String(value);
  if (text.includes(",") || text.includes("\"") || text.includes("\n")) {
    return `"${text.replace(/"/g, "\"\"")}"`;
  }
  return text;
}

export const sheetService = {
  async getOpsQueue(session: RequestSession) {
    const workbooks = await db.sheetWorkbook.findMany({
      where: { tenantId: session.tenant.id },
      orderBy: { updatedAt: "desc" }
    });

    const items: SheetOpsItem[] = workbooks
      .map((workbook: any) => {
        const readiness = buildWorkbookReadiness(workbook);
        const reasons = [...readiness.blockers, ...readiness.warnings];

        if (!reasons.length) {
          return null;
        }

        const priority: SheetOpsItem["priority"] = readiness.blockers.length
          ? "critical"
          : readiness.warnings.some((item: string) => item.toLowerCase().includes("stale"))
            ? "high"
            : "medium";

        return {
          id: workbook.id,
          name: workbook.name,
          priority,
          reasons,
          recommendedAction: readiness.recommendedAction,
          updatedAt: workbook.updatedAt,
          blockerCount: readiness.blockers.length,
          warningCount: readiness.warnings.length
        };
      })
      .filter((item: SheetOpsItem | null): item is SheetOpsItem => Boolean(item));

    return {
      items,
      counts: {
        critical: items.filter((item: SheetOpsItem) => item.priority === "critical").length,
        high: items.filter((item: SheetOpsItem) => item.priority === "high").length,
        medium: items.filter((item: SheetOpsItem) => item.priority === "medium").length
      }
    };
  },
  async listWorkbooks(session: RequestSession) {
    return db.sheetWorkbook.findMany({ where: { tenantId: session.tenant.id }, orderBy: { updatedAt: "desc" } });
  },
  async getWorkbookReadiness(session: RequestSession, id: string) {
    const workbook = await db.sheetWorkbook.findFirst({ where: { id, tenantId: session.tenant.id } });
    if (!workbook) throw new Error("Workbook not found.");
    return buildWorkbookReadiness(workbook);
  },
  async createWorkbook(session: RequestSession, input: CreateWorkbookInput) {
    const readiness = buildWorkbookReadiness({
      id: "draft",
      name: input.name,
      description: input.description ?? "",
      columns: input.columns,
      rows: input.rows,
      updatedAt: new Date().toISOString()
    });
    if (readiness.blockers.length) {
      throw new Error(readiness.blockers[0]!);
    }
    const created = await db.sheetWorkbook.create({ data: { tenantId: session.tenant.id, createdBy: session.user.id, columns: input.columns, rows: input.rows, name: input.name, description: input.description } });
    await prisma.auditLog.create({ data: { tenantId: session.tenant.id, actorId: session.user.id, action: "sheet.workbook.create", entityType: "sheet_workbook", entityId: created.id } });
    return created;
  },
  async updateWorkbook(session: RequestSession, id: string, input: UpdateWorkbookInput) {
    const existing = await db.sheetWorkbook.findFirst({ where: { id, tenantId: session.tenant.id } });
    if (!existing) throw new Error("Workbook not found.");
    const readiness = buildWorkbookReadiness({
      ...existing,
      name: input.name ?? existing.name,
      description: input.description ?? existing.description,
      columns: input.columns ?? existing.columns,
      rows: input.rows ?? existing.rows,
      updatedAt: new Date().toISOString()
    });
    if (readiness.blockers.length) throw new Error(readiness.blockers[0]!);
    const updated = await db.sheetWorkbook.update({ where: { id }, data: input });
    await prisma.auditLog.create({ data: { tenantId: session.tenant.id, actorId: session.user.id, action: "sheet.workbook.update", entityType: "sheet_workbook", entityId: updated.id } });
    return updated;
  },
  async exportWorkbook(session: RequestSession, id: string, format: "csv" | "json") {
    const workbook = await db.sheetWorkbook.findFirst({
      where: { id, tenantId: session.tenant.id }
    });

    if (!workbook) {
      throw new Error("Workbook not found.");
    }

    const columns = Array.isArray(workbook.columns) ? workbook.columns : [];
    const rows = Array.isArray(workbook.rows) ? workbook.rows : [];

    if (format === "json") {
      return {
        fileName: `${workbook.name.replace(/[^a-z0-9]+/gi, "-").toLowerCase() || "workbook"}.json`,
        contentType: "application/json",
        body: JSON.stringify(
          {
            id: workbook.id,
            name: workbook.name,
            description: workbook.description,
            columns,
            rows
          },
          null,
          2
        )
      };
    }

    const csv = [
      columns.map((column: string) => toCsvCell(column)).join(","),
      ...rows.map((row: Record<string, unknown>) =>
        columns.map((column: string) => toCsvCell(row[column])).join(",")
      )
    ].join("\n");

    return {
      fileName: `${workbook.name.replace(/[^a-z0-9]+/gi, "-").toLowerCase() || "workbook"}.csv`,
      contentType: "text/csv; charset=utf-8",
      body: csv
    };
  }
};
