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
  const match = slug.match(/^(.+)-for-(.+)$/);
  if (!match) return { title: "Industry Not Found" };
  const [, appSlug, industry] = match;
  const app = appRegistry.find(a => a.slug === appSlug);
  if (!app) return { title: "Industry Not Found" };

  const titleIndustry = industry.split('-').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');

  return {
    title: `${app.name} for the ${titleIndustry} Industry | StepUp Solutions`,
    description: `Discover how ${app.name} provides tailored solutions for the ${titleIndustry} industry to optimize operations.`,
    alternates: { canonical: `/industries/${slug}` }
  };
}

export default async function IndustryPage(props: { params: Promise<{ slug: string }> }) {
  const { slug } = await props.params;
  const match = slug.match(/^(.+)-for-(.+)$/);
  if (!match) return notFound();
  const [, appSlug, industry] = match;
  const app = appRegistry.find(a => a.slug === appSlug);
  if (!app) return notFound();

  const titleIndustry = industry.split('-').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');

  return (
    <SiteFrame>
      <article className="panel legal-page seo-article">
        <div className="eyebrow">Industry Solutions</div>
        <h1>{app.name} for the {titleIndustry} industry</h1>
        <p>
          The {titleIndustry} industry faces unique challenges. {app.name} provides a purpose-built solution that focuses on {app.tagline.toLowerCase()}.
        </p>
        <h2>Why {titleIndustry} businesses rely on {app.name}</h2>
        <p>{app.description}</p>
        <h2>Core Capabilities</h2>
        <ul>
          {app.initialFocus.map(focus => <li key={focus}>{focus} tools designed specifically for {titleIndustry} needs.</li>)}
        </ul>
        <p>
          Upgrade your {titleIndustry} business with {app.name} today.
        </p>
      </article>
    </SiteFrame>
  );
}
