import { notFound } from 'next/navigation';
import { parseBlogSlug } from '../../../lib/pseo-engine';
import { Metadata } from 'next';

interface Props {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const blogData = parseBlogSlug(slug);

  if (!blogData) {
    return {
      title: 'Not Found',
      description: 'The requested blog post could not be found.'
    };
  }

  const title = `How ${blogData.role}s in ${blogData.industry} Use ${blogData.feature} | StepUp`;
  const description = `Discover exactly how a ${blogData.role} in the ${blogData.industry} industry leverages StepUp's ${blogData.feature} to drive efficiency and scale operations.`;

  return {
    title,
    description,
    openGraph: {
      title,
      description,
      type: 'article',
      url: `https://stepup-online.net/blog/${slug}`,
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
    }
  };
}

export default async function BlogPage({ params }: Props) {
  const { slug } = await params;
  const blogData = parseBlogSlug(slug);

  if (!blogData) {
    notFound();
  }

  return (
    <article className="max-w-4xl mx-auto px-4 py-12 md:py-20 font-sans text-gray-900">
      <header className="mb-10">
        <div className="flex items-center gap-2 text-sm text-blue-600 font-semibold uppercase tracking-wider mb-4">
          <span>{blogData.industry}</span>
          <span>&bull;</span>
          <span>{blogData.role}</span>
        </div>
        <h1 className="text-4xl md:text-5xl font-extrabold leading-tight mb-6 tracking-tight">
          How {blogData.role}s in {blogData.industry} Use {blogData.feature}
        </h1>
        <p className="text-xl text-gray-600 leading-relaxed max-w-3xl">
          In the fast-paced {blogData.industry} landscape, the role of a {blogData.role} requires robust tools. Learn how StepUp's {blogData.feature} transforms daily operations and drives growth.
        </p>
      </header>

      <div className="prose prose-lg prose-blue max-w-none">
        <h2 className="text-3xl font-bold mt-12 mb-6">The Challenges for a {blogData.role} in {blogData.industry}</h2>
        <p className="mb-6 leading-relaxed">
          The {blogData.industry} industry is constantly evolving, presenting unique hurdles. As a {blogData.role}, you are tasked with navigating complex workflows, managing resources efficiently, and ensuring teams stay aligned. Without the right systems, crucial data falls through the cracks, leading to inefficiencies and lost revenue.
        </p>
        <p className="mb-6 leading-relaxed">
          Traditional methods often rely on disjointed software stacks that don't communicate with one another. This fragmentation forces a {blogData.role} to spend valuable hours on manual reconciliation rather than strategic decision-making.
        </p>

        <h2 className="text-3xl font-bold mt-12 mb-6">Enter StepUp's {blogData.feature}</h2>
        <p className="mb-6 leading-relaxed">
          StepUp provides a unified Business OS designed to eliminate these exact friction points. By utilizing our fully integrated {blogData.feature}, a {blogData.role} can seamlessly connect their entire workflow in one place.
        </p>
        <ul className="list-disc pl-6 mb-8 space-y-3">
          <li><strong>Centralized Operations:</strong> Keep all your {blogData.industry} data in one secure location.</li>
          <li><strong>Automated Workflows:</strong> Reduce manual input and let {blogData.feature} handle repetitive tasks.</li>
          <li><strong>Real-time Insights:</strong> Empower every {blogData.role} with up-to-the-minute dashboards.</li>
        </ul>

        <h2 className="text-3xl font-bold mt-12 mb-6">Driving Real ROI in {blogData.industry}</h2>
        <p className="mb-6 leading-relaxed">
          Adopting {blogData.feature} isn't just about modernizing software; it's about achieving measurable ROI. Organizations in {blogData.industry} that implement StepUp frequently see a drastic reduction in operational overhead and an immediate boost in cross-departmental collaboration.
        </p>

        <div className="bg-gray-50 border border-gray-100 rounded-2xl p-8 mt-12">
          <h3 className="text-2xl font-bold mb-4">Ready to elevate your operations?</h3>
          <p className="text-gray-600 mb-6">
            Join thousands of modern businesses using StepUp. Experience how our {blogData.feature} can specifically help your {blogData.industry} organization today.
          </p>
          <a href="/signup" className="inline-block bg-blue-600 text-white font-semibold px-8 py-3 rounded-lg hover:bg-blue-700 transition-colors">
            Start Your Free Trial
          </a>
        </div>
      </div>
    </article>
  );
}
