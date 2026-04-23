import { Metadata } from 'next';
import { notFound } from 'next/navigation';
import Link from 'next/link';
import { appRegistry, getAppBySlug } from '@stepup/app-registry';
import { SiteFrame } from '../../../components/site-frame';

export async function generateStaticParams() {
  return appRegistry.map((app) => ({
    slug: app.slug,
  }));
}

export async function generateMetadata(props: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const params = await props.params;
  const app = getAppBySlug(params.slug);

  if (!app) {
    return {
      title: 'App Not Found | StepUp',
    };
  }

  return {
    title: `${app.name} | ${app.tagline} | StepUp`,
    description: app.description,
    keywords: [app.name, app.slug, 'StepUp', app.categoryId, 'software', 'business app'],
    openGraph: {
      title: `${app.name} - ${app.tagline}`,
      description: app.description,
      url: `https://stepup-online.net/apps/${app.slug}`,
      type: 'website',
      siteName: 'StepUp',
    },
    alternates: {
      canonical: `/apps/${app.slug}`,
    },
  };
}

export default async function AppLandingPage(props: { params: Promise<{ slug: string }> }) {
  const params = await props.params;
  const app = getAppBySlug(params.slug);

  if (!app) {
    notFound();
  }

  return (
    <SiteFrame>
      <section className="stepup-launch-hero">
        <div className="stepup-launch-copy">
          <div className="eyebrow">StepUp Apps Library</div>
          <h1>{app.name}</h1>
          <p className="text-xl mt-4 mb-8 font-medium">{app.tagline}</p>
          <p className="text-lg opacity-90">{app.description}</p>
          <div className="hero-actions mt-8">
            <Link className="button button-primary" href="/signup">Start using {app.name} for free</Link>
            <Link className="button button-secondary" href="/workspace">Open in Workspace</Link>
          </div>

          <div className="stepup-launch-metrics mt-12">
            {app.initialFocus.map((feature, idx) => (
              <article key={feature} className="stepup-score-card" style={{ animationDelay: `${idx * 120}ms` }}>
                <span>Feature {idx + 1}</span>
                <strong>{feature}</strong>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="section dark-band">
        <div className="section-copy">
          <div className="eyebrow">Category</div>
          <h2>{app.categoryId.replace('-', ' ').toUpperCase()}</h2>
          <p>
            {app.name} is deeply integrated into the StepUp Business OS. Any data created in this module flows seamlessly to the rest of your organization.
          </p>
          <Link className="button button-secondary mt-6" href="/features">View all features</Link>
        </div>
      </section>

      <section className="section">
        <div className="section-copy">
          <div className="eyebrow">Learn more</div>
          <h2>Explore {app.name} resources</h2>
        </div>
        <div className="story-grid">
           <article className="panel story-card">
              <div className="story-card-body">
                <h3>Read the Documentation</h3>
                <p>Learn how to configure and deploy {app.name} across your entire organization.</p>
                <Link className="button button-secondary" href="/docs">Open docs</Link>
              </div>
           </article>
           <article className="panel story-card">
              <div className="story-card-body">
                <h3>Contact Sales</h3>
                <p>Need help rolling out {app.name}? Talk to an expert today.</p>
                <Link className="button button-secondary" href="/contact">Talk to sales</Link>
              </div>
           </article>
        </div>
      </section>
    </SiteFrame>
  );
}
