import type { Metadata } from "next";
import Link from "next/link";
import { SiteFrame } from "../../../components/site-frame";
import { parseSlug, capitalize } from "../../../lib/pseo-engine";
import { notFound } from "next/navigation";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const resolvedParams = await params;
  const parsed = parseSlug(resolvedParams.slug);

  if (parsed.type === 'best-feature-role') {
    return {
      title: `Best ${capitalize(parsed.feature!)} Software for ${capitalize(parsed.role!)} | StepUp`,
      description: `Discover why StepUp is the best ${capitalize(parsed.feature!)} software designed specifically for ${capitalize(parsed.role!)}s. Boost your productivity today.`,
      alternates: { canonical: `/blog/${resolvedParams.slug}` }
    };
  }

  if (parsed.type === 'how-to-feature-industry') {
    return {
      title: `How to use ${capitalize(parsed.feature!)} for ${capitalize(parsed.industry!)} | StepUp`,
      description: `A complete guide on using ${capitalize(parsed.feature!)} tools in the ${capitalize(parsed.industry!)} industry to streamline your operations with StepUp.`,
      alternates: { canonical: `/blog/${resolvedParams.slug}` }
    };
  }

  return {
    title: `${capitalize(resolvedParams.slug.replace(/-/g, ' '))} | StepUp Blog`,
    description: `Read our latest blog post about ${resolvedParams.slug.replace(/-/g, ' ')}. Learn how StepUp can help your business grow.`,
  };
}

export default async function DynamicBlogPage({ params }: { params: Promise<{ slug: string }> }) {
  const resolvedParams = await params;
  const parsed = parseSlug(resolvedParams.slug);

  if (parsed.type === 'unknown' && resolvedParams.slug !== 'gst-invoice-format-india' && resolvedParams.slug !== 'how-to-create-gst-invoice') {
    // If it's not a recognized programmatic pattern, and not our static ones
    // we could render a generic one, but let's render a generic SEO optimized article
  }

  const title = parsed.type === 'best-feature-role'
    ? `The Best ${capitalize(parsed.feature!)} Software for ${capitalize(parsed.role!)}s in 2026`
    : parsed.type === 'how-to-feature-industry'
      ? `How ${capitalize(parsed.industry!)} Businesses Succeed with ${capitalize(parsed.feature!)}`
      : capitalize(resolvedParams.slug.replace(/-/g, ' '));

  return (
    <SiteFrame>
      <article className="panel legal-page seo-article">
        <div className="eyebrow">StepUp Blog</div>
        <h1>{title}</h1>

        {parsed.type === 'best-feature-role' && (
          <>
            <p>
              As a <strong>{capitalize(parsed.role!)}</strong>, finding the right <strong>{capitalize(parsed.feature!)}</strong> software
              can be the difference between chaotic daily operations and smooth, scalable growth. In this guide, we'll explore why
              tailored tools matter and how StepUp provides the perfect solution.
            </p>
            <h2>Why {capitalize(parsed.role!)}s need specialized {capitalize(parsed.feature!)}</h2>
            <p>
              Generic tools often lack the specific workflows that a {capitalize(parsed.role!)} requires.
              StepUp's approach to {capitalize(parsed.feature!)} ensures that every click brings value, reducing overhead and increasing focus on what matters most.
            </p>
            <h2>Top features to look for</h2>
            <ul>
              <li>Seamless integration with your existing workflow</li>
              <li>Automated reporting and analytics</li>
              <li>Role-based access control and collaboration</li>
              <li>Intuitive mobile and desktop interfaces</li>
            </ul>
          </>
        )}

        {parsed.type === 'how-to-feature-industry' && (
          <>
            <p>
              The <strong>{capitalize(parsed.industry!)}</strong> industry is evolving rapidly, and companies that leverage robust <strong>{capitalize(parsed.feature!)}</strong> solutions
              are leading the charge. Here is how you can implement these tools effectively.
            </p>
            <h2>Implementing {capitalize(parsed.feature!)} in {capitalize(parsed.industry!)}</h2>
            <p>
              Start by auditing your current processes. Identify bottlenecks where {capitalize(parsed.feature!)} capabilities could save time.
              StepUp offers pre-built templates specifically designed for the {capitalize(parsed.industry!)} sector to make this transition seamless.
            </p>
            <h2>Measurable Benefits</h2>
            <ul>
              <li>Reduced manual data entry errors</li>
              <li>Faster turnaround times for client requests</li>
              <li>Improved compliance and audit trails</li>
            </ul>
          </>
        )}

        {parsed.type === 'unknown' && (
          <>
            <p>
              Welcome to our comprehensive guide on <strong>{title.toLowerCase()}</strong>. Whether you're just starting out or looking to optimize your existing processes, StepUp provides the tools you need to succeed.
            </p>
            <h2>Understanding the basics</h2>
            <p>
              Efficiency is key in today's fast-paced environment. By leveraging StepUp's all-in-one platform, you can bring all your operational needs under one roof.
            </p>
          </>
        )}

        <div className="mt-8">
          <Link className="button button-primary" href="/signup">Start using StepUp for free</Link>
        </div>
      </article>
    </SiteFrame>
  );
}
