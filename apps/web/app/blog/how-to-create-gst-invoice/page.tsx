import type { Metadata } from "next";
import Link from "next/link";
import { SiteFrame } from "../../../components/site-frame";

export const metadata: Metadata = {
  title: "How to create a GST invoice | StepUp",
  description:
    "A practical, step-by-step guide to generating a valid GST invoice, calculating taxes, and distributing it to clients.",
  alternates: {
    canonical: "/blog/how-to-create-gst-invoice"
  }
};

const schemaJson = {
  "@context": "https://schema.org",
  "@type": "BlogPosting",
  "headline": "How to create a GST invoice | StepUp",
  "description": "A practical, step-by-step guide to generating a valid GST invoice, calculating taxes, and distributing it to clients.",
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

const steps = [
  {
    title: "Gather business and buyer details",
    description:
      "You need the legal name, billing address, and GSTIN for both your business and the buyer. If the buyer is unregistered, you only need their name and address."
  },
  {
    title: "Determine the place of supply",
    description:
      "The place of supply determines whether the transaction is intra-state (CGST + SGST) or interstate (IGST). Usually, this is the buyer's shipping address."
  },
  {
    title: "Add line items with HSN/SAC codes",
    description:
      "Every product needs an HSN code, and every service needs an SAC code. These codes dictate the correct GST rate (e.g., 5%, 12%, 18%, or 28%)."
  },
  {
    title: "Calculate the taxable value and tax amounts",
    description:
      "Apply discounts first to get the taxable value. Then, apply the GST rate to that value. Never apply discounts after adding the tax."
  },
  {
    title: "Issue within the time limit",
    description:
      "For goods, issue the invoice before or at the time of delivery. For services, issue it within 30 days of the service being rendered."
  }
];

export default function HowToCreateGstInvoicePage() {
  return (
    <SiteFrame>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(schemaJson) }}
      />
      <article className="panel legal-page seo-article">
        <div className="eyebrow">StepUp Blog</div>
        <h1>How to create a GST invoice</h1>
        <p>
          Creating a compliant GST invoice is straightforward once you understand the core mechanics of place of supply
          and HSN codes. Whether you are using specialized software or creating invoices manually, follow these steps to
          ensure tax compliance.
        </p>

        <div className="steps-container my-8 flex flex-col gap-6">
          {steps.map((step, index) => (
            <div key={step.title} className="step flex gap-4">
              <div className="step-number flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-slate-100 font-semibold text-slate-700">
                {index + 1}
              </div>
              <div>
                <h3 className="mt-1 text-lg font-medium">{step.title}</h3>
                <p className="mt-1 text-slate-600">{step.description}</p>
              </div>
            </div>
          ))}
        </div>

        <h2>Automating the process</h2>
        <p>
          While manual calculation is possible for a few invoices a month, scaling a business requires automation. Good
          billing software will automatically maintain an item master with saved HSN codes, auto-detect whether to apply
          IGST or CGST/SGST based on the selected customer, and convert the total into words.
        </p>

        <p>
          <Link className="button button-primary" href="/gst-invoice">
            Create an invoice automatically
          </Link>
        </p>
      </article>
    </SiteFrame>
  );
}
