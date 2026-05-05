import { notFound } from 'next/navigation';
import type { Metadata } from 'next';

type Props = {
  params: Promise<{ slug: string }>;
};

const VALID_SLUG_REGEX = /^seo-blog-(\d+)$/;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const match = slug.match(VALID_SLUG_REGEX);

  if (!match) {
    return { title: 'Not Found' };
  }

  const id = parseInt(match[1], 10);
  if (id < 1 || id > 100000) {
    return { title: 'Not Found' };
  }

  return {
    title: `StepUp Ultimate Guide ${id} - Dominate Your Market`,
    description: `Comprehensive SEO blog post ${id} covering everything you need to know about growing your business.`,
  };
}

export default async function BlogPage({ params }: Props) {
  const { slug } = await params;
  const match = slug.match(VALID_SLUG_REGEX);

  if (!match) {
    notFound();
  }

  const id = parseInt(match[1], 10);
  if (id < 1 || id > 100000) {
    notFound();
  }

  return (
    <div className="container mx-auto px-4 py-16 max-w-4xl">
      <h1 className="text-4xl font-bold mb-8">StepUp Ultimate Guide {id}</h1>
      <div className="prose lg:prose-xl">
        <p>
          Welcome to our comprehensive guide, part of our extensive knowledge base.
          In this article, we delve deep into the essential strategies and tactics
          you need to succeed in today's competitive landscape.
        </p>
        <h2>Why This Matters</h2>
        <p>
          Understanding the nuances of market dynamics is crucial. This is post {id}
          in our series designed to provide you with actionable insights.
        </p>
        <p>
          Stay tuned for more updates and deep dives into industry trends.
        </p>
      </div>
    </div>
  );
}
