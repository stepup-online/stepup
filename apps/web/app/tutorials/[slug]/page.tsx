import { Metadata } from "next";
import { notFound } from "next/navigation";

interface TutorialProps {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({ params }: TutorialProps): Promise<Metadata> {
  const { slug } = await params;

  if (!slug) {
    return { title: "Tutorial Not Found" };
  }

  const formattedTitle = slug.replace(/-/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());

  return {
    title: `${formattedTitle} Tutorial | StepUp`,
    description: `Learn how to ${formattedTitle.toLowerCase()} with this comprehensive StepUp tutorial.`,
    openGraph: {
      title: `${formattedTitle} Tutorial | StepUp`,
      type: "article"
    }
  };
}

export default async function TutorialPage({ params }: TutorialProps) {
  const { slug } = await params;

  if (!slug) {
    notFound();
  }

  const formattedTitle = slug.replace(/-/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());

  return (
    <div className="max-w-4xl mx-auto py-12 px-4 sm:px-6 lg:px-8">
      <nav className="mb-8 text-sm text-gray-500">
        <a href="/tutorials" className="hover:text-blue-600">Tutorials</a> &gt; <span>{formattedTitle}</span>
      </nav>
      <article>
        <header className="mb-10">
          <h1 className="text-4xl font-bold tracking-tight text-gray-900 mb-4">{formattedTitle}</h1>
          <p className="text-xl text-gray-600">Follow this guide to master {formattedTitle.toLowerCase()} in StepUp.</p>
        </header>
        <div className="prose prose-lg max-w-none text-gray-700 bg-white p-8 rounded-lg border border-gray-100 shadow-sm">
          <h2>Introduction</h2>
          <p>Welcome to the {formattedTitle} tutorial. In this guide, we will walk you through the essential steps.</p>
          <h2>Step 1: Setup</h2>
          <p>Begin by logging into your dashboard and navigating to the relevant section.</p>
          <h2>Conclusion</h2>
          <p>You have now successfully completed the {formattedTitle} tutorial.</p>
        </div>
      </article>
    </div>
  );
}
