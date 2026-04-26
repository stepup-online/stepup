import { Metadata } from 'next';
import { getPseoData } from '@/lib/pseo-engine';
import { notFound } from 'next/navigation';

interface Props {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;

  if (!slug) {
    return {};
  }

  const data = getPseoData(slug, 'tutorials');

  return {
    title: data.title,
    description: data.description,
    openGraph: {
      title: data.title,
      description: data.description,
      type: 'article',
    },
  };
}

export default async function TutorialPage({ params }: Props) {
  const { slug } = await params;

  if (!slug) {
    notFound();
  }

  const data = getPseoData(slug, 'tutorials');

  return (
    <div className="max-w-4xl mx-auto py-12 px-4 sm:px-6 lg:px-8">
      <article className="prose prose-lg dark:prose-invert max-w-none">
        <h1 className="text-4xl font-extrabold tracking-tight text-gray-900 dark:text-white sm:text-5xl mb-8">
          {data.title}
        </h1>
        <div className="mt-8 text-xl text-gray-500 dark:text-gray-400 leading-8">
          <p>{data.content}</p>
          <div className="mt-8 p-6 bg-gray-50 dark:bg-gray-800 rounded-lg">
            <h2 className="text-2xl font-bold mb-4">In this tutorial you will learn:</h2>
            <ul className="list-disc pl-5 space-y-2">
              <li>How to leverage StepUp for {data.title}</li>
              <li>Best practices and advanced techniques</li>
              <li>Common pitfalls and how to avoid them</li>
            </ul>
          </div>
        </div>
      </article>
    </div>
  );
}
