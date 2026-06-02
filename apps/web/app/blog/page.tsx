import type { Metadata } from "next";
import Link from "next/link";
import { SiteFrame } from "../../components/site-frame";

export const metadata: Metadata = {
  title: "StepUp Blog | Business Operating System Insights",
  description:
    "Insights, guides, and tutorials to help you run your business better using StepUp.",
  alternates: {
    canonical: "/blog",
  },
};

const featuredPosts = [
  {
    title: "GST Invoice Format in India",
    excerpt: "Learn the mandatory fields to include in your GST invoice.",
    slug: "gst-invoice-format-india",
    date: "2026-06-02",
  },
  {
    title: "How to Create a GST Invoice",
    excerpt: "A step-by-step guide to creating your first GST invoice.",
    slug: "how-to-create-gst-invoice",
    date: "2026-06-01",
  },
];

export default function BlogIndexPage() {
  return (
    <SiteFrame>
      <section className="section">
        <div className="section-copy">
          <div className="eyebrow">Blog</div>
          <h1>Insights for growing businesses</h1>
          <p>
            Guides, tutorials, and deep dives on how to use StepUp to run your
            company.
          </p>
        </div>

        <div className="story-grid">
          {featuredPosts.map((post) => (
            <article key={post.slug} className="panel story-card">
              <div className="story-card-body">
                <span className="chip">{post.date}</span>
                <h3>
                  <Link href={`/blog/${post.slug}`}>{post.title}</Link>
                </h3>
                <p>{post.excerpt}</p>
                <Link
                  className="button button-secondary"
                  href={`/blog/${post.slug}`}
                >
                  Read more
                </Link>
              </div>
            </article>
          ))}
        </div>
      </section>
    </SiteFrame>
  );
}
