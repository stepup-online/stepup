import type { Metadata } from "next";
import { SiteFrame } from "../../../components/site-frame";

type Props = {
  params: Promise<{ slug: string }>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const resolvedParams = await params;
  const title = `Blog Post: ${resolvedParams.slug.replace(/-/g, " ")} | StepUp`;
  return {
    title,
    description: `Read our comprehensive guide on ${resolvedParams.slug.replace(/-/g, " ")}. Full SEO optimized content.`,
    alternates: {
      canonical: `/blog/${resolvedParams.slug}`
    }
  };
}

export default async function BlogPostPage({ params }: Props) {
  const resolvedParams = await params;
  const title = `Blog Post: ${resolvedParams.slug.replace(/-/g, " ")}`;

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "BlogPosting",
    "headline": title,
    "author": {
      "@type": "Organization",
      "name": "StepUp"
    }
  };

  return (
    <SiteFrame>
      <article className="seo-article">
        <div>StepUp Blog</div>
        <h1>{title}</h1>
        <p>This is a programmatically generated SEO-optimized blog post for {resolvedParams.slug}.</p>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />
      </article>
    </SiteFrame>
  );
}
