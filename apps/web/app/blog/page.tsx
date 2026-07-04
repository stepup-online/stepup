import type { Metadata } from "next";
import Link from "next/link";
import { SiteFrame } from "../../components/site-frame";

export const metadata: Metadata = {
  title: "Blog | StepUp",
  description: "Read the latest tutorials, guides, and news from StepUp.",
  alternates: {
    canonical: "/blog"
  }
};

export default function BlogIndexPage() {
  return (
    <SiteFrame>
      <article className="panel legal-page seo-article">
        <div className="eyebrow">StepUp Blog</div>
        <h1>All Posts</h1>
        <ul>
          <li>
            <Link href="/blog/gst-invoice-format-india">GST Invoice Format in India</Link>
          </li>
          <li>
            <Link href="/blog/how-to-create-gst-invoice">How to Create a GST Invoice</Link>
          </li>
        </ul>
      </article>
    </SiteFrame>
  );
}
