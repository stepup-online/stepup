import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { SiteFrame } from "../../../components/site-frame";
import { allTutorials } from "../../../lib/pseo-engine";

interface Props {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  if (!allTutorials.includes(slug)) {
    return {};
  }

  // how-to-do-topic-as-a-role
  const parts = slug.split("-");
  let topic = "";
  let role = "";

  const asAIndex = slug.indexOf("-as-a-");
  if (asAIndex !== -1) {
    const topicPart = slug.substring("how-to-do-".length, asAIndex);
    topic = topicPart.replace(/-/g, " ");
    const rolePart = slug.substring(asAIndex + "-as-a-".length);
    role = rolePart.replace(/-/g, " ");
  }

  const title = `How to Do ${topic} as a ${role} | StepUp Tutorials`;
  const description = `Learn the best practices and workflows for how to do ${topic} as a ${role}. Step-by-step tutorial designed for your specific role.`;

  return {
    title,
    description,
    alternates: {
      canonical: `/tutorials/${slug}`
    }
  };
}

export default async function TutorialDynamicPage({ params }: Props) {
  const { slug } = await params;

  if (!allTutorials.includes(slug)) {
    notFound();
  }

  // how-to-do-topic-as-a-role
  const asAIndex = slug.indexOf("-as-a-");
  let topic = "";
  let role = "";
  if (asAIndex !== -1) {
    const topicPart = slug.substring("how-to-do-".length, asAIndex);
    topic = topicPart.replace(/-/g, " ");
    const rolePart = slug.substring(asAIndex + "-as-a-".length);
    role = rolePart.replace(/-/g, " ");
  }

  return (
    <SiteFrame>
      <article className="panel legal-page seo-article">
        <div className="eyebrow">StepUp Tutorials</div>
        <h1 className="capitalize">How to do {topic} as a {role}</h1>
        <p>
          As a {role}, managing {topic} can be a complex part of your daily workflow. This tutorial will walk you through the most efficient way to handle it.
        </p>
        <h2>Step 1: Understand the requirements for {role}</h2>
        <p>
          Before diving in, it is important to understand the specific compliance and operational requirements that apply to a {role} when dealing with {topic}.
        </p>
        <h2>Step 2: Automate {topic} with StepUp</h2>
        <p>
          StepUp provides purpose-built tools that make {topic} effortless. By setting up the right automation rules, a {role} can save hours every week.
        </p>
        <ul>
          <li>Configure your default settings for {topic}</li>
          <li>Set up approval workflows suitable for a {role}</li>
          <li>Review the automated reports</li>
        </ul>
        <h2>Best Practices</h2>
        <p>
          Always ensure that your {topic} processes are documented and compliant. Using StepUp ensures that every step is tracked and auditable.
        </p>
        <p>
          <a className="button button-primary" href="/signup">Start using StepUp today</a>
        </p>
      </article>
    </SiteFrame>
  );
}
