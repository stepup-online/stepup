import { Metadata } from 'next';
import { notFound } from 'next/navigation';
import Link from 'next/link';
import { appRegistry, getAppBySlug } from '@stepup/app-registry';
import { SiteFrame } from '../../../../components/site-frame';
import { industries, getIndustryBySlug, generatePseoContent } from '../../../../lib/pseo-engine';

export const dynamicParams = true;

export async function generateStaticParams() {
  const params: { appSlug: string; industry: string }[] = [];

  // We only pre-render a subset of industry combinations to keep the build fast.
  // The rest of the 3,900 combinations will be generated on demand via ISR.
  for (const app of appRegistry.slice(0, 5)) {
    for (const industry of industries.slice(0, 5)) {
      params.push({
        appSlug: app.slug,
        industry: industry.slug,
      });
    }
  }

  return params;
}

export async function generateMetadata(props: { params: Promise<{ appSlug: string, industry: string }> }): Promise<Metadata> {
  const params = await props.params;
  const app = getAppBySlug(params.appSlug);
  const industry = getIndustryBySlug(params.industry);

  if (!app || !industry) {
    return {
      title: 'Tutorial Not Found | StepUp',
    };
  }

  return {
    title: `How to use ${app.name} for ${industry.name} | StepUp Tutorials`,
    description: `The complete guide to using ${app.name} for the ${industry.name} industry. Learn how to streamline your workflows with StepUp Business OS.`,
    keywords: [app.name, industry.name, 'tutorial', 'guide', 'StepUp', app.categoryId, 'software'],
    openGraph: {
      title: `How to use ${app.name} for ${industry.name}`,
      description: `The complete guide to using ${app.name} for the ${industry.name} industry.`,
      url: `https://stepup-online.net/tutorials/${app.slug}/${industry.slug}`,
      type: 'article',
      siteName: 'StepUp',
    },
    alternates: {
      canonical: `/tutorials/${app.slug}/${industry.slug}`,
    },
  };
}

export default async function PseoTutorialPage(props: { params: Promise<{ appSlug: string, industry: string }> }) {
  const params = await props.params;
  const app = getAppBySlug(params.appSlug);
  const industry = getIndustryBySlug(params.industry);

  if (!app || !industry) {
    notFound();
  }

  const content = generatePseoContent(app.name, app.description, industry.name);

  return (
    <SiteFrame>
      <article className="panel legal-page seo-article">
        <div className="eyebrow">StepUp Tutorials & Guides</div>
        <h1>How to use {app.name} in {industry.name}</h1>

        <div className="prose max-w-none mt-8" dangerouslySetInnerHTML={{ __html: content.replace(/\n/g, '<br/>').replace(/## (.*?)<br\/>/g, '<h2>$1</h2>').replace(/### (.*?)<br\/>/g, '<h3>$1</h3>').replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>') }} />

        <p className="mt-8">
          <Link className="button button-primary" href="/signup">Start your free trial today</Link>
        </p>
      </article>
    </SiteFrame>
  );
}
