import type { Metadata } from "next";
import Link from "next/link";
import { SiteFrame } from "../../../components/site-frame";
import { JsonLd } from "../../../components/json-ld";

export const metadata: Metadata = {
  title: "How to Manage HSN Codes for Your Business | StepUp",
  description:
    "Learn how to manage HSN codes effectively to ensure accurate GST billing and easy compliance.",
  alternates: {
    canonical: "/tutorials/manage-hsn-codes",
  },
};

export default function ManageHsnCodesTutorialPage() {
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: "How to Manage HSN Codes for Your Business",
    description:
      "Learn how to manage HSN codes effectively to ensure accurate GST billing and easy compliance.",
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
      "@id": "https://stepup-online.net/tutorials/manage-hsn-codes",
    },
  };

  return (
    <SiteFrame>
      <JsonLd data={jsonLd} />
      <article className="panel legal-page seo-article">
        <div className="eyebrow">StepUp Tutorials</div>
        <h1>How to Manage HSN Codes for Your Business</h1>
        <p>
          Managing HSN codes correctly is a vital part of GST compliance. In
          this tutorial, we will show you how to organize and use HSN codes for
          your products and services.
        </p>

        <h2>1. Identify Your Products</h2>
        <p>
          Make a list of all the products and services your business offers. For
          each item, you need to find the corresponding HSN (for goods) or SAC
          (for services) code.
        </p>

        <h2>2. Find the Correct Codes</h2>
        <p>
          Use our HSN Code search tool to find the exact code for your items.
          Make sure to note down the correct GST rate associated with that code,
          as this will be used for billing.
        </p>

        <h2>3. Update Your Inventory System</h2>
        <p>
          Add the HSN/SAC codes to your inventory management system or billing
          software. This ensures that every time you create an invoice, the
          correct code is automatically applied.
        </p>

        <h2>4. Stay Updated</h2>
        <p>
          GST rates and HSN classifications can change based on government
          notifications. It&apos;s important to review your codes periodically
          to ensure they are still accurate.
        </p>

        <p className="mt-8">Need help finding an HSN code?</p>
        <p>
          <Link className="button button-primary" href="/hsn-codes">
            Search HSN Codes
          </Link>
        </p>
      </article>
    </SiteFrame>
  );
}
