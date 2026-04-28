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

  const title = `How to use ${formatTitleCase(feature)} for ${formatTitleCase(industry)} ${formatTitleCase(role)} | StepUp Blog`;
  const description = `Learn the best practices and strategies for using ${formatTitleCase(feature)} in the ${formatTitleCase(industry)} industry as a ${formatTitleCase(role)}. Complete guide by StepUp.`;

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

export default async function BlogPostPage({ params }: Props) {
  const { slug } = await params;
  const { feature, industry, role } = parseSlug(slug);

  return (
    <article className="max-w-4xl mx-auto py-16 px-4 sm:px-6 lg:px-8">
      <nav className="mb-8 text-sm text-gray-500">
        <Link href="/blog" className="hover:text-blue-600">Blog</Link> &gt; {formatTitleCase(feature)}
      </nav>

      <header className="mb-12">
        <h1 className="text-4xl font-extrabold tracking-tight text-gray-900 sm:text-5xl mb-4">
          How to use {formatTitleCase(feature)} for {formatTitleCase(industry)} {formatTitleCase(role)}s
        </h1>
        <p className="text-xl text-gray-500">
          A comprehensive guide to optimizing your {formatTitleCase(industry)} operations using advanced {formatTitleCase(feature)} techniques.
        </p>
      </header>

      <div className="prose prose-lg prose-blue max-w-none">
        <h2>Introduction to {formatTitleCase(feature)} in {formatTitleCase(industry)}</h2>
        <p>
          As a {formatTitleCase(role)} in the {formatTitleCase(industry)} industry, you face unique challenges every day.
          Implementing robust {formatTitleCase(feature)} processes can be the difference between scaling efficiently and falling behind.
        </p>

        <h2>Key Benefits for {formatTitleCase(role)}s</h2>
        <ul>
          <li><strong>Increased Efficiency:</strong> Streamline your daily tasks.</li>
          <li><strong>Better Insights:</strong> Make data-driven decisions.</li>
          <li><strong>Scalability:</strong> Grow your {formatTitleCase(industry)} business without proportional overhead.</li>
        </ul>

        <h2>Step-by-Step Implementation</h2>
        <p>
          StepUp provides all the tools a {formatTitleCase(role)} needs to succeed. Our {formatTitleCase(feature)} module is built specifically
          with {formatTitleCase(industry)} requirements in mind.
        </p>

        <h2>Conclusion</h2>
        <p>
          Don't let outdated processes hold you back. Upgrade your {formatTitleCase(feature)} workflows today with StepUp.
        </p>
      </div>

      <div className="mt-16 bg-blue-50 rounded-2xl p-8 text-center">
        <h3 className="text-2xl font-bold text-gray-900 mb-4">Ready to transform your {formatTitleCase(industry)} business?</h3>
        <Link href="/signup" className="inline-flex items-center justify-center px-6 py-3 border border-transparent text-base font-medium rounded-md text-white bg-blue-600 hover:bg-blue-700">
          Try StepUp for Free
        </Link>
      </div>
    </article>
  );
}
