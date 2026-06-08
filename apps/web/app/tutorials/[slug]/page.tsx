import { SiteFrame } from "@/components/site-frame";
import { Metadata } from "next";
import { notFound } from "next/navigation";

type PageProps = { params: Promise<{ slug: string }> }

const validSlugs: string[] = [];

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const resolvedParams = await params;
  const { slug } = resolvedParams;

  if (!validSlugs.includes(slug)) {
    return {};
  }

  return {
    title: `Tutorial: ${slug.split('-').join(' ')}`,
    description: `Follow our step-by-step tutorial on ${slug.split('-').join(' ')}.`
  };
}

export default async function TutorialPage({ params }: PageProps) {
  const resolvedParams = await params;

  if (!validSlugs.includes(resolvedParams.slug)) {
    notFound();
  }

  return (
    <SiteFrame>
      <article>
        <h1>Tutorial: {resolvedParams.slug}</h1>
        <p>Welcome to the comprehensive tutorial on {resolvedParams.slug}. Follow the steps below to master this topic.</p>
        <section>
          <h2>Step 1: Overview</h2>
          <p>This is the first step in mastering {resolvedParams.slug}. Make sure your workspace is configured properly.</p>
          <h2>Step 2: Implementation</h2>
          <p>Apply the settings in your dashboard to enable the feature.</p>
        </section>
      </article>
    </SiteFrame>
  );
}