"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { SiteFrame } from "../../../components/site-frame";
import { apiBase, authorizedRequest } from "../../../lib/auth/api";
import { getAuthToken } from "../../../lib/auth/storage";

type TableField = {
  id: string;
  name: string;
  key: string;
  type: string;
  isRequired: boolean;
  options?: Record<string, unknown> | null;
};

type TableRow = {
  id: string;
  data: Record<string, unknown>;
  dataText?: string;
  updatedAt: string;
};

type TableView = {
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
};

type TableFilterField = {
  key: string;
  name: string;
  type: string;
  values: string[];
  valueCount: number;
};

type TableRecord = {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  fields: TableField[];
  rows: TableRow[];
  rowCount: number;
};

type TableDetail = TableRecord & {
  visibleRowCount: number;
  activeView: {
    view: "all" | "recent" | "filtered";
    filterField: string | null;
    filterValue: string | null;
    sortField: string | null;
    sortDirection: "asc" | "desc";
    q: string | null;
  };
  filterableFields: TableFilterField[];
  views: TableView[];
};

type TablesSummary = {
  totalTables: number;
  totalFields: number;
  totalRows: number;
  largestTable: { name: string; rowCount: number } | null;
};

type TableReport = {
  table: {
    id: string;
    name: string;
    slug: string;
    description: string | null;
  };
  totals: {
    fields: number;
    rows: number;
    requiredFields: number;
    emptyRows: number;
  };
  fieldUsage: Array<{
    key: string;
    name: string;
    type: string;
    filled: number;
    empty: number;
  }>;
  recentActivity: Array<{
    id: string;
    updatedAt: string;
    preview: string;
  }>;
};

type TableReadiness = {
  table: {
    id: string;
    name: string;
    slug: string;
    description: string | null;
  };
  blockers: string[];
  warnings: string[];
  recommendedAction: string;
  metrics: {
    fieldCount: number;
    rowCount: number;
    requiredFieldCount: number;
    invalidRowCount: number;
  };
};

type TablesOpsQueue = {
  summary: {
    total: number;
    critical: number;
    high: number;
    medium: number;
  };
  items: Array<{
    id: string;
    name: string;
    slug: string;
    priority: string;
    reasons: string[];
    recommendedAction: string;
    updatedAt: string;
  }>;
};

type TableImportResult = {
  importedRows: number;
  skippedRows: number;
};

type TableConfig = {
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
};

type TableConfigResponse = {
  table: {
    id: string;
    name: string;
    slug: string;
  };
  config: TableConfig;
  publicFormToken: string | null;
  generatedApiToken: string | null;
  publicFormUrl: string | null;
};

type TableAutomation = {
  generatedAt: string;
  config: TableConfig;
  totalSuggestions: number;
  suggestions: Array<{
    type: "PUBLISH_FORM" | "ENABLE_API" | "CLEAN_ROWS" | "REFRESH_STALE_ROWS" | "ADD_FORM_FIELDS";
    title: string;
    detail: string;
    priority: "critical" | "high" | "medium";
    action: string;
  }>;
};

type TableGeneratedApiManifest = {
  table: {
    id: string;
    name: string;
    slug: string;
  };
  generatedApi: {
    enabled: boolean;
    allowCreate: boolean;
    allowRead: boolean;
    token: string | null;
    readPath: string | null;
    createPath: string | null;
  };
  schema: Array<{
    key: string;
    name: string;
    type: string;
    isRequired: boolean;
    options?: Record<string, unknown> | null;
  }>;
};

const sortDirections = [
  { value: "desc", label: "Newest first" },
  { value: "asc", label: "Oldest first" }
];

function buildViewQuery(nextFilters: {
  q: string;
  view: "all" | "recent" | "filtered";
  filterField: string;
  filterValue: string;
  sortField: string;
  sortDirection: "asc" | "desc";
}) {
  const params = new URLSearchParams();

  if (nextFilters.q) {
    params.set("q", nextFilters.q);
  }

  params.set("view", nextFilters.view);

  if (nextFilters.filterField) {
    params.set("filterField", nextFilters.filterField);
  }

  if (nextFilters.filterValue) {
    params.set("filterValue", nextFilters.filterValue);
  }

  if (nextFilters.sortField) {
    params.set("sortField", nextFilters.sortField);
  }

  params.set("sortDirection", nextFilters.sortDirection);
  params.set("limit", "100");

  const query = params.toString();
  return query ? `?${query}` : "";
}

export default function WorkspaceTablesPage() {
  const [tables, setTables] = useState<TableRecord[]>([]);
  const [summary, setSummary] = useState<TablesSummary | null>(null);
  const [report, setReport] = useState<TableReport | null>(null);
  const [readiness, setReadiness] = useState<TableReadiness | null>(null);
  const [tableConfig, setTableConfig] = useState<TableConfigResponse | null>(null);
  const [automation, setAutomation] = useState<TableAutomation | null>(null);
  const [generatedApiManifest, setGeneratedApiManifest] = useState<TableGeneratedApiManifest | null>(null);
  const [opsQueue, setOpsQueue] = useState<TablesOpsQueue | null>(null);
  const [activeTableId, setActiveTableId] = useState("");
  const [activeTable, setActiveTable] = useState<TableDetail | null>(null);
  const [activeRowId, setActiveRowId] = useState("");
  const [filters, setFilters] = useState({
    q: "",
    view: "all" as "all" | "recent" | "filtered",
    filterField: "",
    filterValue: "",
    sortField: "updatedAt",
    sortDirection: "desc" as "asc" | "desc"
  });
  const [tableMessage, setTableMessage] = useState<string | null>(null);
  const [rowMessage, setRowMessage] = useState<string | null>(null);
  const [importMessage, setImportMessage] = useState<string | null>(null);
  const [updateMessage, setUpdateMessage] = useState<string | null>(null);
  const [viewMessage, setViewMessage] = useState<string | null>(null);
  const [configMessage, setConfigMessage] = useState<string | null>(null);
  const [accessMessage, setAccessMessage] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const selectedTable = useMemo(
    () => tables.find((table) => table.id === activeTableId) ?? tables[0] ?? null,
    [activeTableId, tables]
  );
  const activeRow = useMemo(
    () => activeTable?.rows.find((row) => row.id === activeRowId) ?? activeTable?.rows[0] ?? null,
    [activeRowId, activeTable]
  );

  async function loadTableDetail(tableId: string, nextFilters = filters) {
    const token = getAuthToken();

    if (!token || !tableId) {
      setActiveTable(null);
      setTableConfig(null);
      setAutomation(null);
      setGeneratedApiManifest(null);
      return;
    }

    try {
      const detail = await authorizedRequest<TableDetail>(
        `/api/v1/tables/${tableId}/rows${buildViewQuery(nextFilters)}`,
        token
      );
      setActiveTable(detail);
      const [reportResult, readinessResult, configResult, automationResult, generatedApiResult] = await Promise.all([
        authorizedRequest<TableReport>(`/api/v1/tables/${tableId}/report`, token),
        authorizedRequest<TableReadiness>(`/api/v1/tables/${tableId}/readiness`, token),
        authorizedRequest<TableConfigResponse>(`/api/v1/tables/${tableId}/config`, token),
        authorizedRequest<TableAutomation>(`/api/v1/tables/${tableId}/automation`, token),
        authorizedRequest<TableGeneratedApiManifest>(`/api/v1/tables/${tableId}/generated-api`, token)
      ]);
      setReport(reportResult);
      setReadiness(readinessResult);
      setTableConfig(configResult);
      setAutomation(automationResult);
      setGeneratedApiManifest(generatedApiResult);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Unable to load table detail.");
    }
  }

  async function loadTables(nextFilters = filters) {
    const token = getAuthToken();

    if (!token) {
      setError("Sign in first to open StepUp Tables.");
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const [result, summaryResult, opsResult] = await Promise.all([
        authorizedRequest<TableRecord[]>("/api/v1/tables", token),
        authorizedRequest<TablesSummary>("/api/v1/tables/summary", token),
        authorizedRequest<TablesOpsQueue>("/api/v1/tables/ops-queue", token)
      ]);
      setTables(result);
      setSummary(summaryResult);
      setOpsQueue(opsResult);
      const nextId = activeTableId || result[0]?.id || "";

      if (nextId) {
        setActiveTableId(nextId);
        await loadTableDetail(nextId, nextFilters);
      } else {
        setActiveTable(null);
      }
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Unable to load StepUp Tables.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadTables();
  }, []);

  useEffect(() => {
    if (selectedTable?.id && !activeTable) {
      void loadTableDetail(selectedTable.id, filters);
    }
  }, [selectedTable?.id]);

  useEffect(() => {
    if (activeTable?.rows.length && !activeTable.rows.some((row) => row.id === activeRowId)) {
      setActiveRowId(activeTable.rows[0].id);
    }

    if (!activeTable?.rows.length) {
      setActiveRowId("");
    }
  }, [activeRowId, activeTable]);

  async function handleCreateTable(formData: FormData) {
    const token = getAuthToken();

    if (!token) {
      setTableMessage("Sign in again to create tables.");
      return;
    }

    setTableMessage("Creating table...");

    const fieldLines = String(formData.get("fields") ?? "")
      .split("\n")
      .map((line) => line.trim())
      .filter(Boolean);

    try {
      await authorizedRequest("/api/v1/tables", token, {
        method: "POST",
        body: JSON.stringify({
          name: String(formData.get("name") ?? "").trim(),
          slug: String(formData.get("slug") ?? "").trim(),
          description: String(formData.get("description") ?? "").trim() || undefined,
          fields: fieldLines.map((line) => {
            const [name, key, type, required] = line.split(":").map((value) => value.trim());
            return {
              name,
              key,
              type: type || "text",
              isRequired: required === "required"
            };
          })
        })
      });

      setTableMessage("Table created.");
      await loadTables();
    } catch (requestError) {
      setTableMessage(requestError instanceof Error ? requestError.message : "Unable to create table.");
    }
  }

  async function handleCreateRow(formData: FormData) {
    const token = getAuthToken();

    if (!token || !selectedTable) {
      setRowMessage("Choose a table first.");
      return;
    }

    setRowMessage("Creating row...");

    try {
      const data = Object.fromEntries(
        selectedTable.fields.map((field) => [field.key, String(formData.get(field.key) ?? "").trim()])
      );

      await authorizedRequest(`/api/v1/tables/${selectedTable.id}/rows`, token, {
        method: "POST",
        body: JSON.stringify({ data })
      });

      setRowMessage("Row created.");
      await loadTableDetail(selectedTable.id, filters);
      await loadTables(filters);
    } catch (requestError) {
      setRowMessage(requestError instanceof Error ? requestError.message : "Unable to create row.");
    }
  }

  async function handleUpdateRow(row: TableRow) {
    const token = getAuthToken();

    if (!token || !selectedTable) {
      return;
    }

    setUpdateMessage("Updating row...");

    try {
      const candidateKey =
        selectedTable.fields.find((field) => field.key === filters.filterField)?.key ??
        selectedTable.fields.find((field) => field.key === "status")?.key ??
        selectedTable.fields[0]?.key;

      if (!candidateKey) {
        setUpdateMessage("This table has no editable fields yet.");
        return;
      }

      const currentValue = row.data[candidateKey];
      const nextData = {
        ...row.data,
        [candidateKey]:
          candidateKey === "status"
            ? currentValue === "Done"
              ? "Open"
              : currentValue === "Open"
                ? "In progress"
                : "Done"
            : `${String(currentValue ?? "")} updated`.trim()
      };

      await authorizedRequest(`/api/v1/tables/rows/${row.id}`, token, {
        method: "PUT",
        body: JSON.stringify({ data: nextData })
      });

      setUpdateMessage("Row updated.");
      if (selectedTable) {
        await loadTableDetail(selectedTable.id, filters);
        await loadTables(filters);
      }
    } catch (requestError) {
      setUpdateMessage(requestError instanceof Error ? requestError.message : "Unable to update row.");
    }
  }

  async function handleSaveActiveRow(formData: FormData) {
    const token = getAuthToken();

    if (!token || !selectedTable || !activeRow) {
      setUpdateMessage("Choose a row first.");
      return;
    }

    setUpdateMessage("Saving row...");

    try {
      const nextData = Object.fromEntries(
        selectedTable.fields.map((field) => [field.key, String(formData.get(field.key) ?? "").trim()])
      );

      await authorizedRequest(`/api/v1/tables/rows/${activeRow.id}`, token, {
        method: "PUT",
        body: JSON.stringify({ data: nextData })
      });

      setUpdateMessage("Row updated.");
      await loadTableDetail(selectedTable.id, filters);
      await loadTables(filters);
    } catch (requestError) {
      setUpdateMessage(requestError instanceof Error ? requestError.message : "Unable to save row.");
    }
  }

  async function handleDuplicateRow(rowId: string) {
    const token = getAuthToken();

    if (!token || !selectedTable) {
      return;
    }

    setUpdateMessage("Duplicating row...");

    try {
      await authorizedRequest(`/api/v1/tables/rows/${rowId}/duplicate`, token, {
        method: "POST"
      });

      setUpdateMessage("Row duplicated.");
      await loadTableDetail(selectedTable.id, filters);
      await loadTables(filters);
    } catch (requestError) {
      setUpdateMessage(requestError instanceof Error ? requestError.message : "Unable to duplicate row.");
    }
  }

  async function handleDeleteRow(rowId: string) {
    const token = getAuthToken();

    if (!token || !selectedTable) {
      return;
    }

    setUpdateMessage("Deleting row...");

    try {
      await authorizedRequest(`/api/v1/tables/rows/${rowId}`, token, {
        method: "DELETE"
      });

      setUpdateMessage("Row deleted.");
      if (activeRowId === rowId) {
        setActiveRowId("");
      }
      await loadTableDetail(selectedTable.id, filters);
      await loadTables(filters);
    } catch (requestError) {
      setUpdateMessage(requestError instanceof Error ? requestError.message : "Unable to delete row.");
    }
  }

  async function applyView(nextView: TableView) {
    const nextFilters = {
      q: "",
      view: nextView.query.view,
      filterField: nextView.query.filterField ?? "",
      filterValue: nextView.query.filterValue ?? "",
      sortField: nextView.query.sortField ?? "updatedAt",
      sortDirection: nextView.query.sortDirection ?? "desc"
    };

    setFilters(nextFilters);
    setViewMessage(`Switched to ${nextView.name}.`);
    if (selectedTable) {
      await loadTableDetail(selectedTable.id, nextFilters);
    }
  }

  async function exportTable(format: "json" | "csv") {
    const token = getAuthToken();
    if (!token || !selectedTable) {
      return;
    }

    setViewMessage("Preparing table export...");

    try {
      const response = await fetch(`${apiBase}/api/v1/tables/${selectedTable.id}/export?format=${format}`, {
        headers: {
          Authorization: `Bearer ${token}`
        }
      });

      if (!response.ok) {
        const payload = (await response.json().catch(() => null)) as { message?: string } | null;
        throw new Error(payload?.message ?? "Unable to export table.");
      }

      const blob = await response.blob();
      const objectUrl = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = objectUrl;
      anchor.download = `${selectedTable.slug || "table"}.${format}`;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(objectUrl);
      setViewMessage("Table export downloaded.");
    } catch (requestError) {
      setViewMessage(requestError instanceof Error ? requestError.message : "Unable to export table.");
    }
  }

  async function duplicateTable() {
    const token = getAuthToken();

    if (!token || !selectedTable) {
      setTableMessage("Choose a table first.");
      return;
    }

    setTableMessage(`Duplicating ${selectedTable.name}...`);

    try {
      const created = await authorizedRequest<TableRecord>(`/api/v1/tables/${selectedTable.id}/duplicate`, token, {
        method: "POST"
      });

      setTableMessage(`${created.name} created.`);
      setActiveTableId(created.id);
      setActiveRowId("");
      await loadTables(filters);
    } catch (requestError) {
      setTableMessage(requestError instanceof Error ? requestError.message : "Unable to duplicate table.");
    }
  }

  async function deleteTable() {
    const token = getAuthToken();

    if (!token || !selectedTable) {
      setTableMessage("Choose a table first.");
      return;
    }

    setTableMessage(`Deleting ${selectedTable.name}...`);

    try {
      await authorizedRequest(`/api/v1/tables/${selectedTable.id}`, token, {
        method: "DELETE"
      });

      setTableMessage(`${selectedTable.name} deleted.`);
      setActiveTableId("");
      setActiveRowId("");
      setActiveTable(null);
      await loadTables(filters);
    } catch (requestError) {
      setTableMessage(requestError instanceof Error ? requestError.message : "Unable to delete table.");
    }
  }

  async function importRows(formData: FormData) {
    const token = getAuthToken();

    if (!token || !selectedTable) {
      setImportMessage("Choose a table first.");
      return;
    }

    setImportMessage("Importing rows...");

    try {
      const csv = String(formData.get("csv") ?? "").trim();
      const result = await authorizedRequest<TableImportResult>(`/api/v1/tables/${selectedTable.id}/import`, token, {
        method: "POST",
        body: JSON.stringify({ csv })
      });

      setImportMessage(`Imported ${result.importedRows} rows${result.skippedRows ? `, skipped ${result.skippedRows}` : ""}.`);
      await loadTableDetail(selectedTable.id, filters);
      await loadTables(filters);
    } catch (requestError) {
      setImportMessage(requestError instanceof Error ? requestError.message : "Unable to import rows.");
    }
  }

  async function handleSaveConfig(formData: FormData) {
    const token = getAuthToken();

    if (!token || !selectedTable) {
      setConfigMessage("Choose a table first.");
      return;
    }

    setConfigMessage("Saving config...");

    try {
      await authorizedRequest<TableConfigResponse>(`/api/v1/tables/${selectedTable.id}/config`, token, {
        method: "PUT",
        body: JSON.stringify({
          publicForm: {
            enabled: formData.get("publicFormEnabled") === "on",
            title: String(formData.get("publicFormTitle") ?? "").trim() || undefined,
            description: String(formData.get("publicFormDescription") ?? "").trim() || undefined,
            submitLabel: String(formData.get("submitLabel") ?? "").trim() || undefined,
            successMessage: String(formData.get("successMessage") ?? "").trim() || undefined,
            visibleFieldKeys: formData
              .getAll("visibleFieldKeys")
              .map((value) => String(value).trim())
              .filter(Boolean)
          },
          generatedApi: {
            enabled: formData.get("generatedApiEnabled") === "on",
            allowCreate: formData.get("generatedApiAllowCreate") === "on",
            allowRead: formData.get("generatedApiAllowRead") === "on"
          },
          automation: {
            enabled: formData.get("automationEnabled") === "on",
            staleAfterDays: Number(formData.get("staleAfterDays") ?? 30),
            requireRequiredFieldCoverage: formData.get("requireCoverage") === "on"
          }
        })
      });

      setConfigMessage("Table config saved.");
      await loadTableDetail(selectedTable.id, filters);
      await loadTables(filters);
    } catch (requestError) {
      setConfigMessage(requestError instanceof Error ? requestError.message : "Unable to save table config.");
    }
  }

  async function handleRotateAccess(target: "form" | "api" | "both" | "clear") {
    const token = getAuthToken();

    if (!token || !selectedTable) {
      setAccessMessage("Choose a table first.");
      return;
    }

    setAccessMessage(target === "clear" ? "Clearing access tokens..." : "Refreshing access tokens...");

    try {
      const result = await authorizedRequest<TableConfigResponse & { publicFormUrl?: string | null }>(
        `/api/v1/tables/${selectedTable.id}/access`,
        token,
        {
          method: "POST",
          body: JSON.stringify({ target })
        }
      );

      setAccessMessage(
        target === "clear"
          ? "Public form and generated API tokens cleared."
          : `Access updated.${result.publicFormUrl ? ` Public form path: ${result.publicFormUrl}` : ""}`
      );
      await loadTableDetail(selectedTable.id, filters);
      await loadTables(filters);
    } catch (requestError) {
      setAccessMessage(requestError instanceof Error ? requestError.message : "Unable to update access tokens.");
    }
  }

  return (
    <SiteFrame>
      <section className="page-hero compact-hero">
        <div className="page-copy">
          <div className="eyebrow">StepUp Tables</div>
          <h1>Structured custom data with view presets, filters, and sortable row slices.</h1>
          <p>
            Tables now behave more like a real app surface: row views can be filtered and sorted, field values are
            summarized for quick slicing, and the workspace can jump between common presets without losing context.
          </p>
          <div className="hero-actions">
            <Link className="button button-primary" href="/workspace">
              Workspace
            </Link>
            <Link className="button button-secondary" href="/workspace/projects">
              Open StepUp Projects
            </Link>
          </div>
        </div>
      </section>

      <section className="section workspace-grid">
        <article className="panel auth-card">
          <div className="eyebrow">Schema</div>
          <h2>Create table</h2>
          <form className="auth-form workspace-form" action={(formData) => void handleCreateTable(formData)}>
            <label className="field">
              <span>Name</span>
              <input name="name" placeholder="Vendor tracker" required />
            </label>
            <label className="field">
              <span>Slug</span>
              <input name="slug" placeholder="vendor-tracker" required />
            </label>
            <label className="field">
              <span>Description</span>
              <textarea name="description" rows={3} placeholder="Custom table for shared operational data." />
            </label>
            <label className="field">
              <span>Fields</span>
              <textarea
                name="fields"
                rows={6}
                placeholder={"Vendor Name:vendor_name:text\nStatus:status:select:required\nOwner:owner:text"}
                required
              />
            </label>
            {tableMessage ? <p className="muted">{tableMessage}</p> : null}
            <button className="button button-secondary" type="submit">
              Create table
            </button>
          </form>
        </article>

        <article className="panel auth-card">
          <div className="eyebrow">Summary</div>
          <h2>Workspace metrics</h2>
          <div className="workspace-metrics">
            <div><strong>Tables</strong><p>{summary?.totalTables ?? 0}</p></div>
            <div><strong>Fields</strong><p>{summary?.totalFields ?? 0}</p></div>
            <div><strong>Rows</strong><p>{summary?.totalRows ?? 0}</p></div>
            <div><strong>Largest</strong><p>{summary?.largestTable?.rowCount ?? 0}</p></div>
          </div>
          {opsQueue ? (
            <div className="workspace-metrics">
              <div><strong>Ops items</strong><p>{opsQueue.summary.total}</p></div>
              <div><strong>Critical</strong><p>{opsQueue.summary.critical}</p></div>
              <div><strong>High</strong><p>{opsQueue.summary.high}</p></div>
              <div><strong>Medium</strong><p>{opsQueue.summary.medium}</p></div>
            </div>
          ) : null}
          <p className="muted">
            {summary?.largestTable ? `${summary.largestTable.name} is the largest table right now.` : "No tables yet."}
          </p>
        </article>

        <article className="panel auth-card">
          <div className="eyebrow">Data sets</div>
          <h2>Tables</h2>
          <div className="workspace-list">
            {tables.length ? (
              tables.map((table) => (
                <button
                  key={table.id}
                  type="button"
                  className={`workspace-list-item workspace-list-button${selectedTable?.id === table.id ? " is-active" : ""}`}
                  onClick={() => {
                    setActiveTableId(table.id);
                    void loadTableDetail(table.id, filters);
                  }}
                >
                  <div>
                    <strong>{table.name}</strong>
                    <p>
                      {table.fields.length} fields | {table.rowCount} recent rows
                    </p>
                  </div>
                  <span>{table.slug}</span>
                </button>
              ))
            ) : (
              <p className="muted">{loading ? "Loading tables..." : "No tables yet."}</p>
            )}
          </div>
        </article>

        <article className="panel auth-card workspace-wide">
          <div className="eyebrow">Records</div>
          <h2>{selectedTable?.name ?? "Choose a table"}</h2>
          {selectedTable && activeTable ? (
            <>
              <div className="workspace-metrics">
                <div>
                  <strong>Total</strong>
                  <p>{activeTable.rowCount}</p>
                </div>
                <div>
                  <strong>Visible</strong>
                  <p>{activeTable.visibleRowCount}</p>
                </div>
                <div>
                  <strong>Fields</strong>
                  <p>{activeTable.fields.length}</p>
                </div>
                <div>
                  <strong>Views</strong>
                  <p>{activeTable.views.length}</p>
                </div>
              </div>
              {report ? (
                <div className="workspace-metrics">
                  <div><strong>Required</strong><p>{report.totals.requiredFields}</p></div>
                  <div><strong>Empty rows</strong><p>{report.totals.emptyRows}</p></div>
                  <div><strong>Field usage</strong><p>{report.fieldUsage.length}</p></div>
                  <div><strong>Recent activity</strong><p>{report.recentActivity.length}</p></div>
                </div>
              ) : null}
              {readiness ? (
                <div className="stack-list">
                  <div className="stack-item">
                    <strong>
                      {readiness.blockers.length > 0
                        ? "Table readiness blocked"
                        : readiness.warnings.length > 0
                          ? "Table needs data-quality review"
                          : "Table is healthy"}
                    </strong>
                    <p>
                      Recommended action: {readiness.recommendedAction.replace(/_/g, " ")} | Required fields:{" "}
                      {readiness.metrics.requiredFieldCount} | Invalid rows: {readiness.metrics.invalidRowCount}
                    </p>
                  </div>
                  {readiness.blockers.map((blocker) => (
                    <div className="stack-item" key={`blocker-${blocker}`}>
                      <strong>Blocker</strong>
                      <p>{blocker}</p>
                    </div>
                  ))}
                  {readiness.warnings.map((warning) => (
                    <div className="stack-item" key={`warning-${warning}`}>
                      <strong>Warning</strong>
                      <p>{warning}</p>
                    </div>
                  ))}
                </div>
              ) : null}

              {tableConfig ? (
                <div className="panel" style={{ marginTop: "1rem" }}>
                  <div className="eyebrow">Config</div>
                  <h3>Public form, generated API, and automation policy</h3>
                  <form
                    key={`${selectedTable.id}-${tableConfig.publicFormToken ?? "no-form"}-${tableConfig.generatedApiToken ?? "no-api"}`}
                    className="auth-form workspace-form"
                    action={(formData) => void handleSaveConfig(formData)}
                  >
                    <label className="field" style={{ alignItems: "center", gap: "0.5rem", flexDirection: "row" }}>
                      <input name="publicFormEnabled" type="checkbox" defaultChecked={tableConfig.config.publicForm.enabled} />
                      <span>Enable public form</span>
                    </label>
                    <label className="field">
                      <span>Form title</span>
                      <input
                        name="publicFormTitle"
                        defaultValue={tableConfig.config.publicForm.title ?? ""}
                        placeholder={selectedTable.name}
                      />
                    </label>
                    <label className="field">
                      <span>Form description</span>
                      <textarea
                        name="publicFormDescription"
                        rows={3}
                        defaultValue={tableConfig.config.publicForm.description ?? ""}
                        placeholder="Explain what submitters should provide."
                      />
                    </label>
                    <label className="field">
                      <span>Submit label</span>
                      <input name="submitLabel" defaultValue={tableConfig.config.publicForm.submitLabel} placeholder="Submit" />
                    </label>
                    <label className="field">
                      <span>Success message</span>
                      <input
                        name="successMessage"
                        defaultValue={tableConfig.config.publicForm.successMessage}
                        placeholder="Submission received."
                      />
                    </label>
                    <div className="stack-list">
                      <div className="stack-item">
                        <strong>Visible public form fields</strong>
                        <p>Choose the fields that public submitters can send.</p>
                      </div>
                      {selectedTable.fields.map((field) => (
                        <label
                          key={`visible-${field.id}`}
                          className="field"
                          style={{ alignItems: "center", gap: "0.5rem", flexDirection: "row" }}
                        >
                          <input
                            name="visibleFieldKeys"
                            type="checkbox"
                            value={field.key}
                            defaultChecked={tableConfig.config.publicForm.visibleFieldKeys.includes(field.key)}
                          />
                          <span>
                            {field.name} ({field.type})
                          </span>
                        </label>
                      ))}
                    </div>
                    <label className="field" style={{ alignItems: "center", gap: "0.5rem", flexDirection: "row" }}>
                      <input
                        name="generatedApiEnabled"
                        type="checkbox"
                        defaultChecked={tableConfig.config.generatedApi.enabled}
                      />
                      <span>Enable generated API</span>
                    </label>
                    <label className="field" style={{ alignItems: "center", gap: "0.5rem", flexDirection: "row" }}>
                      <input
                        name="generatedApiAllowRead"
                        type="checkbox"
                        defaultChecked={tableConfig.config.generatedApi.allowRead}
                      />
                      <span>Allow read access</span>
                    </label>
                    <label className="field" style={{ alignItems: "center", gap: "0.5rem", flexDirection: "row" }}>
                      <input
                        name="generatedApiAllowCreate"
                        type="checkbox"
                        defaultChecked={tableConfig.config.generatedApi.allowCreate}
                      />
                      <span>Allow create access</span>
                    </label>
                    <label className="field" style={{ alignItems: "center", gap: "0.5rem", flexDirection: "row" }}>
                      <input
                        name="automationEnabled"
                        type="checkbox"
                        defaultChecked={tableConfig.config.automation.enabled}
                      />
                      <span>Enable stale-row automation guidance</span>
                    </label>
                    <label className="field">
                      <span>Stale after days</span>
                      <input
                        name="staleAfterDays"
                        type="number"
                        min={1}
                        max={365}
                        defaultValue={tableConfig.config.automation.staleAfterDays}
                      />
                    </label>
                    <label className="field" style={{ alignItems: "center", gap: "0.5rem", flexDirection: "row" }}>
                      <input
                        name="requireCoverage"
                        type="checkbox"
                        defaultChecked={tableConfig.config.automation.requireRequiredFieldCoverage}
                      />
                      <span>Flag rows that miss required-field coverage</span>
                    </label>
                    {configMessage ? <p className="muted">{configMessage}</p> : null}
                    <button className="button button-primary" type="submit">
                      Save config
                    </button>
                  </form>

                  <div className="workspace-metrics" style={{ marginTop: "1rem" }}>
                    <div>
                      <strong>Form token</strong>
                      <p>{tableConfig.publicFormToken ? `${tableConfig.publicFormToken.slice(0, 12)}...` : "Not issued"}</p>
                    </div>
                    <div>
                      <strong>API token</strong>
                      <p>{tableConfig.generatedApiToken ? `${tableConfig.generatedApiToken.slice(0, 12)}...` : "Not issued"}</p>
                    </div>
                    <div>
                      <strong>Form path</strong>
                      <p>{tableConfig.publicFormUrl ?? "Unavailable"}</p>
                    </div>
                    <div>
                      <strong>Automation</strong>
                      <p>{automation?.totalSuggestions ?? 0} suggestions</p>
                    </div>
                  </div>
                  <div className="hero-actions">
                    <button className="button button-secondary" type="button" onClick={() => void handleRotateAccess("form")}>
                      Rotate form token
                    </button>
                    <button className="button button-secondary" type="button" onClick={() => void handleRotateAccess("api")}>
                      Rotate API token
                    </button>
                    <button className="button button-secondary" type="button" onClick={() => void handleRotateAccess("both")}>
                      Rotate both
                    </button>
                    <button className="button button-secondary" type="button" onClick={() => void handleRotateAccess("clear")}>
                      Clear access
                    </button>
                    {tableConfig.publicFormUrl ? (
                      <Link className="button button-secondary" href={tableConfig.publicFormUrl} target="_blank">
                        Open public form
                      </Link>
                    ) : null}
                  </div>
                  {accessMessage ? <p className="muted">{accessMessage}</p> : null}
                </div>
              ) : null}

              {automation ? (
                <div className="panel" style={{ marginTop: "1rem" }}>
                  <div className="eyebrow">Automation</div>
                  <h3>Suggested next actions</h3>
                  <div className="workspace-list">
                    {automation.suggestions.length ? (
                      automation.suggestions.map((suggestion) => (
                        <div className="workspace-list-item" key={`${suggestion.type}-${suggestion.action}`}>
                          <div>
                            <strong>{suggestion.title}</strong>
                            <p>{suggestion.detail}</p>
                          </div>
                          <span>{suggestion.priority}</span>
                        </div>
                      ))
                    ) : (
                      <p className="muted">No automation suggestions right now.</p>
                    )}
                  </div>
                </div>
              ) : null}

              {generatedApiManifest ? (
                <div className="panel" style={{ marginTop: "1rem" }}>
                  <div className="eyebrow">Generated API</div>
                  <h3>Read/create contract</h3>
                  <div className="workspace-metrics">
                    <div><strong>Enabled</strong><p>{generatedApiManifest.generatedApi.enabled ? "Yes" : "No"}</p></div>
                    <div><strong>Read</strong><p>{generatedApiManifest.generatedApi.allowRead ? "Allowed" : "Blocked"}</p></div>
                    <div><strong>Create</strong><p>{generatedApiManifest.generatedApi.allowCreate ? "Allowed" : "Blocked"}</p></div>
                    <div><strong>Schema fields</strong><p>{generatedApiManifest.schema.length}</p></div>
                  </div>
                  <div className="stack-list">
                    <div className="stack-item">
                      <strong>Read path</strong>
                      <p>{generatedApiManifest.generatedApi.readPath ?? "Unavailable"}</p>
                    </div>
                    <div className="stack-item">
                      <strong>Create path</strong>
                      <p>{generatedApiManifest.generatedApi.createPath ?? "Unavailable"}</p>
                    </div>
                  </div>
                  <div className="workspace-list" style={{ marginTop: "1rem" }}>
                    {generatedApiManifest.schema.map((field) => (
                      <div className="workspace-list-item" key={`schema-${field.key}`}>
                        <div>
                          <strong>{field.name}</strong>
                          <p>{field.key}</p>
                        </div>
                        <span>{field.type}{field.isRequired ? " | required" : ""}</span>
                      </div>
                    ))}
                  </div>
                </div>
              ) : null}

              <form
                className="auth-form workspace-form"
                action={(formData) => {
                  const nextFilters = {
                    q: String(formData.get("q") ?? "").trim(),
                    view: String(formData.get("view") ?? "all") as "all" | "recent" | "filtered",
                    filterField: String(formData.get("filterField") ?? "").trim(),
                    filterValue: String(formData.get("filterValue") ?? "").trim(),
                    sortField: String(formData.get("sortField") ?? "").trim() || "updatedAt",
                    sortDirection: String(formData.get("sortDirection") ?? "desc") as "asc" | "desc"
                  };

                  setFilters(nextFilters);
                  void loadTableDetail(selectedTable.id, nextFilters);
                }}
              >
                <label className="field">
                  <span>Search rows</span>
                  <input name="q" defaultValue={filters.q} placeholder="Search row content" />
                </label>
                <label className="field">
                  <span>View</span>
                  <select name="view" defaultValue={filters.view}>
                    <option value="all">All rows</option>
                    <option value="recent">Recent rows</option>
                    <option value="filtered">Filtered rows</option>
                  </select>
                </label>
                <label className="field">
                  <span>Filter field</span>
                  <select name="filterField" defaultValue={filters.filterField}>
                    <option value="">None</option>
                    {activeTable.filterableFields.map((field) => (
                      <option key={field.key} value={field.key}>
                        {field.name}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="field">
                  <span>Filter value</span>
                  <input name="filterValue" defaultValue={filters.filterValue} placeholder="Open" />
                </label>
                <label className="field">
                  <span>Sort field</span>
                  <select name="sortField" defaultValue={filters.sortField}>
                    <option value="updatedAt">Updated at</option>
                    <option value="createdAt">Created at</option>
                    {activeTable.fields.map((field) => (
                      <option key={field.key} value={field.key}>
                        {field.name}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="field">
                  <span>Sort direction</span>
                  <select name="sortDirection" defaultValue={filters.sortDirection}>
                    {sortDirections.map((option) => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </select>
                </label>
                <button className="button button-secondary" type="submit">
                  Apply view
                </button>
              </form>

              <div className="stack-list">
                <div className="stack-item">
                  <strong>Available views</strong>
                  <p>Quick presets derived from the current table shape.</p>
                </div>
              </div>
              <div className="hero-actions">
                {activeTable.views.map((view) => (
                  <button key={view.id} className="button button-secondary" type="button" onClick={() => void applyView(view)}>
                    {view.name}
                  </button>
                ))}
                <button className="button button-secondary" type="button" onClick={() => void exportTable("json")}>
                  Export JSON
                </button>
                <button className="button button-secondary" type="button" onClick={() => void exportTable("csv")}>
                  Export CSV
                </button>
                <button className="button button-secondary" type="button" onClick={() => void duplicateTable()}>
                  Duplicate table
                </button>
                <button className="button button-secondary" type="button" onClick={() => void deleteTable()}>
                  Delete table
                </button>
              </div>
              {viewMessage ? <p className="muted">{viewMessage}</p> : null}

              <div className="workspace-list">
                {activeTable.rows.length ? (
                  activeTable.rows.map((row) => (
                    <div
                      className={`workspace-list-item workspace-list-button${activeRow?.id === row.id ? " is-active" : ""}`}
                      key={row.id}
                      onClick={() => setActiveRowId(row.id)}
                      onKeyDown={(event) => {
                        if (event.key === "Enter" || event.key === " ") {
                          event.preventDefault();
                          setActiveRowId(row.id);
                        }
                      }}
                      role="button"
                      tabIndex={0}
                    >
                      <div>
                        <strong>
                          {Object.entries(row.data)
                            .map(([key, value]) => `${key}: ${String(value)}`)
                            .join(" | ")}
                        </strong>
                        <p>{new Date(row.updatedAt).toLocaleString()}</p>
                        <p>{row.dataText ?? "No search index text available."}</p>
                      </div>
                      <div className="build-inline-actions">
                        <button className="button button-secondary" type="button" onClick={() => void handleUpdateRow(row)}>
                          Update row
                        </button>
                        <button className="button button-secondary" type="button" onClick={() => void handleDuplicateRow(row.id)}>
                          Duplicate
                        </button>
                        <button className="button button-secondary" type="button" onClick={() => void handleDeleteRow(row.id)}>
                          Delete
                        </button>
                      </div>
                    </div>
                  ))
                ) : (
                  <p className="muted">No rows yet for this table.</p>
                )}
              </div>

              {activeRow ? (
                <div className="panel" style={{ marginTop: "1rem" }}>
                  <div className="eyebrow">Row detail</div>
                  <h3>Edit selected row</h3>
                  <form key={activeRow.id} className="auth-form workspace-form" action={(formData) => void handleSaveActiveRow(formData)}>
                    {selectedTable.fields.map((field) => (
                      <label className="field" key={`${activeRow.id}-${field.id}`}>
                        <span>{field.name}</span>
                        <input
                          name={field.key}
                          defaultValue={String(activeRow.data[field.key] ?? "")}
                          placeholder={`${field.name} (${field.type})`}
                          required={field.isRequired}
                        />
                      </label>
                    ))}
                    <div className="hero-actions">
                      <button className="button button-primary" type="submit">
                        Save row
                      </button>
                      <button className="button button-secondary" type="button" onClick={() => void handleDeleteRow(activeRow.id)}>
                        Delete row
                      </button>
                    </div>
                  </form>
                </div>
              ) : null}

              <div className="panel" style={{ marginTop: "1rem" }}>
                <div className="eyebrow">Filterable fields</div>
                <h3>Field summaries</h3>
                <div className="workspace-list">
                  {activeTable.filterableFields.length ? (
                    activeTable.filterableFields.map((field) => (
                      <div className="workspace-list-item" key={field.key}>
                        <div>
                          <strong>
                            {field.name} ({field.type})
                          </strong>
                          <p>{field.values.join(", ")}</p>
                        </div>
                        <span>{field.valueCount} values</span>
                      </div>
                    ))
                  ) : (
                    <p className="muted">No field summaries yet.</p>
                  )}
                </div>
              </div>
              {report ? (
                <div className="panel" style={{ marginTop: "1rem" }}>
                  <div className="eyebrow">Table report</div>
                  <h3>Field coverage and recent changes</h3>
                  <div className="workspace-list">
                    {report.fieldUsage.map((field) => (
                      <div className="workspace-list-item" key={field.key}>
                        <div>
                          <strong>{field.name}</strong>
                          <p>{field.type}</p>
                        </div>
                        <span>{field.filled} filled / {field.empty} empty</span>
                      </div>
                    ))}
                  </div>
                  <div className="workspace-list" style={{ marginTop: "1rem" }}>
                    {report.recentActivity.length ? report.recentActivity.map((item) => (
                      <div className="workspace-list-item" key={item.id}>
                        <div>
                          <strong>{new Date(item.updatedAt).toLocaleString()}</strong>
                          <p>{item.preview}</p>
                        </div>
                        <span>{item.id.slice(0, 8)}</span>
                      </div>
                    )) : <p className="muted">No recent row activity.</p>}
                  </div>
                </div>
              ) : null}

              <form
                className="auth-form workspace-form"
                action={(formData) => void importRows(formData)}
                style={{ marginTop: "1rem" }}
              >
                <label className="field">
                  <span>CSV import</span>
                  <textarea
                    name="csv"
                    rows={6}
                    placeholder={`name,status,owner\nAlpha,Open,Alex\nBeta,Closed,Sam`}
                    required
                  />
                </label>
                <p className="muted">
                  Match headers to field keys or field names. Paste a header row plus data rows to bulk create records.
                </p>
                {importMessage ? <p className="muted">{importMessage}</p> : null}
                <button className="button button-primary" type="submit">
                  Import rows
                </button>
              </form>

              <form className="auth-form workspace-form" action={(formData) => void handleCreateRow(formData)}>
                {activeTable.fields.map((field) => (
                  <label className="field" key={field.id}>
                    <span>{field.name}</span>
                    <input name={field.key} placeholder={`${field.name} (${field.type})`} required={field.isRequired} />
                  </label>
                ))}
                {rowMessage ? <p className="muted">{rowMessage}</p> : null}
                <button className="button button-primary" type="submit">
                  Create row
                </button>
              </form>
            </>
          ) : null}
          {updateMessage ? <p className="muted">{updateMessage}</p> : null}
          {error ? <p className="form-error">{error}</p> : null}
        </article>

        <article className="panel auth-card workspace-wide">
          <div className="eyebrow">Tables ops</div>
          <h2>Schema and row-quality issues that need follow-up</h2>
          <div className="workspace-list">
            {opsQueue?.items.length ? (
              opsQueue.items.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  className={`workspace-list-item workspace-list-button${selectedTable?.id === item.id ? " is-active" : ""}`}
                  onClick={() => {
                    setActiveTableId(item.id);
                    void loadTableDetail(item.id, filters);
                  }}
                >
                  <div>
                    <strong>{item.name}</strong>
                    <p>{item.priority.toUpperCase()} | {item.slug}</p>
                    <p>{item.reasons[0]}</p>
                  </div>
                  <span>{item.recommendedAction.replace(/_/g, " ")}</span>
                </button>
              ))
            ) : (
              <p className="muted">Tables queue is healthy right now.</p>
            )}
          </div>
        </article>
      </section>
    </SiteFrame>
  );
}
