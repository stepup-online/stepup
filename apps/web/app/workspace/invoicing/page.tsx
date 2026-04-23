"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import { useLocale } from "../../../components/locale-provider";
import { SiteFrame } from "../../../components/site-frame";
import { authorizedRequest } from "../../../lib/auth/api";
import { getAuthToken } from "../../../lib/auth/storage";

type Invoice = {
  id: string;
  invoiceNumber: string;
  customerName: string;
  customerEmail: string | null;
  status: string;
  currency: string;
  subtotal: number;
  taxAmount: number;
  totalAmount: number;
  pdfUrl?: string | null;
  paymentProvider?: string | null;
  paymentReference?: string | null;
  paymentLinkUrl?: string | null;
  paymentLinkStatus?: string | null;
  paymentLinkExpiresAt?: string | null;
  paymentTransactionId?: string | null;
  paymentCapturedAt?: string | null;
  lastReminderAt?: string | null;
  nextReminderAt?: string | null;
  collectionStage?: string | null;
  dueDate: string | null;
  items: Array<{
    id: string;
    description: string;
    hsnSacCode?: string | null;
    quantity: number;
    unitPrice: number;
    taxRate: number;
    lineTotal: number;
  }>;
  creditNotes?: Array<{
    id: string;
    creditNoteNumber: string;
    reason: string;
    totalAmount: number;
    createdAt: string;
  }>;
};

type InvoiceSummary = {
  totalInvoices: number;
  draft: number;
  sent: number;
  paid: number;
  overdue: number;
  outstandingAmount: number;
};

type InvoiceReadiness = {
  invoiceId: string;
  blockers: string[];
  warnings: string[];
  recommendedActions: string[];
  canSend: boolean;
  canCollect: boolean;
};

type InvoiceOpsItem = {
  id: string;
  invoiceNumber: string;
  customerName: string;
  status: string;
  priority: "CRITICAL" | "HIGH" | "MEDIUM";
  reasons: string[];
  totalAmount: number;
};

type InvoiceOpsQueue = {
  items: InvoiceOpsItem[];
  total: number;
  critical: number;
  high: number;
  medium: number;
};

type InvoiceCollectionsDrilldown = {
  total: number;
  overdue: number;
  reminderDue: number;
  expiredLinks: number;
  creditAdjusted: number;
  items: Array<{
    id: string;
    invoiceNumber: string;
    customerName: string;
    status: string;
    totalAmount: number;
    creditedAmount: number;
    outstandingAmount: number;
    collectionStage: string;
    nextReminderAt: string | null;
    reasons: string[];
  }>;
};

type InvoiceAccountingSummary = {
  invoiceId: string;
  invoiceNumber: string;
  status: string;
  totalAmount: number;
  journalCount: number;
  totalDebit: number;
  totalCredit: number;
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

type DraftLineItem = {
  id: string;
  description: string;
  hsnSacCode: string;
  quantity: number;
  unitPrice: number;
  taxRate: number;
};

export default function WorkspaceInvoicingPage() {
  const { t } = useLocale();
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [summary, setSummary] = useState<InvoiceSummary | null>(null);
  const [opsQueue, setOpsQueue] = useState<InvoiceOpsQueue | null>(null);
  const [collections, setCollections] = useState<InvoiceCollectionsDrilldown | null>(null);
  const [readiness, setReadiness] = useState<InvoiceReadiness | null>(null);
  const [accountingSummary, setAccountingSummary] = useState<InvoiceAccountingSummary | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeInvoiceId, setActiveInvoiceId] = useState("");
  const [draftItems, setDraftItems] = useState<DraftLineItem[]>([
    {
      id: "line-1",
      description: "",
      hsnSacCode: "",
      quantity: 1,
      unitPrice: 0,
      taxRate: 18
    }
  ]);

  const activeInvoice =
    invoices.find((invoice) => invoice.id === activeInvoiceId) ?? invoices[0] ?? null;
  const draftSubtotal = draftItems.reduce((sum, item) => sum + item.quantity * item.unitPrice, 0);
  const draftTax = draftItems.reduce(
    (sum, item) => sum + item.quantity * item.unitPrice * (item.taxRate / 100),
    0
  );
  const draftTotal = draftSubtotal + draftTax;

  function updateDraftItem(id: string, patch: Partial<DraftLineItem>) {
    setDraftItems((current) =>
      current.map((item) => (item.id === id ? { ...item, ...patch } : item))
    );
  }

  async function loadInvoices() {
    const token = getAuthToken();
    if (!token) return;
    setLoading(true);
    const [invoiceResult, summaryResult, opsResult, collectionsResult] = await Promise.all([
      authorizedRequest<Invoice[]>("/api/v1/invoicing/invoices", token),
      authorizedRequest<InvoiceSummary>("/api/v1/invoicing/summary", token),
      authorizedRequest<InvoiceOpsQueue>("/api/v1/invoicing/ops-queue", token),
      authorizedRequest<InvoiceCollectionsDrilldown>("/api/v1/invoicing/collections-drilldown", token)
    ]);
    setInvoices(invoiceResult);
    setSummary(summaryResult);
    setOpsQueue(opsResult);
    setCollections(collectionsResult);
    if (!activeInvoiceId && invoiceResult[0]?.id) {
      setActiveInvoiceId(invoiceResult[0].id);
    }
    setLoading(false);
  }

  useEffect(() => {
    void loadInvoices();
  }, []);

  useEffect(() => {
    const token = getAuthToken();
    if (!token || !activeInvoice) {
      setReadiness(null);
      setAccountingSummary(null);
      return;
    }

    void Promise.all([
      authorizedRequest<InvoiceReadiness>(`/api/v1/invoicing/invoices/${activeInvoice.id}/readiness`, token).catch(() => null),
      authorizedRequest<InvoiceAccountingSummary>(`/api/v1/invoicing/invoices/${activeInvoice.id}/accounting-summary`, token).catch(() => null)
    ]).then(([readinessResult, accountingResult]) => {
      setReadiness(readinessResult);
      setAccountingSummary(accountingResult);
    });
  }, [activeInvoice?.id, invoices]);

  useEffect(() => {
    if (typeof window === "undefined") {
      return;
    }

    const searchParams = new URLSearchParams(window.location.search);
    const invoiceId = searchParams.get("invoice");
    const shouldVerify = searchParams.get("verify") === "1";
    const paymentMode = searchParams.get("payment");
    const razorpayPaymentId = searchParams.get("razorpay_payment_id") ?? undefined;
    const razorpayPaymentLinkId = searchParams.get("razorpay_payment_link_id") ?? undefined;
    const razorpayPaymentLinkReferenceId =
      searchParams.get("razorpay_payment_link_reference_id") ?? undefined;
    const razorpayPaymentLinkStatus =
      searchParams.get("razorpay_payment_link_status") ?? undefined;
    const razorpaySignature = searchParams.get("razorpay_signature") ?? undefined;
    const token = getAuthToken();

    if (!token || !invoiceId || !shouldVerify) {
      return;
    }

    const verify = async () => {
      try {
        const payload =
          paymentMode === "mock"
            ? {}
            : {
                razorpayPaymentId,
                razorpayPaymentLinkId,
                razorpayPaymentLinkReferenceId,
                razorpayPaymentLinkStatus,
                razorpaySignature
              };

        await authorizedRequest(`/api/v1/invoicing/invoices/${invoiceId}/verify-payment`, token, {
          method: "POST",
          body: JSON.stringify(payload)
        });
        setMessage("Invoice payment verified and settled.");
        setActiveInvoiceId(invoiceId);
        await loadInvoices();
      } catch (error) {
        setMessage(error instanceof Error ? error.message : "Unable to verify invoice payment.");
      }
    };

    void verify();
  }, []);

  function addDraftLineItem() {
    setDraftItems((current) => [
      ...current,
      {
        id: `line-${Date.now()}-${current.length + 1}`,
        description: "",
        hsnSacCode: "",
        quantity: 1,
        unitPrice: 0,
        taxRate: 18
      }
    ]);
  }

  function removeDraftLineItem(id: string) {
    setDraftItems((current) => (current.length > 1 ? current.filter((item) => item.id !== id) : current));
  }

  async function handleCreateInvoice(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const token = getAuthToken();
    if (!token) return;
    const formData = new FormData(event.currentTarget);

    const cleanedItems = draftItems
      .map((item) => ({
        description: item.description.trim(),
        hsnSacCode: item.hsnSacCode.trim() || undefined,
        quantity: Number(item.quantity),
        unitPrice: Number(item.unitPrice),
        taxRate: Number(item.taxRate)
      }))
      .filter((item) => item.description.length > 0);

    if (!cleanedItems.length) {
      setMessage("Add at least one invoice line item.");
      return;
    }

    setMessage("Creating invoice...");

    try {
      await authorizedRequest("/api/v1/invoicing/invoices", token, {
        method: "POST",
        body: JSON.stringify({
          invoiceNumber: String(formData.get("invoiceNumber") ?? "").trim(),
          customerName: String(formData.get("customerName") ?? "").trim(),
          customerEmail: String(formData.get("customerEmail") ?? "").trim() || undefined,
          dueDate: String(formData.get("dueDate") ?? "").trim() || undefined,
          notes: String(formData.get("notes") ?? "").trim() || undefined,
          items: cleanedItems
        })
      });
      setMessage("Invoice created.");
      setDraftItems([
        {
          id: "line-1",
          description: "",
          hsnSacCode: "",
          quantity: 1,
          unitPrice: 0,
          taxRate: 18
        }
      ]);
      await loadInvoices();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Unable to create invoice.");
    }
  }

  async function handleStatusUpdate(status: string) {
    const token = getAuthToken();
    if (!token || !activeInvoice) return;

    setMessage("Updating invoice...");

    try {
      await authorizedRequest(`/api/v1/invoicing/invoices/${activeInvoice.id}/status`, token, {
        method: "PUT",
        body: JSON.stringify({ status })
      });
      setMessage(`Invoice marked ${status}.`);
      await loadInvoices();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Unable to update invoice.");
    }
  }

  async function handleGeneratePdf() {
    const token = getAuthToken();
    if (!token || !activeInvoice) return;

    setMessage("Generating invoice PDF...");

    try {
      await authorizedRequest(`/api/v1/invoicing/invoices/${activeInvoice.id}/pdf`, token, {
        method: "POST"
      });
      setMessage("Invoice PDF generated.");
      await loadInvoices();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Unable to generate invoice PDF.");
    }
  }

  async function handleSendReminder() {
    const token = getAuthToken();
    if (!token || !activeInvoice) return;

    setMessage("Queueing payment reminder...");

    try {
      await authorizedRequest(`/api/v1/invoicing/invoices/${activeInvoice.id}/reminders`, token, {
        method: "POST",
        body: JSON.stringify({
          subject: `Payment reminder for ${activeInvoice.invoiceNumber}`,
          message: `Please review invoice ${activeInvoice.invoiceNumber} and process payment at the earliest.`
        })
      });
      setMessage("Payment reminder queued.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Unable to queue payment reminder.");
    }
  }

  async function handleCreatePaymentLink() {
    const token = getAuthToken();
    if (!token || !activeInvoice) return;

    setMessage("Creating payment link...");

    try {
      const result = await authorizedRequest<{
        provider: string;
        paymentLinkUrl: string | null;
      }>(`/api/v1/invoicing/invoices/${activeInvoice.id}/payment-link`, token, {
        method: "POST",
        body: JSON.stringify({
          expiresInDays: 14,
          notifyCustomer: false
        })
      });
      setMessage(
        result.paymentLinkUrl
          ? `Payment link ready via ${result.provider}.`
          : `Payment link created via ${result.provider}.`
      );
      await loadInvoices();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Unable to create payment link.");
    }
  }

  async function handleVerifyPayment() {
    const token = getAuthToken();
    if (!token || !activeInvoice) return;

    setMessage("Verifying payment...");

    try {
      await authorizedRequest(`/api/v1/invoicing/invoices/${activeInvoice.id}/verify-payment`, token, {
        method: "POST",
        body: JSON.stringify({})
      });
      setMessage("Invoice payment verified and settled.");
      await loadInvoices();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Unable to verify invoice payment.");
    }
  }

  async function handleCollectionSweep() {
    const token = getAuthToken();
    if (!token) return;

    setMessage("Running invoice collection sweep...");

    try {
      const result = await authorizedRequest<{ processed: number; markedOverdue: number; remindersScheduled: number }>(
        "/api/v1/invoicing/collection-sweep",
        token,
        {
          method: "POST",
          body: JSON.stringify({
            overdueDays: 7,
            reminderCadenceDays: 3
          })
        }
      );
      setMessage(`Collection sweep processed ${result.processed} invoices, marked ${result.markedOverdue} overdue, and scheduled ${result.remindersScheduled} reminders.`);
      await loadInvoices();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Unable to run invoice collection sweep.");
    }
  }

  async function handleCreateCreditNote(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const token = getAuthToken();
    if (!token || !activeInvoice) return;
    const formData = new FormData(event.currentTarget);

    setMessage("Issuing credit note...");

    try {
      await authorizedRequest(`/api/v1/invoicing/invoices/${activeInvoice.id}/credit-notes`, token, {
        method: "POST",
        body: JSON.stringify({
          creditNoteNumber: String(formData.get("creditNoteNumber") ?? "").trim(),
          reason: String(formData.get("reason") ?? "").trim(),
          amount: Number(formData.get("amount") ?? 0),
          taxAmount: Number(formData.get("taxAmount") ?? 0),
          notes: String(formData.get("notes") ?? "").trim() || undefined
        })
      });
      setMessage("Credit note issued.");
      await loadInvoices();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Unable to issue credit note.");
    }
  }

  return (
    <SiteFrame>
      <section className="page-hero compact-hero">
        <div className="page-copy">
          <div className="eyebrow">{t("invoicing.eyebrow")}</div>
          <h1>{t("invoicing.hero_title")}</h1>
          <p>{t("invoicing.hero_body")}</p>
          <div className="hero-actions">
            <Link className="button button-primary" href="/workspace/books">{t("invoicing.open_books")}</Link>
            <Link className="button button-secondary" href="/workspace">{t("invoicing.back_to_workspace")}</Link>
          </div>
        </div>
        <div className="page-visual page-image-card">
          <Image
            src="/assets/generated/Premium_accounting_and_finance_software_visual_for_85cc2f23ee.jpeg"
            alt="StepUp Invoicing"
            width={960}
            height={720}
          />
        </div>
      </section>

      <section className="section workspace-grid">
        <article className="panel auth-card">
          <div className="eyebrow">{t("invoicing.summary")}</div>
          <h2>{t("invoicing.snapshot")}</h2>
          <div className="workspace-metrics">
            <div><strong>{t("invoicing.invoices")}</strong><p>{summary?.totalInvoices ?? 0}</p></div>
            <div><strong>{t("invoicing.outstanding")}</strong><p>{summary?.outstandingAmount ?? 0}</p></div>
            <div><strong>{t("invoicing.paid")}</strong><p>{summary?.paid ?? 0}</p></div>
            <div><strong>{t("invoicing.overdue")}</strong><p>{summary?.overdue ?? 0}</p></div>
            <div><strong>Reminder due</strong><p>{collections?.reminderDue ?? 0}</p></div>
            <div><strong>Credit adjusted</strong><p>{collections?.creditAdjusted ?? 0}</p></div>
          </div>
          <div className="workspace-list">
            <div className="workspace-list-item">
              <div>
                <strong>Ops queue</strong>
                <p>Invoices with collection, reminder, or readiness issues.</p>
              </div>
              <span>{opsQueue?.critical ?? 0} / {opsQueue?.high ?? 0}</span>
            </div>
            <div className="workspace-list-item">
              <div>
                <strong>Collections control</strong>
                <p>Reminder cadence, overdue posture, and credit-adjusted outstanding balances.</p>
              </div>
              <span>{collections?.overdue ?? 0} / {collections?.expiredLinks ?? 0}</span>
            </div>
          </div>
          <div className="hero-actions">
            <button className="button button-secondary" type="button" onClick={() => void handleCollectionSweep()}>Run collection sweep</button>
          </div>
        </article>

        <article className="panel auth-card">
          <div className="eyebrow">{t("invoicing.create_invoice")}</div>
          <h2>{t("invoicing.issue_invoice")}</h2>
          <form className="auth-form workspace-form" onSubmit={(event) => void handleCreateInvoice(event)}>
            <label className="field"><span>{t("invoicing.invoice_number")}</span><input name="invoiceNumber" placeholder="INV-2026-001" required /></label>
            <label className="field"><span>{t("invoicing.customer_name")}</span><input name="customerName" placeholder="Acme Industries" required /></label>
            <label className="field"><span>{t("invoicing.customer_email")}</span><input name="customerEmail" placeholder="accounts@acme.com" /></label>
            <label className="field"><span>{t("invoicing.due_date")}</span><input name="dueDate" placeholder="2026-03-31T00:00:00.000Z" /></label>
            <label className="field"><span>{t("invoicing.notes")}</span><textarea name="notes" rows={3} placeholder="Payment due within 15 days." /></label>
            <div className="workspace-wide">
              <div className="hero-actions" style={{ justifyContent: "space-between" }}>
                <div className="eyebrow">Line items</div>
                <button className="button button-secondary" type="button" onClick={() => addDraftLineItem()}>
                  Add line
                </button>
              </div>
              <div className="workspace-list">
                {draftItems.map((item, index) => (
                  <div key={item.id} className="workspace-list-item" style={{ alignItems: "stretch" }}>
                    <div className="workspace-wide" style={{ width: "100%" }}>
                      <strong>Line {index + 1}</strong>
                      <div className="workspace-grid" style={{ gridTemplateColumns: "2fr 1fr 0.7fr 0.8fr 0.8fr", gap: "0.75rem", marginTop: "0.75rem" }}>
                        <label className="field"><span>{t("invoicing.line_description")}</span><input value={item.description} onChange={(event) => updateDraftItem(item.id, { description: event.target.value })} placeholder="Consulting retainer" required /></label>
                        <label className="field"><span>HSN/SAC</span><input value={item.hsnSacCode} onChange={(event) => updateDraftItem(item.id, { hsnSacCode: event.target.value })} placeholder="9983" /></label>
                        <label className="field"><span>{t("invoicing.quantity")}</span><input value={item.quantity} onChange={(event) => updateDraftItem(item.id, { quantity: Number(event.target.value) })} type="number" min={1} /></label>
                        <label className="field"><span>{t("invoicing.unit_price")}</span><input value={item.unitPrice} onChange={(event) => updateDraftItem(item.id, { unitPrice: Number(event.target.value) })} type="number" min={0} /></label>
                        <label className="field"><span>{t("invoicing.tax_rate")}</span><input value={item.taxRate} onChange={(event) => updateDraftItem(item.id, { taxRate: Number(event.target.value) })} type="number" min={0} max={100} /></label>
                      </div>
                      <div className="hero-actions" style={{ justifyContent: "space-between", marginTop: "0.75rem" }}>
                        <span className="muted">Est. line total: {(item.quantity * item.unitPrice * (1 + item.taxRate / 100)).toFixed(2)}</span>
                        <button className="button button-secondary" type="button" onClick={() => removeDraftLineItem(item.id)} disabled={draftItems.length === 1}>
                          Remove line
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
            {message ? <p className="muted">{message}</p> : null}
            <button className="button button-secondary" type="submit">{t("invoicing.create_invoice_action")}</button>
            <div className="workspace-metrics">
              <div><strong>Draft subtotal</strong><p>{draftSubtotal.toFixed(2)}</p></div>
              <div><strong>Draft tax</strong><p>{draftTax.toFixed(2)}</p></div>
              <div><strong>Draft total</strong><p>{draftTotal.toFixed(2)}</p></div>
              <div><strong>Lines</strong><p>{draftItems.length}</p></div>
            </div>
          </form>
        </article>

        <article className="panel auth-card workspace-wide">
          <div className="eyebrow">{t("invoicing.invoices")}</div>
          <h2>{activeInvoice?.invoiceNumber ?? t("invoicing.choose_invoice")}</h2>
          <div className="workspace-list">
            {invoices.length ? invoices.map((invoice) => (
              <button
                key={invoice.id}
                type="button"
                className={`workspace-list-item workspace-list-button${activeInvoice?.id === invoice.id ? " is-active" : ""}`}
                onClick={() => setActiveInvoiceId(invoice.id)}
              >
                <div>
                  <strong>{invoice.invoiceNumber} - {invoice.customerName}</strong>
                  <p>{invoice.currency} {invoice.totalAmount} | Due {invoice.dueDate ? new Date(invoice.dueDate).toLocaleDateString() : "--"}</p>
                </div>
                <span>{invoice.status}</span>
              </button>
            )) : <p className="muted">{loading ? t("invoicing.loading_invoices") : t("invoicing.no_invoices")}</p>}
          </div>
          {activeInvoice ? (
            <>
              <div className="hero-actions">
                <button className="button button-primary" type="button" onClick={() => void handleStatusUpdate("SENT")}>{t("invoicing.mark_sent")}</button>
                <button className="button button-secondary" type="button" onClick={() => void handleStatusUpdate("PAID")}>{t("invoicing.mark_paid")}</button>
                <button className="button button-secondary" type="button" onClick={() => void handleStatusUpdate("OVERDUE")}>{t("invoicing.mark_overdue")}</button>
                <button className="button button-secondary" type="button" onClick={() => void handleGeneratePdf()}>Generate PDF</button>
                <button className="button button-secondary" type="button" onClick={() => void handleCreatePaymentLink()}>Create payment link</button>
                {activeInvoice.paymentLinkUrl && activeInvoice.status !== "PAID" ? (
                  <button className="button button-secondary" type="button" onClick={() => void handleVerifyPayment()}>
                    Verify payment
                  </button>
                ) : null}
                <button className="button button-secondary" type="button" onClick={() => void handleSendReminder()}>Queue reminder</button>
                {activeInvoice.pdfUrl ? (
                  <a className="button button-secondary" href={activeInvoice.pdfUrl} target="_blank" rel="noreferrer">
                    Open PDF
                  </a>
                ) : null}
                {activeInvoice.paymentLinkUrl ? (
                  <a className="button button-secondary" href={activeInvoice.paymentLinkUrl} target="_blank" rel="noreferrer">
                    Open payment link
                  </a>
                ) : null}
              </div>
              <div className="workspace-list">
                <div className="workspace-list-item">
                  <div>
                    <strong>Invoice readiness</strong>
                    <p>{readiness?.blockers.length ? readiness.blockers.join(" ") : "No hard blockers."}</p>
                    <p>{readiness?.warnings.length ? readiness.warnings.join(" ") : "No warnings."}</p>
                    <p>{readiness?.recommendedActions.length ? readiness.recommendedActions.join(" ") : "No extra action suggested."}</p>
                  </div>
                  <span>{readiness?.canSend ? "Send OK" : "Hold"} / {readiness?.canCollect ? "Collect OK" : "Hold"}</span>
                </div>
                <div className="workspace-list-item">
                  <div>
                    <strong>Accounting summary</strong>
                    <p>
                      {accountingSummary?.journalCount
                        ? `${accountingSummary.journalCount} journals posted for ${accountingSummary.invoiceNumber}.`
                        : "No journal activity posted yet for this invoice."}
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
              </div>
              <div className="workspace-metrics">
                <div><strong>Subtotal</strong><p>{activeInvoice.currency} {activeInvoice.subtotal}</p></div>
                <div><strong>Tax</strong><p>{activeInvoice.currency} {activeInvoice.taxAmount}</p></div>
                <div><strong>Total</strong><p>{activeInvoice.currency} {activeInvoice.totalAmount}</p></div>
                <div><strong>Credited</strong><p>{activeInvoice.currency} {(activeInvoice.creditNotes ?? []).reduce((sum, note) => sum + note.totalAmount, 0)}</p></div>
                <div><strong>Email</strong><p>{activeInvoice.customerEmail ?? "--"}</p></div>
                <div><strong>Payment</strong><p>{activeInvoice.paymentProvider ?? "--"} {activeInvoice.paymentLinkStatus ? `| ${activeInvoice.paymentLinkStatus}` : ""}</p></div>
                <div><strong>Expires</strong><p>{activeInvoice.paymentLinkExpiresAt ? new Date(activeInvoice.paymentLinkExpiresAt).toLocaleDateString() : "--"}</p></div>
                <div><strong>Txn</strong><p>{activeInvoice.paymentTransactionId ?? "--"}</p></div>
                <div><strong>Captured</strong><p>{activeInvoice.paymentCapturedAt ? new Date(activeInvoice.paymentCapturedAt).toLocaleString() : "--"}</p></div>
                <div><strong>Collection stage</strong><p>{activeInvoice.collectionStage ?? "--"}</p></div>
                <div><strong>Next reminder</strong><p>{activeInvoice.nextReminderAt ? new Date(activeInvoice.nextReminderAt).toLocaleString() : "--"}</p></div>
              </div>
              <form className="auth-form workspace-form" onSubmit={(event) => void handleCreateCreditNote(event)}>
                <label className="field"><span>Credit note number</span><input name="creditNoteNumber" placeholder="CN-2026-001" required /></label>
                <label className="field"><span>Reason</span><input name="reason" placeholder="Pricing correction" required /></label>
                <label className="field"><span>Amount</span><input name="amount" type="number" min={0} step="0.01" required /></label>
                <label className="field"><span>Tax amount</span><input name="taxAmount" type="number" min={0} step="0.01" defaultValue={0} /></label>
                <label className="field"><span>Notes</span><textarea name="notes" rows={2} placeholder="Customer-approved credit adjustment." /></label>
                <button className="button button-secondary" type="submit">Issue credit note</button>
              </form>
              <div className="workspace-list">
                <div className="workspace-list-item">
                  <div>
                    <strong>Collections drilldown</strong>
                    <p>Net outstanding posture after reminders, overdue rules, and credit notes.</p>
                  </div>
                  <span>{collections?.total ?? 0}</span>
                </div>
                {collections?.items.length ? collections.items.map((item) => (
                  <div className="workspace-list-item" key={`collections-${item.id}`}>
                    <div>
                      <strong>{item.invoiceNumber} - {item.customerName}</strong>
                      <p>{item.collectionStage} | Outstanding {item.outstandingAmount} | Credited {item.creditedAmount}</p>
                      <p>{item.reasons.length ? item.reasons.join(" ") : "No collection issues."}</p>
                    </div>
                    <div className="hero-actions">
                      <span>{item.nextReminderAt ? new Date(item.nextReminderAt).toLocaleDateString() : "No reminder"}</span>
                      <button className="button button-secondary" type="button" onClick={() => setActiveInvoiceId(item.id)}>Focus</button>
                    </div>
                  </div>
                )) : <p className="muted">No collection issues right now.</p>}
              </div>
              <div className="workspace-list">
                <div className="workspace-list-item">
                  <div>
                    <strong>Credit notes</strong>
                    <p>Commercial adjustments posted back into receivables and revenue.</p>
                  </div>
                  <span>{activeInvoice.creditNotes?.length ?? 0}</span>
                </div>
                {activeInvoice.creditNotes?.length ? activeInvoice.creditNotes.map((note) => (
                  <div className="workspace-list-item" key={note.id}>
                    <div>
                      <strong>{note.creditNoteNumber}</strong>
                      <p>{note.reason}</p>
                      <p>{new Date(note.createdAt).toLocaleDateString()}</p>
                    </div>
                    <span>{activeInvoice.currency} {note.totalAmount}</span>
                  </div>
                )) : <p className="muted">No credit notes issued for this invoice.</p>}
              </div>
              {accountingSummary ? (
                <div className="workspace-list">
                  <div className="workspace-list-item">
                    <div>
                      <strong>Posted accounts</strong>
                      <p>Accounts impacted by invoice issue and settlement for this invoice reference.</p>
                    </div>
                    <span>{accountingSummary.accountLines.length}</span>
                  </div>
                  {accountingSummary.accountLines.map((line) => (
                    <div className="workspace-list-item" key={line.accountId}>
                      <div>
                        <strong>{line.code} - {line.name}</strong>
                        <p>{line.category} | Balance {line.balance}</p>
                      </div>
                      <span>Dr {line.debit} / Cr {line.credit}</span>
                    </div>
                  ))}
                  {accountingSummary.journals.map((journal, index) => (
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
                  ))}
                </div>
              ) : null}
              <div className="workspace-list">
                {activeInvoice.items.map((item) => (
                  <div className="workspace-list-item" key={item.id}>
                    <div>
                      <strong>{item.description}</strong>
                      <p>{item.quantity} x {item.unitPrice} | Tax {item.taxRate}% | HSN/SAC {item.hsnSacCode ?? "--"}</p>
                    </div>
                    <span>{item.lineTotal}</span>
                  </div>
                ))}
              </div>
              <div className="workspace-list">
                <div className="workspace-list-item">
                  <div>
                    <strong>Invoice ops queue</strong>
                    <p>Drafts, overdue invoices, and collection blockers that still need action.</p>
                  </div>
                  <span>{opsQueue?.total ?? 0}</span>
                </div>
                {opsQueue?.items.length ? opsQueue.items.map((item) => (
                  <div className="workspace-list-item" key={`ops-${item.id}`}>
                    <div>
                      <strong>{item.invoiceNumber} - {item.customerName}</strong>
                      <p>{item.status} | {item.totalAmount}</p>
                      <p>{item.reasons.join(" ")}</p>
                    </div>
                    <div className="hero-actions">
                      <span>{item.priority}</span>
                      <button className="button button-secondary" type="button" onClick={() => setActiveInvoiceId(item.id)}>Focus</button>
                    </div>
                  </div>
                )) : <p className="muted">No invoice ops issues right now.</p>}
              </div>
            </>
          ) : null}
        </article>
      </section>
    </SiteFrame>
  );
}
