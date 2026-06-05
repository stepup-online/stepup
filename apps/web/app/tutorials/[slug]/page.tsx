import { Metadata } from "next";

type Props = {
  params: Promise<{ slug: string }>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const slug = (await params).slug;
  const title = slug
    .replace(/-/g, " ")
    .replace(/\b\w/g, (c) => c.toUpperCase());
  return {
    title: `${title} Tutorial | StepUp`,
    description: `Learn how to master ${title} with our step-by-step tutorial for StepUp Business OS.`,
    openGraph: {
      title: `${title} Tutorial | StepUp`,
      description: `Learn how to master ${title} with our step-by-step tutorial for StepUp Business OS.`,
      type: "article",
    },
  };
}

export default async function TutorialPage({ params }: Props) {
  const slug = (await params).slug;
  const title = slug
    .replace(/-/g, " ")
    .replace(/\b\w/g, (c) => c.toUpperCase());

  return (
    <div className="max-w-4xl mx-auto px-4 py-16">
      <header className="mb-10">
        <div className="text-sm font-semibold text-blue-600 mb-2">Tutorial</div>
        <h1 className="text-4xl font-bold tracking-tight text-gray-900 mb-4">
          How to use {title}
        </h1>
        <p className="text-lg text-gray-600">
          Step-by-step instructions to get the most out of StepUp Business OS.
        </p>
      </header>
      <div className="prose prose-lg">
        <p>
          This tutorial will guide you through the process of setting up and
          utilizing <strong>{title}</strong> within the StepUp platform.
        </p>
        <h3>Prerequisites</h3>
        <p>
          Before you begin, ensure you have administrative access to your
          workspace.
        </p>
        <h3>Step 1: Configuration</h3>
        <p>
          Navigate to your workspace settings and enable the relevant modules.
        </p>
        <h3>Step 2: Execution</h3>
        <p>
          Follow the on-screen prompts to input your initial data and set up
          automation workflows.
        </p>
      </div>
    </div>
  );
}
