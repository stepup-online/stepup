import type { Metadata } from "next";
import Link from "next/link";
import { SiteFrame } from "../../../components/site-frame";

export const metadata: Metadata = {
  title: "How to Create a GST Invoice Online | StepUp",
  description:
    "Step-by-step guide to creating a GST invoice online, including seller details, buyer details, HSN codes, tax splits, and PDF download.",
  alternates: {
    canonical: "/blog/how-to-create-gst-invoice"
  }
};

const steps = [
  "Enter your seller details including legal business name, GSTIN, address, and state.",
  "Add the buyer details and their GSTIN if they are registered.",
  "Set invoice number, invoice date, and due date.",
  "Add line items with description, HSN or SAC code, quantity, rate, discount, and GST rate.",
  "Review the tax split to confirm whether the invoice uses CGST and SGST or IGST.",
  "Download the final PDF and save the invoice draft for later reuse."
];

export default function HowToCreateGstInvoicePage() {
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Article',
    headline: 'How to create a GST invoice online in 6 simple steps',
    description: 'Step-by-step guide to creating a GST invoice online, including seller details, buyer details, HSN codes, tax splits, and PDF download.',
    author: {
      '@type': 'Organization',
      name: 'StepUp',
    },
    publisher: {
      '@type': 'Organization',
      name: 'StepUp',
      logo: {
        '@type': 'ImageObject',
        url: 'https://stepup-online.net/logo.png',
      },
    },
  };

  return (
    <SiteFrame>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <article className="panel legal-page seo-article">
        <div className="eyebrow">StepUp Blog</div>
        <h1>How to create a GST invoice online in 6 simple steps</h1>
        <p>
          A fast invoice flow matters because most small teams do not have time to clean up broken templates later.
          The best workflow is one that calculates tax in real time, previews the final invoice, and exports a PDF
          immediately.
        </p>
        <ol className="seo-steps">
          {steps.map((step) => (
            <li key={step}>{step}</li>
          ))}
        </ol>
        <h2>Common mistakes to avoid</h2>
        <p>
          Do not skip the buyer state, because that field drives the tax split. Do not forget the HSN or SAC
          classification, and do not leave invoice numbering unmanaged if you issue many bills across teams.
        </p>
        <p>
          <Link className="button button-primary" href="/gst-invoice">Open the free GST invoice generator</Link>
        </p>
      </article>
    </SiteFrame>
  );
}
