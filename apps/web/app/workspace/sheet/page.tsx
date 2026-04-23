"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { SiteFrame } from "../../../components/site-frame";
import { authorizedRequest } from "../../../lib/auth/api";
import { getAuthToken } from "../../../lib/auth/storage";

type CellValue = string | number | boolean | null;

type Workbook = {
  id: string;
  name: string;
  description: string | null;
  columns: string[];
  rows: Array<Record<string, CellValue>>;
  updatedAt?: string;
};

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

type SheetOpsQueue = {
  items: Array<{
    id: string;
    name: string;
    priority: "critical" | "high" | "medium";
    reasons: string[];
    recommendedAction: string;
    updatedAt: string;
    blockerCount: number;
    warningCount: number;
  }>;
  counts: {
    critical: number;
    high: number;
    medium: number;
  };
};

function normalizeWorkbook(raw: Workbook): Workbook {
  return {
    ...raw,
    columns: Array.isArray(raw.columns) ? raw.columns : [],
    rows: Array.isArray(raw.rows) ? raw.rows : []
  };
}

function parseScalar(value: string): CellValue {
  const trimmed = value.trim();
  if (!trimmed) return "";
  if (trimmed.toLowerCase() === "true") return true;
  if (trimmed.toLowerCase() === "false") return false;
  const numeric = Number(trimmed);
  return Number.isFinite(numeric) && trimmed === String(numeric) ? numeric : value;
}

function getColumnNumbers(rows: Array<Record<string, CellValue>>, column: string) {
  return rows
    .map((row) => row[column])
    .map((value) => (typeof value === "number" ? value : Number(value)))
    .filter((value) => Number.isFinite(value));
}

function evaluateFormula(
  raw: string,
  row: Record<string, CellValue>,
  rows: Array<Record<string, CellValue>>
) {
  const formula = raw.trim();
  if (!formula.startsWith("=")) return raw;

  const sumMatch = formula.match(/^=\s*SUM\((.+)\)\s*$/i);
  if (sumMatch) {
    const values = getColumnNumbers(rows, sumMatch[1].trim());
    return values.reduce((sum, value) => sum + value, 0);
  }

  const avgMatch = formula.match(/^=\s*AVG\((.+)\)\s*$/i);
  if (avgMatch) {
    const values = getColumnNumbers(rows, avgMatch[1].trim());
    return values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : 0;
  }

  const mathExpr = formula.slice(1).replace(/[A-Za-z_][A-Za-z0-9_ ]*/g, (token) => {
    const value = row[token.trim()];
    return typeof value === "number" ? String(value) : Number(value || 0).toString();
  });

  if (/^[0-9+\-*/().\s]+$/.test(mathExpr)) {
    try {
      const result = Function(`"use strict"; return (${mathExpr});`)();
      return typeof result === "number" && Number.isFinite(result) ? result : raw;
    } catch {
      return raw;
    }
  }

  return raw;
}

function renderCellValue(
  value: CellValue,
  row: Record<string, CellValue>,
  rows: Array<Record<string, CellValue>>
) {
  if (typeof value === "string" && value.trim().startsWith("=")) {
    return evaluateFormula(value, row, rows);
  }

  return value ?? "";
}

export default function WorkspaceSheetPage() {
  const [workbooks, setWorkbooks] = useState<Workbook[]>([]);
  const [activeWorkbookId, setActiveWorkbookId] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isCreating, setIsCreating] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [newColumnName, setNewColumnName] = useState("");
  const [importText, setImportText] = useState("");
  const [readiness, setReadiness] = useState<WorkbookReadiness | null>(null);
  const [opsQueue, setOpsQueue] = useState<SheetOpsQueue | null>(null);

  const activeWorkbook = useMemo(
    () => workbooks.find((workbook) => workbook.id === activeWorkbookId) ?? workbooks[0] ?? null,
    [activeWorkbookId, workbooks]
  );

  async function load() {
    const token = getAuthToken();
    if (!token) return;
    try {
      setError(null);
      const [response, opsQueueResponse] = await Promise.all([
        authorizedRequest<Workbook[]>("/api/v1/sheet/workbooks", token),
        authorizedRequest<SheetOpsQueue>("/api/v1/sheet/ops-queue", token)
      ]);
      const normalized = response.map(normalizeWorkbook);
      setWorkbooks(normalized);
      setOpsQueue(opsQueueResponse);
      if (!activeWorkbookId && normalized[0]?.id) {
        setActiveWorkbookId(normalized[0].id);
      }
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Unable to load workbooks.");
    }
  }

  useEffect(() => {
    void load();
  }, []);

  useEffect(() => {
    async function loadReadiness(workbookId: string) {
      const token = getAuthToken();
      if (!token) return;
      try {
        const response = await authorizedRequest<WorkbookReadiness>(`/api/v1/sheet/workbooks/${workbookId}/readiness`, token);
        setReadiness(response);
      } catch (requestError) {
        setError(requestError instanceof Error ? requestError.message : "Unable to load workbook readiness.");
      }
    }

    if (activeWorkbook?.id) {
      void loadReadiness(activeWorkbook.id);
    } else {
      setReadiness(null);
    }
  }, [activeWorkbook?.id]);

  async function persistWorkbook(workbook: Workbook, nextMessage: string) {
    const token = getAuthToken();
    if (!token) return;

    setIsSaving(true);
    setError(null);
    setSaveMessage("Saving workbook...");
    try {
      await authorizedRequest(`/api/v1/sheet/workbooks/${workbook.id}`, token, {
        method: "PUT",
        body: JSON.stringify({
          name: workbook.name,
          description: workbook.description,
          columns: workbook.columns,
          rows: workbook.rows
        })
      });
      setSaveMessage(nextMessage);
      await load();
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Unable to save workbook.");
    } finally {
      setIsSaving(false);
    }
  }

  async function handleCreate(formData: FormData) {
    const token = getAuthToken();
    if (!token) return;
    setIsCreating(true);
    setError(null);
    setMessage("Creating workbook...");
    try {
      await authorizedRequest("/api/v1/sheet/workbooks", token, {
        method: "POST",
        body: JSON.stringify({
          name: String(formData.get("name") ?? "").trim(),
          description: String(formData.get("description") ?? "").trim() || undefined,
          columns: String(formData.get("columns") ?? "")
            .split(",")
            .map((item) => item.trim())
            .filter(Boolean),
          rows: []
        })
      });
      setMessage("Workbook created.");
      await load();
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Unable to create workbook.");
    } finally {
      setIsCreating(false);
    }
  }

  function updateLocalWorkbook(nextWorkbook: Workbook) {
    setWorkbooks((current) =>
      current.map((workbook) => (workbook.id === nextWorkbook.id ? nextWorkbook : workbook))
    );
  }

  function handleCellChange(column: string, rowIndex: number, value: string) {
    if (!activeWorkbook) return;

    const nextWorkbook: Workbook = {
      ...activeWorkbook,
      rows: activeWorkbook.rows.map((row, index) =>
        index === rowIndex ? { ...row, [column]: parseScalar(value) } : row
      )
    };

    updateLocalWorkbook(nextWorkbook);
  }

  function addRow() {
    if (!activeWorkbook) return;
    const blankRow = Object.fromEntries(activeWorkbook.columns.map((column) => [column, ""])) as Record<string, CellValue>;
    updateLocalWorkbook({ ...activeWorkbook, rows: [...activeWorkbook.rows, blankRow] });
  }

  function removeRow(rowIndex: number) {
    if (!activeWorkbook) return;
    updateLocalWorkbook({
      ...activeWorkbook,
      rows: activeWorkbook.rows.filter((_, index) => index !== rowIndex)
    });
  }

  function addColumn() {
    if (!activeWorkbook || !newColumnName.trim()) return;
    const column = newColumnName.trim();
    if (activeWorkbook.columns.includes(column)) {
      setSaveMessage("Column already exists.");
      return;
    }

    const nextWorkbook: Workbook = {
      ...activeWorkbook,
      columns: [...activeWorkbook.columns, column],
      rows: activeWorkbook.rows.map((row) => ({ ...row, [column]: "" }))
    };

    updateLocalWorkbook(nextWorkbook);
    setNewColumnName("");
  }

  function parseCsv(text: string) {
    const lines = text
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean);

    if (!lines.length) {
      return { columns: [] as string[], rows: [] as Array<Record<string, CellValue>> };
    }

    const columns = lines[0].split(",").map((item) => item.trim()).filter(Boolean);
    const rows = lines.slice(1).map((line) => {
      const values = line.split(",");
      return Object.fromEntries(
        columns.map((column, index) => [column, parseScalar(values[index] ?? "")])
      ) as Record<string, CellValue>;
    });

    return { columns, rows };
  }

  function applyCsvImport() {
    if (!activeWorkbook || !importText.trim()) return;
    const parsed = parseCsv(importText);
    if (!parsed.columns.length) {
      setSaveMessage("Import data needs at least one header row.");
      return;
    }
    updateLocalWorkbook({
      ...activeWorkbook,
      columns: parsed.columns,
      rows: parsed.rows
    });
    setSaveMessage("Imported CSV into workbook locally. Save to persist.");
  }

  async function handleExport(format: "csv" | "json") {
    const token = getAuthToken();
    if (!token || !activeWorkbook) return;

    setSaveMessage(`Exporting ${format.toUpperCase()}...`);
    try {
      const response = await fetch(
        `/api/v1/sheet/workbooks/${activeWorkbook.id}/export?format=${format}`,
        {
          headers: { Authorization: `Bearer ${token}` }
        }
      );
      if (!response.ok) {
        const payload = await response.json().catch(() => ({}));
        throw new Error(payload.message ?? `Unable to export ${format}.`);
      }
      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = `${activeWorkbook.name}.${format}`;
      anchor.click();
      window.URL.revokeObjectURL(url);
      setSaveMessage(`${format.toUpperCase()} export downloaded.`);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Unable to export workbook.");
    }
  }

  const workbookTotals = useMemo(() => {
    if (!activeWorkbook) return [];
    return activeWorkbook.columns.map((column) => {
      const values = getColumnNumbers(activeWorkbook.rows, column);
      return {
        column,
        sum: values.reduce((total, value) => total + value, 0),
        avg: values.length ? values.reduce((total, value) => total + value, 0) / values.length : 0
      };
    });
  }, [activeWorkbook]);
  const chartMetrics = useMemo(() => {
    const numericColumns = workbookTotals.filter((metric) => metric.sum !== 0 || metric.avg !== 0);
    const maxValue = Math.max(...numericColumns.map((metric) => Math.abs(metric.sum)), 1);
    return numericColumns.map((metric) => ({
      ...metric,
      width: `${Math.max(8, Math.round((Math.abs(metric.sum) / maxValue) * 100))}%`
    }));
  }, [workbookTotals]);

  return (
    <SiteFrame>
      <section className="page-hero compact-hero">
        <div className="page-copy">
          <div className="eyebrow">StepUp Sheet</div>
          <h1>Editable workbooks with inline formulas for live planning.</h1>
          <p>
            StepUp Sheet now supports editable rows, columns, and formula cells like <code>=SUM(Revenue)</code>,
            <code>=AVG(Target)</code>, or row math like <code>=Revenue-Target</code>.
          </p>
          <div className="hero-actions">
            <Link className="button button-primary" href="/workspace/tables">Open Tables</Link>
            <Link className="button button-secondary" href="/workspace">Workspace</Link>
          </div>
        </div>
      </section>

      <section className="section workspace-grid">
        <article className="panel auth-card">
          <div className="eyebrow">New workbook</div>
          <h2>Create sheet</h2>
          <form className="auth-form workspace-form" action={(fd) => void handleCreate(fd)}>
            <label className="field"><span>Name</span><input name="name" placeholder="Revenue Tracker" required /></label>
            <label className="field"><span>Description</span><textarea name="description" rows={3} placeholder="Quarterly planning sheet." /></label>
            <label className="field"><span>Columns</span><input name="columns" placeholder="Month, Revenue, Target, Variance" required /></label>
            {message ? <p className="muted">{message}</p> : null}
            {error ? <p className="muted">{error}</p> : null}
            <button className="button button-primary" type="submit" disabled={isCreating}>{isCreating ? "Creating..." : "Create workbook"}</button>
          </form>
        </article>

        <article className="panel auth-card">
          <div className="eyebrow">Library</div>
          <h2>Workbooks</h2>
          <div className="workspace-metrics">
            <div><strong>Critical ops</strong><p>{opsQueue?.counts.critical ?? 0}</p></div>
            <div><strong>High ops</strong><p>{opsQueue?.counts.high ?? 0}</p></div>
            <div><strong>Medium ops</strong><p>{opsQueue?.counts.medium ?? 0}</p></div>
          </div>
          <div className="workspace-list">
            {workbooks.length ? (
              workbooks.map((workbook) => (
                <button
                  key={workbook.id}
                  type="button"
                  className={`workspace-list-item workspace-list-button${activeWorkbook?.id === workbook.id ? " is-active" : ""}`}
                  onClick={() => setActiveWorkbookId(workbook.id)}
                >
                  <div>
                    <strong>{workbook.name}</strong>
                    <p>{workbook.description ?? "No description"} | {workbook.columns.length} columns</p>
                  </div>
                  <span>{workbook.rows.length} rows</span>
                </button>
              ))
            ) : (
              <p className="muted">No workbooks yet.</p>
            )}
          </div>
        </article>

        <article className="panel auth-card workspace-wide">
          <div className="invoice-section-head">
            <div>
              <div className="eyebrow">Grid editor</div>
              <h2>{activeWorkbook?.name ?? "Choose a workbook"}</h2>
            </div>
            {activeWorkbook ? (
              <div className="hero-actions">
                <button className="button button-secondary" type="button" onClick={addRow}>Add row</button>
                <button className="button button-primary" type="button" disabled={isSaving} onClick={() => void persistWorkbook(activeWorkbook, "Workbook saved.")}>{isSaving ? "Saving..." : "Save workbook"}</button>
              </div>
            ) : null}
          </div>

          {activeWorkbook ? (
            <>
              <div className="workspace-metrics">
                <div><strong>Columns</strong><p>{activeWorkbook.columns.length}</p></div>
                <div><strong>Rows</strong><p>{activeWorkbook.rows.length}</p></div>
                <div><strong>Formula cells</strong><p>{readiness?.workbook.formulaCellCount ?? 0}</p></div>
                <div><strong>Invalid rows</strong><p>{readiness?.workbook.invalidRowCount ?? 0}</p></div>
                <div><strong>Formula help</strong><p>=SUM(Column), =AVG(Column), =Revenue-Target</p></div>
              </div>

              <div className="panel" style={{ marginBottom: "12px" }}>
                <div className="eyebrow">Readiness</div>
                <h3>{readiness?.isReady ? "Workbook ready" : "Workbook needs attention"}</h3>
                <p>
                  Recommended action: <strong>{readiness?.recommendedAction ?? "monitor"}</strong>
                </p>
                <div className="workspace-metrics">
                  <div><strong>Numeric columns</strong><p>{readiness?.workbook.numericColumnCount ?? 0}</p></div>
                  <div><strong>Days stale</strong><p>{readiness?.workbook.daysSinceUpdate ?? 0}</p></div>
                </div>
                {readiness?.blockers.length ? (
                  <div className="stack-list">
                    {readiness.blockers.map((item) => (
                      <div className="stack-item" key={item}>
                        <strong>Blocker</strong>
                        <p>{item}</p>
                      </div>
                    ))}
                  </div>
                ) : null}
                {readiness?.warnings.length ? (
                  <div className="stack-list">
                    {readiness.warnings.map((item) => (
                      <div className="stack-item" key={item}>
                        <strong>Warning</strong>
                        <p>{item}</p>
                      </div>
                    ))}
                  </div>
                ) : null}
              </div>

              <form className="auth-form workspace-form" onSubmit={(event) => {
                event.preventDefault();
                void persistWorkbook(activeWorkbook, "Workbook saved.");
              }}>
                <label className="field">
                  <span>Name</span>
                  <input
                    value={activeWorkbook.name}
                    onChange={(event) =>
                      updateLocalWorkbook({ ...activeWorkbook, name: event.target.value })
                    }
                  />
                </label>
                <label className="field">
                  <span>Description</span>
                  <textarea
                    rows={3}
                    value={activeWorkbook.description ?? ""}
                    onChange={(event) =>
                      updateLocalWorkbook({
                        ...activeWorkbook,
                        description: event.target.value
                      })
                    }
                  />
                </label>
              </form>

              <div className="hero-actions" style={{ marginBottom: "12px" }}>
                <input
                  value={newColumnName}
                  onChange={(event) => setNewColumnName(event.target.value)}
                  placeholder="New column name"
                />
                <button className="button button-secondary" type="button" onClick={addColumn}>Add column</button>
                <button className="button button-secondary" type="button" onClick={() => void handleExport("csv")}>Export CSV</button>
                <button className="button button-secondary" type="button" onClick={() => void handleExport("json")}>Export JSON</button>
              </div>

              <div className="panel" style={{ marginBottom: "12px" }}>
                <div className="eyebrow">Import</div>
                <h3>Paste CSV</h3>
                <textarea
                  rows={6}
                  value={importText}
                  onChange={(event) => setImportText(event.target.value)}
                  placeholder={"Month,Revenue,Target\nJan,120000,100000\nFeb,90000,100000"}
                />
                <div className="hero-actions" style={{ marginTop: "12px" }}>
                  <button className="button button-secondary" type="button" onClick={applyCsvImport}>
                    Apply import
                  </button>
                </div>
              </div>

              <div className="table-shell">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>#</th>
                      {activeWorkbook.columns.map((column) => (
                        <th key={column}>{column}</th>
                      ))}
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {activeWorkbook.rows.length ? (
                      activeWorkbook.rows.map((row, rowIndex) => (
                        <tr key={`${activeWorkbook.id}-${rowIndex}`}>
                          <td>{rowIndex + 1}</td>
                          {activeWorkbook.columns.map((column) => {
                            const rawValue = row[column];
                            const displayValue = renderCellValue(rawValue, row, activeWorkbook.rows);
                            return (
                              <td key={`${rowIndex}-${column}`}>
                                <input
                                  value={rawValue === null ? "" : String(rawValue ?? "")}
                                  onChange={(event) => handleCellChange(column, rowIndex, event.target.value)}
                                  placeholder={typeof rawValue === "string" && rawValue.startsWith("=") ? String(displayValue) : ""}
                                />
                                {typeof rawValue === "string" && rawValue.startsWith("=") ? (
                                  <p className="muted">Result: {String(displayValue)}</p>
                                ) : null}
                              </td>
                            );
                          })}
                          <td>
                            <button className="button button-secondary" type="button" onClick={() => removeRow(rowIndex)}>
                              Remove
                            </button>
                          </td>
                        </tr>
                      ))
                    ) : (
                      <tr>
                        <td colSpan={activeWorkbook.columns.length + 2}>No rows yet. Add your first row to begin editing.</td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>

              <div className="workspace-list" style={{ marginTop: "18px" }}>
                {workbookTotals.map((metric) => (
                  <div className="workspace-list-item" key={metric.column}>
                    <div>
                      <strong>{metric.column}</strong>
                      <p>SUM {metric.sum.toFixed(2)} | AVG {metric.avg.toFixed(2)}</p>
                    </div>
                  </div>
                ))}
              </div>

              {chartMetrics.length ? (
                <div className="workspace-list" style={{ marginTop: "18px" }}>
                  {chartMetrics.map((metric) => (
                    <div className="workspace-list-item" key={`chart-${metric.column}`}>
                      <div style={{ width: "100%" }}>
                        <strong>{metric.column}</strong>
                        <div className="metric-bar-track">
                          <div className="metric-bar-fill" style={{ width: metric.width }} />
                        </div>
                        <p className="muted">Total {metric.sum.toFixed(2)} | Avg {metric.avg.toFixed(2)}</p>
                      </div>
                    </div>
                  ))}
                </div>
              ) : null}

              <div className="panel" style={{ marginTop: "18px" }}>
                <div className="eyebrow">Ops queue</div>
                <h3>Workbooks needing attention</h3>
                <div className="workspace-list">
                  {opsQueue?.items.length ? (
                    opsQueue.items.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        className={`workspace-list-item workspace-list-button${activeWorkbook.id === item.id ? " is-active" : ""}`}
                        onClick={() => setActiveWorkbookId(item.id)}
                      >
                        <div>
                          <strong>{item.name}</strong>
                          <p>{item.reasons.join(" | ")}</p>
                          <p>{item.blockerCount} blockers | {item.warningCount} warnings | {item.recommendedAction}</p>
                        </div>
                        <span>{item.priority}</span>
                      </button>
                    ))
                  ) : (
                    <p className="muted">No workbook ops items right now.</p>
                  )}
                </div>
              </div>

              {saveMessage ? <p className="muted">{saveMessage}</p> : null}
              {error ? <p className="muted">{error}</p> : null}
            </>
          ) : (
            <p className="muted">Choose a workbook to edit rows, columns, and formula cells.</p>
          )}
        </article>
      </section>
    </SiteFrame>
  );
}
