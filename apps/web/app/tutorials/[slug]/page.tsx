import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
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
    title: `${title} | StepUp Tutorials`,
    description: `Read our comprehensive guide on ${title} and learn how to optimize your workflow with StepUp.`,
    alternates: {
      canonical: `/tutorials/${slug}`,
    },
  };
}

export default async function TutorialPage({ params }: Props) {
  const { slug } = await params;

  if (!slug) {
    notFound();
  }

  const title = slug
    .split("-")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");

  return (
    <SiteFrame>
      <article className="panel seo-article">
        <div className="eyebrow">
          <Link
            href="/tutorials"
            style={{ color: "inherit", textDecoration: "none" }}
          >
            ← Back to Tutorials
          </Link>
        </div>
        <h1>{title}</h1>
        <p>
          Welcome to the comprehensive guide on {title}. This tutorial is
          designed to provide you with all the necessary steps and insights to
          master this feature within the StepUp platform.
        </p>

        <h2>Step 1: Introduction</h2>
        <p>
          Understanding the basics of {title} is crucial before diving into the
          advanced configurations. Ensure your workspace is properly set up and
          you have the necessary permissions.
        </p>

        <h2>Step 2: Configuration</h2>
        <p>
          Navigate to the relevant settings page in your dashboard. Here you can
          adjust the parameters specifically for {title}
          to match your business requirements.
        </p>

        <h2>Step 3: Optimization</h2>
        <p>
          Once configured, review the analytics and logs to see how {title} is
          performing. Tweak the settings as needed for maximum efficiency.
        </p>

        <p style={{ marginTop: "2rem" }}>
          <Link className="button button-primary" href="/signup">
            Start using StepUp today
          </Link>
        </p>
      </article>
    </SiteFrame>
  );
}
