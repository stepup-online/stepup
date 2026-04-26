import { notFound } from 'next/navigation';
import { parseSolutionSlug } from '../../../lib/pseo-engine';
import { Metadata } from 'next';

interface Props {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const solutionData = parseSolutionSlug(slug);

  if (!solutionData) {
    return {
      title: 'Not Found',
      description: 'The requested solution could not be found.'
    };
  }

  const title = `${solutionData.competitor} Alternative for ${solutionData.feature} | StepUp`;
  const description = `Looking for a better ${solutionData.competitor} alternative? See why StepUp is the ultimate choice for ${solutionData.feature} and unified business management.`;

  return {
    title,
    description,
    openGraph: {
      title,
      description,
      type: 'article',
      url: `https://stepup-online.net/solutions/${slug}`,
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
    }
  };
}

export default async function SolutionPage({ params }: Props) {
  const { slug } = await params;
  const solutionData = parseSolutionSlug(slug);

  if (!solutionData) {
    notFound();
  }

  return (
    <article className="max-w-5xl mx-auto px-4 py-12 md:py-20 font-sans text-gray-900">
      <header className="text-center mb-16">
        <h1 className="text-4xl md:text-6xl font-extrabold leading-tight mb-6 tracking-tight">
          The Ultimate <span className="text-emerald-600">{solutionData.competitor}</span> Alternative for {solutionData.feature}
        </h1>
        <p className="text-xl text-gray-600 leading-relaxed max-w-3xl mx-auto">
          Tired of the limitations and high costs of {solutionData.competitor}? Discover how StepUp delivers superior {solutionData.feature} directly inside a unified Business OS.
        </p>
      </header>

      <div className="grid md:grid-cols-2 gap-12 items-center mb-20">
        <div>
          <h2 className="text-3xl font-bold mb-6">Why switch from {solutionData.competitor}?</h2>
          <p className="text-lg text-gray-700 mb-6 leading-relaxed">
            While {solutionData.competitor} is a popular choice for {solutionData.feature}, growing businesses often find themselves hitting rigid constraints. You end up paying for features you don't use, dealing with disjointed data silos, and struggling with complex integrations.
          </p>
          <ul className="space-y-4">
            <li className="flex items-start">
              <svg className="w-6 h-6 text-red-500 mr-3 mt-1 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M10 14l2-2m0 0l2-2m-2 2l-2-2m2 2l2 2m7-2a9 9 0 11-18 0 9 9 0 0118 0z"></path></svg>
              <span className="text-gray-700">Fragmented data spread across multiple apps</span>
            </li>
            <li className="flex items-start">
              <svg className="w-6 h-6 text-red-500 mr-3 mt-1 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M10 14l2-2m0 0l2-2m-2 2l-2-2m2 2l2 2m7-2a9 9 0 11-18 0 9 9 0 0118 0z"></path></svg>
              <span className="text-gray-700">Excessive per-user pricing that hurts scaling</span>
            </li>
            <li className="flex items-start">
              <svg className="w-6 h-6 text-red-500 mr-3 mt-1 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M10 14l2-2m0 0l2-2m-2 2l-2-2m2 2l2 2m7-2a9 9 0 11-18 0 9 9 0 0118 0z"></path></svg>
              <span className="text-gray-700">Steep learning curve for basic {solutionData.feature} tasks</span>
            </li>
          </ul>
        </div>
        <div className="bg-white shadow-xl rounded-2xl p-8 border border-gray-100">
          <h3 className="text-2xl font-bold mb-6 text-emerald-800">The StepUp Advantage</h3>
          <ul className="space-y-4">
            <li className="flex items-start">
              <svg className="w-6 h-6 text-emerald-500 mr-3 mt-1 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"></path></svg>
              <span className="text-gray-700"><strong>Unified Platform:</strong> {solutionData.feature} natively connected to HR, CRM, and Finance.</span>
            </li>
            <li className="flex items-start">
              <svg className="w-6 h-6 text-emerald-500 mr-3 mt-1 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"></path></svg>
              <span className="text-gray-700"><strong>Transparent Pricing:</strong> Scale your team without exponential software costs.</span>
            </li>
            <li className="flex items-start">
              <svg className="w-6 h-6 text-emerald-500 mr-3 mt-1 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"></path></svg>
              <span className="text-gray-700"><strong>Instant Setup:</strong> Pre-configured workflows for {solutionData.feature} out of the box.</span>
            </li>
          </ul>
        </div>
      </div>

      <div className="prose prose-lg max-w-none text-center">
        <h2 className="text-3xl font-bold mb-6">A Smarter Approach to {solutionData.feature}</h2>
        <p className="mb-10 text-gray-700 max-w-3xl mx-auto">
          We built StepUp because we saw businesses wasting time bridging gaps between tools like {solutionData.competitor}. Our built-in {solutionData.feature} engine eliminates the need for expensive third-party subscriptions, providing enterprise-grade functionality inside the same dashboard you use to run your entire company.
        </p>

        <div className="bg-gray-900 rounded-2xl p-12 text-white mt-12">
          <h3 className="text-3xl font-bold mb-4 text-white">Ready to leave {solutionData.competitor} behind?</h3>
          <p className="text-gray-300 mb-8 text-xl">
            Import your data in minutes and see how StepUp handles {solutionData.feature}.
          </p>
          <a href="/signup" className="inline-block bg-emerald-500 text-white font-bold px-10 py-4 rounded-lg hover:bg-emerald-600 transition-colors text-lg">
            Start Your Free Migration
          </a>
        </div>
      </div>
    </article>
  );
}
