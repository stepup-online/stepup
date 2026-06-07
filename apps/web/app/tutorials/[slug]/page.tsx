import type { Metadata } from "next";
import Link from "next/link";
import { SiteFrame } from "../../../components/site-frame";

type Props = {
  params: Promise<{ slug: string }>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const title = slug.replace(/-/g, " ").replace(/\b\w/g, c => c.toUpperCase());
  return {
    title: `${title} - Tutorial | StepUp`,
    description: `A step-by-step tutorial on ${title} inside StepUp.`,
    alternates: {
      canonical: `/tutorials/${slug}`
    }
  };
}

export default async function TutorialPage({ params }: Props) {
  const { slug } = await params;
  const title = slug.replace(/-/g, " ").replace(/\b\w/g, c => c.toUpperCase());

  return (
    <SiteFrame>
      <article className="panel seo-article">
        <div className="eyebrow">StepUp Tutorials</div>
        <h1>{title}</h1>
        <p className="lead">
          In this tutorial, you will learn how to configure and optimize {title} within your workspace.
        </p>
        <h2>Prerequisites</h2>
        <ul className="list-disc pl-5 mb-6">
          <li>Admin access to the relevant workspace.</li>
          <li>Basic understanding of platform navigation.</li>
        </ul>
        <h2>Step-by-Step Instructions</h2>
        <ol className="seo-steps list-decimal pl-5">
          <li className="mb-2">Log in to your dashboard and navigate to the settings module.</li>
          <li className="mb-2">Locate the configuration section relevant to your goal.</li>
          <li className="mb-2">Apply the required parameters to align with your business logic.</li>
          <li className="mb-2">Save changes and review the immediate output in the preview panel.</li>
          <li className="mb-2">Publish the updates and monitor system logs for any discrepancies.</li>
        </ol>
        <h2>Troubleshooting</h2>
        <p>
          If you encounter configuration errors, verify that all mandatory fields are populated correctly. Refer to the documentation hub for specific API or integration requirements.
        </p>
        <p className="mt-8">
          <Link className="button button-primary" href="/tutorials">Back to Tutorials</Link>
        </p>
      </article>
    </SiteFrame>
  );
}
