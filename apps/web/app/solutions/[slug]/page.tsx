import { Metadata } from 'next';

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;

  const title = `Best ${slug.split('-').join(' ')} | StepUp`;
  const description = `Looking for the best ${slug.split('-').join(' ')}? Discover why StepUp is the preferred choice for modern businesses seeking an all-in-one operating system.`;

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

export default async function SolutionPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const topic = slug.split('-').join(' ');

  // Try to parse the competitor name out of the slug for dynamic content
  const parts = slug.split('-alternative-to-');
  const feature = parts[0]?.split('-').join(' ') || 'solution';
  const competitor = parts[1]?.split('-').join(' ') || 'legacy software';

  return (
    <article className="max-w-5xl mx-auto py-20 px-6">
      <header className="mb-16 text-center">
        <h1 className="text-4xl md:text-6xl font-bold mb-6 capitalize leading-tight">The Modern Alternative to {competitor}</h1>
        <p className="text-xl md:text-2xl text-slate-600 max-w-3xl mx-auto">
          Stop struggling with fragmented tools. See why fast-growing companies are choosing StepUp as their preferred {feature} platform.
        </p>
      </header>

      <div className="grid md:grid-cols-2 gap-12 items-center mb-20">
        <div>
          <h2 className="text-3xl font-bold mb-4">Why switch from {competitor}?</h2>
          <p className="text-lg text-slate-600 mb-6">
            Legacy systems often lead to data silos, expensive integration costs, and steep learning curves.
            When evaluating {topic}, modern teams require flexibility, speed, and a unified source of truth.
          </p>
          <ul className="space-y-4">
            <li className="flex items-start">
              <svg className="w-6 h-6 text-green-500 mr-3 shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" /></svg>
              <span className="text-slate-700"><strong>Unified Platform:</strong> No more jumping between different tabs to get work done.</span>
            </li>
            <li className="flex items-start">
              <svg className="w-6 h-6 text-green-500 mr-3 shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" /></svg>
              <span className="text-slate-700"><strong>Transparent Pricing:</strong> Pay for what you use without hidden implementation fees.</span>
            </li>
            <li className="flex items-start">
              <svg className="w-6 h-6 text-green-500 mr-3 shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" /></svg>
              <span className="text-slate-700"><strong>Modern Architecture:</strong> Built on cutting-edge technology for maximum performance and reliability.</span>
            </li>
          </ul>
        </div>
        <div className="bg-slate-50 p-8 rounded-2xl border border-slate-200 shadow-sm">
          <h3 className="text-xl font-bold mb-6 text-center">Feature Comparison</h3>
          <div className="space-y-4">
            <div className="flex justify-between items-center border-b pb-4">
              <span className="font-medium text-slate-700 capitalize">{feature} Capabilities</span>
              <div className="flex gap-4">
                <span className="text-slate-400 line-through text-sm w-20 text-center">{competitor}</span>
                <span className="text-blue-600 font-bold text-sm w-20 text-center">StepUp</span>
              </div>
            </div>
            <div className="flex justify-between items-center border-b pb-4">
              <span className="font-medium text-slate-700">All-in-one OS Integration</span>
              <div className="flex gap-4">
                <span className="text-slate-400 text-sm w-20 text-center">Fragmented</span>
                <span className="text-green-600 font-bold text-sm w-20 text-center">Native</span>
              </div>
            </div>
            <div className="flex justify-between items-center border-b pb-4">
              <span className="font-medium text-slate-700">Ease of Use</span>
              <div className="flex gap-4">
                <span className="text-slate-400 text-sm w-20 text-center">Complex</span>
                <span className="text-green-600 font-bold text-sm w-20 text-center">Intuitive</span>
              </div>
            </div>
            <div className="flex justify-between items-center pt-2">
              <span className="font-medium text-slate-700">Setup Time</span>
              <div className="flex gap-4">
                <span className="text-slate-400 text-sm w-20 text-center">Months</span>
                <span className="text-green-600 font-bold text-sm w-20 text-center">Days</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="text-center bg-blue-600 text-white p-12 rounded-2xl">
        <h2 className="text-3xl font-bold mb-4">Make the Switch Today</h2>
        <p className="text-blue-100 text-lg mb-8 max-w-2xl mx-auto">
          Join the growing movement of businesses upgrading from {competitor} to a smarter, faster, and more unified way of working.
        </p>
        <div className="flex gap-4 justify-center">
          <a href="/signup" className="px-8 py-4 bg-white text-blue-600 font-bold rounded-lg hover:bg-blue-50 transition-colors">
            Start Free Trial
          </a>
          <a href="/contact" className="px-8 py-4 bg-blue-700 text-white font-bold rounded-lg hover:bg-blue-800 transition-colors border border-blue-500">
            Talk to Sales
          </a>
        </div>
      </div>
    </article>
  );
}
