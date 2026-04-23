import { Metadata } from 'next';
import { notFound } from 'next/navigation';
import Link from 'next/link';
import { appRegistry, getAppBySlug } from '@stepup/app-registry';
import { SiteFrame } from '../../../../components/site-frame';

export const dynamicParams = true;

export async function generateStaticParams() {
  const params: { appSlug: string; otherAppSlug: string }[] = [];

  // We only pre-render a few integration routes, the remaining ~6000
  // will be generated on demand via Next.js ISR
  for (const app of appRegistry.slice(0, 3)) {
    for (const otherApp of appRegistry.slice(0, 3)) {
      if (app.slug !== otherApp.slug) {
        params.push({
          appSlug: app.slug,
          otherAppSlug: otherApp.slug,
        });
      }
    }
  }

  return params;
}

export async function generateMetadata(props: { params: Promise<{ appSlug: string, otherAppSlug: string }> }): Promise<Metadata> {
  const params = await props.params;
  const app = getAppBySlug(params.appSlug);
  const otherApp = getAppBySlug(params.otherAppSlug);

  if (!app || !otherApp || app.slug === otherApp.slug) {
    return {
      title: 'Integration Not Found | StepUp',
    };
  }

  return {
    title: `${app.name} & ${otherApp.name} Integration | StepUp`,
    description: `Learn how ${app.name} natively integrates with ${otherApp.name} within the StepUp Business OS. Zero configuration required.`,
    keywords: [`${app.name} integration`, `${otherApp.name} integration`, 'StepUp OS', 'workflow automation'],
    openGraph: {
      title: `${app.name} & ${otherApp.name} Native Integration`,
      description: `Learn how ${app.name} natively integrates with ${otherApp.name} within the StepUp Business OS.`,
      url: `https://stepup-online.net/integrations/${app.slug}/${otherApp.slug}`,
      type: 'article',
      siteName: 'StepUp',
    },
    alternates: {
      canonical: `/integrations/${app.slug}/${otherApp.slug}`,
    },
  };
}

export default async function IntegrationPseoPage(props: { params: Promise<{ appSlug: string, otherAppSlug: string }> }) {
  const params = await props.params;
  const app = getAppBySlug(params.appSlug);
  const otherApp = getAppBySlug(params.otherAppSlug);

  if (!app || !otherApp || app.slug === otherApp.slug) {
    notFound();
  }

  return (
    <SiteFrame>
      <article className="panel legal-page seo-article">
        <div className="eyebrow">StepUp Native Integrations</div>
        <h1>How {app.name} and {otherApp.name} work together</h1>

        <div className="prose max-w-none mt-8">
          <h2>Zero-setup integration</h2>
          <p>
            In traditional software stacks, connecting a {app.categoryId} app like {app.name} to a {otherApp.categoryId} app like {otherApp.name} requires expensive middleware, Zapier configurations, or custom API scripts.
          </p>
          <p>
            <strong>Because {app.name} and {otherApp.name} are both built on the StepUp Business OS, they share the same underlying database.</strong>
          </p>

          <h3>What this means for your team:</h3>
          <ul>
            <li><strong>Instant Data Sync:</strong> Actions performed in {app.name} are immediately reflected in {otherApp.name}.</li>
            <li><strong>Unified Search:</strong> Query across both {app.name} and {otherApp.name} simultaneously from the global StepUp command bar.</li>
            <li><strong>Cross-module Automation:</strong> Trigger workflows in {otherApp.name} based on events in {app.name} without writing a single line of code.</li>
          </ul>

          <h3>About {app.name}</h3>
          <p>{app.description}</p>

          <h3>About {otherApp.name}</h3>
          <p>{otherApp.description}</p>
        </div>

        <p className="mt-8">
          <Link className="button button-primary" href="/signup">Experience the StepUp OS today</Link>
        </p>
      </article>
    </SiteFrame>
  );
}
