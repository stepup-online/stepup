import type { Metadata } from "next";
import { SiteFrame } from "../../../components/site-frame";
import DOMPurify from "isomorphic-dompurify";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const slug = (await params).slug;
  return {
    title: `${slug.replace(/-/g, ' ').replace(/\b\w/g, l => l.toUpperCase())} | StepUp Blog`,
    description: `Read about ${slug.replace(/-/g, ' ')} on the StepUp blog. Full guide and tutorials for growing your business.`,
    alternates: {
      canonical: `/blog/${slug}`
    }
  };
}

export default async function ProgrammaticBlogPage({ params }: { params: Promise<{ slug: string }> }) {
  const slug = (await params).slug;
  const safeSlug = slug.replace(/</g, '\\u003c').replace(/>/g, '\\u003e');
  const title = safeSlug.replace(/-/g, ' ').replace(/\b\w/g, l => l.toUpperCase());

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "BlogPosting",
    "headline": title,
    "url": `https://stepup-online.net/blog/${safeSlug}`,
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
        <p>Welcome to the ultimate guide on {slug.replace(/-/g, ' ')}. We have 100,000+ resources to help you scale.</p>
        <div dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize("<p>More dynamic content coming soon.</p>") }} />
      </article>
    </SiteFrame>
  );
}
