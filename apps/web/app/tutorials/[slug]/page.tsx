import { Metadata } from 'next';

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;

  const title = `Tutorial: Master ${slug.split('-').join(' ')} | StepUp Docs`;
  const description = `Step-by-step tutorial on ${slug.split('-').join(' ')}. Follow our comprehensive guide to implement best practices and optimize your workflows.`;

  return {
    title,
    description,
    openGraph: {
      title,
      description,
      type: 'article',
    },
  };
}

export default async function TutorialPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const topic = slug.split('-').join(' ');

  return (
    <article className="max-w-4xl mx-auto py-20 px-6">
      <header className="mb-10 border-b pb-10">
        <div className="text-sm font-medium text-blue-600 mb-3 uppercase tracking-wider">Tutorial</div>
        <h1 className="text-4xl md:text-5xl font-bold mb-4 capitalize">Mastering {topic}</h1>
        <p className="text-xl text-slate-600">A step-by-step guide to implementing and optimizing {topic} in your organization.</p>
      </header>

      <div className="prose prose-lg max-w-none">
        <h2>Overview</h2>
        <p>
          This tutorial will walk you through the practical steps of mastering <strong>{topic}</strong>.
          By the end of this guide, you will have a solid understanding of the core concepts and the ability to apply them directly to your daily operations.
        </p>

        <h2>Prerequisites</h2>
        <p>Before diving into {topic}, ensure you have the following:</p>
        <ul>
          <li>A clear understanding of your current business processes.</li>
          <li>Basic familiarity with the StepUp platform.</li>
          <li>Clear objectives for what you want to achieve with {topic}.</li>
        </ul>

        <h2>Step-by-Step Implementation Guide</h2>

        <h3>Step 1: Configuration</h3>
        <p>
          The foundation of effective {topic} starts with proper configuration. Navigate to your workspace settings
          and define the parameters that align with your organizational structure. Ensure all relevant team members have the appropriate access levels.
        </p>

        <h3>Step 2: Execution</h3>
        <p>
          Once configured, begin executing your strategy for {topic}. Start small—run a pilot program with a specific department or project.
          Gather feedback early and often. This iterative approach minimizes risk and maximizes learning.
        </p>

        <h3>Step 3: Review and Refine</h3>
        <p>
          With initial data gathered, review the outcomes against your baseline metrics. Look for bottlenecks or inefficiencies related to {topic}.
          Refine your approach, document the new procedures, and scale the implementation across the rest of the organization.
        </p>

        <h2>Common Pitfalls and How to Avoid Them</h2>
        <p>
          When adopting {topic}, teams often struggle with inconsistent data entry or resistance to change.
          Mitigate this by providing thorough training, creating clear documentation, and demonstrating the immediate value and time savings to the end-users.
        </p>

        <div className="mt-12 p-8 bg-slate-50 rounded-xl border border-slate-200">
          <h3 className="text-2xl font-semibold mb-2">Need help with {topic}?</h3>
          <p className="mb-6 text-slate-600">Our support team is ready to assist you with implementation and best practices.</p>
          <div className="flex gap-4">
            <a href="/contact" className="px-5 py-2.5 bg-white border border-slate-300 text-slate-700 font-medium rounded-lg hover:bg-slate-50 transition-colors">
              Contact Support
            </a>
            <a href="/docs" className="px-5 py-2.5 bg-blue-600 text-white font-medium rounded-lg hover:bg-blue-700 transition-colors">
              View Full Documentation
            </a>
          </div>
        </div>
      </div>
    </article>
  );
}
