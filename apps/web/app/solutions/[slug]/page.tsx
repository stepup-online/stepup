import { parseSlug, generateSolutionSlugs } from '@/lib/pseo-engine';
import { notFound } from 'next/navigation';
import Link from 'next/link';
import { Metadata } from 'next';

type Props = {
  params: Promise<{ slug: string }>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const validSlugs = generateSolutionSlugs();
  if (!validSlugs.includes(slug)) {
    return { title: 'Not Found | StepUp Solutions' };
  }
  const content = parseSlug(slug, 'solution');

  return {
    title: `${content.title} | StepUp Solutions`,
    description: content.description,
  };
}

// Omit generateStaticParams to allow dynamic on-demand rendering

export default async function SolutionPage({ params }: Props) {
  const { slug } = await params;
  const validSlugs = generateSolutionSlugs();
  if (!validSlugs.includes(slug)) {
    notFound();
  }
  const content = parseSlug(slug, 'solution');

  return (
    <div className="container mx-auto px-4 py-12 max-w-4xl">
      <div className="mb-8 text-center">
        <Link href="/solutions" className="text-blue-600 hover:underline mb-4 inline-block">
          &larr; View all Solutions
        </Link>
        <h1 className="text-5xl font-bold mb-6">{content.title}</h1>
        <p className="text-2xl text-gray-600 max-w-2xl mx-auto">{content.description}</p>
      </div>

      <div className="my-12 grid grid-cols-1 md:grid-cols-3 gap-8">
        <div className="p-6 bg-white shadow-lg rounded-xl border border-gray-100">
          <div className="w-12 h-12 bg-blue-100 text-blue-600 rounded-lg flex items-center justify-center mb-4 text-xl font-bold">1</div>
          <h3 className="text-xl font-bold mb-2">Tailored Fit</h3>
          <p className="text-gray-600">Built specifically to handle the unique challenges of your use case.</p>
        </div>
        <div className="p-6 bg-white shadow-lg rounded-xl border border-gray-100">
          <div className="w-12 h-12 bg-green-100 text-green-600 rounded-lg flex items-center justify-center mb-4 text-xl font-bold">2</div>
          <h3 className="text-xl font-bold mb-2">Seamless Integration</h3>
          <p className="text-gray-600">Connects effortlessly with your existing tools and workflows.</p>
        </div>
        <div className="p-6 bg-white shadow-lg rounded-xl border border-gray-100">
          <div className="w-12 h-12 bg-purple-100 text-purple-600 rounded-lg flex items-center justify-center mb-4 text-xl font-bold">3</div>
          <h3 className="text-xl font-bold mb-2">Scalable Architecture</h3>
          <p className="text-gray-600">Grows with you, from your first customer to your millionth.</p>
        </div>
      </div>

      <div className="prose prose-lg max-w-none mb-12">
        <h2>Why Choose StepUp?</h2>
        <p>
          When evaluating solutions for <strong>{content.title.replace('Stepup Vs ', '').replace('Stepup For ', '')}</strong>,
          it's important to look beyond just feature lists. StepUp offers a comprehensive ecosystem designed for reliability and ease of use.
        </p>

        <h2>Core Advantages</h2>
        <ul>
          <li><strong>Intuitive Interface:</strong> Minimal training required for your team to get up to speed.</li>
          <li><strong>Advanced Security:</strong> Enterprise-grade encryption and compliance measures.</li>
          <li><strong>Dedicated Support:</strong> Real humans ready to help you succeed, whenever you need them.</li>
        </ul>
      </div>

      <div className="text-center bg-gray-900 text-white p-12 rounded-2xl">
        <h2 className="text-3xl font-bold mb-4">Experience the Difference</h2>
        <p className="text-xl text-gray-300 mb-8">See why leading companies are switching to StepUp.</p>
        <div className="flex justify-center gap-4">
          <Link href="/signup" className="bg-blue-600 text-white px-8 py-4 rounded-lg font-semibold hover:bg-blue-700 transition-colors">
            Start Free Trial
          </Link>
          <Link href="/contact" className="bg-white text-gray-900 px-8 py-4 rounded-lg font-semibold hover:bg-gray-100 transition-colors">
            Contact Sales
          </Link>
        </div>
      </div>
    </div>
  );
}
