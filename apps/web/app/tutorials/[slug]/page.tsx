import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { SiteFrame } from "../../../components/site-frame";

type Props = {
  params: Promise<{ slug: string }>;
};

// Simulate our 100k generated content blocks
function generateTutorialContent(slug: string) {
  const match = slug.match(/^how-to-use-feature-(\d+)$/);
  if (!match) return null;

  const id = parseInt(match[1], 10);
  if (isNaN(id) || id < 1 || id > 100000) return null;

  return {
    title: `How to use Feature ${id} | StepUp Tutorials`,
    description: `A comprehensive guide on configuring and using Feature ${id} within the StepUp Business OS platform.`,
    featureId: id,
  };
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const resolvedParams = await params;
  const content = generateTutorialContent(resolvedParams.slug);

  if (!content) {
    return {
      title: "Tutorial Not Found | StepUp",
    };
  }

  return {
    title: content.title,
    description: content.description,
    openGraph: {
      title: content.title,
      description: content.description,
      type: "article",
      url: `https://stepup-online.net/tutorials/${resolvedParams.slug}`,
    },
    alternates: {
      canonical: `/tutorials/${resolvedParams.slug}`,
    },
  };
}

export default async function TutorialPage({ params }: Props) {
  const resolvedParams = await params;
  const content = generateTutorialContent(resolvedParams.slug);

  if (!content) {
    notFound();
  }

  return (
    <SiteFrame>
      <article className="panel legal-page seo-article">
        <div className="eyebrow">StepUp Tutorials</div>
        <h1>How to use Feature {content.featureId}</h1>
        <p className="lead">{content.description}</p>

        <h2>Step 1: Configuration</h2>
        <p>
          To begin using Feature {content.featureId}, log into your StepUp
          dashboard and navigate to the settings pane. Enable the module and
          configure the initial parameters according to your workspace
          requirements.
        </p>

        <h2>Step 2: Implementation</h2>
        <p>
          Once configured, Feature {content.featureId} will automatically
          synchronize with your active StepUp registry. You can monitor its
          activity through the operations overview screen and adjust role-based
          access controls as necessary.
        </p>

        <h2>Troubleshooting</h2>
        <p>
          If you encounter any issues while setting up Feature{" "}
          {content.featureId}, ensure your StepUp agent has the correct
          permissions applied. Contact our support team if the problem persists.
        </p>

        {/* Structured Data for SEO */}
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify({
              "@context": "https://schema.org",
              "@type": "HowTo",
              name: content.title,
              description: content.description,
              step: [
                {
                  "@type": "HowToStep",
                  name: "Configuration",
                  text: `Configure Feature ${content.featureId} in the StepUp settings pane.`,
                },
                {
                  "@type": "HowToStep",
                  name: "Implementation",
                  text: "Monitor and adjust role-based access controls in the operations overview.",
                },
              ],
            }),
          }}
        />
      </article>
    </SiteFrame>
  );
}
