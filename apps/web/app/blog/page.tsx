import type { Metadata } from "next";
import Link from "next/link";
import { SiteFrame } from "../../components/site-frame";

export const metadata: Metadata = {
  title: "StepUp Blog | Insights & Guides",
  description: "Read the latest articles on business, accounting, GST invoices, and more on the StepUp Blog.",
  alternates: {
    canonical: "/blog"
  }
};

export default function BlogIndexPage() {
  return (
    <SiteFrame>
      <article>
        <div>StepUp Blog</div>
        <h1>All Articles</h1>
        <ul>
          <li><Link href="/blog/gst-invoice-format-india">GST Invoice Format in India</Link></li>
          <li><Link href="/blog/how-to-create-gst-invoice">How to Create a GST Invoice Online</Link></li>
        </ul>
      </article>
    </SiteFrame>
  );
}