import { Metadata } from 'next';
import { getSeoData } from '@/lib/pseo-engine';

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const seo = getSeoData(`/blog/${slug}`);
  return {
    title: seo.title,
    description: seo.description,
  };
}

export default async function BlogDynamicPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const seo = getSeoData(`/blog/${slug}`);

  return (
    <div className="max-w-4xl mx-auto px-4 py-16">
      <h1 className="text-4xl font-bold mb-8">{seo.title}</h1>
      <div className="prose lg:prose-xl">
        <p>{seo.description}</p>
        <p>{seo.content}</p>
        <h2>Why StepUp?</h2>
        <p>StepUp is designed to scale with your business needs, offering a unified platform for all your operations.</p>
        {/* We can add more programmatic content here based on the slug */}
        <div className="mt-12 p-6 bg-gray-50 rounded-lg">
          <h3>Ready to get started?</h3>
          <p>Join thousands of businesses that trust StepUp.</p>
          <a href="/signup" className="inline-block mt-4 px-6 py-3 bg-blue-600 text-white rounded-md hover:bg-blue-700">Start Free Trial</a>
        </div>
      </div>
    </div>
  );
}
