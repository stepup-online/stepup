import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { SiteFrame } from "../../../components/site-frame";

export async function generateMetadata({
  params
}: {
  params: { slug: string };
}): Promise<Metadata> {
  const { slug } = await Promise.resolve(params);

  return {
    title: `${slug.replace(/-/g, " ")} | StepUp Blog`,
    description: `Read our latest insights on ${slug.replace(/-/g, " ")}.`,
    alternates: {
      canonical: `/blog/${slug}`
    }
  };
}

export default async function DynamicBlogPage({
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
    "@type": "BlogPosting",
    "headline": `${title} | StepUp Blog`,
    "description": `Read our latest insights on ${title}.`,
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
        <div className="eyebrow">StepUp Blog</div>
        <h1 className="capitalize">{title}</h1>
        <p>
          Discover everything you need to know about <strong>{title}</strong>.
          This article explores the nuances, strategies, and tools that can elevate your workflow.
        </p>

        <h2>Deep Dive</h2>
        <p>
          In today's fast-paced environment, understanding {title} is more critical than ever.
          It allows businesses to scale efficiently and maintain compliance.
        </p>

        <h2>Key Takeaways</h2>
        <ul>
          <li>Implement standard procedures for better accuracy.</li>
          <li>Leverage automation tools to reduce manual errors.</li>
          <li>Stay updated with the latest compliance regulations.</li>
        </ul>

        <h2>Conclusion</h2>
        <p>
          By mastering the concepts around {title}, you can unlock significant growth potential for your organization.
        </p>
      </article>
    </SiteFrame>
  );
}
