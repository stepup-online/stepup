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
  const match = slug.match(/^how-(.+?)s-use-(.+)$/);
  if (!match) return { title: "Tutorial Not Found" };
  const [, role, appSlug] = match;
  const app = appRegistry.find(a => a.slug === appSlug);
  if (!app) return { title: "Tutorial Not Found" };

  const titleRole = role.split('-').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');

  return {
    title: `How ${titleRole}s use ${app.name} | StepUp Tutorials`,
    description: `A complete guide for ${titleRole}s on how to leverage ${app.name} to streamline workflows.`,
    alternates: { canonical: `/tutorials/${slug}` }
  };
}

export default async function TutorialPage(props: { params: Promise<{ slug: string }> }) {
  const { slug } = await props.params;
  const match = slug.match(/^how-(.+?)s-use-(.+)$/);
  if (!match) return notFound();
  const [, role, appSlug] = match;
  const app = appRegistry.find(a => a.slug === appSlug);
  if (!app) return notFound();

  const titleRole = role.split('-').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');

  return (
    <SiteFrame>
      <article className="panel legal-page seo-article">
        <div className="eyebrow">StepUp Tutorials</div>
        <h1>How {titleRole}s use {app.name} to streamline workflows</h1>
        <p>
          {app.name} is a powerful tool for {titleRole}s. It helps you manage your day-to-day operations with ease,
          leveraging its core features: {app.tagline}.
        </p>
        <h2>Why {titleRole}s love {app.name}</h2>
        <p>{app.description}</p>
        <h2>Key workflows for {titleRole}s</h2>
        <ul>
          {app.initialFocus.map(focus => <li key={focus}>{focus}</li>)}
        </ul>
        <p>
          Get started today and see how {app.name} can transform your daily operations.
        </p>
      </article>
    </SiteFrame>
  );
}
