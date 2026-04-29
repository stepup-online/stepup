import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { SiteFrame } from "../../../components/site-frame";
import { parseSolutionSlug } from "../../../lib/pseo-engine";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const parsed = parseSolutionSlug(slug);

  if (!parsed) {
    return {};
  }

  const { competitor, industry } = parsed;

  const titleCompetitor = competitor.replace(/-/g, " ");
  const titleIndustry = industry.replace(/-/g, " ");

  return {
    title: `StepUp vs ${titleCompetitor} for the ${titleIndustry} Industry | StepUp Solutions`,
    description: `See why StepUp is the best alternative to ${titleCompetitor} for businesses in the ${titleIndustry} industry.`,
    alternates: {
      canonical: `/solutions/${slug}`
    }
  };
}

export default async function SolutionDynamicPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const parsed = parseSolutionSlug(slug);

  if (!parsed) {
    notFound();
  }

  const { competitor, industry } = parsed;

  const titleCompetitor = competitor.replace(/-/g, " ");
  const titleIndustry = industry.replace(/-/g, " ");

  return (
    <SiteFrame>
      <article className="panel legal-page seo-article">
        <div className="eyebrow">StepUp Solutions</div>
        <h1 className="capitalize">StepUp vs {titleCompetitor} for {titleIndustry}</h1>
        <p>
          Are you in the <strong>{titleIndustry}</strong> industry and looking for an alternative to{" "}
          <strong>{titleCompetitor}</strong>? You have come to the right place. StepUp provides a modern, integrated
          solution tailored to your specific needs.
        </p>

        <h2>Where {titleCompetitor} falls short</h2>
        <p>
          While {titleCompetitor} is a well-known name, many {titleIndustry} professionals find it lacking in modern
          features, ease of use, and deep industry-specific workflows. It can often become bloated, expensive, and
          difficult to customize.
        </p>

        <h2>Why StepUp is the better choice for {titleIndustry}</h2>
        <p>
          StepUp is built from the ground up to be agile, powerful, and intuitive. We understand the unique challenges
          of the {titleIndustry} sector and have designed our platform to address them directly.
        </p>
        <ul>
          <li>Integrated suite of tools that work together seamlessly.</li>
          <li>Tailored workflows that match your business processes.</li>
          <li>Modern interface that reduces training time.</li>
          <li>Cost-effective pricing that scales with your growth.</li>
        </ul>

        <h2>Make the switch today</h2>
        <p>
          Join thousands of other businesses in the {titleIndustry} space who have already made the switch from{" "}
          {titleCompetitor} to StepUp. Our migration experts are ready to assist you every step of the way.
        </p>
      </article>
    </SiteFrame>
  );
}
