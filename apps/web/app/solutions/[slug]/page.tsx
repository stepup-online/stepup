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
    title: `${formattedFeature} Solution for ${formattedRole}s in ${formattedIndustry} | StepUp`,
    description: `Discover how StepUp's ${formattedFeature} solution helps ${formattedRole}s in the ${formattedIndustry} industry streamline their operations.`,
  };
}

// Omit generateStaticParams to ensure pages are safely rendered dynamically on demand
// and prevents the static build process from hanging or crashing with 100,000+ pages.

export default async function PseoSolutionPage({ params }: { params: Promise<{ slug: string }> }) {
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
    <div className="container mx-auto px-4 py-16 max-w-4xl">
      <h1 className="text-4xl font-bold mb-6 text-gray-900">{formattedFeature} for {formattedRole}s in {formattedIndustry}</h1>

      <div className="prose prose-lg max-w-none">
        <p className="lead text-xl text-gray-600 mb-8">
          The {formattedIndustry} industry moves fast. As a {formattedRole}, you need reliable tools to manage {formattedFeature.toLowerCase()}.
          StepUp provides a comprehensive platform designed specifically for your unique workflow.
        </p>

        <h2 className="text-2xl font-semibold mt-10 mb-4 text-gray-800">Why {formattedRole}s choose StepUp for {formattedFeature}</h2>
        <p>
          Managing {formattedFeature.toLowerCase()} in the {formattedIndustry} sector comes with specific challenges.
          StepUp's intuitive interface and powerful automation help you save time and reduce errors.
        </p>

        <ul className="list-disc pl-6 my-6 space-y-2">
          <li><strong>Industry-specific compliance:</strong> Built to meet the stringent requirements of the {formattedIndustry} sector.</li>
          <li><strong>Role-based access:</strong> Tailored dashboards specifically for {formattedRole}s.</li>
          <li><strong>Seamless integration:</strong> Connect your {formattedFeature.toLowerCase()} data with existing tools.</li>
        </ul>

        <h2 className="text-2xl font-semibold mt-10 mb-4 text-gray-800">Streamline your {formattedIndustry} business</h2>
        <p>
          Don't let outdated systems slow down your growth. StepUp's {formattedFeature.toLowerCase()} solution empowers
          {formattedRole}s to focus on strategic initiatives rather than manual data entry.
        </p>

        <div className="bg-blue-50 border border-blue-100 rounded-lg p-8 mt-12 text-center">
          <h3 className="text-xl font-bold text-blue-900 mb-3">Ready to transform your {formattedFeature.toLowerCase()}?</h3>
          <p className="text-blue-800 mb-6">Join thousands of {formattedRole}s in {formattedIndustry} who trust StepUp.</p>
          <a href="/signup" className="inline-block bg-blue-600 text-white font-medium px-6 py-3 rounded hover:bg-blue-700 transition">
            Start Your Free Trial
          </a>
        </div>
      </div>
    </div>
  );
}
