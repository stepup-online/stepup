import type { Metadata } from "next";
import Link from "next/link";
import { SiteFrame } from "../../components/site-frame";

export const metadata: Metadata = {
  title: "Blog & Tutorials | StepUp",
  description: "Read our comprehensive blogs and tutorials to rank top on Google search results.",
  alternates: {
    canonical: "/blog"
  }
};

export default function BlogIndexPage() {
  return (
    <SiteFrame>
      <article className="panel legal-page seo-article">
        <div className="eyebrow">StepUp Blog</div>
        <h1>Blog & Tutorials</h1>
        <p>
          Welcome to the StepUp Blog. Here you will find comprehensive guides and tutorials to help you succeed.
        </p>
        <h2>Recent Posts</h2>
        <ul>
          <li><Link href="/blog/gst-invoice-format-india">GST Invoice Format in India</Link></li>
          <li><Link href="/blog/how-to-create-gst-invoice">How to Create a GST Invoice</Link></li>
        </ul>
      </article>
    </SiteFrame>
  );
}
