import { Metadata } from 'next';
import { getSeoData } from '@/lib/pseo-engine';

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const seo = getSeoData(`/solutions/${slug}`);
  return {
    title: seo.title,
    description: seo.description,
  };
}

export default async function SolutionsDynamicPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const seo = getSeoData(`/solutions/${slug}`);

  return (
    <div className="max-w-4xl mx-auto px-4 py-16">
      <h1 className="text-4xl font-bold mb-8">{seo.title}</h1>
      <div className="prose lg:prose-xl">
        <p className="lead text-xl text-gray-600 mb-8">{seo.description}</p>
        <p>{seo.content}</p>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8 my-12">
          <div className="p-6 border rounded-lg">
            <h3 className="text-2xl font-semibold mb-4">Features</h3>
            <ul className="list-disc pl-5">
              <li>Unified Workspace</li>
              <li>Advanced Analytics</li>
              <li>Automated Workflows</li>
              <li>Seamless Integrations</li>
            </ul>
          </div>
          <div className="p-6 border rounded-lg bg-gray-50">
            <h3 className="text-2xl font-semibold mb-4">Benefits</h3>
            <ul className="list-disc pl-5">
              <li>Increase Productivity</li>
              <li>Reduce Operational Costs</li>
              <li>Improve Team Collaboration</li>
              <li>Scale with Ease</li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}
