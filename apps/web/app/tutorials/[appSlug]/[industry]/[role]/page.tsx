import { Metadata } from 'next';
import { notFound } from 'next/navigation';
import Link from 'next/link';
import { appRegistry, getAppBySlug } from '@stepup/app-registry';
import { SiteFrame } from '../../../../../components/site-frame';
import { industries, roles, getIndustryBySlug, getRoleBySlug, generateRolePseoContent } from '../../../../../lib/pseo-engine';

// We must set this to true so Next.js generates the 195,000+ paths on demand.
export const dynamicParams = true;

export async function generateStaticParams() {
  const params: { appSlug: string; industry: string; role: string }[] = [];

  // We only pre-render a tiny fraction at build time (e.g., 20 pages)
  // to avoid build timeouts. The rest of the 195k pages are generated on demand via ISR.

  for (const app of appRegistry.slice(0, 1)) {
    for (const industry of industries.slice(0, 5)) {
      for (const role of roles.slice(0, 4)) {
        params.push({
          appSlug: app.slug,
          industry: industry.slug,
          role: role.slug
        });
      }
    }
  }

  return params;
}

export async function generateMetadata(props: { params: Promise<{ appSlug: string, industry: string, role: string }> }): Promise<Metadata> {
  const params = await props.params;
  const app = getAppBySlug(params.appSlug);
  const industry = getIndustryBySlug(params.industry);
  const role = getRoleBySlug(params.role);

  if (!app || !industry || !role) {
    return {
      title: 'Tutorial Not Found | StepUp',
    };
  }

  return {
    title: `How ${role.name}s in ${industry.name} use ${app.name} | StepUp Guides`,
    description: `The complete guide to using ${app.name} as a ${role.name} in the ${industry.name} industry. Streamline your workflow with StepUp Business OS.`,
    keywords: [app.name, industry.name, role.name, 'tutorial', 'guide', 'StepUp', app.categoryId, 'software'],
    openGraph: {
      title: `How ${role.name}s in ${industry.name} use ${app.name}`,
      description: `The complete guide to using ${app.name} as a ${role.name} in the ${industry.name} industry.`,
      url: `https://stepup-online.net/tutorials/${app.slug}/${industry.slug}/${role.slug}`,
      type: 'article',
      siteName: 'StepUp',
    },
    alternates: {
      canonical: `/tutorials/${app.slug}/${industry.slug}/${role.slug}`,
    },
  };
}

export default async function RolePseoTutorialPage(props: { params: Promise<{ appSlug: string, industry: string, role: string }> }) {
  const params = await props.params;
  const app = getAppBySlug(params.appSlug);
  const industry = getIndustryBySlug(params.industry);
  const role = getRoleBySlug(params.role);

  if (!app || !industry || !role) {
    notFound();
  }

  const content = generateRolePseoContent(app.name, app.description, industry.name, role.name);

  return (
    <SiteFrame>
      <article className="panel legal-page seo-article">
        <div className="eyebrow">StepUp Persona Guides</div>
        <h1>How {role.name}s in {industry.name} use {app.name}</h1>

        <div className="prose max-w-none mt-8" dangerouslySetInnerHTML={{ __html: content.replace(/\n/g, '<br/>').replace(/## (.*?)<br\/>/g, '<h2>$1</h2>').replace(/### (.*?)<br\/>/g, '<h3>$1</h3>').replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>') }} />

        <p className="mt-8">
          <Link className="button button-primary" href="/signup">Start your free trial today</Link>
        </p>
      </article>
    </SiteFrame>
  );
}
