import { Metadata } from 'next';
import { notFound } from 'next/navigation';

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  return {
    title: `StepUp Solutions for ${slug.replace(/-/g, ' ').replace(/\b\w/g, c => c.toUpperCase())}`,
    description: `Discover how StepUp provides customized solutions for ${slug.replace(/-/g, ' ')} to boost efficiency and growth.`,
  };
}

export default async function SolutionsPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  return (
    <div className="container mx-auto py-24 px-4 sm:px-6 lg:px-8 max-w-4xl">
      <h1 className="text-4xl font-bold mb-8 capitalize">Solutions for {slug.replace(/-/g, ' ').replace('industry ', '').replace('role ', '')}</h1>
      <div className="prose prose-lg dark:prose-invert">
        <p>
          StepUp is built to address the unique challenges faced by {slug.replace(/-/g, ' ').replace('industry ', '').replace('role ', '')} professionals.
        </p>
        <h2>Why StepUp?</h2>
        <p>
          We understand that one size doesn't fit all. That's why our platform is highly customizable to fit your specific workflows and compliance requirements.
        </p>
        <ul>
          <li>Tailored modules for your specific needs.</li>
          <li>Dedicated support and onboarding.</li>
          <li>Scalable architecture that grows with you.</li>
        </ul>
        <p>
          See how we can help you succeed. <a href="/contact" className="text-indigo-600 dark:text-indigo-400 font-semibold">Talk to our sales team</a>.
        </p>
      </div>
    </div>
  );
}
