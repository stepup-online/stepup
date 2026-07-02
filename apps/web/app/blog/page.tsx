import type { Metadata } from "next";
import Link from "next/link";
import { SiteFrame } from "../../components/site-frame";

export const metadata: Metadata = {
  title: "Blog - StepUp",
  description: "StepUp blog and tutorials for business growth",
  alternates: {
    canonical: "/blog"
  }
};

export default function BlogIndex() {
  return (
    <SiteFrame>
      <article className="panel seo-article">
        <div className="eyebrow">StepUp Blog</div>
        <h1>Blog &amp; Tutorials</h1>
        <p>Explore our comprehensive guides and tutorials to scale your business.</p>
        <ol className="seo-steps">
          <li>
            <Link href="/blog/how-to-create-gst-invoice">
              How to Create a GST Invoice
            </Link>
          </li>
          <li>
            <Link href="/blog/gst-invoice-format-india">
              GST Invoice Format in India
            </Link>
          </li>
        </ol>
      </article>
    </SiteFrame>
  );
}
