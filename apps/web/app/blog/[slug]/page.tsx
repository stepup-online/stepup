import type { Metadata } from "next";
import { SiteFrame } from "../../../components/site-frame";

const apiBase = process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:4000";

interface PageProps {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const resolvedParams = await params;
  const slug = resolvedParams.slug;
  const response = await fetch(`${apiBase}/api/v1/knowledge-base/public/articles/${slug}`);

  if (!response.ok) {
    return {
      title: "Not Found",
      description: "The article you are looking for does not exist."
    };
  }

  const article = await response.json();

  return {
    title: `${article.title} | StepUp`,
    description: article.summary || article.title,
    alternates: {
      canonical: `/blog/${slug}`
    }
  };
}

export default async function BlogPostPage({ params }: PageProps) {
  const resolvedParams = await params;
  const slug = resolvedParams.slug;
  const response = await fetch(`${apiBase}/api/v1/knowledge-base/public/articles/${slug}`);

  if (!response.ok) {
    return (
      <SiteFrame>
        <h1>Article not found</h1>
      </SiteFrame>
    );
  }

  const article = await response.json();

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: article.title,
    description: article.summary || article.title,
    author: {
      "@type": "Organization",
      name: "StepUp"
    }
  };

  return (
    <SiteFrame>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <article>
        <h1>{article.title}</h1>
        {article.summary && (
          <p>{article.summary}</p>
        )}
        <div dangerouslySetInnerHTML={{ __html: article.body }} />
      </article>
    </SiteFrame>
  );
}
