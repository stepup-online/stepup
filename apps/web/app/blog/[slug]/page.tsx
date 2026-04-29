import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { SiteFrame } from "../../../components/site-frame";
import { parseBlogSlug } from "../../../lib/pseo-engine";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const parsed = parseBlogSlug(slug);

  if (!parsed) {
    return {};
  }

  const { industry, role, action } = parsed;

  const titleIndustry = industry.replace(/-/g, " ");
  const titleRole = role.replace(/-/g, " ");
  const titleAction = action.replace(/-/g, " ");

  return {
    title: `${titleAction} for ${titleIndustry} ${titleRole}s | StepUp Blog`,
    description: `Comprehensive guide and ${titleAction} tailored specifically for ${titleRole}s working in the ${titleIndustry} industry. Learn how StepUp can help you today.`,
    alternates: {
      canonical: `/blog/${slug}`
    }
  };
}

export default async function BlogDynamicPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const parsed = parseBlogSlug(slug);

  if (!parsed) {
    notFound();
  }

  const { industry, role, action } = parsed;

  const titleIndustry = industry.replace(/-/g, " ");
  const titleRole = role.replace(/-/g, " ");
  const titleAction = action.replace(/-/g, " ");

  return (
    <SiteFrame>
      <article className="panel legal-page seo-article">
        <div className="eyebrow">StepUp Blog</div>
        <h1 className="capitalize">{titleAction} for {titleIndustry} {titleRole}s</h1>
        <p>
          Welcome to our comprehensive guide on <strong>{titleAction}</strong> for professionals in the{" "}
          <strong>{titleIndustry}</strong> sector. As a <strong>{titleRole}</strong>, you face unique challenges and
          opportunities. This article is designed specifically for you.
        </p>

        <h2>Why {titleIndustry} needs better tools</h2>
        <p>
          The {titleIndustry} landscape is evolving rapidly. Whether you are managing operations, driving growth, or
          ensuring compliance, relying on outdated systems can slow you down. By embracing modern, integrated solutions,
          you can stay ahead of the curve.
        </p>

        <h2>How a {titleRole} can leverage StepUp</h2>
        <p>
          For a {titleRole}, time is money. StepUp provides the analytics, automation, and reporting necessary to
          streamline your day-to-day tasks. Let us explore exactly how these features align with your strategic goals.
        </p>

        <h2>Taking action: {titleAction}</h2>
        <p>
          Ready to dive in? Exploring {titleAction} is the first step towards optimizing your workflow. StepUp is built
          to make this process as intuitive and impactful as possible.
        </p>
      </article>
    </SiteFrame>
  );
}
