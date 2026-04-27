import { Metadata } from 'next';
import { notFound } from 'next/navigation';

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  return {
    title: `How to Use ${slug.replace(/-/g, ' ').replace(/\b\w/g, c => c.toUpperCase())} | StepUp Tutorials`,
    description: `Step-by-step tutorial on ${slug.replace(/-/g, ' ')}. Master StepUp's features to improve your workflow.`,
  };
}

export default async function TutorialsPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  return (
    <div className="container mx-auto py-24 px-4 sm:px-6 lg:px-8 max-w-4xl">
      <h1 className="text-4xl font-bold mb-8 capitalize">{slug.replace(/-/g, ' ')}</h1>
      <div className="prose prose-lg dark:prose-invert">
        <p>
          Welcome to this step-by-step tutorial. In this guide, we will walk you through everything you need to know about {slug.replace(/-/g, ' ')}.
        </p>
        <h2>Step 1: Setup and Configuration</h2>
        <p>
          Begin by navigating to your dashboard and selecting the relevant module. Ensure your basic settings are configured correctly.
        </p>
        <h2>Step 2: Core Workflows</h2>
        <p>
          Familiarize yourself with the primary actions you'll perform daily. Use keyboard shortcuts to speed up your work.
        </p>
        <h2>Step 3: Advanced Optimization</h2>
        <p>
          Once you've mastered the basics, explore our automation features to save time and reduce errors.
        </p>
        <p>
          Need more help? <a href="/help" className="text-indigo-600 dark:text-indigo-400 font-semibold">Visit our Help Center</a>.
        </p>
      </div>
    </div>
  );
}
