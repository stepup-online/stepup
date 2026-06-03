import type { Metadata } from "next";
import Link from "next/link";
import { SiteFrame } from "../../components/site-frame";

export const metadata: Metadata = {
  title: "Blog | StepUp",
  description:
    "Read the latest news, guides, and tutorials from the StepUp team.",
  alternates: {
    canonical: "/blog",
  },
};

export default function BlogPage() {
  return (
    <SiteFrame>
      <div className="panel legal-page seo-article">
        <h1>StepUp Blog</h1>
        <p>
          Welcome to the StepUp Blog. Here you can find the latest news, guides,
          and tutorials from our team.
        </p>

        <h2>Recent Posts</h2>
        <ul>
          <li>
            <Link href="/blog/gst-invoice-format-india">
              GST Invoice Format in India (2026 Guide)
            </Link>
          </li>
          <li>
            <Link href="/blog/how-to-create-gst-invoice">
              How to Create a GST Invoice: Step-by-Step Guide
            </Link>
          </li>
        </ul>
      </div>
    </SiteFrame>
  );
}
