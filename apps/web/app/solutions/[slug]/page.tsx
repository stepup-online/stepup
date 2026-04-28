import { Metadata } from "next";
import { notFound } from "next/navigation";
import { parseSlug, competitors } from "../../../lib/pseo-engine";

interface Props {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  if (!slug) return notFound();

  const { title } = parseSlug(slug);
  const targetCompetitor = competitors.find(c => slug.startsWith(c)) || 'legacy software';
  const capCompetitor = targetCompetitor.charAt(0).toUpperCase() + targetCompetitor.slice(1);

  return {
    title: `${capCompetitor} Alternative | StepUp Business OS`,
    description: `Looking for a better alternative to ${capCompetitor}? See why industry leaders are switching to StepUp Business OS for superior performance and value.`,
    alternates: {
      canonical: `/solutions/${slug}`
    }
  };
}

export default async function SolutionPage({ params }: Props) {
  const { slug } = await params;
  if (!slug) return notFound();

  const { title } = parseSlug(slug);
  const targetCompetitor = competitors.find(c => slug.startsWith(c)) || 'Legacy Software';
  const capCompetitor = targetCompetitor.charAt(0).toUpperCase() + targetCompetitor.slice(1);

  return (
    <div className="min-h-screen bg-white">
      {/* Hero Section */}
      <section className="bg-gradient-to-br from-indigo-900 to-purple-900 text-white py-20 px-4 sm:px-6 lg:px-8">
        <div className="max-w-5xl mx-auto text-center">
          <h1 className="text-4xl sm:text-6xl font-extrabold tracking-tight mb-6">
            The #1 {capCompetitor} Alternative
          </h1>
          <p className="text-xl sm:text-2xl text-indigo-100 max-w-3xl mx-auto mb-10">
            {title}. Stop paying for disconnected tools. Get everything your business needs in one unified, powerful OS.
          </p>
          <div className="flex justify-center gap-4">
            <a href="/signup" className="bg-white text-indigo-900 font-bold py-3 px-8 rounded-lg shadow-lg hover:bg-indigo-50 transition-colors">
              Start Free Trial
            </a>
            <a href="/demo" className="bg-indigo-800 border border-indigo-600 text-white font-bold py-3 px-8 rounded-lg shadow-lg hover:bg-indigo-700 transition-colors">
              Request Demo
            </a>
          </div>
        </div>
      </section>

      {/* Comparison Section */}
      <section className="py-20 px-4 sm:px-6 lg:px-8 bg-slate-50">
        <div className="max-w-5xl mx-auto">
          <div className="text-center mb-16">
            <h2 className="text-3xl font-bold text-slate-900">Why switch from {capCompetitor}?</h2>
            <p className="mt-4 text-lg text-slate-600">See how StepUp compares head-to-head.</p>
          </div>

          <div className="bg-white rounded-xl shadow overflow-hidden border border-slate-200">
            <table className="min-w-full divide-y divide-slate-200">
              <thead className="bg-slate-50">
                <tr>
                  <th scope="col" className="px-6 py-4 text-left text-sm font-semibold text-slate-900 w-1/3">Features & Capabilities</th>
                  <th scope="col" className="px-6 py-4 text-center text-sm font-semibold text-slate-900 w-1/3 border-l border-slate-200">{capCompetitor}</th>
                  <th scope="col" className="px-6 py-4 text-center text-sm font-bold text-indigo-700 bg-indigo-50 w-1/3 border-l border-slate-200">StepUp</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 bg-white">
                <tr>
                  <td className="px-6 py-4 text-sm text-slate-700 font-medium">Unified Data Architecture</td>
                  <td className="px-6 py-4 text-sm text-slate-500 text-center border-l border-slate-200">Fragmented</td>
                  <td className="px-6 py-4 text-sm text-indigo-700 font-bold text-center bg-indigo-50 border-l border-slate-200">Fully Unified</td>
                </tr>
                <tr>
                  <td className="px-6 py-4 text-sm text-slate-700 font-medium">Transparent Pricing</td>
                  <td className="px-6 py-4 text-sm text-slate-500 text-center border-l border-slate-200">Hidden Fees & Add-ons</td>
                  <td className="px-6 py-4 text-sm text-indigo-700 font-bold text-center bg-indigo-50 border-l border-slate-200">Flat Rate / All-Inclusive</td>
                </tr>
                <tr>
                  <td className="px-6 py-4 text-sm text-slate-700 font-medium">Implementation Speed</td>
                  <td className="px-6 py-4 text-sm text-slate-500 text-center border-l border-slate-200">Months (Requires IT)</td>
                  <td className="px-6 py-4 text-sm text-indigo-700 font-bold text-center bg-indigo-50 border-l border-slate-200">Days (No-Code Setup)</td>
                </tr>
                <tr>
                  <td className="px-6 py-4 text-sm text-slate-700 font-medium">Customer Support</td>
                  <td className="px-6 py-4 text-sm text-slate-500 text-center border-l border-slate-200">Tiered / Paid Access</td>
                  <td className="px-6 py-4 text-sm text-indigo-700 font-bold text-center bg-indigo-50 border-l border-slate-200">24/7 Dedicated Support</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* Content Section */}
      <section className="py-20 px-4 sm:px-6 lg:px-8">
        <div className="max-w-4xl mx-auto prose prose-lg prose-indigo">
          <h2>The Hidden Costs of {capCompetitor}</h2>
          <p>
            While {capCompetitor} may be a recognizable name, modern businesses often find themselves trapped in a cycle of escalating costs, complex integrations, and clunky user interfaces. The reality is that piecing together different point solutions creates data silos that prevent true operational visibility.
          </p>

          <h2>The StepUp Advantage</h2>
          <p>
            StepUp Business OS was built from the ground up to solve the exact problems {capCompetitor} ignores. By integrating CRM, ERP, HR, and project management into a single, cohesive operating system, StepUp eliminates the need for expensive middleware and custom API integrations.
          </p>
          <ul>
            <li><strong>Reduce software spend:</strong> Replace 10+ expensive subscriptions with one platform.</li>
            <li><strong>Increase adoption:</strong> An intuitive, consumer-grade interface your team will actually want to use.</li>
            <li><strong>Gain real-time insights:</strong> Cross-functional reporting without data exporting nightmares.</li>
          </ul>
        </div>
      </section>
    </div>
  );
}
