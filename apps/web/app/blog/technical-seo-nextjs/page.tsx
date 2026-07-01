import type { Metadata } from "next";
import Link from "next/link";
import { SiteFrame } from "../../../components/site-frame";

export const metadata: Metadata = {
  title: "Technical SEO in Next.js | StepUp Blog",
  description: "Optimizing Next.js App Router applications for Googlebot.",
  alternates: {
    canonical: "/blog/technical-seo-nextjs"
  }
};

export default function BlogSeoPage4() {
  return (
    <SiteFrame>
      <article className="panel legal-page seo-article">
        <div className="eyebrow">StepUp Blog</div>
        <h1>Technical SEO in Next.js</h1>
        <p>
          Optimizing Next.js App Router applications for Googlebot. In this comprehensive guide, we cover everything you need to know about dominating search results in this specific niche.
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
