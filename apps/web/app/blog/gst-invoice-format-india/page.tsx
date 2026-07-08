import type { Metadata } from "next";
import Link from "next/link";
import { SiteFrame } from "../../../components/site-frame";

export const metadata: Metadata = {
  title: "GST Invoice Format in India (2026 Guide) | StepUp",
  description:
    "Learn the GST invoice format used in India, the mandatory fields to include, and how to create a compliant invoice quickly.",
  alternates: {
    canonical: "/blog/gst-invoice-format-india"
  }
};

const schemaJson = {
  "@context": "https://schema.org",
  "@type": "BlogPosting",
  "headline": "GST Invoice Format in India (2026 Guide) | StepUp",
  "description": "Learn the GST invoice format used in India, the mandatory fields to include, and how to create a compliant invoice quickly.",
  "image": "https://stepup-online.net/og-image.png",
  "author": {
    "@type": "Organization",
    "name": "StepUp"
  },
  "publisher": {
    "@type": "Organization",
    "name": "StepUp",
    "logo": {
      "@type": "ImageObject",
      "url": "https://stepup-online.net/logo.png"
    }
  }
};

const sections = [
  "Supplier legal name, address, GSTIN, and state code",
  "Unique invoice number and invoice date",
  "Recipient name, billing address, and GSTIN if registered",
  "HSN or SAC code for every item or service",
  "Taxable value, discount, GST rate, and tax split",
  "CGST and SGST for intra-state invoices, IGST for interstate invoices",
  "Grand total and payment due date"
];

export default function GstInvoiceFormatIndiaPage() {
  return (
    <SiteFrame>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(schemaJson) }}
      />
      <article className="panel legal-page seo-article">
        <div className="eyebrow">StepUp Blog</div>
        <h1>GST invoice format in India: the fields every invoice must include</h1>
        <p>
          A compliant GST invoice is not just a bill. It is the document that proves tax liability, supports input tax
          credit, and keeps your books clean. If even one critical field is missing, the invoice can create downstream
          accounting and compliance issues.
        </p>
        <h2>Mandatory GST invoice fields</h2>
        <ul>
          {sections.map((section) => (
            <li key={section}>{section}</li>
          ))}
        </ul>
        <h2>When to show CGST, SGST, or IGST</h2>
        <p>
          Use CGST plus SGST when seller and buyer are in the same state. Use IGST when the supply is interstate. A
          good invoice generator should handle that split automatically as soon as the state fields change.
        </p>
        <h2>Why HSN and SAC codes matter</h2>
        <p>
          HSN codes are used for goods and SAC codes for services. They help classify the supply correctly and apply
          the right GST rate. If your invoice workflow includes a searchable HSN directory, invoice creation becomes
          much faster and more accurate.
        </p>
        <p>
          <Link className="button button-primary" href="/gst-invoice">Create a GST invoice now</Link>
        </p>
      </article>
    </SiteFrame>
  );
}
