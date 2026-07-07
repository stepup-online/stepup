import type { Metadata } from "next";
import { SiteFrame } from "../../../components/site-frame";

type Props = {
  params: Promise<{ slug: string }>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const resolvedParams = await params;
  const title = `Tutorial: ${resolvedParams.slug.replace(/-/g, " ")} | StepUp`;
  return {
    title,
    description: `Learn how to master ${resolvedParams.slug.replace(/-/g, " ")} with our step-by-step tutorial.`,
    alternates: {
      canonical: `/tutorials/${resolvedParams.slug}`
    }
  };
}

export default async function TutorialPage({ params }: Props) {
  const resolvedParams = await params;
  const title = `Tutorial: ${resolvedParams.slug.replace(/-/g, " ")}`;

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "HowTo",
    "name": title,
    "step": [
      {
        "@type": "HowToStep",
        "text": "Step 1: Introduction to the topic."
      }
    ]
  };

  return (
    <SiteFrame>
      <article className="seo-article">
        <div>StepUp Tutorials</div>
        <h1>{title}</h1>
        <p>This is a programmatically generated SEO-optimized tutorial for {resolvedParams.slug}.</p>
        <ol className="seo-steps">
          <li>Step 1: Introduction to the topic.</li>
        </ol>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />
      </article>
    </SiteFrame>
  );
}
