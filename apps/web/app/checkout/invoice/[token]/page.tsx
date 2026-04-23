"use client";

import Link from "next/link";
import { use, useEffect, useState } from "react";
import { SiteFrame } from "../../../../components/site-frame";

type PublicInvoicePaymentPage = {
  id: string;
  publicPaymentToken: string | null;
  invoiceNumber: string;
  customerName: string;
  customerEmail: string | null;
  status: "DRAFT" | "SENT" | "PAID" | "OVERDUE" | "VOID";
  currency: string;
  subtotal: number;
  taxAmount: number;
  totalAmount: number;
  dueDate: string | null;
  paymentProvider: string;
  paymentReference: string | null;
  paymentLinkUrl: string | null;
  paymentLinkStatus: string | null;
  paymentLinkExpiresAt: string | null;
};

export default function PublicInvoiceCheckoutPage({
  params
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = use(params);
  const [invoice, setInvoice] = useState<PublicInvoicePaymentPage | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [verifying, setVerifying] = useState(false);

  async function loadPage(currentToken: string) {
    const response = await fetch(`/api/v1/public/invoicing/payment-pages/${currentToken}`, {
      credentials: "same-origin"
    });
    const body = await response.json();
    if (!response.ok) {
      throw new Error(body?.message ?? "Unable to load invoice payment page.");
    }

    setInvoice(body as PublicInvoicePaymentPage);
    return body as PublicInvoicePaymentPage;
  }

  useEffect(() => {
    if (!token) return;

    setLoading(true);
    void loadPage(token)
      .then(async () => {
        const search = new URLSearchParams(window.location.search);
        if (search.get("verify") !== "1") return;

        setVerifying(true);
        const verifyResponse = await fetch(`/api/v1/public/invoicing/payment-pages/${token}/verify`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            razorpayPaymentId: search.get("razorpay_payment_id") ?? undefined,
            razorpayPaymentLinkId: search.get("razorpay_payment_link_id") ?? undefined,
            razorpayPaymentLinkReferenceId:
              search.get("razorpay_payment_link_reference_id") ?? undefined,
            razorpayPaymentLinkStatus: search.get("razorpay_payment_link_status") ?? undefined,
            razorpaySignature: search.get("razorpay_signature") ?? undefined
          })
        });
        const verifyBody = await verifyResponse.json();
        if (!verifyResponse.ok) {
          throw new Error(verifyBody?.message ?? "Unable to verify invoice payment.");
        }

        setMessage("Invoice payment verified successfully.");
        await loadPage(token);
      })
      .catch((error) => {
        setMessage(error instanceof Error ? error.message : "Unable to load invoice payment page.");
      })
      .finally(() => {
        setVerifying(false);
        setLoading(false);
      });
  }, [token]);

  async function handleMockPayment() {
    if (!token) return;
    setVerifying(true);
    setMessage("Recording invoice payment...");

    try {
      const response = await fetch(`/api/v1/public/invoicing/payment-pages/${token}/verify`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({})
      });
      const body = await response.json();
      if (!response.ok) {
        throw new Error(body?.message ?? "Unable to complete invoice payment.");
      }

      setMessage("Invoice payment recorded successfully.");
      await loadPage(token);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Unable to complete invoice payment.");
    } finally {
      setVerifying(false);
    }
  }

  return (
    <SiteFrame>
      <section className="page-hero compact-hero">
        <div className="page-copy">
          <div className="eyebrow">StepUp Invoicing</div>
          <h1>{invoice ? `Pay invoice ${invoice.invoiceNumber}` : "Hosted invoice payment"}</h1>
          <p>
            {invoice
              ? `Review the invoice for ${invoice.customerName} and complete payment through the hosted StepUp flow.`
              : "Loading invoice payment details."}
          </p>
          <div className="hero-actions">
            <Link className="button button-secondary" href="/pricing">
              Back to StepUp
            </Link>
          </div>
        </div>
      </section>

      <section className="section workspace-grid">
        <article className="panel auth-card">
          <div className="eyebrow">Invoice details</div>
          <h2>{invoice ? `${invoice.currency} ${invoice.totalAmount}` : "Loading..."}</h2>
          <div className="workspace-metrics">
            <div><strong>Customer</strong><p>{invoice?.customerName ?? "--"}</p></div>
            <div><strong>Status</strong><p>{invoice?.status ?? "--"}</p></div>
            <div><strong>Subtotal</strong><p>{invoice ? `${invoice.currency} ${invoice.subtotal}` : "--"}</p></div>
            <div><strong>Tax</strong><p>{invoice ? `${invoice.currency} ${invoice.taxAmount}` : "--"}</p></div>
            <div><strong>Total</strong><p>{invoice ? `${invoice.currency} ${invoice.totalAmount}` : "--"}</p></div>
            <div><strong>Due date</strong><p>{invoice?.dueDate ? new Date(invoice.dueDate).toLocaleDateString() : "Not set"}</p></div>
          </div>
        </article>

        <article className="panel auth-card">
          <div className="eyebrow">Payment</div>
          <h2>Hosted settlement</h2>
          <p className="muted">
            {invoice?.paymentProvider === "RAZORPAY"
              ? "Complete payment through the provider link and return here for verification."
              : "This tenant is using mock invoice checkout mode locally. Use the action below to simulate settlement."}
          </p>
          <div className="workspace-note-grid">
            <p><strong>Provider:</strong> {invoice?.paymentProvider ?? "--"}</p>
            <p><strong>Link status:</strong> {invoice?.paymentLinkStatus ?? "Not generated"}</p>
            <p><strong>Reference:</strong> {invoice?.paymentReference ?? "Not assigned"}</p>
            <p><strong>Expires:</strong> {invoice?.paymentLinkExpiresAt ? new Date(invoice.paymentLinkExpiresAt).toLocaleString() : "Not set"}</p>
          </div>
          {message ? <p className="muted">{message}</p> : null}
          {loading ? <p className="muted">Loading invoice payment page...</p> : null}
          {invoice?.paymentProvider === "RAZORPAY" &&
          invoice.paymentLinkStatus !== "PAID" &&
          invoice.status !== "PAID" &&
          invoice.paymentLinkUrl ? (
            <a className="button button-primary" href={invoice.paymentLinkUrl} target="_blank" rel="noreferrer">
              Open secure payment link
            </a>
          ) : null}
          {invoice?.paymentProvider !== "RAZORPAY" && invoice?.status !== "PAID" ? (
            <button className="button button-primary" type="button" disabled={verifying} onClick={() => void handleMockPayment()}>
              {verifying ? "Processing..." : "Complete mock payment"}
            </button>
          ) : null}
          {invoice?.status === "PAID" ? (
            <p className="muted">This invoice has already been settled.</p>
          ) : null}
        </article>
      </section>
    </SiteFrame>
  );
}
