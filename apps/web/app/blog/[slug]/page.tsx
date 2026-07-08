import { Metadata } from "next";
import DOMPurify from "isomorphic-dompurify";
import { SiteFrame } from "../../../components/site-frame";

type Props = {
  params: Promise<{ slug: string }>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const title = slug.split("-").map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(" ");
  return {
    title: `${title} | StepUp Blog`,
    description: `Comprehensive guide and tutorial on ${title} with StepUp.`,
  };
}

export default async function ProgrammaticBlogPage({ params }: Props) {
  const { slug } = await params;
  const title = slug.split("-").map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(" ");

  const content = `
    <h2>Introduction to ${title}</h2>
    <p>This is a programmatically generated SEO page for ${title}. StepUp provides comprehensive tools for modern businesses.</p>
    <h3>Key Features</h3>
    <ul>
      <li>Feature 1: Advanced integrations</li>
      <li>Feature 2: Scalable infrastructure</li>
      <li>Feature 3: Complete business OS</li>
    </ul>
  `;
  const cleanContent = DOMPurify.sanitize(content);

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "BlogPosting",
    "headline": title,
    "description": `Comprehensive guide and tutorial on ${title} with StepUp.`,
    "author": {
      "@type": "Organization",
      "name": "StepUp"
    }
  };

  return (
    <SiteFrame>
      <article className="panel legal-page seo-article">
        <div className="eyebrow">StepUp Blog</div>
        <h1>{title}</h1>
        <div dangerouslySetInnerHTML={{ __html: cleanContent }} />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />
      </article>
    </SiteFrame>
  );
}
