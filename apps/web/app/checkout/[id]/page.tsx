"use client";

import Link from "next/link";
import { use, useEffect, useState } from "react";
import { SiteFrame } from "../../../components/site-frame";

type PublicCheckoutPage = {
  id: string;
  name: string;
  purpose: string;
  amount: number;
  currency: string;
  status: "DRAFT" | "LIVE" | "PAID" | "EXPIRED";
  receiptMode: string;
  paymentProvider: string;
  paymentReference: string | null;
  paymentLinkUrl: string | null;
  paymentLinkStatus: string | null;
  paymentLinkExpiresAt: string | null;
  collectedAmount: number;
  outstandingAmount: number;
  collectionStatus: "OPEN" | "PARTIAL" | "COLLECTED";
};

export default function PublicCheckoutPage({
  params
}: {
  params: Promise<{ id: string }>;
}) {
  const { id: pageId } = use(params);
  const [page, setPage] = useState<PublicCheckoutPage | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [verifying, setVerifying] = useState(false);

  async function loadPage(currentId: string) {
    const response = await fetch(`/api/v1/public/checkout/pages/${currentId}`, {
      credentials: "same-origin"
    });

    const body = await response.json();
    if (!response.ok) {
      throw new Error(body?.message ?? "Unable to load checkout page.");
    }

    setPage(body as PublicCheckoutPage);
    return body as PublicCheckoutPage;
  }

  useEffect(() => {
    if (!pageId) return;

    setLoading(true);
    void loadPage(pageId)
      .then(async () => {
        const search = new URLSearchParams(window.location.search);
        if (search.get("verify") !== "1") return;

        setVerifying(true);
        const verifyResponse = await fetch(`/api/v1/public/checkout/pages/${pageId}/verify`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            payerName: search.get("name") ?? undefined,
            payerEmail: search.get("email") ?? undefined,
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
          throw new Error(verifyBody?.message ?? "Unable to verify checkout payment.");
        }

        setMessage("Payment verified and receipt recorded.");
        await loadPage(pageId);
      })
      .catch((error) => {
        setMessage(error instanceof Error ? error.message : "Unable to load checkout page.");
      })
      .finally(() => {
        setVerifying(false);
        setLoading(false);
      });
  }, [pageId]);

  async function handleMockPayment() {
    if (!page) return;
    setVerifying(true);
    setMessage("Recording payment...");

    try {
      const response = await fetch(`/api/v1/public/checkout/pages/${page.id}/verify`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          payerName: "Hosted checkout customer",
          amount: page.outstandingAmount,
          reference: `mock_checkout_${page.id}_${Date.now()}`,
          notes: "Mock hosted checkout settlement."
        })
      });
      const body = await response.json();
      if (!response.ok) {
        throw new Error(body?.message ?? "Unable to complete payment.");
      }

      setMessage("Payment recorded successfully.");
      await loadPage(page.id);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Unable to complete payment.");
    } finally {
      setVerifying(false);
    }
  }

  return (
    <SiteFrame>
      <section className="page-hero compact-hero">
        <div className="page-copy">
          <div className="eyebrow">StepUp Checkout</div>
          <h1>{page?.name ?? "Hosted payment page"}</h1>
          <p>
            {page?.purpose ??
              "Review the payment request, confirm collection status, and complete the hosted checkout flow."}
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
          <div className="eyebrow">Payment request</div>
          <h2>{page ? `${page.currency} ${page.amount}` : "Loading..."}</h2>
          <div className="workspace-metrics">
            <div><strong>Status</strong><p>{page?.status ?? "--"}</p></div>
            <div><strong>Collection</strong><p>{page?.collectionStatus ?? "--"}</p></div>
            <div><strong>Collected</strong><p>{page ? `${page.currency} ${page.collectedAmount}` : "--"}</p></div>
            <div><strong>Outstanding</strong><p>{page ? `${page.currency} ${page.outstandingAmount}` : "--"}</p></div>
            <div><strong>Receipt mode</strong><p>{page?.receiptMode ?? "--"}</p></div>
            <div><strong>Provider</strong><p>{page?.paymentProvider ?? "--"}</p></div>
          </div>
        </article>

        <article className="panel auth-card">
          <div className="eyebrow">Collection link</div>
          <h2>Hosted settlement</h2>
          <p className="muted">
            {page?.paymentProvider === "RAZORPAY"
              ? "Complete payment through the provider link and you will be returned here for verification."
              : "This tenant is using mock checkout mode locally. Use the action below to simulate a real collection."}
          </p>
          <div className="workspace-note-grid">
            <p><strong>Link status:</strong> {page?.paymentLinkStatus ?? "Not generated"}</p>
            <p><strong>Expires:</strong> {page?.paymentLinkExpiresAt ? new Date(page.paymentLinkExpiresAt).toLocaleString() : "Not set"}</p>
          </div>
          {message ? <p className="muted">{message}</p> : null}
          {loading ? <p className="muted">Loading hosted checkout...</p> : null}
          {page?.paymentProvider === "RAZORPAY" && page.paymentLinkStatus !== "PAID" && page.paymentLinkUrl ? (
            <a className="button button-primary" href={page.paymentLinkUrl} target="_blank" rel="noreferrer">
              Open secure payment link
            </a>
          ) : null}
          {page?.paymentProvider !== "RAZORPAY" && (page?.outstandingAmount ?? 0) > 0 ? (
            <button className="button button-primary" type="button" disabled={verifying} onClick={() => void handleMockPayment()}>
              {verifying ? "Processing..." : "Complete mock payment"}
            </button>
          ) : null}
          {page?.outstandingAmount === 0 ? (
            <p className="muted">This checkout page is fully settled.</p>
          ) : null}
        </article>
      </section>
    </SiteFrame>
  );
}
