import { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { parseSlug, formatTitleCase } from '@/lib/pseo-engine';
import Link from 'next/link';

interface Props {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const { competitor, industry, role } = parseSlug(slug);

  const title = `Best ${formatTitleCase(competitor)} Alternative for ${formatTitleCase(industry)} ${formatTitleCase(role)}s | StepUp`;
  const description = `Looking for an alternative to ${formatTitleCase(competitor)}? See why StepUp is the preferred choice for ${formatTitleCase(role)}s in the ${formatTitleCase(industry)} industry.`;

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

export default async function SolutionPage({ params }: Props) {
  const { slug } = await params;
  const { competitor, industry, role } = parseSlug(slug);

  return (
    <article className="max-w-4xl mx-auto py-16 px-4 sm:px-6 lg:px-8">
      <nav className="mb-8 text-sm text-gray-500">
        <Link href="/solutions" className="hover:text-blue-600">Solutions</Link> &gt; Alternatives
      </nav>

      <header className="mb-12">
        <h1 className="text-4xl font-extrabold tracking-tight text-gray-900 sm:text-5xl mb-4">
          The Best {formatTitleCase(competitor)} Alternative for {formatTitleCase(industry)}
        </h1>
        <p className="text-xl text-gray-500">
          Why leading {formatTitleCase(role)}s are switching from {formatTitleCase(competitor)} to StepUp.
        </p>
      </header>

      <div className="prose prose-lg prose-blue max-w-none">
        <h2>Why Move Away from {formatTitleCase(competitor)}?</h2>
        <p>
          While {formatTitleCase(competitor)} might be a familiar name, many {formatTitleCase(role)}s in the {formatTitleCase(industry)} space find it lacking in modern capabilities, ease of use, and tailored industry workflows.
        </p>

        <h2>How StepUp Compares</h2>
        <div className="my-8 overflow-hidden shadow ring-1 ring-black ring-opacity-5 md:rounded-lg">
          <table className="min-w-full divide-y divide-gray-300">
            <thead className="bg-gray-50">
              <tr>
                <th scope="col" className="py-3.5 pl-4 pr-3 text-left text-sm font-semibold text-gray-900 sm:pl-6">Feature</th>
                <th scope="col" className="px-3 py-3.5 text-left text-sm font-semibold text-gray-900">{formatTitleCase(competitor)}</th>
                <th scope="col" className="px-3 py-3.5 text-left text-sm font-semibold text-blue-600">StepUp</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200 bg-white">
              <tr>
                <td className="whitespace-nowrap py-4 pl-4 pr-3 text-sm font-medium text-gray-900 sm:pl-6">{formatTitleCase(industry)} Templates</td>
                <td className="whitespace-nowrap px-3 py-4 text-sm text-gray-500">Limited</td>
                <td className="whitespace-nowrap px-3 py-4 text-sm font-medium text-blue-600">Comprehensive</td>
              </tr>
              <tr>
                <td className="whitespace-nowrap py-4 pl-4 pr-3 text-sm font-medium text-gray-900 sm:pl-6">{formatTitleCase(role)} Workflows</td>
                <td className="whitespace-nowrap px-3 py-4 text-sm text-gray-500">Manual setup required</td>
                <td className="whitespace-nowrap px-3 py-4 text-sm font-medium text-blue-600">Built-in</td>
              </tr>
              <tr>
                <td className="whitespace-nowrap py-4 pl-4 pr-3 text-sm font-medium text-gray-900 sm:pl-6">Pricing</td>
                <td className="whitespace-nowrap px-3 py-4 text-sm text-gray-500">Expensive add-ons</td>
                <td className="whitespace-nowrap px-3 py-4 text-sm font-medium text-blue-600">All-inclusive</td>
              </tr>
            </tbody>
          </table>
        </div>

        <h2>Make the Switch Today</h2>
        <p>
          Join thousands of other {formatTitleCase(role)}s who have already discovered why StepUp is the superior alternative to {formatTitleCase(competitor)}.
        </p>
      </div>

      <div className="mt-16 bg-blue-600 rounded-2xl p-8 text-center text-white">
        <h3 className="text-2xl font-bold mb-4">Migrate from {formatTitleCase(competitor)} for Free</h3>
        <p className="mb-8 text-blue-100">Our concierge team will help you move your data over at no additional cost.</p>
        <Link href="/signup" className="inline-flex items-center justify-center px-6 py-3 border border-transparent text-base font-medium rounded-md text-blue-600 bg-white hover:bg-gray-50">
          Start Your Free Trial
        </Link>
      </div>
    </article>
  );
}
