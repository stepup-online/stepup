import { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { parseSlug, formatTitleCase } from '@/lib/pseo-engine';
import Link from 'next/link';

interface Props {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const { feature, industry, role } = parseSlug(slug);

  const title = `${formatTitleCase(feature)} Tutorial for ${formatTitleCase(industry)} ${formatTitleCase(role)}s | StepUp`;
  const description = `Step-by-step tutorial on mastering ${formatTitleCase(feature)} tailored for ${formatTitleCase(role)}s in the ${formatTitleCase(industry)} sector.`;

  return {
    title,
    description,
    openGraph: {
      title,
      description,
      type: 'article',
    },
  };
}

export default async function TutorialPage({ params }: Props) {
  const { slug } = await params;
  const { feature, industry, role } = parseSlug(slug);

  return (
    <article className="max-w-4xl mx-auto py-16 px-4 sm:px-6 lg:px-8">
      <nav className="mb-8 text-sm text-gray-500">
        <Link href="/tutorials" className="hover:text-blue-600">Tutorials</Link> &gt; {formatTitleCase(feature)}
      </nav>

      <header className="mb-12">
        <h1 className="text-4xl font-extrabold tracking-tight text-gray-900 sm:text-5xl mb-4">
          {formatTitleCase(feature)} Tutorial for {formatTitleCase(industry)} {formatTitleCase(role)}s
        </h1>
        <p className="text-xl text-gray-500">
          Master {formatTitleCase(feature)} with this step-by-step tutorial designed for {formatTitleCase(industry)} professionals.
        </p>
      </header>

      <div className="prose prose-lg prose-blue max-w-none">
        <h2>Prerequisites for {formatTitleCase(role)}s</h2>
        <p>
          Before we begin this {formatTitleCase(feature)} tutorial, make sure you have your StepUp workspace configured for the {formatTitleCase(industry)} industry.
        </p>

        <h2>Step 1: Setting up {formatTitleCase(feature)}</h2>
        <p>
          First, navigate to the {formatTitleCase(feature)} module in your StepUp dashboard. Configure the basic settings according to your {formatTitleCase(industry)} compliance requirements.
        </p>

        <h2>Step 2: Configuration for {formatTitleCase(role)}s</h2>
        <p>
          Customize the views and permissions. As a {formatTitleCase(role)}, you'll want to ensure you have the right visibility into the metrics that matter most.
        </p>

        <h2>Step 3: Advanced Automation</h2>
        <p>
          Leverage StepUp's automation engine to put your {formatTitleCase(feature)} on autopilot.
        </p>
      </div>

      <div className="mt-16 bg-gray-50 border border-gray-200 rounded-2xl p-8">
        <h3 className="text-2xl font-bold text-gray-900 mb-4">Need help with setup?</h3>
        <p className="text-gray-600 mb-6">Our support team specializes in the {formatTitleCase(industry)} sector.</p>
        <Link href="/contact" className="inline-flex items-center justify-center px-6 py-3 border border-gray-300 shadow-sm text-base font-medium rounded-md text-gray-700 bg-white hover:bg-gray-50">
          Contact Support
        </Link>
      </div>
    </article>
  );
}
