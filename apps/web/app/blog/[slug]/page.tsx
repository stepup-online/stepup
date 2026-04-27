import { Metadata } from 'next';
import { notFound } from 'next/navigation';

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  return {
    title: `${slug.replace(/-/g, ' ').replace(/\b\w/g, c => c.toUpperCase())} | StepUp Blog`,
    description: `Learn everything about ${slug.replace(/-/g, ' ')} with our comprehensive guide and insights on the StepUp blog.`,
  };
}

export default async function BlogPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  return (
    <div className="container mx-auto py-24 px-4 sm:px-6 lg:px-8 max-w-4xl">
      <h1 className="text-4xl font-bold mb-8 capitalize">{slug.replace(/-/g, ' ')}</h1>
      <div className="prose prose-lg dark:prose-invert">
        <p>
          Welcome to our deep dive on {slug.replace(/-/g, ' ')}. In this article, we will explore the strategies, tools, and best practices to excel in this area.
        </p>
        <h2>The Importance of Effective Management</h2>
        <p>
          In today's fast-paced business environment, having the right tools is crucial. StepUp provides the foundation you need to streamline operations and drive growth.
        </p>
        <h2>Key Takeaways</h2>
        <ul>
          <li>Understand the unique challenges of your industry.</li>
          <li>Implement robust systems for tracking and collaboration.</li>
          <li>Leverage automation to reduce manual workload.</li>
        </ul>
        <p>
          Discover how StepUp can transform your workflow. <a href="/signup" className="text-indigo-600 dark:text-indigo-400 font-semibold">Get started now</a>.
        </p>
      </div>
    </div>
  );
}
