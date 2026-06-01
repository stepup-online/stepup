import type { Metadata } from "next";
import Link from "next/link";
import { SiteFrame } from "../../../components/site-frame";

type Props = {
  params: Promise<{ slug: string }>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  // Replace hyphens with spaces and capitalize each word for the title
  const title = slug
    .split("-")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");

  return {
    title: `${title} | StepUp Tutorial`,
    description: `A comprehensive tutorial on ${title} with StepUp.`,
    alternates: {
      canonical: `/tutorials/${slug}`,
    },
  };
}

export default async function TutorialArticlePage({ params }: Props) {
  const { slug } = await params;
  const title = slug
    .split("-")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");

  return (
    <SiteFrame>
      <article className="panel legal-page seo-article">
        <div className="eyebrow">
          <Link href="/tutorials" className="hover:underline">
            StepUp Tutorials
          </Link>
        </div>
        <h1>{title}</h1>
        <p>
          Welcome to this tutorial! Here, you will learn all about{" "}
          <strong>{title}</strong> and how to implement it effectively using
          StepUp.
        </p>
        <h2>Overview</h2>
        <p>
          This guide provides a comprehensive overview of the concepts and steps
          necessary to master this topic. Stay tuned as we build out more
          detailed content for this specific tutorial.
        </p>
        <h2>Key Takeaways</h2>
        <ul>
          <li>Understand the basics of {title}.</li>
          <li>Learn best practices for implementation.</li>
          <li>Explore advanced techniques and troubleshooting.</li>
        </ul>
        <p>
          <Link
            className="button button-primary mt-4 inline-block"
            href="/signup"
          >
            Start using StepUp today
          </Link>
        </p>
      </article>
    </SiteFrame>
  );
}
