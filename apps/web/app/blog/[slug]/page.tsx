import type { Metadata } from "next";
import Link from "next/link";
import { SiteFrame } from "../../../components/site-frame";

type PageProps = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  return {
    title: `${slug.replace(/-/g, " ")} | StepUp Blog`,
    description: `Read about ${slug.replace(/-/g, " ")} on StepUp. Comprehensive guide and tutorial.`,
    alternates: {
      canonical: `/blog/${slug}`
    }
  };
}

export default async function BlogPostPage({ params }: PageProps) {
  const { slug } = await params;
  const title = slug.replace(/-/g, " ");

  return (
    <SiteFrame>
      <article>
        <div>StepUp Blog</div>
        <h1 style={{ textTransform: "capitalize" }}>{title}</h1>
        <p>
          Welcome to our comprehensive guide on {title}. This post provides an in-depth look at best practices,
          strategies, and actionable insights to help you manage your business more efficiently using StepUp.
        </p>
        <h2>Understanding the Basics</h2>
        <p>
          When navigating the complexities of modern business operations, having the right tools is essential.
          Our platform is designed to streamline your workflow and ensure compliance with the latest regulations.
        </p>
        <h2>Advanced Strategies</h2>
        <p>
          Beyond the fundamentals, it's crucial to optimize your approach. In this section, we explore advanced
          techniques that industry leaders use to stay ahead of the curve.
        </p>
        <p>
          <Link href="/signup">Get Started with StepUp Today</Link>
        </p>
      </article>
    </SiteFrame>
  );
}
