import ExcelJS from "exceljs";
import { existsSync } from "node:fs";
import puppeteer from "puppeteer";

export type ReportOutputFormat = "PDF" | "CSV" | "XLSX";

type ReportDefinitionLike = {
  id: string;
  name: string;
  category: string;
  format: string;
  schedule?: string | null;
  definition: unknown;
};

type NormalizedReportData = {
  title: string;
  subtitle: string;
  summary: string;
  generatedAt: string;
  columns: string[];
  rows: Array<Record<string, string>>;
  metadata: Array<{ label: string; value: string }>;
  rawDefinition: string;
};

type ReportArtifact = {
  buffer: Buffer;
  contentType: string;
  extension: "pdf" | "csv" | "xlsx";
  fileName: string;
  summary: string;
};

function escapeHtml(value: string) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function toDisplayValue(value: unknown): string {
  if (value === null || value === undefined) return "";
  if (value instanceof Date) return value.toISOString();
  if (typeof value === "string") return value;
  if (typeof value === "number" || typeof value === "boolean") return String(value);
  if (Array.isArray(value)) return value.map(toDisplayValue).join(", ");
  if (typeof value === "object") return JSON.stringify(value);
  return String(value);
}

function flattenRecord(value: unknown, prefix = "", output: Record<string, string> = {}) {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    output[prefix || "value"] = toDisplayValue(value);
    return output;
  }

  for (const [key, entry] of Object.entries(value as Record<string, unknown>)) {
    const nextPrefix = prefix ? `${prefix}.${key}` : key;
    if (entry && typeof entry === "object" && !Array.isArray(entry) && !(entry instanceof Date)) {
      flattenRecord(entry, nextPrefix, output);
    } else {
      output[nextPrefix] = toDisplayValue(entry);
    }
  }

  return output;
}

function collectRows(definition: unknown) {
  if (!definition || typeof definition !== "object") {
    return [flattenRecord({ value: definition })];
  }

  const record = definition as Record<string, unknown>;
  for (const key of ["rows", "items", "data", "records", "entries"]) {
    const candidate = record[key];
    if (
      Array.isArray(candidate) &&
      candidate.every((row) => row && typeof row === "object" && !Array.isArray(row))
    ) {
      return candidate.map((row) => flattenRecord(row));
    }
  }

  return [flattenRecord(definition)];
}

function collectColumns(rows: Array<Record<string, string>>) {
  const seen = new Set<string>();
  const columns: string[] = [];

  for (const row of rows) {
    for (const key of Object.keys(row)) {
      if (!seen.has(key)) {
        seen.add(key);
        columns.push(key);
      }
    }
  }

  return columns.length ? columns : ["value"];
}

function toExcelColumn(index: number) {
  let value = index;
  let column = "";

  while (value > 0) {
    const remainder = (value - 1) % 26;
    column = String.fromCharCode(65 + remainder) + column;
    value = Math.floor((value - 1) / 26);
  }

  return column || "A";
}

function resolveBrowserExecutablePath() {
  const envPath = process.env.PUPPETEER_EXECUTABLE_PATH?.trim();
  if (envPath && existsSync(envPath)) {
    return envPath;
  }

  const commonWindowsPaths = [
    "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
    "C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe",
    "C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe",
    "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe"
  ];

  for (const candidate of commonWindowsPaths) {
    if (existsSync(candidate)) {
      return candidate;
    }
  }

  return undefined;
}

function normalizeDefinition(report: ReportDefinitionLike, generatedAt: Date): NormalizedReportData {
  const rows = collectRows(report.definition);
  const columns = collectColumns(rows);
  const rawDefinition = JSON.stringify(report.definition ?? {}, null, 2);

  return {
    title: report.name,
    subtitle: `${report.category} report${report.schedule ? ` • ${report.schedule}` : ""}`,
    summary: `${report.name} generated as ${report.format} with ${rows.length} row${rows.length === 1 ? "" : "s"}.`,
    generatedAt: generatedAt.toISOString(),
    columns,
    rows,
    metadata: [
      { label: "Report ID", value: report.id },
      { label: "Category", value: report.category },
      { label: "Default format", value: report.format },
      { label: "Schedule", value: report.schedule ?? "Manual" },
      { label: "Generated at", value: generatedAt.toISOString() }
    ],
    rawDefinition
  };
}

function buildFilename(baseName: string, extension: string, generatedAt: Date) {
  const safeBase =
    baseName
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 64) || "report";
  const timestamp = generatedAt.toISOString().replace(/[:.]/g, "-");
  return `${safeBase}-${timestamp}.${extension}`;
}

function buildCsv(rows: Array<Record<string, string>>, columns: string[]) {
  const serialize = (value: string) => {
    const escaped = value.replaceAll('"', '""');
    return /[",\n\r]/.test(escaped) ? `"${escaped}"` : escaped;
  };

  const lines = [columns.map(serialize).join(",")];
  for (const row of rows) {
    lines.push(columns.map((column) => serialize(row[column] ?? "")).join(","));
  }

  return Buffer.from(lines.join("\n"), "utf8");
}

function buildHtmlReport(normalized: NormalizedReportData) {
  const rowsHtml = normalized.rows
    .map((row) => {
      const cells = normalized.columns
        .map((column) => `<td>${escapeHtml(row[column] ?? "")}</td>`)
        .join("");
      return `<tr>${cells}</tr>`;
    })
    .join("");

  const metadataHtml = normalized.metadata
    .map(
      (entry) => `
        <div class="meta-card">
          <span>${escapeHtml(entry.label)}</span>
          <strong>${escapeHtml(entry.value)}</strong>
        </div>`
    )
    .join("");

  const rowsSection =
    normalized.rows.length > 0
      ? `
        <table>
          <thead>
            <tr>${normalized.columns.map((column) => `<th>${escapeHtml(column)}</th>`).join("")}</tr>
          </thead>
          <tbody>${rowsHtml}</tbody>
        </table>`
      : `<pre>${escapeHtml(normalized.rawDefinition)}</pre>`;

  return `<!doctype html>
<html>
  <head>
    <meta charset="utf-8" />
    <style>
      @page { size: A4; margin: 28px; }
      body {
        font-family: Arial, Helvetica, sans-serif;
        color: #101828;
        margin: 0;
        background: #f8fafc;
      }
      .sheet {
        background: #ffffff;
        border: 1px solid #e2e8f0;
        border-radius: 18px;
        padding: 28px;
      }
      h1 {
        margin: 0 0 8px;
        font-size: 28px;
      }
      .subtitle {
        margin: 0 0 20px;
        color: #475467;
      }
      .summary {
        margin: 0 0 20px;
        padding: 14px 16px;
        border-radius: 14px;
        background: #f1f5f9;
        color: #334155;
      }
      .meta-grid {
        display: grid;
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: 12px;
        margin-bottom: 20px;
      }
      .meta-card {
        border: 1px solid #e2e8f0;
        border-radius: 14px;
        padding: 12px 14px;
        background: #fcfcfd;
      }
      .meta-card span {
        display: block;
        font-size: 12px;
        text-transform: uppercase;
        letter-spacing: 0.08em;
        color: #667085;
        margin-bottom: 4px;
      }
      table {
        width: 100%;
        border-collapse: collapse;
        margin-top: 8px;
      }
      th, td {
        border: 1px solid #d0d5dd;
        padding: 10px 12px;
        text-align: left;
        vertical-align: top;
        font-size: 12px;
      }
      th {
        background: #f8fafc;
      }
      pre {
        white-space: pre-wrap;
        word-break: break-word;
        padding: 16px;
        border-radius: 12px;
        background: #0f172a;
        color: #e2e8f0;
      }
    </style>
  </head>
  <body>
    <main class="sheet">
      <h1>${escapeHtml(normalized.title)}</h1>
      <p class="subtitle">${escapeHtml(normalized.subtitle)}</p>
      <div class="summary">${escapeHtml(normalized.summary)}</div>
      <section class="meta-grid">${metadataHtml}</section>
      ${rowsSection}
      <pre style="margin-top: 20px;">${escapeHtml(normalized.rawDefinition)}</pre>
    </main>
  </body>
</html>`;
}

async function generatePdfArtifact(
  report: ReportDefinitionLike,
  normalized: NormalizedReportData,
  generatedAt: Date
): Promise<ReportArtifact> {
  const browser = await puppeteer.launch({
    headless: true,
    executablePath: resolveBrowserExecutablePath(),
    args: ["--no-sandbox", "--disable-setuid-sandbox"]
  });

  try {
    const page = await browser.newPage();
    await page.setContent(buildHtmlReport(normalized), { waitUntil: "networkidle0" });
    const pdfBuffer = await page.pdf({
      format: "A4",
      printBackground: true,
      preferCSSPageSize: true
    });

    return {
      buffer: Buffer.from(pdfBuffer),
      contentType: "application/pdf",
      extension: "pdf",
      fileName: buildFilename(report.name, "pdf", generatedAt),
      summary: normalized.summary
    };
  } finally {
    await browser.close();
  }
}

async function generateExcelArtifact(
  report: ReportDefinitionLike,
  normalized: NormalizedReportData,
  generatedAt: Date
): Promise<ReportArtifact> {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = "StepUp Reports";
  workbook.created = generatedAt;
  workbook.modified = generatedAt;
  workbook.company = "StepUp";
  workbook.subject = report.category;
  workbook.title = report.name;

  const sheet = workbook.addWorksheet("Report");
  const lastColumn = toExcelColumn(Math.max(normalized.columns.length, 1));
  sheet.mergeCells(`A1:${lastColumn}1`);
  sheet.getCell("A1").value = report.name;
  sheet.getCell("A1").font = { bold: true, size: 18 };
  sheet.getCell("A2").value = normalized.subtitle;
  sheet.getCell("A3").value = normalized.summary;

  let metadataRow = 5;
  for (const entry of normalized.metadata) {
    sheet.getCell(`A${metadataRow}`).value = entry.label;
    sheet.getCell(`B${metadataRow}`).value = entry.value;
    metadataRow += 1;
  }

  const tableStart = metadataRow + 1;
  normalized.columns.forEach((column, index) => {
    const headerCell = sheet.getCell(tableStart, index + 1);
    headerCell.value = column;
    headerCell.font = { bold: true };
  });

  normalized.rows.forEach((row, rowIndex) => {
    normalized.columns.forEach((column, columnIndex) => {
      sheet.getCell(tableStart + 1 + rowIndex, columnIndex + 1).value = row[column] ?? "";
    });
  });

  normalized.columns.forEach((column, index) => {
    const widthFromHeader = column.length + 8;
    sheet.getColumn(index + 1).width = Math.max(16, Math.min(40, widthFromHeader));
  });

  if (!normalized.columns.length) {
    sheet.getColumn(1).width = 24;
  }

  const buffer = Buffer.from(await workbook.xlsx.writeBuffer());
  return {
    buffer,
    contentType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    extension: "xlsx",
    fileName: buildFilename(report.name, "xlsx", generatedAt),
    summary: normalized.summary
  };
}

async function generateCsvArtifact(
  report: ReportDefinitionLike,
  normalized: NormalizedReportData,
  generatedAt: Date
): Promise<ReportArtifact> {
  return {
    buffer: buildCsv(normalized.rows, normalized.columns),
    contentType: "text/csv; charset=utf-8",
    extension: "csv",
    fileName: buildFilename(report.name, "csv", generatedAt),
    summary: normalized.summary
  };
}

export async function generateReportArtifact(
  report: ReportDefinitionLike,
  outputFormat: ReportOutputFormat,
  generatedAt: Date = new Date()
): Promise<ReportArtifact> {
  const normalized = normalizeDefinition(report, generatedAt);

  if (outputFormat === "PDF") {
    return generatePdfArtifact(report, normalized, generatedAt);
  }

  if (outputFormat === "XLSX") {
    return generateExcelArtifact(report, normalized, generatedAt);
  }

  return generateCsvArtifact(report, normalized, generatedAt);
}

export default {
  generateReportArtifact
};
