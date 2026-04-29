import type { Metadata } from "next";
import Link from "next/link";
import { SiteFrame } from "../../../components/site-frame";
import { parseSlug } from "../../../lib/pseo-engine";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const { title, description } = parseSlug(slug);

  return {
    title,
    description,
    alternates: {
      canonical: `/blog/${slug}`
    }
  };
}

export default async function PseoBlogPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const { title, description } = parseSlug(slug);

  return (
    <SiteFrame>
      <article className="panel legal-page seo-article">
        <div className="eyebrow">StepUp Guides</div>
        <h1>{title.split(" | ")[0]}</h1>
        <p className="lead">{description}</p>

        <h2>Why choosing the right solution matters</h2>
        <p>
          In today's fast-paced business environment, having the right tools can make or break your operational efficiency.
          StepUp provides a comprehensive suite of features designed to address the specific challenges highlighted in this guide.
        </p>

        <h2>Key capabilities</h2>
        <ul>
          <li>Centralized data management for enhanced visibility</li>
          <li>Automated workflows that reduce manual overhead</li>
          <li>Real-time analytics and reporting</li>
          <li>Seamless integration with existing tools</li>
        </ul>

        <h2>Take the next step</h2>
        <p>
          Ready to see how StepUp can transform your workflow? Get started today and join thousands of businesses
          that trust our platform.
        </p>
        <p>
          <Link className="button button-primary" href="/signup">Get Started for Free</Link>
        </p>
      </article>
    </SiteFrame>
  );
}
