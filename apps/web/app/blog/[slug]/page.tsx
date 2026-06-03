import type { Metadata } from "next";
import { SiteFrame } from "../../../components/site-frame";
import { notFound } from "next/navigation";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const title = slug
    .split("-")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
  return {
    title: `${title} | StepUp Blog`,
    description: `Read our comprehensive guide on ${title} at the StepUp Blog.`,
    alternates: {
      canonical: `/blog/${slug}`,
    },
  };
}

export default async function BlogPostPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const title = slug
    .split("-")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");

  return (
    <SiteFrame>
      <article className="panel legal-page seo-article">
        <div className="eyebrow">StepUp Blog</div>
        <h1>{title}</h1>
        <p>
          This is a placeholder for the article about {title}. Content for this
          article will be dynamically loaded from a CMS or database in the
          future.
        </p>
      </article>
    </SiteFrame>
  );
}
