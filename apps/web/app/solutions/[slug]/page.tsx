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

  const data = getPseoData(slug, 'solutions');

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

export default async function SolutionPage({ params }: Props) {
  const { slug } = await params;

  if (!slug) {
    notFound();
  }

  const data = getPseoData(slug, 'solutions');

  return (
    <div className="max-w-4xl mx-auto py-12 px-4 sm:px-6 lg:px-8">
      <div className="text-center mb-12">
        <h1 className="text-4xl font-extrabold tracking-tight text-gray-900 dark:text-white sm:text-5xl">
          {data.title}
        </h1>
        <p className="mt-4 text-xl text-gray-500 dark:text-gray-400">
          {data.description}
        </p>
      </div>
      <div className="mt-12 bg-white dark:bg-gray-900 rounded-lg shadow px-6 py-8 sm:p-10">
        <div className="prose prose-lg dark:prose-invert max-w-none">
          <p>{data.content}</p>
          <div className="mt-8 flex justify-center">
            <a href="/signup" className="inline-flex items-center px-6 py-3 border border-transparent text-base font-medium rounded-md shadow-sm text-white bg-indigo-600 hover:bg-indigo-700">
              Get Started with StepUp Today
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}
