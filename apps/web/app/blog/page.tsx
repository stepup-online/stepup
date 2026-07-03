import type { Metadata } from "next";
import Link from "next/link";
import { SiteFrame } from "../../components/site-frame";

export const metadata: Metadata = {
  title: "StepUp Blog | Insights & Tutorials",
  description: "Read our latest articles, tutorials, and guides.",
  alternates: {
    canonical: "/blog"
  }
};

export default function BlogListingPage() {
  return (
    <SiteFrame>
      <article className="panel legal-page seo-article">
        <div className="eyebrow">StepUp Blog</div>
        <h1>Latest Articles &amp; Guides</h1>
        <ul style={{ listStyle: "none", padding: 0 }}>
          <li>
            <Link href="/blog/gst-invoice-format-india">
              <strong>GST Invoice Format in India</strong>
            </Link>
            <p>Learn the mandatory fields to include.</p>
          </li>
          <li>
            <Link href="/blog/how-to-create-gst-invoice">
              <strong>How to Create a GST Invoice Online</strong>
            </Link>
            <p>Step-by-step guide to creating a GST invoice online.</p>
          </li>
        </ul>
      </article>
    </SiteFrame>
  );
}
