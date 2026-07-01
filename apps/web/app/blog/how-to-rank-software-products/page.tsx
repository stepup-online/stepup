import type { Metadata } from "next";
import Link from "next/link";
import { SiteFrame } from "../../../components/site-frame";

export const metadata: Metadata = {
  title: "How to Rank Software Products | StepUp Blog",
  description: "Actionable steps to get your software product on page 1 of search results.",
  alternates: {
    canonical: "/blog/how-to-rank-software-products"
  }
};

export default function BlogSeoPage1() {
  return (
    <SiteFrame>
      <article className="panel legal-page seo-article">
        <div className="eyebrow">StepUp Blog</div>
        <h1>How to Rank Software Products</h1>
        <p>
          Actionable steps to get your software product on page 1 of search results. In this comprehensive guide, we cover everything you need to know about dominating search results in this specific niche.
        </p>
        <h2>The Core Elements of Organic Growth</h2>
        <p>
          Publishing high-quality, targeted content is essential for signaling authority to search engines. Ensure your technical foundations—like sitemaps, robots.txt, and canonical tags—are perfectly configured.
        </p>
        <p>
          <Link className="button button-primary" href="/signup">Start optimizing today</Link>
        </p>
      </article>
    </SiteFrame>
  );
}
