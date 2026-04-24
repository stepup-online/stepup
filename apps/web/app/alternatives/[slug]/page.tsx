import { Metadata } from "next";
import { SiteFrame } from "../../../components/site-frame";
import { appRegistry } from "@stepup/app-registry";
import { notFound } from "next/navigation";

export const dynamicParams = true;

export async function generateStaticParams() {
  return []; // Lazily generated
}

export async function generateMetadata(props: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await props.params;
  const match = slug.match(/^(.+)-vs-(.+)$/);
  if (!match) return { title: "Alternative Not Found" };
  const [, appSlug, competitor] = match;
  const app = appRegistry.find(a => a.slug === appSlug);
  if (!app) return { title: "Alternative Not Found" };

  const titleCompetitor = competitor.charAt(0).toUpperCase() + competitor.slice(1);

  return {
    title: `${app.name} vs ${titleCompetitor} | Best Alternatives in 2026`,
    description: `Compare ${app.name} and ${titleCompetitor}. Find out why ${app.name} is the best alternative for your business.`,
    alternates: { canonical: `/alternatives/${slug}` }
  };
}

export default async function AlternativePage(props: { params: Promise<{ slug: string }> }) {
  const { slug } = await props.params;
  const match = slug.match(/^(.+)-vs-(.+)$/);
  if (!match) return notFound();
  const [, appSlug, competitor] = match;
  const app = appRegistry.find(a => a.slug === appSlug);
  if (!app) return notFound();

  const titleCompetitor = competitor.charAt(0).toUpperCase() + competitor.slice(1);

  return (
    <SiteFrame>
      <article className="panel legal-page seo-article">
        <div className="eyebrow">Alternatives & Comparisons</div>
        <h1>{app.name} vs {titleCompetitor}: Which is right for you?</h1>
        <p>
          Choosing between {app.name} and {titleCompetitor} can be tough.
          While {titleCompetitor} is a known option, {app.name} brings {app.tagline} to the table.
        </p>
        <h2>Why choose {app.name}?</h2>
        <p>{app.description}</p>
        <h2>Feature Comparison</h2>
        <ul>
          {app.initialFocus.map(focus => <li key={focus}>{app.name} offers advanced {focus}</li>)}
        </ul>
        <p>
          Ready to make the switch? Try {app.name} today.
        </p>
      </article>
    </SiteFrame>
  );
}
