import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "next/link";
import { getSlugData } from "../../../lib/pseo-engine";
import { SiteFrame } from "../../../components/site-frame";

export async function generateMetadata({
  params
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const { industry, role, competitor } = getSlugData(slug);

  if (!industry || !role || !competitor) {
    return {
      title: "Solutions | StepUp"
    };
  }

  return {
    title: `StepUp for ${industry} ${role}s | The Best ${competitor} Alternative`,
    description: `See why ${industry} ${role}s are switching from ${competitor} to StepUp. Get better features, unified data, and a platform built for your specific workflow.`,
    alternates: {
      canonical: `/solutions/${slug}`
    }
  };
}

export default async function ProgrammaticSolutionPage({
  params
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const { industry, role, competitor } = getSlugData(slug);

  if (!industry || !role || !competitor) {
    notFound();
  }

  return (
    <SiteFrame>
      <section className="page-hero">
        <div className="page-copy">
          <div className="eyebrow">Solutions • {industry}</div>
          <h1>The best {competitor} alternative for {role}s</h1>
          <p>
            Stop fighting with legacy software. StepUp provides the tools that {industry} teams need, specifically designed to empower every {role} in your organization.
          </p>
          <div className="hero-actions">
            <Link className="button button-primary" href="/signup">
              Start your free trial
            </Link>
            <Link className="button button-secondary" href="/contact">
              Talk to sales
            </Link>
          </div>
        </div>
      </section>

      <section className="section workspace-grid">
        <article className="panel auth-card workspace-wide seo-article">
          <h2>Why switch from {competitor}?</h2>
          <p>
            Many {industry} professionals report that <strong>{competitor}</strong> feels bloated and hard to configure for their exact use case. StepUp is different. We built our platform to be flexible enough for a {role}, yet powerful enough to scale with your business.
          </p>

          <div className="stack-list" style={{ marginTop: '2rem' }}>
            <div className="stack-item">
              <strong>Built for {industry}</strong>
              <p>We understand the unique compliance and workflow requirements of your sector.</p>
            </div>
            <div className="stack-item">
              <strong>Empowering the {role}</strong>
              <p>Get the dashboards and reporting tools you actually need, without the clutter.</p>
            </div>
            <div className="stack-item">
              <strong>Seamless migration from {competitor}</strong>
              <p>Our import tools make bringing your historical data over fast and secure.</p>
            </div>
          </div>
        </article>
      </section>
    </SiteFrame>
  );
}
