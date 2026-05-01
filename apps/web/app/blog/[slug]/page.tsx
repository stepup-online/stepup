import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { SiteFrame } from "../../../components/site-frame";
import { isValidSlug } from "../../../lib/seo-slugs";
import Link from "next/link";

interface PageProps {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;

  if (!isValidSlug(slug)) {
    return {};
  }

  const parsed = parseSlug(slug);

  return {
    title: `${parsed.topicTitle} StepUp ${parsed.appTitle} for ${parsed.roleTitle} in ${parsed.industryTitle}`,
    description: `Comprehensive guide and tutorial on using StepUp ${parsed.appTitle} for ${parsed.industryTitle}. Built for ${parsed.roleTitle} looking to master ${parsed.topicTitle.toLowerCase()}.`,
    alternates: {
      canonical: `/blog/${slug}`
    }
  };
}

// We intentionally do NOT export generateStaticParams to avoid Next.js build hanging on 100k+ pages.

function parseSlug(slug: string) {
    const parts = slug.split('-');

    return {
        appTitle: parts[0] ? parts[0].toUpperCase() : "App",
        topicTitle: parts[1] ? parts[1].charAt(0).toUpperCase() + parts[1].slice(1) : "Guide",
        industryTitle: parts.includes('healthcare') ? "Healthcare" :
                       parts.includes('finance') ? "Finance" :
                       parts.includes('retail') ? "Retail" :
                       parts.includes('education') ? "Education" :
                       parts.includes('manufacturing') ? "Manufacturing" :
                       parts.includes('technology') ? "Technology" : "Business",
        roleTitle: parts.includes('ceo') ? "CEOs" :
                   parts.includes('developer') ? "Developers" :
                   parts.includes('marketer') ? "Marketers" :
                   parts.includes('sales') ? "Sales Professionals" : "Professionals"
    };
}

export default async function DynamicSeoBlogPage({ params }: PageProps) {
  const { slug } = await params;

  if (!isValidSlug(slug)) {
    notFound();
  }

  const parsed = parseSlug(slug);

  return (
    <SiteFrame>
      <article className="panel legal-page seo-article">
        <div className="eyebrow">StepUp Blog / Tutorials</div>
        <h1>{parsed.topicTitle} StepUp {parsed.appTitle} for {parsed.roleTitle} in {parsed.industryTitle}</h1>
        <p>
          Welcome to the ultimate {parsed.topicTitle.toLowerCase()} on leveraging StepUp {parsed.appTitle} specifically tailored for {parsed.industryTitle} professionals.
        </p>

        <h2>Why {parsed.roleTitle} Need {parsed.appTitle}</h2>
        <p>
          In the fast-paced {parsed.industryTitle} sector, {parsed.roleTitle} are constantly looking for ways to optimize their workflows.
          StepUp {parsed.appTitle} provides the perfect foundation to scale operations securely and efficiently.
        </p>

        <h2>Key Benefits</h2>
        <ul>
          <li>Streamlined operations specific to {parsed.industryTitle}</li>
          <li>Enhanced productivity for {parsed.roleTitle}</li>
          <li>Seamless integration with your existing stack</li>
          <li>Enterprise-grade security built-in</li>
        </ul>

        <h2>Getting Started</h2>
        <p>
          Ready to transform your workflow? The setup process is straightforward and designed with {parsed.roleTitle} in mind.
          You can deploy your first instance in minutes.
        </p>

        <p>
          <Link className="button button-primary" href="/signup">Try StepUp Free</Link>
        </p>
      </article>
    </SiteFrame>
  );
}
