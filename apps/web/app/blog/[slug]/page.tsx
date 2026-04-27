import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { SiteFrame } from "../../../components/site-frame";
import { allBlogs } from "../../../lib/pseo-engine";

interface Props {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  if (!allBlogs.includes(slug)) {
    return {};
  }

  // stepup-vs-competitor-for-industry
  const parts = slug.split("-");
  let competitor = "";
  let industry = "";

  const forIndex = parts.indexOf("for");
  if (forIndex !== -1) {
    competitor = parts.slice(2, forIndex).join(" ");
    industry = parts.slice(forIndex + 1).join(" ");
  }

  const title = `StepUp vs ${competitor} for ${industry} | Best Alternatives 2026`;
  const description = `Discover why StepUp is the better alternative to ${competitor} for ${industry} businesses. Compare features, pricing, and workflows.`;

  return {
    title,
    description,
    alternates: {
      canonical: `/blog/${slug}`
    }
  };
}

export default async function BlogDynamicPage({ params }: Props) {
  const { slug } = await params;

  if (!allBlogs.includes(slug)) {
    notFound();
  }

  // stepup-vs-competitor-for-industry
  const parts = slug.split("-");
  let competitor = "";
  let industry = "";

  const forIndex = parts.indexOf("for");
  if (forIndex !== -1) {
    competitor = parts.slice(2, forIndex).join(" ");
    industry = parts.slice(forIndex + 1).join(" ");
  }

  return (
    <SiteFrame>
      <article className="panel legal-page seo-article">
        <div className="eyebrow">StepUp Alternatives</div>
        <h1 className="capitalize">StepUp vs {competitor} for {industry}</h1>
        <p>
          If you run a {industry} business, choosing the right software can be challenging. Many teams compare StepUp and {competitor} to see which fits their specific workflows.
        </p>
        <h2>Why {industry} companies prefer StepUp over {competitor}</h2>
        <p>
          While {competitor} is a popular choice, many {industry} teams find that StepUp offers better performance, easier compliance, and more tailored features for their needs.
        </p>
        <ul>
          <li>Faster invoice creation designed for {industry}</li>
          <li>Better automated compliance reporting</li>
          <li>Lower cost of ownership compared to {competitor}</li>
          <li>Specialized support for {industry} workflows</li>
        </ul>
        <h2>Feature Comparison</h2>
        <p>
          StepUp provides all the features a modern {industry} business needs, without the complexity of {competitor}.
        </p>
        <p>
          <a className="button button-primary" href="/signup">Try StepUp for free</a>
        </p>
      </article>
    </SiteFrame>
  );
}
