import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { SiteFrame } from "../../../components/site-frame";

export async function generateMetadata({
  params
}: {
  params: { slug: string };
}): Promise<Metadata> {
  // we would fetch real tutorial metadata here
  const { slug } = await Promise.resolve(params);

  return {
    title: `${slug.replace(/-/g, " ")} | StepUp Tutorials`,
    description: `Learn about ${slug.replace(/-/g, " ")} with StepUp tutorials.`,
    alternates: {
      canonical: `/tutorials/${slug}`
    }
  };
}

export default async function TutorialPage({
  params
}: {
  params: { slug: string };
}) {
  const { slug } = await Promise.resolve(params);

  if (!slug) {
    notFound();
  }

  const title = slug.replace(/-/g, " ");

  const schemaJson = {
    "@context": "https://schema.org",
    "@type": "TechArticle",
    "headline": `${title} | StepUp Tutorials`,
    "description": `Learn about ${title} with StepUp tutorials.`,
    "image": "https://stepup-online.net/og-image.png",
    "author": {
      "@type": "Organization",
      "name": "StepUp"
    },
    "publisher": {
      "@type": "Organization",
      "name": "StepUp",
      "logo": {
        "@type": "ImageObject",
        "url": "https://stepup-online.net/logo.png"
      }
    }
  };

  return (
    <SiteFrame>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(schemaJson) }}
      />
      <article className="panel legal-page seo-article">
        <div className="eyebrow">StepUp Tutorials</div>
        <h1 className="capitalize">{title}</h1>
        <p>
          Welcome to the StepUp tutorial on <strong>{title}</strong>.
          This comprehensive guide covers everything you need to know about {title} and how to use it effectively in StepUp.
        </p>

        <h2>Introduction to {title}</h2>
        <p>
          Understanding {title} is crucial for maximizing your productivity with StepUp.
          In this section, we will cover the foundational concepts.
        </p>

        <h2>Step-by-step Guide</h2>
        <p>
          Follow these steps to master {title}:
        </p>
        <ol>
          <li>Initialize your environment.</li>
          <li>Configure the required settings for {title}.</li>
          <li>Deploy your changes.</li>
        </ol>

        <h2>Best Practices</h2>
        <p>
          To ensure optimal performance and security, always adhere to the following best practices when working with {title}.
        </p>
        <ul>
          <li>Keep your dependencies updated.</li>
          <li>Review access controls regularly.</li>
          <li>Monitor for performance bottlenecks.</li>
        </ul>
      </article>
    </SiteFrame>
  );
}
