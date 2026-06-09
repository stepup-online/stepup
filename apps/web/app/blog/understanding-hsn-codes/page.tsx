import type { Metadata } from "next";
import Link from "next/link";
import { SiteFrame } from "../../../components/site-frame";

export const metadata: Metadata = {
  title: "Understanding HSN and SAC Codes | StepUp",
  description:
    "A complete guide to understanding HSN and SAC codes for your GST invoices.",
  alternates: {
    canonical: "/blog/understanding-hsn-codes"
  }
};

const sections = [
  "What is an HSN code and why is it required?",
  "The difference between HSN for goods and SAC for services.",
  "How HSN codes dictate GST tax brackets.",
  "Common mistakes when classifying your products."
];

export default function UnderstandingHsnCodesPage() {
  return (
    <SiteFrame>
      <article className="panel legal-page seo-article">
        <div className="eyebrow">StepUp Blog</div>
        <h1>Understanding HSN and SAC Codes for GST Invoices</h1>
        <p>
          Properly classifying your products and services is critical for GST compliance. HSN and SAC codes
          ensure you apply the correct tax rates and prevent filing errors.
        </p>
        <h2>Key Concepts</h2>
        <ul>
          {sections.map((section) => (
            <li key={section}>{section}</li>
          ))}
        </ul>
        <p>
          <Link className="button button-primary" href="/hsn-codes">Search HSN Codes</Link>
        </p>
      </article>
    </SiteFrame>
  );
}
