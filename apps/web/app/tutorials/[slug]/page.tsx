import { parseSlug, generateTutorialSlugs } from '@/lib/pseo-engine';
import { notFound } from 'next/navigation';
import Link from 'next/link';
import { Metadata } from 'next';

type Props = {
  params: Promise<{ slug: string }>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const validSlugs = generateTutorialSlugs();
  if (!validSlugs.includes(slug)) {
    return { title: 'Not Found | StepUp Tutorials' };
  }
  const content = parseSlug(slug, 'tutorial');

  return {
    title: `${content.title} | StepUp Tutorials`,
    description: content.description,
  };
}

// Omit generateStaticParams to allow dynamic on-demand rendering

export default async function TutorialPage({ params }: Props) {
  const { slug } = await params;
  const validSlugs = generateTutorialSlugs();
  if (!validSlugs.includes(slug)) {
    notFound();
  }
  const content = parseSlug(slug, 'tutorial');

  return (
    <div className="container mx-auto px-4 py-12 max-w-4xl">
      <div className="mb-8">
        <Link href="/tutorials" className="text-blue-600 hover:underline mb-4 inline-block">
          &larr; Back to Tutorials
        </Link>
        <h1 className="text-4xl font-bold mb-4">{content.title}</h1>
        <p className="text-xl text-gray-600">{content.description}</p>
      </div>

      <div className="prose prose-lg max-w-none">
        <div className="bg-gray-100 p-6 rounded-lg mb-8">
          <h2 className="text-xl font-semibold mt-0">In this tutorial, you will learn:</h2>
          <ul className="mb-0">
            <li>The basics of setting up this feature in StepUp.</li>
            <li>Best practices for optimal configuration.</li>
            <li>Common troubleshooting steps.</li>
          </ul>
        </div>

        <h2>Step 1: Getting Started</h2>
        <p>
          First, log in to your StepUp dashboard. Navigate to the settings panel and locate the relevant module for <strong>{content.title.split(' ').slice(1, -2).join(' ')}</strong>.
        </p>

        <h2>Step 2: Configuration</h2>
        <p>
          Follow the on-screen prompts to input your specific business details. Ensure all mandatory fields are filled out accurately to prevent any downstream errors.
        </p>

        <h2>Step 3: Verification</h2>
        <p>
          Once configured, run a test transaction or generate a preview report to verify that everything is working as expected.
          StepUp provides a sandbox environment specifically for this purpose.
        </p>

        <div className="mt-12 p-6 border border-blue-200 rounded-lg">
          <h3 className="text-xl font-bold mb-2">Need more help?</h3>
          <p className="mb-4">Our support team is available 24/7 to assist you with any questions.</p>
          <Link href="/support" className="text-blue-600 font-semibold hover:underline">
            Contact Support &rarr;
          </Link>
        </div>
      </div>
    </div>
  );
}
