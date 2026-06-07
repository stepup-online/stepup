import type { Metadata } from "next";
import Link from "next/link";
import { SiteFrame } from "../../components/site-frame";

export const metadata: Metadata = {
  title: "Blog | StepUp",
  description: "Read the latest articles, updates, and business guides from StepUp.",
  alternates: {
    canonical: "/blog"
  }
};

export default function BlogIndexPage() {
  return (
    <SiteFrame>
      <article className="panel">
        <div className="eyebrow">StepUp Blog</div>
        <h1>Latest Articles</h1>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-8">
          <div className="card border p-4 rounded-lg">
            <h2><Link href="/blog/gst-invoice-format-india">GST Invoice Format in India</Link></h2>
            <p className="mt-2 text-sm">Learn the GST invoice format used in India and mandatory fields.</p>
          </div>
          <div className="card border p-4 rounded-lg">
            <h2><Link href="/blog/how-to-create-gst-invoice">How to Create a GST Invoice Online</Link></h2>
            <p className="mt-2 text-sm">Step-by-step guide to creating a GST invoice online.</p>
          </div>
        </div>
      </article>
    </SiteFrame>
  );
}
