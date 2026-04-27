import { Metadata } from 'next';
import { notFound } from 'next/navigation';

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  return {
    title: `${slug.replace(/-/g, ' ').replace(/\b\w/g, c => c.toUpperCase())} Features | StepUp`,
    description: `Explore the powerful features of our ${slug.replace(/-/g, ' ')} solution tailored for your business needs.`,
  };
}

export default async function FeaturesPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  return (
    <div className="container mx-auto py-24 px-4 sm:px-6 lg:px-8 max-w-4xl">
      <h1 className="text-4xl font-bold mb-8 capitalize">{slug.replace(/-/g, ' ')} Features</h1>
      <div className="prose prose-lg dark:prose-invert">
        <p>
          Our {slug.replace(/-/g, ' ')} solution is packed with features designed to make your work easier and your team more productive.
        </p>
        <h2>Core Capabilities</h2>
        <ul>
          <li><strong>Seamless Integration:</strong> Connects flawlessly with your existing tools.</li>
          <li><strong>Real-time Analytics:</strong> Get insights when you need them.</li>
          <li><strong>Automated Workflows:</strong> Eliminate repetitive tasks.</li>
          <li><strong>Customizable Dashboards:</strong> View the data that matters most to you.</li>
        </ul>
        <p>
          Experience the power of StepUp's {slug.split('-')[0]}. <a href="/signup" className="text-indigo-600 dark:text-indigo-400 font-semibold">Try it free</a>.
        </p>
      </div>
    </div>
  );
}
