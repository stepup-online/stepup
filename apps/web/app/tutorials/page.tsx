import { Metadata } from 'next';
import Link from 'next/link';

export const metadata: Metadata = {
  title: 'StepUp Tutorials & Guides',
  description: 'Learn how to use StepUp with our comprehensive tutorials and guides.',
};

const popularTutorials = [
  'getting-started',
  'advanced-gst-invoicing',
  'team-collaboration',
  'inventory-management',
  'financial-reporting',
  'crm-basics',
  'workflow-automation',
  'api-integration',
];

export default function TutorialsIndex() {
  return (
    <div className="min-h-screen bg-gray-50 flex flex-col items-center">
      <header className="w-full bg-white shadow-sm py-6">
        <div className="max-w-5xl mx-auto px-4 flex items-center justify-between">
          <Link href="/" className="text-xl font-bold text-slate-800">StepUp</Link>
          <nav className="space-x-6">
            <Link href="/blog" className="text-sm text-gray-600 hover:text-blue-600">Blog</Link>
            <Link href="/docs" className="text-sm text-gray-600 hover:text-blue-600">Docs</Link>
          </nav>
        </div>
      </header>

      <main className="max-w-5xl w-full mx-auto px-4 py-16 flex-grow">
        <div className="text-center mb-16">
          <h1 className="text-4xl md:text-5xl font-bold text-slate-900 mb-4">StepUp Tutorials</h1>
          <p className="text-xl text-gray-600 max-w-2xl mx-auto">
            Master your business operations with our comprehensive, step-by-step guides.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {popularTutorials.map((slug) => {
            const title = slug
              .split('-')
              .map(word => word.charAt(0).toUpperCase() + word.slice(1))
              .join(' ');

            return (
              <Link
                key={slug}
                href={`/tutorials/${slug}`}
                className="bg-white p-6 rounded-xl shadow-sm border border-gray-100 hover:shadow-md hover:border-blue-200 transition-all group"
              >
                <h2 className="text-xl font-semibold text-slate-800 mb-2 group-hover:text-blue-600">{title}</h2>
                <p className="text-gray-500 text-sm">
                  Learn everything you need to know about {title.toLowerCase()} in this detailed guide.
                </p>
                <div className="mt-4 text-blue-600 text-sm font-medium flex items-center">
                  Read tutorial
                  <svg className="w-4 h-4 ml-1 group-hover:translate-x-1 transition-transform" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                  </svg>
                </div>
              </Link>
            );
          })}
        </div>
      </main>
    </div>
  );
}
