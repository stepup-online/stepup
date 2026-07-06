import type { Metadata } from "next";
import { SiteFrame } from "../../../components/site-frame";
import DOMPurify from "isomorphic-dompurify";

type TutorialPayload = {
  title: string;
  description: string;
  steps: string[];
};

// Simulated fetch function for scaffolding scalable infrastructure
async function getTutorialPayload(slug: string): Promise<TutorialPayload | null> {
  if (!slug) return null;
  return {
    title: `How to master ${slug.replace(/-/g, " ")}`,
    description: `Step-by-step tutorial covering ${slug.replace(/-/g, " ")} for beginners to advanced users.`,
    steps: [
      `Understand the basics of ${slug}`,
      `Configure your environment for ${slug}`,
      `Execute the main workflow for ${slug}`,
      `Optimize and scale your implementation`
    ]
  };
}

export async function generateMetadata({
  params
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const payload = await getTutorialPayload(slug);

  if (!payload) {
    return {
      title: "Not Found | StepUp Tutorials",
      description: "Tutorial not found."
    };
  }

  return {
    title: `${payload.title} | StepUp Tutorials`,
    description: payload.description,
    alternates: {
      canonical: `/tutorial/${slug}`
    }
  };
}

export default async function DynamicTutorialPage({
  params
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const payload = await getTutorialPayload(slug);

  if (!payload) {
    return (
      <SiteFrame>
        <p>Tutorial not found.</p>
      </SiteFrame>
    );
  }

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "HowTo",
    name: payload.title,
    description: payload.description,
    step: payload.steps.map((step, index) => ({
      "@type": "HowToStep",
      position: index + 1,
      text: step
    }))
  };

  return (
    <SiteFrame>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <article className="panel seo-article">
        <h1>{payload.title}</h1>
        <p>{payload.description}</p>
        <ol className="seo-steps">
          {payload.steps.map((step, index) => (
            <li key={index} dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(step) }} />
          ))}
        </ol>
      </article>
    </SiteFrame>
  );
}
