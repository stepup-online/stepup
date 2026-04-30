import { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { industries, topics, adjectives } from '../../../lib/pseo-engine';

interface PageProps {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const parts = slug.split('-');

  if (!slug.startsWith('the-') || !slug.includes('-guide-to-') || !slug.includes('-in-')) {
    return { title: 'Blog | StepUp' };
  }

  const adj = parts[1];
  const topicIdx = parts.indexOf('to') + 1;
  const inIdx = parts.indexOf('in');
  const topic = parts.slice(topicIdx, inIdx).join('-');
  const industry = parts.slice(inIdx + 1).join('-');

  const title = `The ${adj.charAt(0).toUpperCase() + adj.slice(1)} Guide to ${topic.split('-').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ')} in ${industry.split('-').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ')}`;

  return {
    title: `${title} | StepUp Blog`,
    description: `Read our ${adj} guide about ${topic.replace(/-/g, ' ')} for the ${industry.replace(/-/g, ' ')} industry. Discover how StepUp can help you master these concepts.`,
    openGraph: {
      title: `${title} | StepUp Blog`,
      description: `Read our ${adj} guide about ${topic.replace(/-/g, ' ')} for the ${industry.replace(/-/g, ' ')} industry.`,
      type: 'article',
    }
  };
}

// Memory: Do not export generateStaticParams to avoid breaking the build on 100k+ permutations
// export function generateStaticParams() { ... }

export default async function BlogPostPage({ params }: PageProps) {
  const { slug } = await params;

  if (!slug.startsWith('the-') || !slug.includes('-guide-to-') || !slug.includes('-in-')) {
    notFound();
  }

  const parts = slug.split('-');
  const adj = parts[1];
  const topicIdx = parts.indexOf('to') + 1;
  const inIdx = parts.indexOf('in');
  const topic = parts.slice(topicIdx, inIdx).join('-');
  const industry = parts.slice(inIdx + 1).join('-');

  const formattedTopic = topic.split('-').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
  const formattedIndustry = industry.split('-').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
  const formattedAdj = adj.charAt(0).toUpperCase() + adj.slice(1);

  return (
    <div className="max-w-4xl mx-auto py-12 px-4 sm:px-6 lg:px-8">
      <article className="prose prose-lg dark:prose-invert max-w-none">
        <header className="mb-10">
          <p className="text-sm font-medium text-blue-600 dark:text-blue-400 mb-2">
            Industry Guides &gt; {formattedIndustry} &gt; {formattedTopic}
          </p>
          <h1 className="text-4xl font-extrabold tracking-tight text-gray-900 dark:text-white sm:text-5xl mb-4">
            The {formattedAdj} Guide to {formattedTopic} in {formattedIndustry}
          </h1>
          <p className="text-xl text-gray-500 dark:text-gray-400">
            Everything you need to know about implementing and mastering {formattedTopic.toLowerCase()} strategies specifically tailored for the {formattedIndustry.toLowerCase()} sector.
          </p>
        </header>

        <section className="mt-8">
          <h2>Introduction to {formattedTopic} for {formattedIndustry}</h2>
          <p>
            In today's fast-paced {formattedIndustry.toLowerCase()} environment, mastering {formattedTopic.toLowerCase()} is no longer optional—it's essential for survival and growth. This {adj.toLowerCase()} guide will walk you through the core concepts, benefits, and implementation strategies.
          </p>

          <h2>Why {formattedIndustry} Professionals Need {formattedTopic}</h2>
          <p>
            The {formattedIndustry.toLowerCase()} sector faces unique challenges that standard off-the-shelf solutions often fail to address. By adopting tailored {formattedTopic.toLowerCase()} practices, organizations can streamline operations, reduce costs, and stay ahead of the competition.
          </p>
          <ul>
            <li>Increased efficiency in daily operations</li>
            <li>Better compliance with industry regulations</li>
            <li>Enhanced visibility and control</li>
            <li>Improved bottom-line results</li>
          </ul>

          <h2>How StepUp Helps with {formattedTopic}</h2>
          <p>
            At StepUp, we've built specific features designed to handle the complexities of {formattedTopic.toLowerCase()} within {formattedIndustry.toLowerCase()}. Our platform provides the flexibility and power needed to implement these strategies effectively.
          </p>

          <div className="bg-blue-50 dark:bg-blue-900/20 p-6 rounded-lg mt-10">
            <h3 className="text-blue-900 dark:text-blue-300 mt-0">Ready to transform your {formattedIndustry.toLowerCase()} operations?</h3>
            <p className="mb-4">See how StepUp can help you implement these {formattedTopic.toLowerCase()} strategies today.</p>
            <a href="/signup" className="inline-flex items-center px-4 py-2 border border-transparent text-base font-medium rounded-md shadow-sm text-white bg-blue-600 hover:bg-blue-700">
              Start your free trial
            </a>
          </div>
        </section>
      </article>
    </div>
  );
}
