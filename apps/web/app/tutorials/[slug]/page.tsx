import { Metadata } from 'next';
import Link from 'next/link';

interface Props {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const resolvedParams = await params;
  const { slug } = resolvedParams;

  const formattedTitle = slug
    .split('-')
    .map(word => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');

  return {
    title: `${formattedTitle} Tutorial | StepUp`,
    description: `Learn all about ${formattedTitle} with our comprehensive tutorial. Master the tools and improve your business with StepUp.`,
    openGraph: {
      title: `${formattedTitle} Tutorial | StepUp`,
      description: `Comprehensive guide to ${formattedTitle}.`,
    }
  };
}

export default async function TutorialPage({ params }: Props) {
  const resolvedParams = await params;
  const { slug } = resolvedParams;

  const formattedTitle = slug
    .split('-')
    .map(word => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col items-center">
      <header className="w-full bg-white shadow-sm py-6">
        <div className="max-w-4xl mx-auto px-4 flex items-center justify-between">
          <Link href="/" className="text-xl font-bold text-slate-800">StepUp</Link>
          <Link href="/tutorials" className="text-sm text-blue-600 hover:underline">All Tutorials</Link>
        </div>
      </header>

      <main className="max-w-3xl w-full mx-auto px-4 py-12 flex-grow">
        <article className="bg-white p-8 rounded-xl shadow-sm border border-gray-100">
          <h1 className="text-4xl font-bold text-slate-900 mb-4">{formattedTitle} Tutorial</h1>

          <div className="flex items-center text-sm text-gray-500 mb-8 space-x-4 border-b pb-6">
            <span>By StepUp Team</span>
            <span>•</span>
            <span>Comprehensive Guide</span>
          </div>

          <div className="prose prose-slate max-w-none">
            <h2>Introduction</h2>
            <p>
              Welcome to the complete guide on {formattedTitle}. In this extensive tutorial, we will
              cover everything you need to know from the basics to advanced concepts.
            </p>

            <h3>What you will learn</h3>
            <ul>
              <li>Core concepts of {formattedTitle}</li>
              <li>Best practices and implementation strategies</li>
              <li>Common pitfalls and how to avoid them</li>
              <li>Advanced use cases</li>
            </ul>

            <h2>Getting Started</h2>
            <p>
              To get started with {formattedTitle}, you'll need to understand the fundamental principles.
              This section breaks down the complex topics into easy-to-understand chunks.
            </p>

            <blockquote>
              "Mastering {formattedTitle} is crucial for scaling your business operations effectively."
            </blockquote>

            <h2>Advanced Topics</h2>
            <p>
              Once you have grasped the basics, it's time to dive deeper. Here we explore the nuanced
              applications of {formattedTitle} in real-world scenarios.
            </p>

            <div className="bg-blue-50 p-6 rounded-lg my-8">
              <h4 className="text-blue-900 font-semibold mb-2">Pro Tip</h4>
              <p className="text-blue-800 text-sm m-0">
                Always ensure you test your implementation of {formattedTitle} thoroughly before deploying
                to production environments.
              </p>
            </div>

            <h2>Conclusion</h2>
            <p>
              By following this guide, you should now have a solid foundation in {formattedTitle}.
              Continue exploring and practicing to master these skills.
            </p>
          </div>
        </article>
      </main>

      <footer className="w-full bg-slate-900 text-white py-12 text-center">
        <p className="text-slate-400">© {new Date().getFullYear()} StepUp. All rights reserved.</p>
      </footer>
    </div>
  );
}
