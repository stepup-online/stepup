import type { Metadata } from "next";
import Link from "next/link";
import { SiteFrame } from "../../components/site-frame";

export const metadata: Metadata = {
  title: "Blog | StepUp",
  description: "Read the latest news, guides, and tutorials from StepUp.",
  alternates: {
    canonical: "/blog"
  }
};

export default function BlogIndexPage() {
  return (
    <SiteFrame>
      <article>
        <div>StepUp Blog</div>
        <h1>Latest Articles</h1>
        <p>Explore our guides, tutorials, and insights to help you build and manage your business.</p>
        <ul>
          <li>
            <Link href="/blog/how-to-create-gst-invoice">How to Create a GST Invoice Online</Link>
          </li>
          <li>
            <Link href="/blog/gst-invoice-format-india">Understanding GST Invoice Format in India</Link>
          </li>
        </ul>
      </article>
    </SiteFrame>
  );
}
