import type { Metadata } from "next";
import Link from "next/link";
import { SiteFrame } from "../../../components/site-frame";

type Props = {
  params: Promise<{ slug: string }>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const resolvedParams = await params;
  const { slug } = resolvedParams;
  const formattedTitle = slug
    .split("-")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");

  return {
    title: `${formattedTitle} Tutorial | StepUp`,
    description: `Step-by-step tutorial on ${formattedTitle}. Improve your workflow and learn how to implement ${formattedTitle} effectively using StepUp.`,
    alternates: {
      canonical: `/tutorials/${slug}`
    }
  };
}

export default async function TutorialPage({ params }: Props) {
  const resolvedParams = await params;
  const { slug } = resolvedParams;
  const formattedTitle = slug
    .split("-")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");

  return (
    <SiteFrame>
      <article className="panel max-w-3xl mx-auto p-8 seo-article">
        <div className="eyebrow text-sm font-semibold text-green-600 mb-2 tracking-wider uppercase">
          StepUp Tutorials
        </div>
        <h1 className="text-4xl font-bold mb-6">How to master {formattedTitle}</h1>

        <div className="prose prose-lg max-w-none text-gray-700">
          <div className="bg-gray-50 p-6 rounded-lg border mb-8">
            <h3 className="text-lg font-semibold mt-0 mb-2">What you will learn:</h3>
            <ul className="mb-0 text-base">
              <li>The fundamentals of {formattedTitle}</li>
              <li>How to configure settings for optimal performance</li>
              <li>Common pitfalls and how to avoid them</li>
              <li>Advanced techniques for power users</li>
            </ul>
          </div>

          <p className="lead text-xl mb-8">
            In this tutorial, we walk you through the process of setting up and optimizing {formattedTitle}.
            Follow these steps carefully to ensure a smooth implementation.
          </p>

          <h2 className="text-2xl font-bold mt-8 mb-4">Step 1: Preparation and Setup</h2>
          <p className="mb-4">
            Before diving in, make sure you have the necessary prerequisites in place. A strong foundation
            makes configuring {formattedTitle} much easier.
          </p>

          <h2 className="text-2xl font-bold mt-8 mb-4">Step 2: Configuration</h2>
          <p className="mb-4">
            Navigate to the relevant module in your StepUp workspace. Carefully adjust the settings as described
            in our documentation to align with your specific business logic.
          </p>

          <h2 className="text-2xl font-bold mt-8 mb-4">Step 3: Testing and Deployment</h2>
          <p className="mb-4">
            Always test your {formattedTitle} configuration in a sandbox environment before rolling it out
            to production. Verify that all integrations are functioning as expected.
          </p>

          <div className="mt-12 pt-8 border-t">
            <h3 className="text-xl font-bold mb-4">Need help?</h3>
            <p className="mb-6">
              If you encounter any issues while following this tutorial, our support team is here to assist you.
            </p>
            <div className="flex gap-4">
              <Link
                className="inline-flex items-center justify-center px-6 py-3 border border-transparent text-base font-medium rounded-md text-white bg-green-600 hover:bg-green-700 transition-colors"
                href="/workspace"
              >
                Go to Workspace
              </Link>
              <Link
                className="inline-flex items-center justify-center px-6 py-3 border border-gray-300 text-base font-medium rounded-md text-gray-700 bg-white hover:bg-gray-50 transition-colors"
                href="/support"
              >
                Contact Support
              </Link>
            </div>
          </div>
        </div>
      </article>
    </SiteFrame>
  );
}
