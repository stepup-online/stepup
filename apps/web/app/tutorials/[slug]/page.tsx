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
    title: `How to Use ${formattedFeature} as a ${formattedRole} in ${formattedIndustry} | StepUp Tutorial`,
    description: `A comprehensive tutorial for ${formattedRole}s in the ${formattedIndustry} industry on mastering StepUp's ${formattedFeature} features.`,
  };
}

export default async function PseoTutorialPage({ params }: { params: Promise<{ slug: string }> }) {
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
      <div className="text-sm text-blue-600 font-semibold uppercase tracking-wider mb-2">Tutorial</div>
      <h1 className="text-4xl font-bold mb-6 text-gray-900">How to Master {formattedFeature} as a {formattedRole} in {formattedIndustry}</h1>

      <div className="prose prose-lg max-w-none">
        <p className="lead text-xl text-gray-600 mb-8">
          Welcome to our comprehensive guide on setting up and optimizing your {formattedFeature.toLowerCase()} workflow.
          This tutorial is specifically designed for {formattedRole}s working in the {formattedIndustry} sector.
        </p>

        <div className="bg-gray-50 border border-gray-200 rounded p-6 mb-10">
          <h3 className="text-lg font-medium text-gray-900 mt-0 mb-3">What you'll learn in this tutorial:</h3>
          <ul className="mb-0">
            <li>Setting up your {formattedFeature.toLowerCase()} dashboard</li>
            <li>Configuring {formattedIndustry}-specific templates</li>
            <li>Automating common {formattedRole} tasks</li>
            <li>Reporting and analytics best practices</li>
          </ul>
        </div>

        <h2 className="text-2xl font-semibold mt-10 mb-4 text-gray-800">Step 1: Initial Setup</h2>
        <p>
          Getting started with StepUp's {formattedFeature.toLowerCase()} module is straightforward.
          First, navigate to your workspace settings and ensure your industry is set to <strong>{formattedIndustry}</strong>.
          This enables industry-specific compliance rules and default categories.
        </p>

        <h2 className="text-2xl font-semibold mt-10 mb-4 text-gray-800">Step 2: Customizing for your Role</h2>
        <p>
          As a {formattedRole}, your daily requirements are unique. We recommend setting up custom views
          that highlight the metrics most relevant to your position. Filter out noise and focus on what matters.
        </p>

        <h2 className="text-2xl font-semibold mt-10 mb-4 text-gray-800">Step 3: Advanced {formattedFeature} Workflows</h2>
        <p>
          Once the basics are configured, you can leverage StepUp's powerful automation engine.
          Create rules that automatically categorize incoming data based on common {formattedIndustry} patterns,
          saving you hours of manual work each week.
        </p>

        <hr className="my-10" />

        <div className="flex items-center justify-between">
          <div>
            <p className="text-sm text-gray-500 mb-1">Need more help?</p>
            <p className="font-medium">Check out our <a href="/docs" className="text-blue-600 hover:underline">documentation</a> or contact support.</p>
          </div>
          <a href={`/solutions/${resolvedParams.slug}`} className="text-blue-600 font-medium hover:underline">
            View the {formattedFeature} Solution Overview &rarr;
          </a>
        </div>
      </div>
    </div>
  );
}
