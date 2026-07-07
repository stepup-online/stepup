import type { Metadata } from "next";
import { SiteFrame } from "../../../components/site-frame";
import DOMPurify from "isomorphic-dompurify";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const slug = (await params).slug;
  return {
    title: `${slug.replace(/-/g, ' ').replace(/\b\w/g, l => l.toUpperCase())} Tutorial | StepUp`,
    description: `Step-by-step tutorial for ${slug.replace(/-/g, ' ')}. Learn how to master this with StepUp.`,
    alternates: {
      canonical: `/tutorial/${slug}`
    }
  };
}

export default async function ProgrammaticTutorialPage({ params }: { params: Promise<{ slug: string }> }) {
  const slug = (await params).slug;
  const safeSlug = slug.replace(/</g, '\\u003c').replace(/>/g, '\\u003e');
  const title = `${safeSlug.replace(/-/g, ' ').replace(/\b\w/g, l => l.toUpperCase())} Tutorial`;

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Article",
    "headline": title,
    "url": `https://stepup-online.net/tutorial/${safeSlug}`,
    "author": {
      "@type": "Organization",
      "name": "StepUp"
    }
  };

  return (
    <SiteFrame>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c') }}
      />
      <article className="seo-article">
        <h1>{title}</h1>
        <p>This is a comprehensive tutorial on {slug.replace(/-/g, ' ')}. Over 100,000+ modules covered!</p>
        <div dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize("<p>Step 1: Get started today.</p>") }} />
      </article>
    </SiteFrame>
  );
}
