import type { Metadata } from "next";
import Link from "next/link";
import { SiteFrame } from "../../../components/site-frame";

type Props = {
  params: Promise<{ slug: string }>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const title = slug
    .split("-")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");

  return {
    title: `${title} | StepUp Blog`,
    description: `Read insightful articles about ${title} on the StepUp blog.`,
    alternates: {
      canonical: `/blog/${slug}`,
    },
  };
}

export default async function BlogArticlePage({ params }: Props) {
  const { slug } = await params;
  const title = slug
    .split("-")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");

  return (
    <SiteFrame>
      <article className="panel legal-page seo-article">
        <div className="eyebrow">
          <Link href="/blog" className="hover:underline">
            StepUp Blog
          </Link>
        </div>
        <h1>{title}</h1>
        <p>
          Welcome to this article on <strong>{title}</strong>. This post is part
          of our comprehensive collection designed to help you run and grow your
          business operations smoothly.
        </p>
        <h2>Introduction</h2>
        <p>
          Managing a business involves many moving parts. From compliance to
          efficiency, staying informed is key. In this article, we cover
          essential insights on this topic.
        </p>
        <h2>Key Details</h2>
        <ul>
          <li>Understand the fundamental aspects of the topic.</li>
          <li>Learn about compliance and best practices.</li>
          <li>Discover how StepUp tools can streamline this process.</li>
        </ul>
        <p>
          <Link
            className="button button-primary mt-4 inline-block"
            href="/signup"
          >
            Try StepUp now
          </Link>
        </p>
      </article>
    </SiteFrame>
  );
}
