import type { Metadata } from "next";
import { SiteFrame } from "../../../components/site-frame";

type Props = {
  params: { slug: string };
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await Promise.resolve(params);
  return {
    title: `${slug.replace(/-/g, " ")} | StepUp Blog`,
    description: `Comprehensive guide and tutorial on ${slug.replace(/-/g, " ")} for StepUp users.`,
    alternates: {
      canonical: `/blog/${slug}`
    }
  };
}

export default async function DynamicBlogPage({ params }: Props) {
  const { slug } = await Promise.resolve(params);
  const title = slug.replace(/-/g, " ");

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Article",
    "headline": title,
    "description": `Comprehensive guide and tutorial on ${title} for StepUp users.`,
    "author": {
      "@type": "Organization",
      "name": "StepUp"
    },
    "publisher": {
      "@type": "Organization",
      "name": "StepUp"
    },
    "url": `https://stepup-online.net/blog/${slug}`
  };

  return (
    <SiteFrame>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <article className="panel legal-page seo-article">
        <div className="eyebrow">StepUp Blog</div>
        <h1 style={{ textTransform: "capitalize" }}>{title}</h1>
        <p>
          This is an auto-generated comprehensive guide covering all aspects of {title}.
          Our platform aims to provide full SEO value by dynamically rendering extensive
          details about this topic.
        </p>
        <h2>Overview</h2>
        <p>
          Understanding {title} is critical for maximizing productivity and ensuring
          compliance. Read on for a deep dive into the subject.
        </p>
      </article>
    </SiteFrame>
  );
}
