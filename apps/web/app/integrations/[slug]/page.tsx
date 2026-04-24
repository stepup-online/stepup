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
  const match = slug.match(/^integrate-(.+)-with-(.+)$/);
  if (!match) return { title: "Integration Not Found" };
  const [, appSlug, competitor] = match;
  const app = appRegistry.find(a => a.slug === appSlug);
  if (!app) return { title: "Integration Not Found" };

  const titleCompetitor = competitor.charAt(0).toUpperCase() + competitor.slice(1);

  return {
    title: `Integrate ${app.name} with ${titleCompetitor} | StepUp Integrations`,
    description: `Learn how to seamlessly integrate ${app.name} with ${titleCompetitor} to automate your workflows.`,
    alternates: { canonical: `/integrations/${slug}` }
  };
}

export default async function IntegrationPage(props: { params: Promise<{ slug: string }> }) {
  const { slug } = await props.params;
  const match = slug.match(/^integrate-(.+)-with-(.+)$/);
  if (!match) return notFound();
  const [, appSlug, competitor] = match;
  const app = appRegistry.find(a => a.slug === appSlug);
  if (!app) return notFound();

  const titleCompetitor = competitor.charAt(0).toUpperCase() + competitor.slice(1);

  return (
    <SiteFrame>
      <article className="panel legal-page seo-article">
        <div className="eyebrow">Integrations</div>
        <h1>How to integrate {app.name} with {titleCompetitor}</h1>
        <p>
          Connecting {app.name} with {titleCompetitor} allows you to sync data automatically, saving you time and reducing errors.
        </p>
        <h2>Integration Benefits</h2>
        <p>By connecting these platforms, you can enhance your {app.tagline.toLowerCase()} capabilities directly within your existing workflows.</p>
        <ul>
          {app.initialFocus.map(focus => <li key={focus}>Sync {focus.toLowerCase()} between both platforms.</li>)}
        </ul>
        <p>
          Start connecting {app.name} and {titleCompetitor} today to supercharge your productivity.
        </p>
      </article>
    </SiteFrame>
  );
}
