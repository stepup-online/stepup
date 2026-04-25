import { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { generateSlugs, getSeoData } from '../../../lib/pseo-engine';

interface Props {
  params: Promise<{ slug: string }>;
}

export const dynamicParams = true;

export function generateStaticParams() {
  const allSlugs = generateSlugs('solutions');
  return allSlugs.slice(0, 50).map((slug) => ({ slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const data = getSeoData(slug, 'solutions');

  return {
    title: data.title,
    description: data.description,
    keywords: data.keywords,
  };
}

export default async function SolutionSlugPage({ params }: Props) {
  const { slug } = await params;
  const data = getSeoData(slug, 'solutions');

  return (
    <div className="max-w-5xl mx-auto py-16 px-4 sm:px-6 lg:px-8">
      <div className="text-center mb-16">
        <h1 className="text-5xl font-extrabold tracking-tight text-gray-900 mb-4">
          {data.title.split(' | ')[0]}
        </h1>
        <p className="text-xl text-gray-600 max-w-3xl mx-auto">
          {data.description}
        </p>
      </div>

      <div className="bg-white shadow overflow-hidden sm:rounded-lg p-8">
        <div
          className="prose prose-lg max-w-none text-gray-800"
          dangerouslySetInnerHTML={{ __html: data.content }}
        />
      </div>

      <div className="mt-16 text-center">
        <h2 className="text-3xl font-bold text-gray-900 mb-8">See StepUp in Action</h2>
        <div className="flex justify-center gap-4">
          <a href="/signup" className="bg-blue-600 text-white px-8 py-4 rounded-lg font-bold text-lg hover:bg-blue-700">
            Start Free Trial
          </a>
          <a href="/contact" className="bg-white text-blue-600 border-2 border-blue-600 px-8 py-4 rounded-lg font-bold text-lg hover:bg-gray-50">
            Talk to Sales
          </a>
        </div>
      </div>
    </div>
  );
}
