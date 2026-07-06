import type { Metadata } from "next";
import { SiteFrame } from "../../../components/site-frame";
import DOMPurify from "isomorphic-dompurify";

type BlogPayload = {
  title: string;
  description: string;
  content: string;
  author: string;
};

// Simulated fetch function for scaffolding scalable infrastructure
async function getBlogPayload(slug: string): Promise<BlogPayload | null> {
  if (!slug) return null;
  return {
    title: `Blog Post: ${slug.replace(/-/g, " ")}`,
    description: `Comprehensive guide and tutorial on ${slug.replace(/-/g, " ")}.`,
    content: `<p>This is a dynamically generated blog post for <strong>${slug}</strong>. It serves as foundational scaffolding for the programmatic SEO engine.</p>`,
    author: "StepUp Editorial"
  };
}

export async function generateMetadata({
  params
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const payload = await getBlogPayload(slug);

  if (!payload) {
    return {
      title: "Not Found | StepUp",
      description: "Blog post not found."
    };
  }

  return {
    title: `${payload.title} | StepUp`,
    description: payload.description,
    alternates: {
      canonical: `/blog/${slug}`
    }
  };
}

export default async function DynamicBlogPage({
  params
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const payload = await getBlogPayload(slug);

  if (!payload) {
    return (
      <SiteFrame>
        <p>Blog post not found.</p>
      </SiteFrame>
    );
  }

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "BlogPosting",
    headline: payload.title,
    description: payload.description,
    author: {
      "@type": "Organization",
      name: payload.author
    }
  };

  return (
    <SiteFrame>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <article className="panel seo-article">
        <h1>{payload.title}</h1>
        <div
          className="seo-steps"
          dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(payload.content) }}
        />
      </article>
    </SiteFrame>
  );
}
