"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { SiteFrame } from "../../../components/site-frame";
import { authorizedRequest } from "../../../lib/auth/api";
import { getAuthToken } from "../../../lib/auth/storage";

type GstReturn = { id: string; returnType: string; period: string; status: string; outwardTax: number; inwardTax: number; netLiability: number };
type Gstr3bPreview = {
  returnType: string;
  period: string;
  outwardSupplies: {
    taxableValue: number;
    taxAmount: number;
    invoiceCount: number;
  };
  inputTaxCredit: {
    taxableValue: number;
    taxAmount: number;
    purchaseOrderCount: number;
  };
  netLiability: number;
};
type ComplianceDrafts = {
  period: string;
  eInvoice: {
    eligibleCount: number;
    taxableValue: number;
    sampleRefs: Array<{ invoiceId: string; invoiceNumber: string; customerName: string; totalAmount: number; irnStatus: string }>;
  };
  eWayBill: {
    eligibleCount: number;
    taxableValue: number;
    sampleRefs: Array<{ invoiceId: string; invoiceNumber: string; customerName: string; totalAmount: number; ewbStatus: string }>;
  };
};

type GstSummary = {
  totalReturns: number;
  draftReturns: number;
  filedReturns: number;
  pendingReturns: number;
  totalOutwardTax: number;
  totalInputCredit: number;
  totalNetLiability: number;
  latestPeriod: string | null;
};

type GstExportResponse = {
  format: "csv" | "json";
  generatedAt: string;
  data: string | Record<string, unknown>;
};

type GstAccountingSummary = {
  returnId: string;
  returnType: string;
  period: string;
  status: string;
  outwardTax: number;
  inwardTax: number;
  netLiability: number;
  references: string[];
  sourceCounts: {
    invoices: number;
    purchaseBills: number;
  };
  journalCount: number;
  totalDebit: number;
  totalCredit: number;
  netTaxPosted: number;
  liabilityVariance: number;
  accountLines: Array<{
    accountId: string;
    code: string;
    name: string;
    category: string;
    debit: number;
    credit: number;
    balance: number;
  }>;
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

function downloadFile(filename: string, content: string, type: string) {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

export default function WorkspaceGstPage() {
  const [returns, setReturns] = useState<GstReturn[]>([]);
  const [summary, setSummary] = useState<GstSummary | null>(null);
  const [activeReturnId, setActiveReturnId] = useState("");
  const [accountingSummary, setAccountingSummary] = useState<GstAccountingSummary | null>(null);
  const [previewPeriod, setPreviewPeriod] = useState(() => new Date().toISOString().slice(0, 7));
  const [preview, setPreview] = useState<Gstr3bPreview | null>(null);
  const [complianceDrafts, setComplianceDrafts] = useState<ComplianceDrafts | null>(null);
  const [loadingPreview, setLoadingPreview] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const activeReturn = returns.find((item) => item.id === activeReturnId) ?? returns[0] ?? null;

  async function loadReturns() {
    const token = getAuthToken();
    if (!token) return;
    const [returnsResult, summaryResult] = await Promise.all([
      authorizedRequest<GstReturn[]>("/api/v1/gst/returns", token),
      authorizedRequest<GstSummary>("/api/v1/gst/summary", token)
    ]);
    setReturns(returnsResult);
    setSummary(summaryResult);
    if (!activeReturnId && returnsResult[0]?.id) {
      setActiveReturnId(returnsResult[0].id);
    }
  }

  useEffect(() => {
    void loadReturns();
  }, []);

  async function loadPreview() {
    const token = getAuthToken();
    if (!token) return;

    setLoadingPreview(true);
    setMessage(null);

    try {
      const result = await authorizedRequest<Gstr3bPreview>(`/api/v1/gst/gstr-3b/${previewPeriod}`, token);
      const drafts = await authorizedRequest<ComplianceDrafts>(`/api/v1/gst/compliance-drafts/${previewPeriod}`, token);
      setPreview(result);
      setComplianceDrafts(drafts);
      setMessage(`Live GSTR-3B preview loaded for ${previewPeriod}.`);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Unable to load GST preview.");
    } finally {
      setLoadingPreview(false);
    }
  }

  useEffect(() => {
    void loadPreview();
  }, []);

  useEffect(() => {
    const token = getAuthToken();
    if (!token || !activeReturn?.id) {
      setAccountingSummary(null);
      return;
    }

    void authorizedRequest<GstAccountingSummary>(`/api/v1/gst/returns/${activeReturn.id}/accounting-summary`, token)
      .then((result) => setAccountingSummary(result))
      .catch(() => setAccountingSummary(null));
  }, [activeReturn?.id, returns]);

  async function createDraftFromPreview() {
    const token = getAuthToken();
    if (!token) return;

    try {
      const livePreview =
        preview ?? (await authorizedRequest<Gstr3bPreview>(`/api/v1/gst/gstr-3b/${previewPeriod}`, token));

      setMessage("Creating GST draft from live data...");

      await authorizedRequest("/api/v1/gst/returns", token, {
        method: "POST",
        body: JSON.stringify({
          returnType: "GSTR-3B",
          period: livePreview.period,
          outwardTax: livePreview.outwardSupplies.taxAmount,
          inwardTax: livePreview.inputTaxCredit.taxAmount
        })
      });
      setMessage(`Draft GSTR-3B created for ${livePreview.period}.`);
      await loadReturns();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Unable to create GST draft.");
    }
  }

  async function exportGst(format: "csv" | "json") {
    const token = getAuthToken();
    if (!token) return;
    setMessage(`Exporting GST ${format.toUpperCase()}...`);
    try {
      const response = await authorizedRequest<GstExportResponse>(`/api/v1/gst/export?format=${format}&period=${previewPeriod}`, token);
      const content = format === "json" ? JSON.stringify(response.data, null, 2) : String(response.data ?? "");
      downloadFile(
        `gst-export-${new Date(response.generatedAt).toISOString().slice(0, 10)}.${format}`,
        content,
        format === "json" ? "application/json;charset=utf-8" : "text/csv;charset=utf-8"
      );
      setMessage(`Exported GST ${format.toUpperCase()}.`);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Unable to export GST data.");
    }
  }

  return (
    <SiteFrame>
      <section className="page-hero compact-hero">
        <div className="page-copy">
          <div className="eyebrow">StepUp GST</div>
          <h1>Prepare GST returns, liability snapshots, and filing workflows.</h1>
          <p>This slice now previews live GSTR-3B data for a selected period and can create a draft return from that live calculation.</p>
          <div className="hero-actions">
            <Link className="button button-primary" href="/workspace">Workspace</Link>
            <Link className="button button-secondary" href="/workspace/books">Open StepUp Books</Link>
          </div>
        </div>
        <div className="page-visual page-image-card">
          <Image src="/assets/generated/Enterprise_analytics_dashboard_builder_with_charts_584487ce98.jpeg" alt="StepUp GST" width={960} height={720} />
        </div>
      </section>
      <section className="section workspace-grid">
        <article className="panel auth-card">
          <div className="eyebrow">Live preview</div>
          <h2>GSTR-3B period</h2>
          <form
            className="auth-form workspace-form"
            onSubmit={(event) => {
              event.preventDefault();
              void loadPreview();
            }}
          >
            <label className="field">
              <span>Period</span>
              <input
                name="period"
                value={previewPeriod}
                onChange={(event) => setPreviewPeriod(event.target.value)}
                placeholder="2026-03"
                required
              />
            </label>
            <button className="button button-secondary" type="submit" disabled={loadingPreview}>
              {loadingPreview ? "Loading preview..." : "Load live preview"}
            </button>
            <button className="button button-primary" type="button" onClick={() => void createDraftFromPreview()}>
              Create draft from live data
            </button>
            {message ? <p className="muted">{message}</p> : null}
          </form>
          <div className="workspace-metrics" style={{ marginTop: "1rem" }}>
            <div><strong>Returns</strong><p>{summary?.totalReturns ?? 0}</p></div>
            <div><strong>Drafts</strong><p>{summary?.draftReturns ?? 0}</p></div>
            <div><strong>Filed</strong><p>{summary?.filedReturns ?? 0}</p></div>
            <div><strong>Pending</strong><p>{summary?.pendingReturns ?? 0}</p></div>
            <div><strong>Outward tax</strong><p>{preview?.outwardSupplies.taxAmount ?? 0}</p></div>
            <div><strong>ITC</strong><p>{preview?.inputTaxCredit.taxAmount ?? 0}</p></div>
            <div><strong>Liability</strong><p>{preview?.netLiability ?? 0}</p></div>
            <div><strong>Invoices</strong><p>{preview?.outwardSupplies.invoiceCount ?? 0}</p></div>
            <div><strong>Purchases</strong><p>{preview?.inputTaxCredit.purchaseOrderCount ?? 0}</p></div>
            <div><strong>Taxable outward</strong><p>{preview?.outwardSupplies.taxableValue ?? 0}</p></div>
            <div><strong>Taxable inward</strong><p>{preview?.inputTaxCredit.taxableValue ?? 0}</p></div>
            <div><strong>Return type</strong><p>{preview?.returnType ?? "GSTR-3B"}</p></div>
          </div>
          <div className="hero-actions" style={{ marginTop: "1rem" }}>
            <button className="button button-secondary" type="button" onClick={() => void exportGst("csv")}>Export CSV</button>
            <button className="button button-secondary" type="button" onClick={() => void exportGst("json")}>Export JSON</button>
          </div>
        </article>
        <article className="panel auth-card workspace-wide">
          <div className="eyebrow">Returns</div>
          <h2>GST periods</h2>
          {complianceDrafts ? (
            <div className="workspace-metrics">
              <div><strong>E-invoice drafts</strong><p>{complianceDrafts.eInvoice.eligibleCount}</p></div>
              <div><strong>E-way bill drafts</strong><p>{complianceDrafts.eWayBill.eligibleCount}</p></div>
              <div><strong>E-invoice taxable</strong><p>{complianceDrafts.eInvoice.taxableValue}</p></div>
              <div><strong>E-way taxable</strong><p>{complianceDrafts.eWayBill.taxableValue}</p></div>
            </div>
          ) : null}
          <div className="workspace-list">
            {returns.length ? returns.map((item) => (
              <div
                key={item.id}
                className="workspace-list-item"
                role="button"
                tabIndex={0}
                onClick={() => setActiveReturnId(item.id)}
                onKeyDown={(event) => {
                  if (event.key === "Enter" || event.key === " ") {
                    event.preventDefault();
                    setActiveReturnId(item.id);
                  }
                }}
                style={{
                  cursor: "pointer",
                  border: item.id === activeReturn?.id ? "1px solid rgba(255,255,255,0.25)" : undefined
                }}
              >
                <div>
                  <strong>{item.returnType} - {item.period}</strong>
                  <p>Outward: {item.outwardTax} | Inward: {item.inwardTax}</p>
                </div>
                <span>{item.status} | Liability {item.netLiability}</span>
              </div>
            )) : <p className="muted">No GST returns yet.</p>}
          </div>
          {activeReturn ? (
            <div className="workspace-list" style={{ marginTop: "1rem" }}>
              <div className="workspace-list-item" style={{ alignItems: "flex-start", flexDirection: "column" }}>
                <div className="hero-actions" style={{ width: "100%", justifyContent: "space-between" }}>
                  <div>
                    <strong>Accounting summary</strong>
                    <p>
                      {accountingSummary?.journalCount
                        ? `${accountingSummary.journalCount} tax journals traced for ${accountingSummary.period}.`
                        : "No GST-linked journals traced for this return yet."}
                    </p>
                    <p>
                      {accountingSummary
                        ? `Net posted ${accountingSummary.netTaxPosted} | Return liability ${accountingSummary.netLiability} | Variance ${accountingSummary.liabilityVariance}`
                        : "Waiting for accounting summary."}
                    </p>
                  </div>
                  <Link className="button button-secondary" href="/workspace/books">
                    Open Books
                  </Link>
                </div>
                {accountingSummary ? (
                  <div className="workspace-metrics" style={{ marginTop: "0.75rem", width: "100%" }}>
                    <div><strong>Invoices</strong><p>{accountingSummary.sourceCounts.invoices}</p></div>
                    <div><strong>Purchase bills</strong><p>{accountingSummary.sourceCounts.purchaseBills}</p></div>
                    <div><strong>References</strong><p>{accountingSummary.references.length}</p></div>
                    <div><strong>Total debit</strong><p>{accountingSummary.totalDebit}</p></div>
                    <div><strong>Total credit</strong><p>{accountingSummary.totalCredit}</p></div>
                    <div><strong>Tax posted</strong><p>{accountingSummary.netTaxPosted}</p></div>
                  </div>
                ) : null}
              </div>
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
          ) : null}
          {complianceDrafts ? (
            <div className="workspace-list">
              {complianceDrafts.eInvoice.sampleRefs.map((item) => (
                <div key={`einvoice-${item.invoiceId}`} className="workspace-list-item">
                  <div>
                    <strong>{item.invoiceNumber}</strong>
                    <p>{item.customerName}</p>
                  </div>
                  <span>{item.irnStatus} | {item.totalAmount}</span>
                </div>
              ))}
              {complianceDrafts.eWayBill.sampleRefs.map((item) => (
                <div key={`eway-${item.invoiceId}`} className="workspace-list-item">
                  <div>
                    <strong>{item.invoiceNumber}</strong>
                    <p>{item.customerName}</p>
                  </div>
                  <span>{item.ewbStatus} | {item.totalAmount}</span>
                </div>
              ))}
            </div>
          ) : null}
        </article>
      </section>
    </SiteFrame>
  );
}
