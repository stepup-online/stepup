import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { SiteFrame } from "../../../components/site-frame";

const TOTAL_TUTORIALS = 100000;

// Create a fast lookup Set to strictly validate incoming slugs to prevent content spoofing
const allowedSlugs = new Set<string>();
for (let i = 1; i <= TOTAL_TUTORIALS; i++) {
  allowedSlugs.add(`tutorial-${i}`);
}

export async function generateMetadata({
  params
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;

  if (!allowedSlugs.has(slug)) {
    return {};
  }

  const id = slug.split("-")[1];

  return {
    title: `Tutorial ${id}: Comprehensive Guide | StepUp`,
    description: `Read our comprehensive Tutorial ${id} on StepUp. Learn the step-by-step guide to mastering the concepts.`,
    alternates: {
      canonical: `/tutorials/${slug}`
    }
  };
}

// Omit generateStaticParams to prevent static build hang for 100k+ dynamic pages
// Do NOT export generateStaticParams here.

export default async function TutorialPage({
  params
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;

  if (!allowedSlugs.has(slug)) {
    notFound();
  }

  const id = slug.split("-")[1];

  return (
    <SiteFrame>
      <article className="panel seo-article">
        <div className="eyebrow">StepUp Tutorials</div>
        <h1>Tutorial {id}: Master the Basics</h1>
        <p>
          Welcome to Tutorial {id}. This guide covers everything you need to know about setting up and configuring
          your workflow.
        </p>
        <h2>Step 1: Introduction</h2>
        <p>
          In this section, we will introduce the core concepts of the tutorial. Understanding these basics is critical
          for a smooth experience.
        </p>
        <h2>Step 2: Configuration</h2>
        <p>
          Configuring your environment properly ensures that all the examples and exercises run correctly. Let us
          walk through the settings step by step.
        </p>
        <h2>Step 3: Advanced Techniques</h2>
        <p>
          Once you have mastered the basics, you can move on to advanced techniques to further optimize your workflow.
        </p>
      </article>
    </SiteFrame>
  );
}
