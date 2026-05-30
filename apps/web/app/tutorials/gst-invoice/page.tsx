import type { Metadata } from "next";
import Link from "next/link";
import { SiteFrame } from "../../../components/site-frame";
import { JsonLd } from "../../../components/json-ld";

export const metadata: Metadata = {
  title: "GST Invoice Tutorial: How to Generate Invoices Easily | StepUp",
  description:
    "A complete tutorial on how to generate GST invoices online using StepUp's free GST invoice generator.",
  alternates: {
    canonical: "/tutorials/gst-invoice",
  },
};

export default function GstInvoiceTutorialPage() {
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: "GST Invoice Tutorial: How to Generate Invoices Easily",
    description:
      "A complete tutorial on how to generate GST invoices online using StepUp's free GST invoice generator.",
    author: {
      "@type": "Organization",
      name: "StepUp",
    },
    publisher: {
      "@type": "Organization",
      name: "StepUp",
      logo: {
        "@type": "ImageObject",
        url: "https://stepup-online.net/logo.png",
      },
    },
    mainEntityOfPage: {
      "@type": "WebPage",
      "@id": "https://stepup-online.net/tutorials/gst-invoice",
    },
  };

  return (
    <SiteFrame>
      <JsonLd data={jsonLd} />
      <article className="panel legal-page seo-article">
        <div className="eyebrow">StepUp Tutorials</div>
        <h1>GST Invoice Tutorial: How to Generate Invoices Easily</h1>
        <p>
          Generating a GST invoice doesn&apos;t have to be complicated. In this
          tutorial, we will walk you through the process of creating a
          professional, compliant GST invoice using our free tool.
        </p>

        <h2>1. Enter Your Details</h2>
        <p>
          Start by filling in your company details. This includes your business
          name, address, GSTIN, and the state you operate from. The state code
          is crucial for determining the correct tax type.
        </p>

        <h2>2. Add Customer Details</h2>
        <p>
          Next, enter your customer&apos;s information. If they are a registered
          business, make sure to include their GSTIN. Their state will help the
          system decide between CGST/SGST and IGST.
        </p>

        <h2>3. Add Line Items</h2>
        <p>
          List the products or services you are billing for. For each item,
          include the HSN or SAC code, quantity, price, and the applicable GST
          rate (e.g., 5%, 12%, 18%).
        </p>

        <h2>4. Review and Download</h2>
        <p>
          Once all items are added, review the invoice. The system will
          automatically calculate the taxes and totals. You can then download
          the invoice as a PDF, ready to be sent to your customer.
        </p>

        <p className="mt-8">Ready to try it yourself?</p>
        <p>
          <Link className="button button-primary" href="/gst-invoice">
            Open the Free GST Invoice Generator
          </Link>
        </p>
      </article>
    </SiteFrame>
  );
}
