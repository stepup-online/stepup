import type { Metadata } from "next";
import Link from "next/link";
import { SiteFrame } from "../../components/site-frame";

export const metadata: Metadata = {
  title: "StepUp Blog & Business Guides | StepUp",
  description:
    "Read the latest blogs, guides, and tutorials for scaling your business with StepUp. We cover invoicing, GST, HR, marketing, and more.",
  alternates: {
    canonical: "/blog",
  },
};

export default function BlogIndexPage() {
  return (
    <SiteFrame>
      <div className="panel seo-article">
        <div className="eyebrow">StepUp Blog</div>
        <h1>Business Insights, Guides, and Tutorials</h1>
        <p>
          Discover actionable advice to grow your business, manage compliance,
          and scale operations smoothly.
        </p>

        <div
          style={{
            marginTop: "2rem",
            display: "flex",
            flexDirection: "column",
            gap: "1rem",
          }}
        >
          <div
            style={{
              border: "1px solid #eee",
              padding: "1.5rem",
              borderRadius: "8px",
            }}
          >
            <h2>
              <Link
                href="/blog/gst-invoice-format-india"
                style={{ textDecoration: "none", color: "inherit" }}
              >
                GST Invoice Format in India
              </Link>
            </h2>
            <p style={{ marginTop: "0.5rem", color: "#555" }}>
              Learn the mandatory fields to include in your GST invoice and stay
              compliant.
            </p>
          </div>

          <div
            style={{
              border: "1px solid #eee",
              padding: "1.5rem",
              borderRadius: "8px",
            }}
          >
            <h2>
              <Link
                href="/blog/how-to-create-gst-invoice"
                style={{ textDecoration: "none", color: "inherit" }}
              >
                How to Create a GST Invoice
              </Link>
            </h2>
            <p style={{ marginTop: "0.5rem", color: "#555" }}>
              A step-by-step guide to generating GST invoices effortlessly with
              StepUp.
            </p>
          </div>
        </div>
      </div>
    </SiteFrame>
  );
}
