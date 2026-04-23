import { Metadata } from 'next';
import { notFound } from 'next/navigation';
import Link from 'next/link';
import { SiteFrame } from '../../../components/site-frame';
import { competitors, getCompetitorBySlug, generateCompetitorPseoContent } from '../../../lib/pseo-engine';

export const dynamicParams = true;

export async function generateStaticParams() {
  return competitors.map(comp => ({
    competitor: comp.slug
  }));
}

export async function generateMetadata(props: { params: Promise<{ competitor: string }> }): Promise<Metadata> {
  const params = await props.params;
  const competitor = getCompetitorBySlug(params.competitor);

  if (!competitor) {
    return {
      title: 'Alternative Not Found | StepUp',
    };
  }

  return {
    title: `Best ${competitor.name} Alternative | StepUp Business OS`,
    description: `Looking for a better alternative to ${competitor.name}? Discover how StepUp's complete Business OS replaces ${competitor.name} and 70+ other tools.`,
    keywords: [`${competitor.name} alternative`, `${competitor.name} vs StepUp`, 'StepUp', 'Business OS', 'ERP'],
    openGraph: {
      title: `Best ${competitor.name} Alternative | StepUp Business OS`,
      description: `Stop overpaying for ${competitor.name}. Switch to StepUp, the complete Business OS.`,
      url: `https://stepup-online.net/alternatives/${competitor.slug}`,
      type: 'article',
      siteName: 'StepUp',
    },
    alternates: {
      canonical: `/alternatives/${competitor.slug}`,
    },
  };
}

export default async function AlternativePseoPage(props: { params: Promise<{ competitor: string }> }) {
  const params = await props.params;
  const competitor = getCompetitorBySlug(params.competitor);

  if (!competitor) {
    notFound();
  }

  const content = generateCompetitorPseoContent(competitor.name);

  return (
    <SiteFrame>
      <article className="panel legal-page seo-article">
        <div className="eyebrow">StepUp Comparisons</div>
        <h1>The Best Alternative to {competitor.name}</h1>

        <div className="prose max-w-none mt-8" dangerouslySetInnerHTML={{ __html: content.replace(/\n/g, '<br/>').replace(/## (.*?)<br\/>/g, '<h2>$1</h2>').replace(/### (.*?)<br\/>/g, '<h3>$1</h3>').replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>') }} />

        <p className="mt-8">
          <Link className="button button-primary" href="/signup">Switch to StepUp today</Link>
        </p>
      </article>
    </SiteFrame>
  );
}
