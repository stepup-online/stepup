"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import { SiteFrame } from "../../../components/site-frame";
import { authorizedRequest } from "../../../lib/auth/api";
import { getAuthToken } from "../../../lib/auth/storage";

type PayrollItem = {
  id: string;
  employeeName: string;
  basicPay: number;
  hra: number;
  specialPay: number;
  deductions: number;
  netPay: number;
  status: string;
  payslipData?: {
    earnings: {
      basicPay: number;
      hra: number;
      specialPay: number;
      grossPay: number;
    };
    deductions: {
      pfEmployee: number;
      esiEmployee: number;
      professionalTax: number;
      tds: number;
      manualDeductions: number;
      totalDeductions: number;
    };
    employerContributions: {
      pfEmployer: number;
      esiEmployer: number;
    };
  } | null;
};

type PayrollRun = {
  id: string;
  period: string;
  status: string;
  disbursementStatus?: string;
  disbursementMethod?: string | null;
  disbursementReference?: string | null;
  disbursementNotes?: string | null;
  paidAt?: string | null;
  employeeCount: number;
  grossTotal: number;
  deductionTotal: number;
  netTotal: number;
  items: PayrollItem[];
};

type PayrollSummary = {
  totalRuns: number;
  processedRuns: number;
  draftRuns: number;
  paidRuns: number;
  totalNetPay: number;
  totalGrossPay: number;
  totalDeductions: number;
  latestPeriod: string | null;
};

type PayrollRunReadiness = {
  runId: string;
  blockers: string[];
  warnings: string[];
  recommendedActions: string[];
  canProcess: boolean;
  canMarkPaid: boolean;
};

type PayrollOpsItem = {
  id: string;
  period: string;
  status: string;
  priority: "CRITICAL" | "HIGH" | "MEDIUM";
  reasons: string[];
  employeeCount: number;
  netTotal: number;
};

type PayrollOpsQueue = {
  items: PayrollOpsItem[];
  total: number;
  critical: number;
  high: number;
  medium: number;
};

type PayrollAccountingSummary = {
  runId: string;
  period: string;
  status: string;
  references: string[];
  journalCount: number;
  totalDebit: number;
  totalCredit: number;
  journals: Array<{
    reference: string;
    description: string;
    entryDate: string;
    debit: number;
    credit: number;
    lines: Array<{
      accountId: string;
      code: string;
      name: string;
      category: string;
      debit: number;
      credit: number;
      balance: number;
    }>;
  }>;
};

type PayrollStatutorySummary = {
  runId: string;
  period: string;
  status: string;
  employeeCount: number;
  grossPay: number;
  netPay: number;
  totalDeductions: number;
  employeeLiabilities: {
    pf: number;
    esi: number;
    professionalTax: number;
    tds: number;
    other: number;
  };
  employerContributions: {
    pf: number;
    esi: number;
  };
  employeeCoverage: {
    pf: number;
    esi: number;
    professionalTax: number;
    tds: number;
  };
  totalStatutoryLiability: number;
  totalEmployerContribution: number;
  remittanceStage: string;
  disbursementStatus: string;
  disbursementMethod: string | null;
  disbursementReference: string | null;
  paidAt: string | null;
  recommendedActions: string[];
};

type DraftPayrollItem = {
  id: string;
  employeeName: string;
  employeeEmail: string;
  basicPay: number;
  hra: number;
  specialPay: number;
  deductions: number;
};

export default function WorkspacePayrollPage() {
  const [runs, setRuns] = useState<PayrollRun[]>([]);
  const [summary, setSummary] = useState<PayrollSummary | null>(null);
  const [opsQueue, setOpsQueue] = useState<PayrollOpsQueue | null>(null);
  const [readiness, setReadiness] = useState<PayrollRunReadiness | null>(null);
  const [accountingSummary, setAccountingSummary] = useState<PayrollAccountingSummary | null>(null);
  const [statutorySummary, setStatutorySummary] = useState<PayrollStatutorySummary | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeRunId, setActiveRunId] = useState("");
  const [draftPeriod, setDraftPeriod] = useState(() => new Date().toISOString().slice(0, 7));
  const [draftItems, setDraftItems] = useState<DraftPayrollItem[]>([
    {
      id: "employee-1",
      employeeName: "",
      employeeEmail: "",
      basicPay: 0,
      hra: 0,
      specialPay: 0,
      deductions: 0
    }
  ]);
  const [disbursementMethod, setDisbursementMethod] = useState("BANK_TRANSFER");
  const [disbursementReference, setDisbursementReference] = useState("");
  const [disbursementNotes, setDisbursementNotes] = useState("");
  const [disbursementPaidAt, setDisbursementPaidAt] = useState(() => new Date().toISOString().slice(0, 16));

  const activeRun = runs.find((run) => run.id === activeRunId) ?? runs[0] ?? null;
  const draftGross = draftItems.reduce((sum, item) => sum + item.basicPay + item.hra + item.specialPay, 0);
  const draftDeductions = draftItems.reduce((sum, item) => sum + item.deductions, 0);
  const draftNet = draftGross - draftDeductions;

  function updateDraftItem(id: string, patch: Partial<DraftPayrollItem>) {
    setDraftItems((current) => current.map((item) => (item.id === id ? { ...item, ...patch } : item)));
  }

  async function loadPayroll() {
    const token = getAuthToken();
    if (!token) return;
    setLoading(true);
    const [runResult, summaryResult, opsResult] = await Promise.all([
      authorizedRequest<PayrollRun[]>("/api/v1/payroll/runs", token),
      authorizedRequest<PayrollSummary>("/api/v1/payroll/summary", token),
      authorizedRequest<PayrollOpsQueue>("/api/v1/payroll/ops-queue", token)
    ]);
    setRuns(runResult);
    setSummary(summaryResult);
    setOpsQueue(opsResult);
    if (!activeRunId && runResult[0]?.id) {
      setActiveRunId(runResult[0].id);
    }
    setLoading(false);
  }

  useEffect(() => {
    void loadPayroll();
  }, []);

  useEffect(() => {
    const token = getAuthToken();
    if (!token || !activeRunId) {
      setReadiness(null);
      setAccountingSummary(null);
      setStatutorySummary(null);
      return;
    }

    void Promise.all([
      authorizedRequest<PayrollRunReadiness>(`/api/v1/payroll/runs/${activeRunId}/readiness`, token).catch(() => null),
      authorizedRequest<PayrollAccountingSummary>(`/api/v1/payroll/runs/${activeRunId}/accounting-summary`, token).catch(() => null),
      authorizedRequest<PayrollStatutorySummary>(`/api/v1/payroll/runs/${activeRunId}/statutory-summary`, token).catch(() => null)
    ]).then(([readinessResult, accountingResult, statutoryResult]) => {
      setReadiness(readinessResult);
      setAccountingSummary(accountingResult);
      setStatutorySummary(statutoryResult);
    });
  }, [activeRunId, runs]);

  useEffect(() => {
    if (!activeRun) return;
    setDisbursementMethod(activeRun.disbursementMethod ?? "BANK_TRANSFER");
    setDisbursementReference(activeRun.disbursementReference ?? "");
    setDisbursementNotes(activeRun.disbursementNotes ?? "");
    setDisbursementPaidAt(
      activeRun.paidAt ? new Date(activeRun.paidAt).toISOString().slice(0, 16) : new Date().toISOString().slice(0, 16)
    );
  }, [activeRun?.id]);

  function addDraftEmployee() {
    setDraftItems((current) => [
      ...current,
      {
        id: `employee-${Date.now()}-${current.length + 1}`,
        employeeName: "",
        employeeEmail: "",
        basicPay: 0,
        hra: 0,
        specialPay: 0,
        deductions: 0
      }
    ]);
  }

  function removeDraftEmployee(id: string) {
    setDraftItems((current) => (current.length > 1 ? current.filter((item) => item.id !== id) : current));
  }

  async function handleCreatePayrollRun(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const token = getAuthToken();
    if (!token) return;

    const formData = new FormData(event.currentTarget);
    const cleanedItems = draftItems
      .map((item) => ({
        employeeName: item.employeeName.trim(),
        employeeEmail: item.employeeEmail.trim() || undefined,
        basicPay: Number(item.basicPay),
        hra: Number(item.hra),
        specialPay: Number(item.specialPay),
        deductions: Number(item.deductions)
      }))
      .filter((item) => item.employeeName.length > 0);

    if (!cleanedItems.length) {
      setMessage("Add at least one employee to the payroll run.");
      return;
    }

    setMessage("Creating payroll run...");

    try {
      await authorizedRequest("/api/v1/payroll/runs", token, {
        method: "POST",
        body: JSON.stringify({
          period: String(formData.get("period") ?? draftPeriod).trim(),
          items: cleanedItems
        })
      });
      setMessage("Payroll run created.");
      setDraftItems([
        {
          id: "employee-1",
          employeeName: "",
          employeeEmail: "",
          basicPay: 0,
          hra: 0,
          specialPay: 0,
          deductions: 0
        }
      ]);
      await loadPayroll();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Unable to create payroll run.");
    }
  }

  async function handleStatusUpdate(status: string) {
    const token = getAuthToken();
    if (!token || !activeRun) return;

    setMessage("Updating payroll run...");

    try {
      await authorizedRequest(`/api/v1/payroll/runs/${activeRun.id}/status`, token, {
        method: "PUT",
        body: JSON.stringify({ status })
      });
      setMessage(`Payroll run marked ${status}.`);
      await loadPayroll();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Unable to update payroll run.");
    }
  }

  async function handleRecordDisbursement() {
    const token = getAuthToken();
    if (!token || !activeRun) return;

    setMessage("Recording payroll disbursement...");

    try {
      await authorizedRequest(`/api/v1/payroll/runs/${activeRun.id}/disbursement`, token, {
        method: "POST",
        body: JSON.stringify({
          method: disbursementMethod,
          reference: disbursementReference.trim() || undefined,
          notes: disbursementNotes.trim() || undefined,
          paidAt: disbursementPaidAt ? new Date(disbursementPaidAt).toISOString() : undefined
        })
      });
      setMessage("Payroll disbursement recorded.");
      await loadPayroll();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Unable to record payroll disbursement.");
    }
  }

async function handleExportRun() {
    const token = getAuthToken();
    if (!token || !activeRun) return;

    setMessage("Exporting payroll CSV...");

    try {
      const response = await fetch(`/api/v1/payroll/runs/${activeRun.id}/export`, {
        headers: {
          Authorization: `Bearer ${token}`
        }
      });

      if (!response.ok) {
        const payload = (await response.json().catch(() => null)) as { message?: string } | null;
        throw new Error(payload?.message ?? "Unable to export payroll run.");
      }

      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `stepup-payroll-${activeRun.period}.csv`;
      link.click();
      URL.revokeObjectURL(url);
      setMessage("Payroll CSV exported.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Unable to export payroll run.");
    }
  }

  async function handleExportPayrollSuite(format: "csv" | "json") {
    const token = getAuthToken();
    if (!token) return;

    setMessage(`Exporting payroll ${format.toUpperCase()}...`);

    try {
      const response = await authorizedRequest<{ format: "csv" | "json"; generatedAt: string; data: string | Record<string, unknown> }>(
        `/api/v1/payroll/export?format=${format}`,
        token
      );
      const content = format === "json" ? JSON.stringify(response.data, null, 2) : String(response.data ?? "");
      const blob = new Blob([content], {
        type: format === "json" ? "application/json;charset=utf-8" : "text/csv;charset=utf-8"
      });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `stepup-payroll-suite-${new Date(response.generatedAt).toISOString().slice(0, 10)}.${format}`;
      link.click();
      URL.revokeObjectURL(url);
      setMessage(`Payroll ${format.toUpperCase()} exported.`);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Unable to export payroll data.");
    }
  }

  return (
    <SiteFrame>
      <section className="page-hero compact-hero">
        <div className="page-copy">
          <div className="eyebrow">StepUp Payroll</div>
          <h1>Prepare payroll runs, deductions, and net pay summaries.</h1>
          <p>
            This first Payroll slice creates monthly runs, stores employee pay lines,
            tracks payroll progression from draft to processed to paid, and now posts
            payroll accrual and payout entries into Books when runs move forward with
            statutory and disbursement controls tracked on the run.
          </p>
          <div className="hero-actions">
            <Link className="button button-primary" href="/workspace/books">
              Open Books
            </Link>
            <Link className="button button-secondary" href="/workspace">
              Back to workspace
            </Link>
          </div>
        </div>
        <div className="page-visual page-image-card">
          <Image
            src="/assets/generated/Human_resources_software_scene_with_employee_profi_bb5799a84c.jpeg"
            alt="StepUp Payroll"
            width={960}
            height={720}
          />
        </div>
      </section>

      <section className="section workspace-grid">
        <article className="panel auth-card">
          <div className="eyebrow">Summary</div>
          <h2>Payroll snapshot</h2>
          <div className="workspace-metrics">
            <div><strong>Runs</strong><p>{summary?.totalRuns ?? 0}</p></div>
            <div><strong>Processed</strong><p>{summary?.processedRuns ?? 0}</p></div>
            <div><strong>Draft</strong><p>{summary?.draftRuns ?? 0}</p></div>
            <div><strong>Paid</strong><p>{summary?.paidRuns ?? 0}</p></div>
            <div><strong>Total net pay</strong><p>{summary?.totalNetPay ?? 0}</p></div>
            <div><strong>Total gross pay</strong><p>{summary?.totalGrossPay ?? 0}</p></div>
            <div><strong>Total deductions</strong><p>{summary?.totalDeductions ?? 0}</p></div>
            <div><strong>Latest period</strong><p>{summary?.latestPeriod ?? "--"}</p></div>
          </div>
          <div className="workspace-list" style={{ marginTop: "1rem" }}>
            <div className="workspace-list-item">
              <div>
                <strong>Ops queue</strong>
                <p>Runs that need payroll control review before processing or payout.</p>
              </div>
              <span>{opsQueue?.critical ?? 0} / {opsQueue?.high ?? 0}</span>
            </div>
          </div>
          <div className="hero-actions" style={{ marginTop: "1rem" }}>
            <button className="button button-secondary" type="button" onClick={() => void handleExportPayrollSuite("csv")}>Export payroll CSV</button>
            <button className="button button-secondary" type="button" onClick={() => void handleExportPayrollSuite("json")}>Export payroll JSON</button>
          </div>
        </article>

        <article className="panel auth-card">
          <div className="eyebrow">Create payroll run</div>
          <h2>Run payroll</h2>
          <form className="auth-form workspace-form" onSubmit={(event) => void handleCreatePayrollRun(event)}>
            <label className="field"><span>Period</span><input name="period" value={draftPeriod} onChange={(event) => setDraftPeriod(event.target.value)} placeholder="2026-03" required /></label>
            <div className="workspace-wide">
              <div className="hero-actions" style={{ justifyContent: "space-between" }}>
                <div className="eyebrow">Employees</div>
                <button className="button button-secondary" type="button" onClick={() => addDraftEmployee()}>Add employee</button>
              </div>
              <div className="workspace-list">
                {draftItems.map((item, index) => (
                  <div key={item.id} className="workspace-list-item" style={{ alignItems: "stretch" }}>
                    <div className="workspace-wide" style={{ width: "100%" }}>
                      <strong>Employee {index + 1}</strong>
                      <div className="workspace-grid" style={{ gridTemplateColumns: "2fr 1.4fr 0.8fr 0.8fr 0.8fr 0.8fr", gap: "0.75rem", marginTop: "0.75rem" }}>
                        <label className="field"><span>Employee name</span><input value={item.employeeName} onChange={(event) => updateDraftItem(item.id, { employeeName: event.target.value })} placeholder="Ramesh Sharma" required /></label>
                        <label className="field"><span>Employee email</span><input value={item.employeeEmail} onChange={(event) => updateDraftItem(item.id, { employeeEmail: event.target.value })} placeholder="ramesh@company.com" /></label>
                        <label className="field"><span>Basic pay</span><input value={item.basicPay} onChange={(event) => updateDraftItem(item.id, { basicPay: Number(event.target.value) })} type="number" min={0} /></label>
                        <label className="field"><span>HRA</span><input value={item.hra} onChange={(event) => updateDraftItem(item.id, { hra: Number(event.target.value) })} type="number" min={0} /></label>
                        <label className="field"><span>Special pay</span><input value={item.specialPay} onChange={(event) => updateDraftItem(item.id, { specialPay: Number(event.target.value) })} type="number" min={0} /></label>
                        <label className="field"><span>Deductions</span><input value={item.deductions} onChange={(event) => updateDraftItem(item.id, { deductions: Number(event.target.value) })} type="number" min={0} /></label>
                      </div>
                      <div className="hero-actions" style={{ justifyContent: "space-between", marginTop: "0.75rem" }}>
                        <span className="muted">Draft gross {(item.basicPay + item.hra + item.specialPay).toFixed(2)}</span>
                        <button className="button button-secondary" type="button" onClick={() => removeDraftEmployee(item.id)} disabled={draftItems.length === 1}>
                          Remove employee
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
            {message ? <p className="muted">{message}</p> : null}
            <button className="button button-secondary" type="submit">Create payroll run</button>
            <div className="workspace-metrics">
              <div><strong>Draft gross</strong><p>{draftGross.toFixed(2)}</p></div>
              <div><strong>Draft deductions</strong><p>{draftDeductions.toFixed(2)}</p></div>
              <div><strong>Draft net</strong><p>{draftNet.toFixed(2)}</p></div>
              <div><strong>Employees</strong><p>{draftItems.length}</p></div>
            </div>
          </form>
        </article>

        <article className="panel auth-card workspace-wide">
          <div className="eyebrow">Payroll runs</div>
          <h2>{activeRun?.period ?? "Choose a payroll run"}</h2>
          <div className="workspace-list">
            {runs.length ? runs.map((run) => (
              <button
                key={run.id}
                type="button"
                className={`workspace-list-item workspace-list-button${activeRun?.id === run.id ? " is-active" : ""}`}
                onClick={() => setActiveRunId(run.id)}
              >
                <div>
                  <strong>{run.period}</strong>
                  <p>{run.employeeCount} employees | Net {run.netTotal}</p>
                </div>
                <span>{run.status}</span>
              </button>
            )) : <p className="muted">{loading ? "Loading payroll..." : "No payroll runs yet."}</p>}
          </div>
          {activeRun ? (
            <>
              <div className="hero-actions">
                <button className="button button-primary" type="button" onClick={() => void handleStatusUpdate("PROCESSED")}>Mark processed</button>
                <button className="button button-secondary" type="button" onClick={() => void handleRecordDisbursement()}>Record payout</button>
                <button className="button button-secondary" type="button" onClick={() => void handleExportRun()}>Export CSV</button>
              </div>
              <div className="workspace-list">
                <div className="workspace-list-item">
                  <div>
                    <strong>Run readiness</strong>
                    <p>{readiness?.blockers.length ? readiness.blockers.join(" ") : "No hard blockers."}</p>
                    <p>{readiness?.warnings.length ? readiness.warnings.join(" ") : "No warnings."}</p>
                    <p>{readiness?.recommendedActions.length ? readiness.recommendedActions.join(" ") : "No additional action suggested."}</p>
                  </div>
                  <span>{readiness?.canProcess ? "Process OK" : "Hold"} / {readiness?.canMarkPaid ? "Pay OK" : "Hold"}</span>
                </div>
                <div className="workspace-list-item">
                  <div>
                    <strong>Accounting summary</strong>
                    <p>
                      {accountingSummary?.journalCount
                        ? `${accountingSummary.journalCount} journals posted for ${accountingSummary.period}.`
                        : "No accrual or payout journals posted yet."}
                    </p>
                    <p>
                      {accountingSummary
                        ? `Debits ${accountingSummary.totalDebit} | Credits ${accountingSummary.totalCredit}`
                        : "Waiting for accounting summary."}
                    </p>
                  </div>
                  <Link className="button button-secondary" href="/workspace/books">
                    Open Books
                  </Link>
                </div>
                <div className="workspace-list-item">
                  <div>
                    <strong>Disbursement control</strong>
                    <p>
                      {activeRun.disbursementStatus === "CONFIRMED"
                        ? `Paid via ${activeRun.disbursementMethod ?? "Recorded method"}${activeRun.disbursementReference ? ` (${activeRun.disbursementReference})` : ""}.`
                        : "Capture payout method, payout reference, and payout timestamp before closing payroll."}
                    </p>
                    <p>
                      {activeRun.paidAt
                        ? `Paid at ${new Date(activeRun.paidAt).toLocaleString()}`
                        : "No payout confirmation recorded yet."}
                    </p>
                  </div>
                  <span>{activeRun.disbursementStatus ?? "PENDING"}</span>
                </div>
                <div className="workspace-list-item" style={{ alignItems: "stretch", flexDirection: "column" }}>
                  <div>
                    <strong>Record payroll disbursement</strong>
                    <p>Use a verified payout method and bank reference so payroll close and downstream remittance stay auditable.</p>
                  </div>
                  <div className="workspace-grid" style={{ gridTemplateColumns: "1fr 1fr 1.2fr", gap: "0.75rem", marginTop: "0.75rem" }}>
                    <label className="field">
                      <span>Method</span>
                      <select value={disbursementMethod} onChange={(event) => setDisbursementMethod(event.target.value)}>
                        <option value="BANK_TRANSFER">Bank transfer</option>
                        <option value="NEFT">NEFT</option>
                        <option value="UPI">UPI</option>
                        <option value="CHEQUE">Cheque</option>
                        <option value="CASH">Cash</option>
                        <option value="OTHER">Other</option>
                      </select>
                    </label>
                    <label className="field">
                      <span>Reference</span>
                      <input value={disbursementReference} onChange={(event) => setDisbursementReference(event.target.value)} placeholder="UTR / cheque / bank batch" />
                    </label>
                    <label className="field">
                      <span>Paid at</span>
                      <input type="datetime-local" value={disbursementPaidAt} onChange={(event) => setDisbursementPaidAt(event.target.value)} />
                    </label>
                  </div>
                  <label className="field" style={{ marginTop: "0.75rem" }}>
                    <span>Notes</span>
                    <input value={disbursementNotes} onChange={(event) => setDisbursementNotes(event.target.value)} placeholder="Batch cleared through salary account on monthly payout file." />
                  </label>
                  <div className="hero-actions" style={{ marginTop: "0.75rem" }}>
                    <button className="button button-secondary" type="button" onClick={() => void handleRecordDisbursement()} disabled={activeRun.status !== "PROCESSED"}>
                      Confirm payout and mark paid
                    </button>
                  </div>
                </div>
                <div className="workspace-list-item">
                  <div>
                    <strong>Statutory posture</strong>
                    <p>
                      {statutorySummary
                        ? `Stage ${statutorySummary.remittanceStage} with total liability ${statutorySummary.totalStatutoryLiability}.`
                        : "Waiting for statutory breakdown."}
                    </p>
                    <p>
                      {statutorySummary?.recommendedActions.length
                        ? statutorySummary.recommendedActions.join(" ")
                        : "No additional statutory action suggested."}
                    </p>
                  </div>
                  <span>{statutorySummary?.disbursementStatus ?? "PENDING"}</span>
                </div>
                {statutorySummary ? (
                  <div className="workspace-metrics">
                    <div><strong>PF liability</strong><p>{statutorySummary.employeeLiabilities.pf}</p></div>
                    <div><strong>ESI liability</strong><p>{statutorySummary.employeeLiabilities.esi}</p></div>
                    <div><strong>Professional tax</strong><p>{statutorySummary.employeeLiabilities.professionalTax}</p></div>
                    <div><strong>TDS</strong><p>{statutorySummary.employeeLiabilities.tds}</p></div>
                    <div><strong>Employer PF</strong><p>{statutorySummary.employerContributions.pf}</p></div>
                    <div><strong>Employer ESI</strong><p>{statutorySummary.employerContributions.esi}</p></div>
                    <div><strong>Total liability</strong><p>{statutorySummary.totalStatutoryLiability}</p></div>
                    <div><strong>Covered employees</strong><p>{statutorySummary.employeeCoverage.pf}/{statutorySummary.employeeCount} PF</p></div>
                  </div>
                ) : null}
                {accountingSummary?.journals.length ? accountingSummary.journals.map((journal, index) => (
                  <div className="workspace-list-item" key={`${journal.reference}-${journal.entryDate}-${index}`}>
                    <div>
                      <strong>{journal.reference}</strong>
                      <p>{journal.description}</p>
                      <p>{new Date(journal.entryDate).toLocaleString()}</p>
                      <p>
                        {journal.lines
                          .map((line) => `${line.code} ${line.debit > 0 ? `Dr ${line.debit}` : `Cr ${line.credit}`}`)
                          .join(" | ")}
                      </p>
                    </div>
                    <span>Dr {journal.debit} / Cr {journal.credit}</span>
                  </div>
                )) : null}
              </div>
              <div className="workspace-list">
                <div className="workspace-list-item">
                  <div>
                    <strong>Payroll ops queue</strong>
                    <p>Runs with blocking payroll issues, review warnings, or pending payout follow-up.</p>
                  </div>
                  <span>{opsQueue?.total ?? 0}</span>
                </div>
                {opsQueue?.items.length ? opsQueue.items.map((item) => (
                  <div className="workspace-list-item" key={`ops-${item.id}`}>
                    <div>
                      <strong>{item.period}</strong>
                      <p>{item.status} | {item.employeeCount} employees | Net {item.netTotal}</p>
                      <p>{item.reasons.join(" ")}</p>
                    </div>
                    <div className="hero-actions">
                      <span>{item.priority}</span>
                      <button className="button button-secondary" type="button" onClick={() => setActiveRunId(item.id)}>Focus</button>
                    </div>
                  </div>
                )) : <p className="muted">No payroll ops issues right now.</p>}
              </div>
              <div className="workspace-list">
                {activeRun.items.map((item) => (
                  <div className="workspace-list-item" key={item.id} style={{ flexDirection: "column", alignItems: "stretch" }}>
                    <div className="hero-actions" style={{ justifyContent: "space-between" }}>
                      <div>
                        <strong>{item.employeeName}</strong>
                        <p>Basic {item.basicPay} | HRA {item.hra} | Special {item.specialPay} | Deductions {item.deductions}</p>
                      </div>
                      <span>{item.netPay}</span>
                    </div>
                    {item.payslipData ? (
                      <div className="workspace-metrics" style={{ marginTop: "0.75rem" }}>
                        <div><strong>Gross</strong><p>{item.payslipData.earnings.grossPay}</p></div>
                        <div><strong>PF employee</strong><p>{item.payslipData.deductions.pfEmployee}</p></div>
                        <div><strong>ESI employee</strong><p>{item.payslipData.deductions.esiEmployee}</p></div>
                        <div><strong>Professional tax</strong><p>{item.payslipData.deductions.professionalTax}</p></div>
                        <div><strong>TDS</strong><p>{item.payslipData.deductions.tds}</p></div>
                        <div><strong>Manual deductions</strong><p>{item.payslipData.deductions.manualDeductions}</p></div>
                        <div><strong>Employer PF</strong><p>{item.payslipData.employerContributions.pfEmployer}</p></div>
                        <div><strong>Employer ESI</strong><p>{item.payslipData.employerContributions.esiEmployer}</p></div>
                      </div>
                    ) : null}
                  </div>
                ))}
              </div>
            </>
          ) : null}
        </article>
      </section>
    </SiteFrame>
  );
}
