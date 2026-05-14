import { randomUUID } from "node:crypto";
import { prisma } from "../../lib/prisma";
import type { RequestSession } from "../../types/fastify";
import type {
  CreateTableInput,
  CreateTableRowInput,
  ExportTableQueryInput,
  ListTableRowsQueryInput,
  RotateTableAccessInput,
  UpdateTableConfigInput,
  UpdateTableRowInput,
} from "./tables.schema";

const db = prisma as any;

type NormalizedTableConfig = {
  publicForm: {
    enabled: boolean;
    title: string | null;
    description: string | null;
    submitLabel: string;
    successMessage: string;
    visibleFieldKeys: string[];
  };
  generatedApi: {
    enabled: boolean;
    allowCreate: boolean;
    allowRead: boolean;
  };
  automation: {
    enabled: boolean;
    staleAfterDays: number;
    requireRequiredFieldCoverage: boolean;
  };
  presets: Array<{
    id: string;
    name: string;
    filters: Record<string, unknown>[];
    sortField?: string;
    sortDirection: "asc" | "desc";
    visibleFieldKeys: string[];
  }>;
};

type TableAutomationSuggestion = {
  type:
    | "PUBLISH_FORM"
    | "ENABLE_API"
    | "CLEAN_ROWS"
    | "REFRESH_STALE_ROWS"
    | "ADD_FORM_FIELDS";
  title: string;
  detail: string;
  priority: "critical" | "high" | "medium";
  action: string;
};

export function normalizeTableConfig(value: unknown): NormalizedTableConfig {
  const input = asObject(value);
  const publicFormInput = asObject(input.publicForm);
  const generatedApiInput = asObject(input.generatedApi);
  const automationInput = asObject(input.automation);
  const presetsInput = Array.isArray(input.presets) ? input.presets : [];

  return {
    publicForm: {
      enabled: Boolean(publicFormInput.enabled),
      title:
        typeof publicFormInput.title === "string" &&
        publicFormInput.title.trim()
          ? publicFormInput.title.trim()
          : null,
      description:
        typeof publicFormInput.description === "string" &&
        publicFormInput.description.trim()
          ? publicFormInput.description.trim()
          : null,
      submitLabel:
        typeof publicFormInput.submitLabel === "string" &&
        publicFormInput.submitLabel.trim()
          ? publicFormInput.submitLabel.trim()
          : "Submit",
      successMessage:
        typeof publicFormInput.successMessage === "string" &&
        publicFormInput.successMessage.trim()
          ? publicFormInput.successMessage.trim()
          : "Submission received.",
      visibleFieldKeys: Array.isArray(publicFormInput.visibleFieldKeys)
        ? publicFormInput.visibleFieldKeys.filter(
            (item): item is string =>
              typeof item === "string" && item.trim().length > 0,
          )
        : [],
    },
    generatedApi: {
      enabled: Boolean(generatedApiInput.enabled),
      allowCreate: Boolean(generatedApiInput.allowCreate),
      allowRead: generatedApiInput.allowRead !== false,
    },
    automation: {
      enabled: Boolean(automationInput.enabled),
      staleAfterDays:
        typeof automationInput.staleAfterDays === "number" &&
        Number.isFinite(automationInput.staleAfterDays)
          ? Math.max(
              1,
              Math.min(365, Math.round(automationInput.staleAfterDays)),
            )
          : 30,
      requireRequiredFieldCoverage:
        automationInput.requireRequiredFieldCoverage !== false,
    },
    presets: presetsInput
      .filter(
        (p): p is Record<string, unknown> =>
          typeof p === "object" && p !== null,
      )
      .map((p) => ({
        id:
          typeof p.id === "string" && p.id.trim() ? p.id.trim() : randomUUID(),
        name:
          typeof p.name === "string" && p.name.trim()
            ? p.name.trim()
            : "Preset",
        filters: Array.isArray(p.filters)
          ? p.filters.filter(
              (f): f is Record<string, unknown> =>
                typeof f === "object" && f !== null,
            )
          : [],
        sortField: typeof p.sortField === "string" ? p.sortField : undefined,
        sortDirection: p.sortDirection === "asc" ? "asc" : "desc",
        visibleFieldKeys: Array.isArray(p.visibleFieldKeys)
          ? p.visibleFieldKeys.filter(
              (item): item is string =>
                typeof item === "string" && item.trim().length > 0,
            )
          : [],
      })),
  };
}

function generateAccessToken(prefix: string) {
  return `${prefix}-${randomUUID().replace(/-/g, "").slice(0, 24)}`;
}

function parseBooleanValue(value: unknown) {
  const normalized = normalizeValue(value).trim().toLowerCase();
  if (["true", "1", "yes", "y", "on"].includes(normalized)) {
    return true;
  }
  if (["false", "0", "no", "n", "off"].includes(normalized)) {
    return false;
  }
  throw new Error("Expected a boolean value.");
}

function normalizeTypedValue(field: any, rawValue: unknown): unknown {
  if (
    rawValue === null ||
    rawValue === undefined ||
    normalizeValue(rawValue).trim() === ""
  ) {
    return "";
  }

  switch (field.type) {
    case "number": {
      const parsed = Number(rawValue);
      if (!Number.isFinite(parsed)) {
        throw new Error(`${field.name} must be a valid number.`);
      }
      return parsed;
    }
    case "boolean":
      return parseBooleanValue(rawValue);
    case "date": {
      const parsed = new Date(normalizeValue(rawValue));
      if (Number.isNaN(parsed.getTime())) {
        throw new Error(`${field.name} must be a valid date.`);
      }
      return parsed.toISOString();
    }
    case "email": {
      const value = normalizeValue(rawValue).trim().toLowerCase();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) {
        throw new Error(`${field.name} must be a valid email.`);
      }
      return value;
    }
    case "url": {
      const value = normalizeValue(rawValue).trim();
      try {
        return new URL(value).toString();
      } catch {
        throw new Error(`${field.name} must be a valid URL.`);
      }
    }
    case "multiselect": {
      const allowed = Array.isArray(field.options?.choices)
        ? field.options.choices.map((choice: unknown) => normalizeValue(choice))
        : [];
      const values = Array.isArray(rawValue)
        ? rawValue.map((item) => normalizeValue(item).trim()).filter(Boolean)
        : normalizeValue(rawValue)
            .split(",")
            .map((item) => item.trim())
            .filter(Boolean);
      if (
        allowed.length > 0 &&
        values.some((item) => !allowed.includes(item))
      ) {
        throw new Error(
          `${field.name} contains a value outside the allowed choices.`,
        );
      }
      return values;
    }
    case "select": {
      const value = normalizeValue(rawValue).trim();
      const allowed = Array.isArray(field.options?.choices)
        ? field.options.choices.map((choice: unknown) => normalizeValue(choice))
        : [];
      if (allowed.length > 0 && !allowed.includes(value)) {
        throw new Error(`${field.name} must match one of the allowed choices.`);
      }
      return value;
    }
    case "relation": {
      const values = Array.isArray(rawValue)
        ? rawValue.map((item) => normalizeValue(item).trim()).filter(Boolean)
        : normalizeValue(rawValue)
            .split(",")
            .map((item) => item.trim())
            .filter(Boolean);
      return Array.isArray(rawValue) ? values : (values[0] ?? "");
    }
    case "formula":
      return rawValue;
    default:
      return normalizeValue(rawValue).trim();
  }
}

function computeFormulaValue(field: any, rowData: Record<string, unknown>) {
  const formula =
    typeof field.options?.formula === "string" ? field.options.formula : "";
  if (!formula.trim()) {
    return "";
  }

  const rendered = formula.replace(
    /\{([a-z0-9_]+)\}/gi,
    (_match: string, token: string) => normalizeValue(rowData[token]).trim(),
  );
  const mode =
    typeof field.options?.mode === "string" ? field.options.mode : "template";

  if (mode === "number_sum") {
    return rendered
      .split("+")
      .map((part: string) => Number(part.trim()))
      .filter((part: number) => Number.isFinite(part))
      .reduce((sum: number, part: number) => sum + part, 0);
  }

  return rendered.trim();
}

export function buildNormalizedRowData(
  fields: any[],
  input: Record<string, unknown>,
) {
  const knownKeys = new Set(fields.map((field: any) => field.key));
  const invalidKeys = Object.keys(input).filter((key) => !knownKeys.has(key));

  if (invalidKeys.length) {
    throw new Error(`Unknown field keys: ${invalidKeys.join(", ")}`);
  }

  const nextData: Record<string, unknown> = {};

  for (const field of fields) {
    if (field.type === "formula") {
      continue;
    }

    nextData[field.key] = normalizeTypedValue(field, input[field.key]);
  }

  for (const field of fields.filter((item: any) => item.type === "formula")) {
    nextData[field.key] = computeFormulaValue(field, nextData);
  }

  return nextData;
}

function stringifyRecord(data: Record<string, unknown>) {
  return Object.entries(data)
    .map(
      ([key, value]) =>
        `${key}:${typeof value === "string" ? value : JSON.stringify(value)}`,
    )
    .join(" | ")
    .slice(0, 5000);
}

function asObject(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return {};
  }

  return value as Record<string, unknown>;
}

function normalizeValue(value: unknown) {
  if (value === null || value === undefined) {
    return "";
  }

  if (value instanceof Date) {
    return value.toISOString();
  }

  if (typeof value === "object") {
    return JSON.stringify(value);
  }

  return String(value);
}

function compareValues(
  left: unknown,
  right: unknown,
  direction: "asc" | "desc",
) {
  const leftValue = normalizeValue(left).toLowerCase();
  const rightValue = normalizeValue(right).toLowerCase();

  if (leftValue < rightValue) {
    return direction === "asc" ? -1 : 1;
  }

  if (leftValue > rightValue) {
    return direction === "asc" ? 1 : -1;
  }

  return 0;
}

function fieldMatchesQuery(rowData: Record<string, unknown>, query: string) {
  const normalizedQuery = query.toLowerCase();

  return Object.entries(rowData).some(([, value]) =>
    normalizeValue(value).toLowerCase().includes(normalizedQuery),
  );
}

function rowMatchesFilter(
  rowData: Record<string, unknown>,
  filterField?: string,
  filterValue?: string,
) {
  if (!filterField || !filterValue) {
    return true;
  }

  const value = normalizeValue(rowData[filterField]).toLowerCase();
  const normalizedFilter = filterValue.toLowerCase();
  return value.includes(normalizedFilter);
}

function buildFieldSummaries(
  fields: any[],
  rows: Array<{ data: Record<string, unknown> }>,
) {
  return fields
    .map((field: any) => {
      const values = Array.from(
        new Set(
          rows
            .map((row) => normalizeValue(row.data[field.key]).trim())
            .filter(Boolean),
        ),
      ).slice(0, 8);

      return {
        key: field.key,
        name: field.name,
        type: field.type,
        values,
        valueCount: values.length,
      };
    })
    .filter((field) => field.values.length > 0);
}

function buildViews(
  table: any,
  fieldSummaries: Array<{
    key: string;
    name: string;
    type: string;
    values: string[];
    valueCount: number;
  }>,
  query: ListTableRowsQueryInput,
) {
  const views: Array<{
    id: string;
    name: string;
    description: string;
    query: {
      view: "all" | "recent" | "filtered";
      filterField?: string;
      filterValue?: string;
      sortField?: string;
      sortDirection?: "asc" | "desc";
    };
  }> = [
    {
      id: "all",
      name: "All rows",
      description: `Show every row in ${table.name}.`,
      query: {
        view: "all",
      },
    },
    {
      id: "recent",
      name: "Recent rows",
      description: "Newest updates first.",
      query: {
        view: "recent",
        sortField: "updatedAt",
        sortDirection: "desc",
      },
    },
  ];

  for (const field of fieldSummaries.slice(0, 3)) {
    for (const value of field.values.slice(0, 3)) {
      views.push({
        id: `${field.key}:${value}`,
        name: `${field.name}: ${value}`,
        description: `Filter ${field.name} by ${value}.`,
        query: {
          view: "filtered",
          filterField: field.key,
          filterValue: value,
          sortField: query.sortField ?? "updatedAt",
          sortDirection: query.sortDirection,
        },
      });
    }
  }

  return views;
}

function buildCsvRow(values: unknown[]) {
  return values
    .map((value) => `"${String(value ?? "").replace(/"/g, '""')}"`)
    .join(",");
}

function normalizeSlug(value: string) {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9-]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
}

async function buildUniqueSlug(tenantId: string, baseSlug: string) {
  const normalized = normalizeSlug(baseSlug) || "table-copy";
  let candidate = normalized;
  let suffix = 2;

  while (
    await prisma.table.findFirst({
      where: {
        tenantId,
        slug: candidate,
      },
      select: {
        id: true,
      },
    })
  ) {
    candidate = `${normalized}-${suffix}`;
    suffix += 1;
  }

  return candidate;
}

function splitCsvLine(line: string) {
  const values: string[] = [];
  let current = "";
  let inQuotes = false;

  for (let index = 0; index < line.length; index += 1) {
    const character = line[index];

    if (character === '"' && line[index + 1] === '"') {
      current += '"';
      index += 1;
      continue;
    }

    if (character === '"') {
      inQuotes = !inQuotes;
      continue;
    }

    if (character === "," && !inQuotes) {
      values.push(current.trim());
      current = "";
      continue;
    }

    current += character;
  }

  values.push(current.trim());
  return values;
}

function parseCsvRows(csv: string) {
  const lines: string[] = [];
  let current = "";
  let inQuotes = false;

  for (let index = 0; index < csv.length; index += 1) {
    const character = csv[index];
    const next = csv[index + 1];

    if (character === '"' && next === '"') {
      current += '"';
      index += 1;
      continue;
    }

    if (character === '"') {
      inQuotes = !inQuotes;
      current += character;
      continue;
    }

    if ((character === "\n" || character === "\r") && !inQuotes) {
      if (current.trim()) {
        lines.push(current.trim());
      }
      current = "";

      if (character === "\r" && next === "\n") {
        index += 1;
      }

      continue;
    }

    current += character;
  }

  if (current.trim()) {
    lines.push(current.trim());
  }

  return lines.map((line) => splitCsvLine(line));
}

function validateRowAgainstFields(
  fields: any[],
  data: Record<string, unknown>,
) {
  const errors: string[] = [];

  for (const field of fields) {
    const value = data[field.key];
    const normalized = normalizeValue(value).trim();

    if (field.isRequired && !normalized) {
      errors.push(`${field.name} is required.`);
    }
  }

  return errors;
}

function getTableReadiness(table: any, rows: any[]) {
  const blockers: string[] = [];
  const warnings: string[] = [];
  const requiredFields = table.fields.filter((field: any) => field.isRequired);
  const config = normalizeTableConfig(table.configJson);
  const duplicateKeys = new Set<string>();
  const seenKeys = new Set<string>();

  for (const field of table.fields) {
    if (seenKeys.has(field.key)) {
      duplicateKeys.add(field.key);
    }
    seenKeys.add(field.key);
  }

  if (!table.name?.trim()) {
    blockers.push("Table name is missing.");
  }

  if (!table.slug?.trim()) {
    blockers.push("Table slug is missing.");
  }

  if (table.fields.length === 0) {
    blockers.push("Add at least one field before using this table.");
  }

  if (duplicateKeys.size > 0) {
    blockers.push(
      `Resolve duplicate field keys: ${Array.from(duplicateKeys).join(", ")}.`,
    );
  }

  if (requiredFields.length === 0) {
    warnings.push(
      "This table has no required fields, so data quality may drift quickly.",
    );
  }

  if (rows.length === 0) {
    warnings.push("This table has no rows yet.");
  }

  const invalidRows = rows.filter(
    (row: any) =>
      validateRowAgainstFields(table.fields, asObject(row.data)).length > 0,
  );
  if (invalidRows.length > 0) {
    warnings.push(
      `${invalidRows.length} rows are missing required field values.`,
    );
  }

  if (!table.description?.trim()) {
    warnings.push(
      "Add a description so teammates understand this table's purpose.",
    );
  }

  if (config.publicForm.enabled && !table.publicFormToken) {
    blockers.push("Public form is enabled but no public form token exists.");
  }

  if (config.generatedApi.enabled && !table.generatedApiToken) {
    blockers.push("Generated API is enabled but no API token exists.");
  }

  const recommendedAction =
    blockers.length > 0
      ? "fix_schema"
      : invalidRows.length > 0
        ? "clean_rows"
        : rows.length === 0
          ? "seed_rows"
          : config.publicForm.enabled === false && rows.length > 0
            ? "publish_form"
            : "monitor_table";

  return {
    table: {
      id: table.id,
      name: table.name,
      slug: table.slug,
      description: table.description ?? null,
      config,
      publicFormToken: table.publicFormToken ?? null,
      generatedApiToken: table.generatedApiToken ?? null,
    },
    blockers,
    warnings,
    recommendedAction,
    metrics: {
      fieldCount: table.fields.length,
      rowCount: rows.length,
      requiredFieldCount: requiredFields.length,
      invalidRowCount: invalidRows.length,
    },
  };
}

export function buildTableAutomation(
  table: any,
  rows: any[],
  now = new Date(),
) {
  const readiness = getTableReadiness(table, rows);
  const config = normalizeTableConfig(table.configJson);
  const suggestions: TableAutomationSuggestion[] = [];

  if (!config.publicForm.enabled && readiness.metrics.rowCount === 0) {
    suggestions.push({
      type: "PUBLISH_FORM",
      title: "Enable a public intake form",
      detail:
        "This table has no rows yet. A public form can seed operational data.",
      priority: "medium",
      action: "enable_public_form",
    });
  }

  if (!config.generatedApi.enabled) {
    suggestions.push({
      type: "ENABLE_API",
      title: "Expose the generated API",
      detail:
        "Enable token-backed read or create access for app-builder and integration flows.",
      priority: "medium",
      action: "enable_generated_api",
    });
  }

  if (readiness.metrics.invalidRowCount > 0) {
    suggestions.push({
      type: "CLEAN_ROWS",
      title: "Fix invalid rows",
      detail: `${readiness.metrics.invalidRowCount} rows are missing required or typed values.`,
      priority: "high",
      action: "clean_invalid_rows",
    });
  }

  const staleThreshold = config.automation.staleAfterDays * 86_400_000;
  const staleRows = rows.filter(
    (row: any) =>
      now.getTime() - new Date(row.updatedAt).getTime() >= staleThreshold,
  );
  if (config.automation.enabled && staleRows.length > 0) {
    suggestions.push({
      type: "REFRESH_STALE_ROWS",
      title: "Review stale rows",
      detail: `${staleRows.length} rows have not been updated within the table automation threshold.`,
      priority: staleRows.length >= 10 ? "high" : "medium",
      action: "refresh_stale_rows",
    });
  }

  if (
    config.publicForm.enabled &&
    config.publicForm.visibleFieldKeys.length === 0
  ) {
    suggestions.push({
      type: "ADD_FORM_FIELDS",
      title: "Choose public form fields",
      detail:
        "The public form is enabled but has no visible fields configured.",
      priority: "critical",
      action: "configure_public_form_fields",
    });
  }

  return {
    generatedAt: now.toISOString(),
    config,
    totalSuggestions: suggestions.length,
    suggestions,
  };
}

export const tablesService = {
  async getSummary(session: RequestSession) {
    const tables = await db.table.findMany({
      where: { tenantId: session.tenant.id },
      select: {
        name: true,
        _count: {
          select: {
            rows: true,
            fields: true,
          },
        },
      },
    });

    // We use Prisma's native _count aggregation to prevent loading potentially
    // thousands of row and field objects into Node.js memory just to check their lengths,
    // which prevents memory bloat and OOM crashes for large tables.
    return {
      totalTables: tables.length,
      totalFields: tables.reduce(
        (sum: number, table: any) => sum + table._count.fields,
        0,
      ),
      totalRows: tables.reduce(
        (sum: number, table: any) => sum + table._count.rows,
        0,
      ),
      largestTable:
        tables
          .map((table: any) => ({
            name: table.name,
            rowCount: table._count.rows,
          }))
          .sort((left: any, right: any) => right.rowCount - left.rowCount)[0] ??
        null,
    };
  },

  async listTables(session: RequestSession, query?: string) {
    const items = await db.table.findMany({
      where: {
        tenantId: session.tenant.id,
        ...(query
          ? {
              OR: [
                { name: { contains: query } },
                { description: { contains: query } },
              ],
            }
          : {}),
      },
      include: {
        fields: {
          orderBy: { sortOrder: "asc" },
        },
        rows: {
          orderBy: { updatedAt: "desc" },
          take: 5,
        },
      },
      orderBy: [{ updatedAt: "desc" }],
    });

    return items.map((item: any) => ({
      ...item,
      config: normalizeTableConfig(item.configJson),
      rowCount: item.rows.length,
      rows: item.rows.map((row: any) => ({
        ...row,
        data: asObject(row.data),
      })),
    }));
  },

  async getOpsQueue(session: RequestSession) {
    const tables = await db.table.findMany({
      where: { tenantId: session.tenant.id },
      include: {
        fields: {
          orderBy: { sortOrder: "asc" },
        },
        rows: {
          orderBy: { updatedAt: "desc" },
          take: 200,
        },
      },
      orderBy: [{ updatedAt: "desc" }],
    });

    const items = tables
      .map((table: any) => {
        const readiness = getTableReadiness(table, table.rows);
        const reasons = [...readiness.blockers, ...readiness.warnings];

        if (reasons.length === 0) {
          return null;
        }

        return {
          id: table.id,
          name: table.name,
          slug: table.slug,
          priority:
            readiness.blockers.length > 0
              ? "critical"
              : readiness.metrics.invalidRowCount > 0
                ? "high"
                : "medium",
          reasons,
          recommendedAction: readiness.recommendedAction,
          updatedAt: table.updatedAt,
        };
      })
      .filter(Boolean);

    return {
      summary: {
        total: items.length,
        critical: items.filter((item: any) => item.priority === "critical")
          .length,
        high: items.filter((item: any) => item.priority === "high").length,
        medium: items.filter((item: any) => item.priority === "medium").length,
      },
      items,
    };
  },

  async getReadiness(session: RequestSession, tableId: string) {
    const table = await db.table.findFirst({
      where: {
        id: tableId,
        tenantId: session.tenant.id,
      },
      include: {
        fields: {
          orderBy: { sortOrder: "asc" },
        },
        rows: {
          orderBy: { updatedAt: "desc" },
          take: 200,
        },
      },
    });

    if (!table) {
      throw new Error("Table not found.");
    }

    return getTableReadiness(table, table.rows);
  },

  async getConfig(session: RequestSession, tableId: string) {
    const table = await db.table.findFirst({
      where: {
        id: tableId,
        tenantId: session.tenant.id,
      },
    });

    if (!table) {
      throw new Error("Table not found.");
    }

    return {
      table: {
        id: table.id,
        name: table.name,
        slug: table.slug,
      },
      config: normalizeTableConfig(table.configJson),
      publicFormToken: table.publicFormToken ?? null,
      generatedApiToken: table.generatedApiToken ?? null,
      publicFormUrl: table.publicFormToken
        ? `/tables/form/${table.publicFormToken}`
        : null,
    };
  },

  async getAutomation(session: RequestSession, tableId: string) {
    const table = await db.table.findFirst({
      where: {
        id: tableId,
        tenantId: session.tenant.id,
      },
      include: {
        fields: {
          orderBy: { sortOrder: "asc" },
        },
        rows: {
          orderBy: { updatedAt: "desc" },
          take: 200,
        },
      },
    });

    if (!table) {
      throw new Error("Table not found.");
    }

    return buildTableAutomation(table, table.rows);
  },

  async getRows(
    session: RequestSession,
    tableId: string,
    filters: ListTableRowsQueryInput,
  ) {
    const table = await db.table.findFirst({
      where: {
        id: tableId,
        tenantId: session.tenant.id,
      },
      include: {
        fields: {
          orderBy: { sortOrder: "asc" },
        },
      },
    });

    if (!table) {
      throw new Error("Table not found.");
    }

    const rows = await db.tableRow.findMany({
      where: {
        tenantId: session.tenant.id,
        tableId: table.id,
      },
      orderBy: [{ updatedAt: "desc" }],
      take: 50,
    });

    const normalizedRows = rows.map((row: any) => ({
      ...row,
      data: asObject(row.data),
    }));

    const filteredRows = normalizedRows.filter((row: any) => {
      if (
        filters.q &&
        !fieldMatchesQuery(row.data, filters.q) &&
        !normalizeValue(row.dataText)
          .toLowerCase()
          .includes(filters.q.toLowerCase())
      ) {
        return false;
      }

      if (
        !rowMatchesFilter(row.data, filters.filterField, filters.filterValue)
      ) {
        return false;
      }

      return true;
    });

    const sortedRows = [...filteredRows].sort((left: any, right: any) => {
      const sortField = filters.sortField ?? "updatedAt";

      if (sortField === "updatedAt" || sortField === "createdAt") {
        const leftDate = new Date(left[sortField]).getTime();
        const rightDate = new Date(right[sortField]).getTime();
        return filters.sortDirection === "asc"
          ? leftDate - rightDate
          : rightDate - leftDate;
      }

      return compareValues(
        left.data[sortField],
        right.data[sortField],
        filters.sortDirection,
      );
    });

    const visibleRows =
      filters.view === "recent"
        ? sortedRows.slice(0, Math.min(filters.limit, 25))
        : sortedRows.slice(0, filters.limit);

    const fieldSummaries = buildFieldSummaries(table.fields, normalizedRows);

    return {
      ...table,
      config: normalizeTableConfig(table.configJson),
      publicFormToken: table.publicFormToken ?? null,
      generatedApiToken: table.generatedApiToken ?? null,
      rowCount: normalizedRows.length,
      visibleRowCount: filteredRows.length,
      rows: visibleRows,
      activeView: {
        view: filters.view,
        filterField: filters.filterField ?? null,
        filterValue: filters.filterValue ?? null,
        sortField: filters.sortField ?? "updatedAt",
        sortDirection: filters.sortDirection,
        q: filters.q ?? null,
      },
      filterableFields: fieldSummaries,
      views: buildViews(table, fieldSummaries, filters),
    };
  },
  async getTableReport(session: RequestSession, tableId: string) {
    const table = await db.table.findFirst({
      where: {
        id: tableId,
        tenantId: session.tenant.id,
      },
      include: {
        fields: {
          orderBy: { sortOrder: "asc" },
        },
        rows: {
          orderBy: { updatedAt: "desc" },
          take: 200,
        },
      },
    });

    if (!table) {
      throw new Error("Table not found.");
    }

    const rows = table.rows.map((row: any) => ({
      ...row,
      data: asObject(row.data),
    }));

    const recentActivity = rows.slice(0, 5).map((row: any) => ({
      id: row.id,
      updatedAt: row.updatedAt,
      preview: stringifyRecord(row.data),
    }));

    return {
      table: {
        id: table.id,
        name: table.name,
        slug: table.slug,
        description: table.description,
      },
      totals: {
        fields: table.fields.length,
        rows: rows.length,
        requiredFields: table.fields.filter((field: any) => field.isRequired)
          .length,
        emptyRows: rows.filter(
          (row: any) =>
            !Object.values(row.data).some(
              (value) => String(value ?? "").trim().length > 0,
            ),
        ).length,
      },
      fieldUsage: table.fields.map((field: any) => {
        const filled = rows.filter(
          (row: any) => String(row.data[field.key] ?? "").trim().length > 0,
        ).length;
        return {
          key: field.key,
          name: field.name,
          type: field.type,
          filled,
          empty: rows.length - filled,
        };
      }),
      recentActivity,
    };
  },
  async duplicateTable(session: RequestSession, tableId: string) {
    const existing = await db.table.findFirst({
      where: {
        id: tableId,
        tenantId: session.tenant.id,
      },
      include: {
        fields: {
          orderBy: { sortOrder: "asc" },
        },
        rows: {
          orderBy: { updatedAt: "desc" },
        },
      },
    });

    if (!existing) {
      throw new Error("Table not found.");
    }

    const slug = await buildUniqueSlug(
      session.tenant.id,
      `${existing.slug}-copy`,
    );

    const created = await prisma.$transaction(async (tx) => {
      const work = tx as any;
      const table = await work.table.create({
        data: {
          tenantId: session.tenant.id,
          name: `${existing.name} copy`,
          slug,
          description: existing.description,
          createdBy: session.user.id,
        },
      });

      if (existing.fields.length) {
        await work.tableField.createMany({
          data: existing.fields.map((field: any, index: number) => ({
            tenantId: session.tenant.id,
            tableId: table.id,
            name: field.name,
            key: field.key,
            type: field.type,
            description: field.description,
            isRequired: field.isRequired,
            options: field.options as any,
            sortOrder: index,
          })),
        });
      }

      if (existing.rows.length) {
        await work.tableRow.createMany({
          data: existing.rows.map((row: any) => ({
            tenantId: session.tenant.id,
            tableId: table.id,
            data: row.data,
            dataText: row.dataText,
            createdBy: session.user.id,
            updatedBy: session.user.id,
          })),
        });
      }

      await work.auditLog.create({
        data: {
          tenantId: session.tenant.id,
          actorId: session.user.id,
          action: "tables.table.duplicate",
          entityType: "table",
          entityId: table.id,
          payload: JSON.stringify({
            sourceTableId: existing.id,
            fieldCount: existing.fields.length,
            rowCount: existing.rows.length,
          }),
        },
      });

      return table;
    });

    return created;
  },
  async importRows(session: RequestSession, tableId: string, csv: string) {
    const table = await db.table.findFirst({
      where: {
        id: tableId,
        tenantId: session.tenant.id,
      },
      include: {
        fields: {
          orderBy: { sortOrder: "asc" },
        },
      },
    });

    if (!table) {
      throw new Error("Table not found.");
    }

    const rows = parseCsvRows(csv);
    if (!rows.length || rows[0].length < 1) {
      throw new Error("CSV needs a header row.");
    }

    const headers = rows[0].map((header) => header.trim());
    const fieldMap = new Map<string, string>(
      table.fields.flatMap((field: any) => [
        [String(field.key).toLowerCase(), String(field.key)] as [
          string,
          string,
        ],
        [String(field.name).toLowerCase(), String(field.key)] as [
          string,
          string,
        ],
      ]),
    );
    const dataRows = rows.slice(1);
    const validRows = dataRows
      .map((rowValues) => {
        const data: Record<string, unknown> = {};

        headers.forEach((header, index) => {
          const key = fieldMap.get(header.toLowerCase());
          if (typeof key !== "string" || !key) {
            return;
          }

          const value = rowValues[index] ?? "";
          if (String(value).trim()) {
            data[key] = value;
          }
        });

        return data;
      })
      .filter(
        (rowData): rowData is Record<string, unknown> =>
          Object.keys(rowData).length > 0,
      );

    if (!validRows.length) {
      throw new Error("No importable rows found.");
    }

    const imported = await prisma.$transaction(async (tx) => {
      const work = tx as any;
      await work.tableRow.createMany({
        data: validRows.map((rowData) => ({
          tenantId: session.tenant.id,
          tableId: table.id,
          data: rowData,
          dataText: stringifyRecord(rowData),
          createdBy: session.user.id,
          updatedBy: session.user.id,
        })),
      });

      await work.auditLog.create({
        data: {
          tenantId: session.tenant.id,
          actorId: session.user.id,
          action: "tables.table.import",
          entityType: "table",
          entityId: table.id,
          payload: JSON.stringify({
            importedRows: validRows.length,
            headerCount: headers.length,
          }),
        },
      });

      return validRows.length;
    });

    return {
      importedRows: imported,
      skippedRows: rows.length - 1 - validRows.length,
    };
  },
  async deleteTable(session: RequestSession, tableId: string) {
    const existing = await db.table.findFirst({
      where: {
        id: tableId,
        tenantId: session.tenant.id,
      },
    });

    if (!existing) {
      throw new Error("Table not found.");
    }

    await db.table.delete({
      where: { id: existing.id },
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "tables.table.delete",
        entityType: "table",
        entityId: existing.id,
        payload: JSON.stringify({ name: existing.name, slug: existing.slug }),
      },
    });
  },
  async exportTable(
    session: RequestSession,
    tableId: string,
    format: ExportTableQueryInput["format"],
  ) {
    const table = await db.table.findFirst({
      where: {
        id: tableId,
        tenantId: session.tenant.id,
      },
      include: {
        fields: {
          orderBy: { sortOrder: "asc" },
        },
        rows: {
          orderBy: { updatedAt: "desc" },
        },
      },
    });

    if (!table) {
      throw new Error("Table not found.");
    }

    const rows = table.rows.map((row: any) => ({
      ...row,
      data: asObject(row.data),
    }));

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "tables.table.export",
        entityType: "table",
        entityId: table.id,
        payload: JSON.stringify({ rowCount: rows.length, format }),
      },
    });

    if (format === "json") {
      return JSON.stringify(
        {
          exportedAt: new Date().toISOString(),
          table: {
            id: table.id,
            name: table.name,
            slug: table.slug,
            description: table.description,
            fields: table.fields,
          },
          rows,
        },
        null,
        2,
      );
    }

    const header = buildCsvRow([
      "id",
      ...table.fields.map((field: any) => field.key),
      "updatedAt",
    ]);
    const lines = rows.map((row: any) =>
      buildCsvRow([
        row.id,
        ...table.fields.map((field: any) => row.data[field.key] ?? ""),
        row.updatedAt,
      ]),
    );
    return [header, ...lines].join("\n");
  },

  async createTable(session: RequestSession, input: CreateTableInput) {
    const created = await prisma.$transaction(async (tx) => {
      const work = tx as any;
      const table = await work.table.create({
        data: {
          tenantId: session.tenant.id,
          name: input.name,
          slug: input.slug,
          description: input.description,
          configJson: normalizeTableConfig(null) as any,
          createdBy: session.user.id,
        },
      });

      await work.tableField.createMany({
        data: input.fields.map((field: any, index: number) => ({
          tenantId: session.tenant.id,
          tableId: table.id,
          name: field.name,
          key: field.key,
          type: field.type,
          description: field.description,
          isRequired: field.isRequired,
          options: (field.options ?? null) as any,
          sortOrder: index,
        })),
      });

      await work.auditLog.create({
        data: {
          tenantId: session.tenant.id,
          actorId: session.user.id,
          action: "tables.table.create",
          entityType: "table",
          entityId: table.id,
          payload: JSON.stringify({
            slug: table.slug,
            fieldCount: input.fields.length,
          }),
        },
      });

      return table;
    });

    return created;
  },

  async createRow(
    session: RequestSession,
    tableId: string,
    input: CreateTableRowInput,
  ) {
    const table = await db.table.findFirst({
      where: {
        id: tableId,
        tenantId: session.tenant.id,
      },
      include: {
        fields: true,
      },
    });

    if (!table) {
      throw new Error("Table not found.");
    }

    const normalizedData = buildNormalizedRowData(table.fields, input.data);
    const validationErrors = validateRowAgainstFields(
      table.fields,
      normalizedData,
    );
    if (validationErrors.length > 0) {
      throw new Error(validationErrors[0]!);
    }

    const created = await db.tableRow.create({
      data: {
        tenantId: session.tenant.id,
        tableId: table.id,
        data: normalizedData as any,
        dataText: stringifyRecord(normalizedData),
        createdBy: session.user.id,
        updatedBy: session.user.id,
      },
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "tables.row.create",
        entityType: "table_row",
        entityId: created.id,
        payload: JSON.stringify({ tableId: table.id }),
      },
    });

    return {
      ...created,
      data: asObject(created.data),
    };
  },

  async updateRow(
    session: RequestSession,
    rowId: string,
    input: UpdateTableRowInput,
  ) {
    const existing = await db.tableRow.findFirst({
      where: {
        id: rowId,
        tenantId: session.tenant.id,
      },
      include: {
        table: {
          include: {
            fields: true,
          },
        },
      },
    });

    if (!existing) {
      throw new Error("Row not found.");
    }

    const normalizedData = buildNormalizedRowData(
      existing.table.fields,
      input.data,
    );
    const validationErrors = validateRowAgainstFields(
      existing.table.fields,
      normalizedData,
    );
    if (validationErrors.length > 0) {
      throw new Error(validationErrors[0]!);
    }

    const updated = await db.tableRow.update({
      where: { id: existing.id },
      data: {
        data: normalizedData as any,
        dataText: stringifyRecord(normalizedData),
        updatedBy: session.user.id,
      },
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "tables.row.update",
        entityType: "table_row",
        entityId: updated.id,
        payload: JSON.stringify({ tableId: existing.tableId }),
      },
    });

    return {
      ...updated,
      data: asObject(updated.data),
    };
  },

  async duplicateRow(session: RequestSession, rowId: string) {
    const existing = await db.tableRow.findFirst({
      where: {
        id: rowId,
        tenantId: session.tenant.id,
      },
    });

    if (!existing) {
      throw new Error("Row not found.");
    }

    const created = await db.tableRow.create({
      data: {
        tenantId: existing.tenantId,
        tableId: existing.tableId,
        data: existing.data,
        dataText: existing.dataText,
        createdBy: session.user.id,
        updatedBy: session.user.id,
      },
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "tables.row.duplicate",
        entityType: "table_row",
        entityId: created.id,
        payload: JSON.stringify({
          sourceRowId: existing.id,
          tableId: existing.tableId,
        }),
      },
    });

    return {
      ...created,
      data: asObject(created.data),
    };
  },

  async deleteRow(session: RequestSession, rowId: string) {
    const existing = await db.tableRow.findFirst({
      where: {
        id: rowId,
        tenantId: session.tenant.id,
      },
    });

    if (!existing) {
      throw new Error("Row not found.");
    }

    await db.tableRow.delete({
      where: { id: existing.id },
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "tables.row.delete",
        entityType: "table_row",
        entityId: existing.id,
        payload: JSON.stringify({ tableId: existing.tableId }),
      },
    });
  },
  async updateConfig(
    session: RequestSession,
    tableId: string,
    input: UpdateTableConfigInput,
  ) {
    const existing = await db.table.findFirst({
      where: {
        id: tableId,
        tenantId: session.tenant.id,
      },
      include: {
        fields: {
          orderBy: { sortOrder: "asc" },
        },
      },
    });

    if (!existing) {
      throw new Error("Table not found.");
    }

    const visibleFieldKeys = new Set(
      existing.fields.map((field: any) => field.key),
    );
    const invalidVisibleFieldKeys = input.publicForm.visibleFieldKeys.filter(
      (key) => !visibleFieldKeys.has(key),
    );
    if (invalidVisibleFieldKeys.length > 0) {
      throw new Error(
        `Unknown public form field keys: ${invalidVisibleFieldKeys.join(", ")}`,
      );
    }

    const nextConfig = normalizeTableConfig(input);
    const updated = await db.table.update({
      where: { id: existing.id },
      data: {
        configJson: nextConfig as any,
        updatedAt: new Date(),
      },
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "tables.table.config.update",
        entityType: "table",
        entityId: existing.id,
        payload: JSON.stringify(nextConfig),
      },
    });

    return {
      table: {
        id: updated.id,
        name: updated.name,
        slug: updated.slug,
      },
      config: nextConfig,
      publicFormToken: updated.publicFormToken ?? null,
      generatedApiToken: updated.generatedApiToken ?? null,
    };
  },

  async rotateAccess(
    session: RequestSession,
    tableId: string,
    input: RotateTableAccessInput,
  ) {
    const existing = await db.table.findFirst({
      where: {
        id: tableId,
        tenantId: session.tenant.id,
      },
    });

    if (!existing) {
      throw new Error("Table not found.");
    }

    const data =
      input.target === "clear"
        ? { publicFormToken: null, generatedApiToken: null }
        : input.target === "both"
          ? {
              publicFormToken: generateAccessToken("tform"),
              generatedApiToken: generateAccessToken("tapi"),
            }
          : input.target === "form"
            ? { publicFormToken: generateAccessToken("tform") }
            : { generatedApiToken: generateAccessToken("tapi") };

    const updated = await db.table.update({
      where: { id: existing.id },
      data,
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "tables.table.access.rotate",
        entityType: "table",
        entityId: existing.id,
        payload: JSON.stringify({ target: input.target }),
      },
    });

    return {
      table: {
        id: updated.id,
        name: updated.name,
        slug: updated.slug,
      },
      publicFormToken: updated.publicFormToken ?? null,
      generatedApiToken: updated.generatedApiToken ?? null,
      publicFormUrl: updated.publicFormToken
        ? `/tables/form/${updated.publicFormToken}`
        : null,
    };
  },

  async getPublicForm(token: string) {
    const table = await db.table.findFirst({
      where: {
        publicFormToken: token,
      },
      include: {
        fields: {
          orderBy: { sortOrder: "asc" },
        },
      },
    });

    if (!table) {
      throw new Error("Public table form not found.");
    }

    const config = normalizeTableConfig(table.configJson);
    if (!config.publicForm.enabled) {
      throw new Error("Public table form is disabled.");
    }

    const visibleFields =
      config.publicForm.visibleFieldKeys.length > 0
        ? table.fields.filter((field: any) =>
            config.publicForm.visibleFieldKeys.includes(field.key),
          )
        : table.fields.filter((field: any) => field.type !== "formula");

    return {
      table: {
        id: table.id,
        name: table.name,
        slug: table.slug,
        description: table.description ?? null,
      },
      form: {
        title: config.publicForm.title ?? table.name,
        description: config.publicForm.description ?? table.description ?? "",
        submitLabel: config.publicForm.submitLabel,
        successMessage: config.publicForm.successMessage,
      },
      fields: visibleFields.map((field: any) => ({
        key: field.key,
        name: field.name,
        type: field.type,
        isRequired: field.isRequired,
        options: field.options ?? null,
      })),
    };
  },

  async submitPublicForm(token: string, input: CreateTableRowInput) {
    const table = await db.table.findFirst({
      where: {
        publicFormToken: token,
      },
      include: {
        fields: {
          orderBy: { sortOrder: "asc" },
        },
      },
    });

    if (!table) {
      throw new Error("Public table form not found.");
    }

    const config = normalizeTableConfig(table.configJson);
    if (!config.publicForm.enabled) {
      throw new Error("Public table form is disabled.");
    }

    const allowedFieldKeys =
      config.publicForm.visibleFieldKeys.length > 0
        ? new Set(config.publicForm.visibleFieldKeys)
        : new Set(
            table.fields
              .filter((field: any) => field.type !== "formula")
              .map((field: any) => field.key),
          );
    const limitedInput = Object.fromEntries(
      Object.entries(input.data).filter(([key]) => allowedFieldKeys.has(key)),
    );
    const normalizedData = buildNormalizedRowData(table.fields, limitedInput);
    const validationErrors = validateRowAgainstFields(
      table.fields.filter((field: any) => field.type !== "formula"),
      normalizedData,
    );
    if (validationErrors.length > 0) {
      throw new Error(validationErrors[0]!);
    }

    const created = await db.tableRow.create({
      data: {
        tenantId: table.tenantId,
        tableId: table.id,
        data: normalizedData as any,
        dataText: stringifyRecord(normalizedData),
        createdBy: "public-form",
        updatedBy: "public-form",
      },
    });

    return {
      rowId: created.id,
      message: config.publicForm.successMessage,
    };
  },

  async getGeneratedApiManifest(session: RequestSession, tableId: string) {
    const table = await db.table.findFirst({
      where: {
        id: tableId,
        tenantId: session.tenant.id,
      },
      include: {
        fields: {
          orderBy: { sortOrder: "asc" },
        },
      },
    });

    if (!table) {
      throw new Error("Table not found.");
    }

    const config = normalizeTableConfig(table.configJson);
    return {
      table: {
        id: table.id,
        name: table.name,
        slug: table.slug,
      },
      generatedApi: {
        enabled: config.generatedApi.enabled,
        allowCreate: config.generatedApi.allowCreate,
        allowRead: config.generatedApi.allowRead,
        token: table.generatedApiToken ?? null,
        readPath: table.generatedApiToken
          ? `/api/v1/tables/public/${table.generatedApiToken}/rows`
          : null,
        createPath: table.generatedApiToken
          ? `/api/v1/tables/public/${table.generatedApiToken}/rows`
          : null,
      },
      schema: table.fields.map((field: any) => ({
        key: field.key,
        name: field.name,
        type: field.type,
        isRequired: field.isRequired,
        options: field.options ?? null,
      })),
    };
  },

  async getPublicRows(token: string) {
    const table = await db.table.findFirst({
      where: {
        generatedApiToken: token,
      },
      include: {
        fields: {
          orderBy: { sortOrder: "asc" },
        },
        rows: {
          orderBy: { updatedAt: "desc" },
          take: 100,
        },
      },
    });

    if (!table) {
      throw new Error("Generated table API not found.");
    }

    const config = normalizeTableConfig(table.configJson);
    if (!config.generatedApi.enabled || !config.generatedApi.allowRead) {
      throw new Error("Generated table API read access is disabled.");
    }

    return {
      table: {
        id: table.id,
        name: table.name,
        slug: table.slug,
      },
      rows: table.rows.map((row: any) => ({
        id: row.id,
        data: asObject(row.data),
        updatedAt: row.updatedAt,
      })),
    };
  },

  async createPublicRow(token: string, input: CreateTableRowInput) {
    const table = await db.table.findFirst({
      where: {
        generatedApiToken: token,
      },
      include: {
        fields: {
          orderBy: { sortOrder: "asc" },
        },
      },
    });

    if (!table) {
      throw new Error("Generated table API not found.");
    }

    const config = normalizeTableConfig(table.configJson);
    if (!config.generatedApi.enabled || !config.generatedApi.allowCreate) {
      throw new Error("Generated table API create access is disabled.");
    }

    const normalizedData = buildNormalizedRowData(table.fields, input.data);
    const validationErrors = validateRowAgainstFields(
      table.fields,
      normalizedData,
    );
    if (validationErrors.length > 0) {
      throw new Error(validationErrors[0]!);
    }

    const created = await db.tableRow.create({
      data: {
        tenantId: table.tenantId,
        tableId: table.id,
        data: normalizedData as any,
        dataText: stringifyRecord(normalizedData),
        createdBy: "generated-api",
        updatedBy: "generated-api",
      },
    });

    return {
      id: created.id,
      data: asObject(created.data),
    };
  },

  async getPresets(session: RequestSession, tableId: string) {
    const table = await db.table.findFirst({
      where: { id: tableId, tenantId: session.tenant.id },
    });
    if (!table) {
      throw new Error("Table not found.");
    }
    const config = normalizeTableConfig(table.configJson);
    return config.presets ?? [];
  },

  async savePreset(
    session: RequestSession,
    tableId: string,
    input: import("./tables.schema").TablePresetInput,
  ) {
    const table = await db.table.findFirst({
      where: { id: tableId, tenantId: session.tenant.id },
    });
    if (!table) {
      throw new Error("Table not found.");
    }
    const config = normalizeTableConfig(table.configJson);
    const presets = config.presets ?? [];
    const preset = {
      id: input.id ?? randomUUID(),
      name: input.name,
      filters: input.filters ?? [],
      sortField: input.sortField,
      sortDirection: input.sortDirection ?? "desc",
      visibleFieldKeys: input.visibleFieldKeys ?? [],
    };
    const existingIndex = presets.findIndex((p) => p.id === preset.id);
    if (existingIndex >= 0) {
      presets[existingIndex] = preset;
    } else {
      presets.push(preset);
    }
    await db.table.update({
      where: { id: tableId },
      data: { configJson: { ...config, presets } as any },
    });
    return preset;
  },

  async deletePreset(
    session: RequestSession,
    tableId: string,
    presetId: string,
  ) {
    const table = await db.table.findFirst({
      where: { id: tableId, tenantId: session.tenant.id },
    });
    if (!table) {
      throw new Error("Table not found.");
    }
    const config = normalizeTableConfig(table.configJson);
    const presets = (config.presets ?? []).filter((p) => p.id !== presetId);
    await db.table.update({
      where: { id: tableId },
      data: { configJson: { ...config, presets } as any },
    });
    return { id: presetId, deleted: true };
  },
};
