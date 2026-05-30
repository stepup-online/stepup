import type { Metadata } from "next";
import Link from "next/link";
import { SiteFrame } from "../../../components/site-frame";
import { JsonLd } from "../../../components/json-ld";

export const metadata: Metadata = {
  title: "What is HSN Code in GST? Complete Guide | StepUp",
  description:
    "Learn what HSN code is, why it's required for GST invoices, and how to find the right HSN or SAC code for your goods and services.",
  alternates: {
    canonical: "/blog/what-is-hsn-code",
  },
};

export default function WhatIsHsnCodePage() {
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: "What is HSN Code in GST? Complete Guide",
    description:
      "Learn what HSN code is, why it's required for GST invoices, and how to find the right HSN or SAC code for your goods and services.",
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
      "@id": "https://stepup-online.net/blog/what-is-hsn-code",
    },
  };

  return (
    <SiteFrame>
      <JsonLd data={jsonLd} />
      <article className="panel legal-page seo-article">
        <div className="eyebrow">StepUp Blog</div>
        <h1>What is an HSN Code in GST?</h1>
        <p>
          HSN (Harmonized System of Nomenclature) is an internationally accepted
          coding system used to classify goods. Under the GST regime in India,
          HSN codes are mandatory for businesses to classify their products and
          determine the applicable GST rate.
        </p>

        <h2>Why are HSN Codes Important?</h2>
        <ul>
          <li>
            <strong>Tax Calculation:</strong> The HSN code determines the GST
            rate (e.g., 5%, 12%, 18%, 28%) applicable to a specific product.
          </li>
          <li>
            <strong>Compliance:</strong> Mentioning HSN codes on tax invoices
            and GST returns (GSTR-1) is mandatory based on a
            businessbusiness'sapos;s turnover.
          </li>
          <li>
            <strong>International Trade:</strong> Since it's an international
            system, HSN codes make import and export processes smoother.
          </li>
        </ul>

        <h2>Difference between HSN and SAC</h2>
        <p>
          While HSN codes are used to classify <strong>goods</strong>, SAC
          (Services Accounting Code) is used to classify{" "}
          <strong>services</strong>. Both serve the same purpose of
          standardizing classification and identifying the correct tax rate.
        </p>

        <h2>How many digits should an HSN code have?</h2>
        <p>
          The requirement depends on your Annual Aggregate Turnover (AATO) in
          the preceding financial year:
        </p>
        <ul>
          <li>
            <strong>Turnover up to ₹5 crores:</strong> 4-digit HSN code is
            mandatory for B2B invoices. Optional for B2C.
          </li>
          <li>
            <strong>Turnover more than ₹5 crores:</strong> 6-digit HSN code is
            mandatory for all invoices.
          </li>
          <li>
            <strong>Import/Export:</strong> 8-digit HSN code is mandatory for
            all import and export transactions.
          </li>
        </ul>

        <p className="mt-8">
          Make invoicing easier. StepUp's free GST invoice generator lets you
          easily add HSN and SAC codes to your invoices and automatically
          calculates the correct taxes.
        </p>
        <p>
          <Link className="button button-primary" href="/gst-invoice">
            Generate GST Invoice Now
          </Link>
        </p>
      </article>
    </SiteFrame>
  );
}
