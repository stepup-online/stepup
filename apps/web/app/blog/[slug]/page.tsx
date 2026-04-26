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

  const data = getPseoData(slug, 'blog');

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

export default async function BlogPostPage({ params }: Props) {
  const { slug } = await params;

  if (!slug) {
    notFound();
  }

  const data = getPseoData(slug, 'blog');

  return (
    <div className="max-w-4xl mx-auto py-12 px-4 sm:px-6 lg:px-8">
      <article className="prose prose-lg dark:prose-invert max-w-none">
        <h1 className="text-4xl font-extrabold tracking-tight text-gray-900 dark:text-white sm:text-5xl mb-8">
          {data.title}
        </h1>
        <div className="mt-8 text-xl text-gray-500 dark:text-gray-400 leading-8">
          <p>{data.content}</p>
        </div>
      </article>
    </div>
  );
}
