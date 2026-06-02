import { notFound } from "next/navigation";
import { Metadata } from "next";

type Props = {
  params: Promise<{ slug: string }>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const slug = (await params).slug;
  const title = slug
    .replace(/-/g, " ")
    .replace(/\b\w/g, (l) => l.toUpperCase());

  return {
    title: `${title} Tutorial`,
    description: `Step-by-step tutorial on ${title} inside StepUp Business OS.`,
  };
}

export default async function TutorialPage({ params }: Props) {
  const slug = (await params).slug;

  if (!slug) {
    notFound();
  }

  const title = slug
    .replace(/-/g, " ")
    .replace(/\b\w/g, (l) => l.toUpperCase());

  return (
    <div className="container mx-auto px-4 py-12 max-w-4xl flex flex-col md:flex-row gap-12">
      <aside className="w-full md:w-64 shrink-0">
        <div className="sticky top-24">
          <h3 className="font-semibold text-lg mb-4 border-b pb-2">
            In this tutorial
          </h3>
          <ul className="space-y-3 text-sm text-gray-600">
            <li>
              <a href="#introduction" className="hover:text-blue-600">
                Introduction
              </a>
            </li>
            <li>
              <a href="#prerequisites" className="hover:text-blue-600">
                Prerequisites
              </a>
            </li>
            <li>
              <a href="#step-1" className="hover:text-blue-600">
                Step 1: Configuration
              </a>
            </li>
            <li>
              <a href="#step-2" className="hover:text-blue-600">
                Step 2: Execution
              </a>
            </li>
            <li>
              <a href="#conclusion" className="hover:text-blue-600">
                Conclusion
              </a>
            </li>
          </ul>
        </div>
      </aside>

      <article className="flex-1">
        <header className="mb-10 border-b pb-8">
          <div className="text-blue-600 font-semibold mb-2 tracking-wide uppercase text-sm">
            Tutorial
          </div>
          <h1 className="text-4xl md:text-5xl font-bold mb-4">{title}</h1>
          <p className="text-xl text-gray-600">
            Learn how to effectively utilize this feature to streamline your
            business operations.
          </p>
        </header>

        <div className="prose prose-blue prose-lg max-w-none">
          <p className="lead">
            This is a dynamically generated scaffold for the tutorial:{" "}
            <strong>{title}</strong>. This structure enables us to scale our
            knowledge base programmatically.
          </p>

          <div className="bg-blue-50 border-l-4 border-blue-500 p-4 my-8 rounded-r">
            <h4 className="text-blue-800 font-semibold m-0 mb-1">Note</h4>
            <p className="text-blue-800 text-sm m-0">
              This content will soon be populated via our MDX content layer to
              support thousands of guides.
            </p>
          </div>

          <h2 id="introduction">Introduction</h2>
          <p>
            Understanding how to use this feature correctly will save you hours
            of manual work every week.
          </p>

          <h2 id="prerequisites">Prerequisites</h2>
          <ul>
            <li>Active StepUp Workspace</li>
            <li>Admin or Manager permissions</li>
          </ul>

          <h2 id="step-1">Step 1: Configuration</h2>
          <p>
            Navigate to your workspace settings and ensure the module is
            enabled.
          </p>
          <div className="bg-gray-100 p-8 text-center rounded-lg my-6 text-gray-400 border border-gray-200">
            [ Interactive UI Screenshot Placeholder ]
          </div>

          <h2 id="step-2">Step 2: Execution</h2>
          <p>Follow the on-screen prompts to complete the task.</p>

          <h2 id="conclusion">Conclusion</h2>
          <p>
            You have successfully completed this tutorial! For more help, visit
            our community forums.
          </p>
        </div>
      </article>
    </div>
  );
}
