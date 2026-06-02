import type { Metadata } from "next";
import Link from "next/link";
import { SiteFrame } from "../../../components/site-frame";

type PageProps = {
  params: Promise<{ slug: string }>;
};

export async function generateMetadata({
  params,
}: PageProps): Promise<Metadata> {
  const { slug } = await params;
  return {
    title: `${slug.replace(/-/g, " ").replace(/\b\w/g, (c) => c.toUpperCase())} | StepUp Blog`,
    description: `Read about ${slug.replace(/-/g, " ")} on the StepUp blog.`,
    alternates: {
      canonical: `/blog/${slug}`,
    },
  };
}

export default async function BlogPostPage({ params }: PageProps) {
  const { slug } = await params;
  const title = slug
    .replace(/-/g, " ")
    .replace(/\b\w/g, (c) => c.toUpperCase());

  return (
    <SiteFrame>
      <article className="panel legal-page seo-article">
        <div className="eyebrow">
          <Link href="/blog">← Back to Blog</Link>
        </div>
        <h1>{title}</h1>
        <p>
          This is a dynamically generated blog post for <strong>{slug}</strong>.
          StepUp's scalable architecture allows us to serve thousands of
          SEO-optimized articles using this single dynamic route.
        </p>
        <h2>Content section</h2>
        <p>
          More content will be loaded here dynamically from a CMS or database in
          the future. For now, this template ensures all generated URLs are
          valid, accessible, and fast.
        </p>
        <p>
          <Link className="button button-primary" href="/workspace">
            Try StepUp Workspace
          </Link>
        </p>
      </article>
    </SiteFrame>
  );
}
