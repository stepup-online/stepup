import { Metadata } from 'next';
import Link from 'next/link';
import { SiteFrame } from '../../../components/site-frame';
import { parsePseoSlug } from '../../../lib/pseo-engine';

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const { titleWords } = parsePseoSlug(slug);

  return {
    title: `${titleWords} | StepUp Solutions`,
    description: `Explore our custom solutions for ${titleWords}. Built specifically for your industry needs.`,
    alternates: {
      canonical: `/solutions/${slug}`
    }
  };
}

export default async function PseoSolutionPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const { industry, role, feature, competitor, titleWords } = parsePseoSlug(slug);

  return (
    <SiteFrame>
      <article className="panel legal-page seo-article">
        <div className="eyebrow">StepUp Solutions</div>
        <h1>{titleWords}</h1>
        <p>
          Discover the ultimate solution for <strong>{titleWords}</strong>.
          If you're a {role} operating in {industry}, you need a robust {feature} system that scales with you.
        </p>
        <h2>A Better Alternative to {competitor}</h2>
        <p>
          Many teams outgrow {competitor} when their {feature} requirements become more complex. StepUp is built from the ground up to support advanced workflows in {industry}.
        </p>
        <h2>Empowering the Modern {role}</h2>
        <p>
          Our platform ensures that every {role} has the insights and controls they need. Stop wrestling with fragmented tools and switch to a unified solution.
        </p>
        <p>
          <Link className="button button-primary" href="/signup">Explore StepUp Solutions</Link>
        </p>
      </article>
    </SiteFrame>
  );
}
