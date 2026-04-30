import { parseSlug, generateBlogSlugs } from '@/lib/pseo-engine';
import { notFound } from 'next/navigation';
import Link from 'next/link';
import { Metadata } from 'next';

type Props = {
  params: Promise<{ slug: string }>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const validSlugs = generateBlogSlugs();
  if (!validSlugs.includes(slug)) {
    return { title: 'Not Found | StepUp Blog' };
  }
  const content = parseSlug(slug, 'blog');

  return {
    title: `${content.title} | StepUp Blog`,
    description: content.description,
  };
}

// Omit generateStaticParams to allow dynamic on-demand rendering
// This prevents the build from hanging with 100,000+ permutations

export default async function BlogPost({ params }: Props) {
  const { slug } = await params;
  const validSlugs = generateBlogSlugs();
  if (!validSlugs.includes(slug)) {
    notFound();
  }
  const content = parseSlug(slug, 'blog');

  return (
    <div className="container mx-auto px-4 py-12 max-w-4xl">
      <div className="mb-8">
        <Link href="/blog" className="text-blue-600 hover:underline mb-4 inline-block">
          &larr; Back to Blog
        </Link>
        <h1 className="text-4xl font-bold mb-4">{content.title}</h1>
        <p className="text-xl text-gray-600">{content.description}</p>
      </div>

      <div className="prose prose-lg max-w-none">
        <p>
          Welcome to our comprehensive guide on <strong>{content.title}</strong>.
          In today's fast-paced business environment, staying on top of your operations is crucial for success.
        </p>

        <h2>Why this matters</h2>
        <p>
          Managing these aspects efficiently can save you time and money, allowing you to focus on what you do best: growing your business.
          StepUp provides robust tools designed to simplify these processes.
        </p>

        <h2>Key Takeaways</h2>
        <ul>
          <li>Streamline your workflow with automated processes.</li>
          <li>Ensure compliance and accuracy in all your transactions.</li>
          <li>Gain actionable insights through detailed reporting.</li>
        </ul>

        <h2>How StepUp Can Help</h2>
        <p>
          With StepUp, you get an all-in-one platform tailored to meet your specific needs. Whether you are dealing with complex tax calculations,
          managing large inventories, or just need a reliable way to bill your clients, we've got you covered.
        </p>

        <div className="mt-12 p-6 bg-blue-50 rounded-lg">
          <h3 className="text-2xl font-bold mb-4">Ready to get started?</h3>
          <p className="mb-4">Join thousands of businesses that trust StepUp for their daily operations.</p>
          <Link href="/signup" className="inline-block bg-blue-600 text-white px-6 py-3 rounded-lg font-semibold hover:bg-blue-700 transition-colors">
            Start Your Free Trial
          </Link>
        </div>
      </div>
    </div>
  );
}
