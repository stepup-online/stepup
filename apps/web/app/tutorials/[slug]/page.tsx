import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { SiteFrame } from "../../../components/site-frame";

interface PageProps {
  params: Promise<{ slug: string }>;
}

function parseSlug(slug: string): number | null {
  const match = slug.match(/^tutorial-(\d+)$/);
  if (!match) return null;
  const id = parseInt(match[1], 10);
  if (id < 1 || id > 100000) return null;
  return id;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const id = parseSlug(slug);

  if (!id) {
    return {};
  }

  return {
    title: `Tutorial ${id} | StepUp`,
    description: `Comprehensive tutorial ${id} on StepUp. Learn all about the amazing features and how to use them effectively.`,
    alternates: {
      canonical: `/tutorials/${slug}`,
    },
  };
}

export default async function TutorialPage({ params }: PageProps) {
  const { slug } = await params;
  const id = parseSlug(slug);

  if (!id) {
    notFound();
  }

  return (
    <SiteFrame>
      <article className="panel legal-page seo-article">
        <div className="eyebrow">StepUp Tutorials</div>
        <h1>Tutorial {id}: Everything You Need to Know</h1>
        <p>
          Welcome to Tutorial {id}. In this comprehensive guide, we will explore advanced concepts and practical examples to help you master StepUp's capabilities.
        </p>
        <h2>Getting Started with Feature {id}</h2>
        <p>
          Understanding how to leverage Feature {id} is crucial for optimizing your workflow. StepUp provides an intuitive interface to manage these tasks seamlessly.
        </p>
        <ol className="seo-steps">
          <li>Initialize your environment and ensure all dependencies are met.</li>
          <li>Navigate to the feature dashboard and select the appropriate configuration.</li>
          <li>Apply the recommended settings as outlined in this guide.</li>
          <li>Review the generated output and adjust as necessary for your specific use case.</li>
        </ol>
        <h2>Best Practices</h2>
        <p>
          Always ensure that your data is correctly formatted before processing. Regular validation checks will save you time and prevent common errors.
        </p>
      </article>
    </SiteFrame>
  );
}
