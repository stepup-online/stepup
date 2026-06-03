import { Metadata } from "next";
import { notFound } from "next/navigation";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const slug = (await params).slug;

  // Format slug for title (basic formatting)
  const title = slug
    .split("-")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");

  return {
    title: `${title} | StepUp Tutorials`,
    description: `Learn how to master ${title} with our comprehensive tutorial.`,
    openGraph: {
      title: `${title} Tutorial`,
      description: `Step-by-step guide for ${title} on StepUp.`,
      type: "article",
    },
  };
}

export default async function TutorialPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const slug = (await params).slug;

  // Format slug for title (basic formatting)
  const title = slug
    .split("-")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");

  return (
    <article className="container mx-auto px-4 py-16 max-w-4xl">
      <div className="flex flex-col md:flex-row gap-12">
        {/* Main Content Area */}
        <div className="flex-1">
          <header className="mb-10 border-b pb-8">
            <div className="text-indigo-600 font-medium mb-3 uppercase tracking-wide text-sm">
              Tutorial
            </div>
            <h1 className="text-4xl md:text-5xl font-bold mb-4 text-slate-900">
              {title}
            </h1>
            <p className="text-xl text-slate-600">
              A comprehensive guide to mastering this feature in StepUp Business
              OS.
            </p>
          </header>

          <div className="prose lg:prose-xl max-w-none text-slate-800">
            {/* Scaffolding for dynamic tutorial content */}
            <div className="bg-slate-50 p-6 rounded-lg mb-8 border border-slate-200">
              <h3 className="text-lg font-semibold mt-0">
                In this tutorial, you will learn:
              </h3>
              <ul className="mt-2 mb-0">
                <li>Understanding the core concepts of {title}</li>
                <li>Step-by-step configuration and setup</li>
                <li>Best practices and advanced tips</li>
              </ul>
            </div>

            <h2>Overview</h2>
            <p>
              This is a dynamically generated placeholder for the{" "}
              <strong>{title}</strong> tutorial. When the content backend is
              fully implemented to serve millions of pages, the detailed,
              interactive step-by-step guide will render here.
            </p>

            <h2>Step 1: Getting Started</h2>
            <p>
              Begin by navigating to your StepUp dashboard. Ensure you have the
              necessary permissions to access the relevant modules for this
              task.
            </p>
            <div className="bg-slate-800 text-slate-50 p-4 rounded-md font-mono text-sm my-6 overflow-x-auto">
              // Example configuration snippet
              <br />
              const config = &#123;
              <br />
              &nbsp;&nbsp;module: "{slug}",
              <br />
              &nbsp;&nbsp;enabled: true
              <br />
              &#125;;
            </div>

            <h2>Next Steps</h2>
            <p>
              Stay tuned as we continue to expand our tutorial library to cover
              every aspect of the platform.
            </p>
          </div>
        </div>

        {/* Sidebar Scaffolding */}
        <aside className="w-full md:w-72 shrink-0">
          <div className="sticky top-8 space-y-8">
            <div className="bg-slate-50 p-6 rounded-lg border border-slate-200">
              <h3 className="font-semibold text-slate-900 mb-4">
                Table of Contents
              </h3>
              <ul className="space-y-2 text-sm text-slate-600">
                <li>
                  <a href="#" className="hover:text-indigo-600">
                    Overview
                  </a>
                </li>
                <li>
                  <a href="#" className="hover:text-indigo-600">
                    Step 1: Getting Started
                  </a>
                </li>
                <li>
                  <a href="#" className="hover:text-indigo-600">
                    Configuration
                  </a>
                </li>
                <li>
                  <a href="#" className="hover:text-indigo-600">
                    Next Steps
                  </a>
                </li>
              </ul>
            </div>
          </div>
        </aside>
      </div>
    </article>
  );
}
