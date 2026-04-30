import { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getPseoDataFromSlug } from '@/lib/pseo-engine';

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const resolvedParams = await params;
  const data = getPseoDataFromSlug(resolvedParams.slug);

  if (!data) {
    return { title: 'Not Found' };
  }

  const { feature, role, industry } = data;
  const formattedFeature = feature.replace(/-/g, ' ').replace(/\b\w/g, l => l.toUpperCase());
  const formattedRole = role.replace(/-/g, ' ').replace(/\b\w/g, l => l.toUpperCase());
  const formattedIndustry = industry.replace(/-/g, ' ').replace(/\b\w/g, l => l.toUpperCase());

  return {
    title: `The Ultimate Guide to ${formattedFeature} for ${formattedRole}s in ${formattedIndustry} | StepUp Blog`,
    description: `Learn why ${formattedFeature} is crucial for ${formattedRole}s in the ${formattedIndustry} industry and how to implement it effectively.`,
  };
}

export default async function PseoBlogPage({ params }: { params: Promise<{ slug: string }> }) {
  const resolvedParams = await params;
  const data = getPseoDataFromSlug(resolvedParams.slug);

  if (!data) {
    notFound();
  }

  const { feature, role, industry } = data;
  const formattedFeature = feature.replace(/-/g, ' ').replace(/\b\w/g, l => l.toUpperCase());
  const formattedRole = role.replace(/-/g, ' ').replace(/\b\w/g, l => l.toUpperCase());
  const formattedIndustry = industry.replace(/-/g, ' ').replace(/\b\w/g, l => l.toUpperCase());

  return (
    <div className="container mx-auto px-4 py-16 max-w-3xl">
      <div className="text-sm text-purple-600 font-semibold uppercase tracking-wider mb-2">Industry Insights</div>
      <h1 className="text-4xl md:text-5xl font-bold mb-6 text-gray-900 leading-tight">
        The Ultimate Guide to {formattedFeature} for {formattedRole}s in {formattedIndustry}
      </h1>

      <div className="flex items-center text-gray-500 mb-10 pb-6 border-b border-gray-200">
        <div className="w-10 h-10 bg-purple-100 rounded-full flex items-center justify-center text-purple-600 font-bold mr-3">
          S
        </div>
        <div>
          <div className="font-medium text-gray-900">StepUp Editorial Team</div>
          <div className="text-sm">{new Date().toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })} · 8 min read</div>
        </div>
      </div>

      <div className="prose prose-lg max-w-none prose-purple">
        <p className="lead text-xl text-gray-600 font-medium mb-8">
          In today's fast-paced {formattedIndustry} landscape, {formattedRole}s are under increasing pressure to optimize their {formattedFeature.toLowerCase()} processes. This guide explores the challenges, solutions, and best practices.
        </p>

        <h2 className="text-2xl font-bold mt-10 mb-4 text-gray-800">The State of {formattedFeature} in {formattedIndustry}</h2>
        <p>
          The {formattedIndustry} sector has seen massive shifts over the last few years. For any {formattedRole}, adapting to these changes is no longer optional—it's essential for survival.
          Traditional approaches to {formattedFeature.toLowerCase()} often result in data silos, operational bottlenecks, and decreased productivity.
        </p>

        <p>
          Recent studies show that {formattedRole}s who implement modern {formattedFeature.toLowerCase()} solutions report a 35% increase in overall efficiency and a significant reduction in administrative overhead.
        </p>

        <div className="bg-purple-50 border-l-4 border-purple-500 p-6 my-8 italic text-gray-700">
          "Implementing a dedicated {formattedFeature.toLowerCase()} platform was a game-changer for our {formattedIndustry} business. It allowed our {formattedRole} team to focus on strategy rather than execution."
        </div>

        <h2 className="text-2xl font-bold mt-10 mb-4 text-gray-800">Key Challenges for {formattedRole}s</h2>
        <p>When we talk to {formattedRole} professionals in the {formattedIndustry} space, we consistently hear about three main pain points:</p>

        <ol className="list-decimal pl-6 my-6 space-y-4">
          <li>
            <strong>Compliance and Regulation:</strong> The {formattedIndustry} sector has unique compliance requirements that generic tools often miss.
          </li>
          <li>
            <strong>Data Integration:</strong> Connecting {formattedFeature.toLowerCase()} data with legacy systems remains a significant hurdle.
          </li>
          <li>
            <strong>User Adoption:</strong> Getting the broader team to adopt new workflows without specialized training.
          </li>
        </ol>

        <h2 className="text-2xl font-bold mt-10 mb-4 text-gray-800">Best Practices for Implementation</h2>
        <p>
          To successfully modernize your {formattedFeature.toLowerCase()} approach, consider the following strategies:
        </p>
        <ul className="list-disc pl-6 my-6 space-y-2">
          <li>Start with a clear audit of your current processes</li>
          <li>Involve key stakeholders early in the decision-making process</li>
          <li>Choose platforms with strong {formattedIndustry}-specific templates</li>
          <li>Implement in phases rather than a "big bang" approach</li>
        </ul>

        <h2 className="text-2xl font-bold mt-10 mb-4 text-gray-800">Looking Ahead</h2>
        <p>
          As the {formattedIndustry} industry continues to evolve, the role of the {formattedRole} will increasingly rely on intelligent, automated {formattedFeature.toLowerCase()} systems.
          Those who adopt early will gain a significant competitive advantage.
        </p>

        <div className="bg-gray-50 border border-gray-200 rounded-xl p-8 mt-12 text-center">
          <h3 className="text-2xl font-bold text-gray-900 mb-3">Ready to upgrade your {formattedFeature.toLowerCase()}?</h3>
          <p className="text-gray-600 mb-6">See how StepUp can transform your workflows today.</p>
          <div className="flex flex-col sm:flex-row justify-center gap-4">
            <a href={`/solutions/${resolvedParams.slug}`} className="inline-block bg-white text-purple-700 border border-purple-200 font-medium px-6 py-3 rounded-lg hover:bg-purple-50 transition">
              Explore the Solution
            </a>
            <a href={`/tutorials/${resolvedParams.slug}`} className="inline-block bg-purple-600 text-white font-medium px-6 py-3 rounded-lg hover:bg-purple-700 transition">
              Read the Tutorial
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}
