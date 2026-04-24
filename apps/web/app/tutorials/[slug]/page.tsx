import { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { parsePseoSlug } from '../../../lib/pseo-engine';
import { Navbar } from '../../../components/navbar';
import { Footer } from '../../../components/footer';

interface PageProps {
  params: Promise<{
    slug: string;
  }>;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const { isValid, feature, role, industry } = parsePseoSlug(slug);

  if (!isValid) {
    return {
      title: 'Tutorials | StepUp',
    };
  }

  const title = `How to Set Up ${feature?.replace(/-/g, ' ')} for ${role?.replace(/-/g, ' ')}s in ${industry?.replace(/-/g, ' ')} | StepUp Tutorial`;
  const description = `Step-by-step tutorial on configuring StepUp's ${feature?.replace(/-/g, ' ')} features to optimize workflows for ${role?.replace(/-/g, ' ')}s in the ${industry?.replace(/-/g, ' ')} industry.`;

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

export default async function TutorialPage({ params }: PageProps) {
  const { slug } = await params;
  const { isValid, feature, role, industry } = parsePseoSlug(slug);

  if (!isValid) {
    return notFound();
  }

  const formattedFeature = feature?.replace(/-/g, ' ').replace(/\b\w/g, l => l.toUpperCase());
  const formattedRole = role?.replace(/-/g, ' ').replace(/\b\w/g, l => l.toUpperCase());
  const formattedIndustry = industry?.replace(/-/g, ' ').replace(/\b\w/g, l => l.toUpperCase());

  return (
    <div className="min-h-screen bg-neutral-950 text-white font-sans selection:bg-indigo-500/30">
      <Navbar />

      <main className="max-w-4xl mx-auto px-6 py-24">
        <div className="mb-12 border-b border-neutral-800 pb-12">
          <div className="flex items-center gap-2 text-sm text-neutral-400 mb-6">
            <a href="/tutorials" className="hover:text-white transition-colors">Tutorials</a>
            <span>›</span>
            <span>{formattedIndustry}</span>
          </div>
          <h1 className="text-4xl md:text-5xl font-bold tracking-tight mb-6">
            Configuring <span className="text-indigo-400">{formattedFeature}</span> as a {formattedRole}
          </h1>
          <p className="text-xl text-neutral-400">
            A comprehensive, step-by-step guide to setting up your workspace for maximum efficiency in the {formattedIndustry} sector.
          </p>
        </div>

        <div className="space-y-12">
          {/* Step 1 */}
          <div className="flex gap-6">
            <div className="flex-shrink-0 w-12 h-12 rounded-full bg-indigo-500/10 border border-indigo-500/20 flex items-center justify-center text-xl font-bold text-indigo-400">
              1
            </div>
            <div>
              <h2 className="text-2xl font-semibold mb-3">Initial Setup & Workspace Configuration</h2>
              <p className="text-neutral-400 leading-relaxed mb-4">
                Before diving into the specifics of {formattedFeature}, you need to ensure your base workspace is aligned with {formattedIndustry} standards. Head to your workspace settings and select the specialized template for your role.
              </p>
              <div className="bg-neutral-900 rounded-lg p-4 font-mono text-sm text-neutral-300 border border-neutral-800">
                Workspace &gt; Settings &gt; Templates &gt; {formattedIndustry}
              </div>
            </div>
          </div>

          {/* Step 2 */}
          <div className="flex gap-6">
            <div className="flex-shrink-0 w-12 h-12 rounded-full bg-indigo-500/10 border border-indigo-500/20 flex items-center justify-center text-xl font-bold text-indigo-400">
              2
            </div>
            <div>
              <h2 className="text-2xl font-semibold mb-3">Enabling the {formattedFeature} Module</h2>
              <p className="text-neutral-400 leading-relaxed mb-4">
                Navigate to the App Registry within StepUp. Locate the {formattedFeature} module and toggle it on. As a {formattedRole}, you'll want to ensure you grant yourself administrative access to this module to configure the underlying workflows.
              </p>
            </div>
          </div>

          {/* Step 3 */}
          <div className="flex gap-6">
            <div className="flex-shrink-0 w-12 h-12 rounded-full bg-indigo-500/10 border border-indigo-500/20 flex items-center justify-center text-xl font-bold text-indigo-400">
              3
            </div>
            <div>
              <h2 className="text-2xl font-semibold mb-3">Customizing Fields for {formattedIndustry}</h2>
              <p className="text-neutral-400 leading-relaxed mb-4">
                Every industry has its own terminology and data requirements. Use the schema editor to add custom fields that make sense for your day-to-day operations.
              </p>
              <ul className="list-disc list-inside text-neutral-400 space-y-2 mt-4 ml-4">
                <li>Create custom statuses relevant to your workflow</li>
                <li>Set up required compliance fields</li>
                <li>Configure automated triggers</li>
              </ul>
            </div>
          </div>
        </div>

        <div className="mt-16 pt-8 border-t border-neutral-800 text-center">
          <h3 className="text-2xl font-semibold mb-4">Need help with implementation?</h3>
          <p className="text-neutral-400 mb-6">Our support team is available 24/7 to assist with your setup.</p>
          <a href="/contact" className="inline-block border border-neutral-700 hover:border-neutral-500 rounded-full px-6 py-2 transition-colors">
            Contact Support
          </a>
        </div>
      </main>

      <Footer />
    </div>
  );
}
