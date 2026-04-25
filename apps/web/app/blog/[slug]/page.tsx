import { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { generateSlugs, getSeoData } from '../../../lib/pseo-engine';

interface Props {
  params: Promise<{ slug: string }>;
}

export const dynamicParams = true;

export function generateStaticParams() {
  const allSlugs = generateSlugs('blog');
  return allSlugs.slice(0, 50).map((slug) => ({ slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const data = getSeoData(slug, 'blog');

  return {
    title: data.title,
    description: data.description,
    keywords: data.keywords,
    openGraph: {
      title: data.title,
      description: data.description,
      type: 'article',
    },
  };
}

export default async function BlogSlugPage({ params }: Props) {
  const { slug } = await params;
  const data = getSeoData(slug, 'blog');

  return (
    <div className="max-w-4xl mx-auto py-12 px-4 sm:px-6 lg:px-8">
      <article className="prose prose-lg lg:prose-xl mx-auto text-gray-800">
        <h1 className="text-4xl font-extrabold tracking-tight text-gray-900 mb-8">
          {data.title.split(' | ')[0]}
        </h1>
        <div
          className="mt-8 prose prose-blue prose-lg"
          dangerouslySetInnerHTML={{ __html: data.content }}
        />
        <div className="mt-12 bg-blue-50 p-6 rounded-lg text-center">
          <h3 className="text-2xl font-bold text-blue-900 mb-4">Ready to upgrade your business?</h3>
          <a href="/signup" className="inline-block bg-blue-600 text-white px-6 py-3 rounded-md font-medium hover:bg-blue-700 transition-colors">
            Start Free Trial
          </a>
        </div>
      </article>
    </div>
  );
}
