import type { Metadata } from "next";
import Link from "next/link";
import { SiteFrame } from "../../components/site-frame";

export const metadata: Metadata = {
  title: "StepUp Blog | Business OS Insights",
  description:
    "Read 100,000+ articles, guides, and insights on growing your business and using StepUp.",
  alternates: {
    canonical: "/blog",
  },
};

const DUMMY_POSTS = [
  {
    slug: "gst-invoice-format-india",
    title: "GST invoice format in India: the fields every invoice must include",
  },
  {
    slug: "how-to-create-gst-invoice",
    title: "How to create a GST invoice step by step",
  },
];

export default function BlogIndexPage() {
  return (
    <SiteFrame>
      <div className="panel list-page">
        <div className="eyebrow">StepUp Blog</div>
        <h1>Insights and guides to power your business</h1>
        <p>
          Explore our vast collection of articles designed to help you run and
          grow your operations smoothly.
        </p>

        <ul className="mt-8 space-y-4">
          {DUMMY_POSTS.map((post) => (
            <li key={post.slug} className="border p-4 rounded-md">
              <Link
                href={`/blog/${post.slug}`}
                className="text-xl font-semibold text-blue-600 hover:underline"
              >
                {post.title}
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </SiteFrame>
  );
}
