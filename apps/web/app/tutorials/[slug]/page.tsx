import type { Metadata } from "next";
import Link from "next/link";
import { SiteFrame } from "../../../components/site-frame";

type PageProps = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  return {
    title: `${slug.replace(/-/g, " ")} | StepUp Tutorials`,
    description: `Step-by-step tutorial on ${slug.replace(/-/g, " ")}. Master StepUp features today.`,
    alternates: {
      canonical: `/tutorials/${slug}`
    }
  };
}

export default async function TutorialPage({ params }: PageProps) {
  const { slug } = await params;
  const title = slug.replace(/-/g, " ");

  return (
    <SiteFrame>
      <article>
        <div>StepUp Tutorial</div>
        <h1 style={{ textTransform: "capitalize" }}>{title} Tutorial</h1>
        <p>
          This tutorial covers the essential steps to master {title} on the StepUp platform.
          Follow along with our interactive examples and best practices.
        </p>
        <section>
          <h2>Step 1: Introduction</h2>
          <p>
            Begin by setting up your workspace and understanding the core concepts of {title}.
            Proper configuration early on prevents issues down the line.
          </p>
        </section>
        <section>
          <h2>Step 2: Implementation</h2>
          <p>
            With your environment ready, proceed to implement the main features. Remember to
            save your progress and verify each setting according to the documentation.
          </p>
        </section>
        <section>
          <h2>Step 3: Optimization</h2>
          <p>
            Finally, refine your setup for maximum performance. Utilize our built-in analytics
            to monitor your success and make data-driven adjustments.
          </p>
        </section>
        <p>
          <Link href="/docs">View Full Documentation</Link>
        </p>
      </article>
    </SiteFrame>
  );
}
