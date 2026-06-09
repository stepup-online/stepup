import type { Metadata } from "next";
import Link from "next/link";
import { SiteFrame } from "../../../components/site-frame";

export const metadata: Metadata = {
  title: "Top Invoicing Mistakes to Avoid | StepUp",
  description:
    "Learn the most common invoicing mistakes businesses make and how to avoid them for faster payments.",
  alternates: {
    canonical: "/blog/top-invoicing-mistakes"
  }
};

const mistakes = [
  "Missing or incorrect GSTIN numbers.",
  "Applying the wrong state code for IGST vs CGST/SGST.",
  "Vague item descriptions.",
  "Forgetting to include clear payment terms and due dates.",
  "Calculation errors in totals or tax splits."
];

export default function TopInvoicingMistakesPage() {
  return (
    <SiteFrame>
      <article className="panel legal-page seo-article">
        <div className="eyebrow">StepUp Blog</div>
        <h1>Top Invoicing Mistakes to Avoid</h1>
        <p>
          An incorrect invoice doesn't just look unprofessional; it delays your payments and complicates your
          tax filings. Here are the top mistakes you need to watch out for.
        </p>
        <ol className="seo-steps">
          {mistakes.map((mistake) => (
            <li key={mistake}>{mistake}</li>
          ))}
        </ol>
        <p>
          <Link className="button button-primary" href="/gst-invoice">Use our error-free invoice generator</Link>
        </p>
      </article>
    </SiteFrame>
  );
}
