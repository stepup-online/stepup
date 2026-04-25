import { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { generateSlugs, getSeoData } from '../../../lib/pseo-engine';

interface Props {
  params: Promise<{ slug: string }>;
}

export const dynamicParams = true;

export function generateStaticParams() {
  const allSlugs = generateSlugs('tutorials');
  return allSlugs.slice(0, 50).map((slug) => ({ slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const data = getSeoData(slug, 'tutorials');

  return {
    title: data.title,
    description: data.description,
    keywords: data.keywords,
  };
}

export default async function TutorialSlugPage({ params }: Props) {
  const { slug } = await params;
  const data = getSeoData(slug, 'tutorials');

  return (
    <div className="max-w-4xl mx-auto py-12 px-4 sm:px-6 lg:px-8">
      <div className="mb-8">
        <span className="bg-indigo-100 text-indigo-800 text-xs font-semibold px-2.5 py-0.5 rounded">Tutorial</span>
      </div>
      <article className="prose prose-lg lg:prose-xl mx-auto text-gray-800">
        <h1 className="text-4xl font-extrabold tracking-tight text-gray-900 mb-8">
          {data.title.split(' | ')[0]}
        </h1>
        <div
          className="mt-8 prose prose-indigo prose-lg"
          dangerouslySetInnerHTML={{ __html: data.content.replace(/Introduction to/g, 'Step-by-step Tutorial:') }}
        />
      </article>
    </div>
  );
}
