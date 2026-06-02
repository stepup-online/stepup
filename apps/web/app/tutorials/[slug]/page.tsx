import { Metadata } from "next";
import Link from "next/link";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const resolvedParams = await params;
  const slug = resolvedParams.slug;

  // In a real app, you would fetch tutorial details based on the slug
  const title = slug
    .replace(/-/g, " ")
    .replace(/\b\w/g, (l) => l.toUpperCase());

  return {
    title: `${title} | StepUp Tutorials`,
    description: `Learn how to master ${title} with this comprehensive step-by-step tutorial.`,
    openGraph: {
      title: `${title} | StepUp Tutorials`,
      description: `Learn how to master ${title} with this comprehensive step-by-step tutorial.`,
    },
  };
}

export default async function TutorialPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const resolvedParams = await params;
  const slug = resolvedParams.slug;
  const title = slug
    .replace(/-/g, " ")
    .replace(/\b\w/g, (l) => l.toUpperCase());

  // Scaffolding for a scalable tutorial page that will eventually
  // load rich content (video, text, steps) from a CMS

  return (
    <div className="container mx-auto px-4 py-8 max-w-4xl">
      <div className="mb-6">
        <Link
          href="/tutorials"
          className="text-blue-600 hover:underline flex items-center text-sm font-medium"
        >
          <svg
            xmlns="http://www.w3.org/2000/svg"
            className="h-4 w-4 mr-1"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M10 19l-7-7m0 0l7-7m-7 7h18"
            />
          </svg>
          Back to Tutorials
        </Link>
      </div>

      <header className="mb-8">
        <div className="flex items-center gap-2 text-sm text-gray-500 mb-3">
          <span>Tutorial</span>
          <span>•</span>
          <span>10 min read</span>
          <span>•</span>
          <span>Beginner Friendly</span>
        </div>
        <h1 className="text-3xl md:text-5xl font-bold mb-4">{title}</h1>
        <p className="text-xl text-gray-600">
          Follow this step-by-step guide to configure and master this feature in
          your StepUp Business OS workspace.
        </p>
      </header>

      {/* Video Placeholder */}
      <div className="aspect-video bg-gray-900 rounded-xl flex items-center justify-center mb-12 shadow-lg overflow-hidden relative group cursor-pointer">
        <div className="absolute inset-0 bg-black/40 group-hover:bg-black/20 transition-colors"></div>
        <div className="w-20 h-20 bg-white/90 rounded-full flex items-center justify-center z-10 group-hover:scale-110 transition-transform">
          <svg
            xmlns="http://www.w3.org/2000/svg"
            className="h-10 w-10 text-blue-600 ml-2"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M14.752 11.168l-3.197-2.132A1 1 0 0010 9.87v4.263a1 1 0 001.555.832l3.197-2.132a1 1 0 000-1.664z"
            />
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
            />
          </svg>
        </div>
      </div>

      <article className="prose prose-lg prose-blue max-w-none">
        <h2>Overview</h2>
        <p>
          This guide walks you through the essential steps to get up and
          running. By the end of this tutorial, you'll be able to confidently
          manage this aspect of your business operations.
        </p>

        <h2>Step 1: Initial Setup</h2>
        <p>
          Navigate to your workspace settings. Look for the configuration panel
          and ensure you have the necessary permissions enabled.
        </p>
        <div className="bg-gray-100 p-4 rounded-lg text-sm font-mono text-gray-800 my-4">
          Settings &gt; Module Configuration &gt; Enable Feature
        </div>

        <h2>Step 2: Configuration</h2>
        <p>
          Fill in the required fields according to your business requirements.
          Make sure to save your changes before proceeding to the next step.
        </p>

        <h2>Next Steps</h2>
        <p>
          Now that you have completed the basic setup, you can explore advanced
          features in the module dashboard.
        </p>
      </article>

      <div className="mt-16 pt-8 border-t flex flex-col md:flex-row justify-between items-center gap-4">
        <div className="flex gap-4">
          <button className="px-4 py-2 bg-gray-100 hover:bg-gray-200 rounded-md font-medium transition-colors">
            Was this helpful? 👍
          </button>
          <button className="px-4 py-2 bg-gray-100 hover:bg-gray-200 rounded-md font-medium transition-colors">
            Needs improvement 👎
          </button>
        </div>

        <button className="px-6 py-2 bg-blue-600 text-white rounded-md font-medium hover:bg-blue-700 transition-colors">
          Go to Workspace →
        </button>
      </div>
    </div>
  );
}
