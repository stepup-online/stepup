import { notFound } from 'next/navigation';
import { Metadata } from 'next';

const BLOG_PATTERN = /^seo-blog-(\d+)$/;
const MAX_BLOG_ID = 99999;

type Props = {
  params: Promise<{ slug: string }>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const match = slug.match(BLOG_PATTERN);

  if (!match) {
    notFound();
  }

  const id = parseInt(match[1], 10);
  if (id < 0 || id > MAX_BLOG_ID) {
    notFound();
  }

  return {
    title: `StepUp Blog: SEO Article ${id}`,
    description: `Comprehensive SEO guide and insights for article ${id} on StepUp. Learn everything you need to know about this topic.`,
  };
}

export default async function BlogPage({ params }: Props) {
  const { slug } = await params;
  const match = slug.match(BLOG_PATTERN);

  if (!match) {
    notFound();
  }

  const id = parseInt(match[1], 10);
  if (id < 0 || id > MAX_BLOG_ID) {
    notFound();
  }

  return (
    <div className="container mx-auto px-4 py-12 max-w-4xl">
      <h1 className="text-4xl font-bold mb-6">StepUp Blog: SEO Article {id}</h1>
      <div className="prose lg:prose-xl">
        <p className="lead text-gray-600 mb-8">
          Welcome to the comprehensive guide on topic {id}. This article covers everything you need to know to rank top on Google search results.
        </p>
        <h2 className="text-2xl font-semibold mb-4">Introduction to Topic {id}</h2>
        <p className="mb-6">
          In this post, we dive deep into the essential strategies and techniques that make this topic so critical in today's digital landscape. Mastering this will give you a significant edge.
        </p>
        <h2 className="text-2xl font-semibold mb-4">Core Principles</h2>
        <ul className="list-disc pl-6 mb-6">
          <li className="mb-2">Understand the foundational aspects.</li>
          <li className="mb-2">Implement best practices for maximum impact.</li>
          <li className="mb-2">Monitor, iterate, and improve continually.</li>
        </ul>
        <h2 className="text-2xl font-semibold mb-4">Conclusion</h2>
        <p>
          By following these guidelines, you can ensure that your approach to topic {id} is both robust and effective.
        </p>
      </div>
    </div>
  );
}
