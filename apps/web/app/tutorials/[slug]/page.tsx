import type { Metadata } from "next";
import Link from "next/link";
import { SiteFrame } from "../../../components/site-frame";

type PageProps = {
  params: Promise<{ slug: string }>;
};

export async function generateMetadata({
  params,
}: PageProps): Promise<Metadata> {
  const { slug } = await params;
  return {
    title: `${slug.replace(/-/g, " ").replace(/\b\w/g, (c) => c.toUpperCase())} | StepUp Tutorials`,
    description: `A step-by-step tutorial on ${slug.replace(/-/g, " ")}.`,
    alternates: {
      canonical: `/tutorials/${slug}`,
    },
  };
}

export default async function TutorialPage({ params }: PageProps) {
  const { slug } = await params;
  const title = slug
    .replace(/-/g, " ")
    .replace(/\b\w/g, (c) => c.toUpperCase());

  return (
    <SiteFrame>
      <article className="panel legal-page seo-article">
        <div className="eyebrow">
          <Link href="/tutorials">← Back to Tutorials</Link>
        </div>
        <h1>{title}</h1>
        <p>
          This is a dynamically generated tutorial for <strong>{slug}</strong>.
          StepUp's scalable architecture allows us to serve thousands of
          educational guides using this single dynamic route.
        </p>
        <h2>Step 1: Introduction</h2>
        <p>
          More detailed steps and interactive elements will be loaded here
          dynamically from a CMS or database in the future. For now, this
          template ensures all generated URLs are valid, accessible, and fast
          for users learning how to use StepUp.
        </p>
        <p>
          <Link className="button button-primary" href="/workspace">
            Start building in StepUp
          </Link>
        </p>
      </article>
    </SiteFrame>
  );
}
