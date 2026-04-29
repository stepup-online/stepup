import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { SiteFrame } from "../../../components/site-frame";
import { parseTutorialSlug } from "../../../lib/pseo-engine";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const parsed = parseTutorialSlug(slug);

  if (!parsed) {
    return {};
  }

  const { feature, action } = parsed;

  const titleFeature = feature.replace(/-/g, " ");
  const titleAction = action.replace(/-/g, " ");

  return {
    title: `${titleAction} for ${titleFeature} | StepUp Tutorials`,
    description: `Step-by-step tutorial on ${titleAction} using the ${titleFeature} capabilities in StepUp.`,
    alternates: {
      canonical: `/tutorials/${slug}`
    }
  };
}

export default async function TutorialDynamicPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const parsed = parseTutorialSlug(slug);

  if (!parsed) {
    notFound();
  }

  const { feature, action } = parsed;

  const titleFeature = feature.replace(/-/g, " ");
  const titleAction = action.replace(/-/g, " ");

  return (
    <SiteFrame>
      <article className="panel legal-page seo-article">
        <div className="eyebrow">StepUp Tutorials</div>
        <h1 className="capitalize">{titleAction} with {titleFeature}</h1>
        <p>
          Welcome to this StepUp tutorial. Here, we'll walk you through <strong>{titleAction}</strong> leveraging our
          powerful <strong>{titleFeature}</strong> tools.
        </p>

        <h2>Prerequisites</h2>
        <p>
          Before we begin, ensure your workspace is set up and you have the appropriate permissions to access the{" "}
          {titleFeature} module.
        </p>

        <h2>Step-by-step Guide</h2>
        <p>
          Follow these instructions to master {titleFeature} and accomplish {titleAction}:
        </p>
        <ol>
          <li>Navigate to the {titleFeature} section in your StepUp dashboard.</li>
          <li>Locate the primary action button to begin the {titleAction} process.</li>
          <li>Fill in the required configuration details specific to your use case.</li>
          <li>Review the changes and save your work.</li>
        </ol>

        <h2>Next Steps</h2>
        <p>
          Now that you are familiar with {titleAction} in the context of {titleFeature}, you can start applying these
          concepts to optimize your daily operations.
        </p>
      </article>
    </SiteFrame>
  );
}
