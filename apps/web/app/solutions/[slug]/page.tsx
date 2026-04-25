import type { Metadata } from "next";
import Link from "next/link";
import { SiteFrame } from "../../../components/site-frame";
import { parseSlug, capitalize } from "../../../lib/pseo-engine";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const resolvedParams = await params;
  const parsed = parseSlug(resolvedParams.slug);

  if (parsed.type === 'for-industry') {
    return {
      title: `StepUp for ${capitalize(parsed.industry!)} | All-in-one Business OS`,
      description: `See why top companies in ${capitalize(parsed.industry!)} trust StepUp to run their entire operations, from CRM to billing.`,
      alternates: { canonical: `/solutions/${resolvedParams.slug}` }
    };
  }

  if (parsed.type === 'for-role') {
    return {
      title: `StepUp for ${capitalize(parsed.role!)}s | Streamline Your Work`,
      description: `StepUp provides the perfect toolkit for ${capitalize(parsed.role!)}s to manage tasks, collaborate, and drive results.`,
      alternates: { canonical: `/solutions/${resolvedParams.slug}` }
    };
  }

  if (parsed.type === 'vs-competitor-industry') {
    return {
      title: `StepUp vs ${capitalize(parsed.competitor!)} for ${capitalize(parsed.industry!)} | Comparison Guide`,
      description: `Comparing StepUp and ${capitalize(parsed.competitor!)} for ${capitalize(parsed.industry!)} businesses. See why StepUp is the better alternative.`,
      alternates: { canonical: `/solutions/${resolvedParams.slug}` }
    };
  }

  return {
    title: `${capitalize(resolvedParams.slug.replace(/-/g, ' '))} | StepUp Solutions`,
    description: `Discover StepUp's solutions for ${resolvedParams.slug.replace(/-/g, ' ')}. Built for modern teams.`,
  };
}

export default async function DynamicSolutionPage({ params }: { params: Promise<{ slug: string }> }) {
  const resolvedParams = await params;
  const parsed = parseSlug(resolvedParams.slug);

  let title = capitalize(resolvedParams.slug.replace(/-/g, ' '));

  if (parsed.type === 'for-industry') {
    title = `The Operating System for modern ${capitalize(parsed.industry!)} businesses`;
  } else if (parsed.type === 'for-role') {
    title = `Empowering every ${capitalize(parsed.role!)} to do their best work`;
  } else if (parsed.type === 'vs-competitor-industry') {
    title = `Why ${capitalize(parsed.industry!)} companies are switching from ${capitalize(parsed.competitor!)} to StepUp`;
  }

  return (
    <SiteFrame>
      <article className="panel legal-page seo-article">
        <div className="eyebrow">Solutions</div>
        <h1>{title}</h1>

        {parsed.type === 'for-industry' && (
          <>
            <p>
              In the <strong>{capitalize(parsed.industry!)}</strong> sector, managing disconnected tools leads to data silos and lost revenue.
              StepUp unifies your CRM, operations, billing, and support into one cohesive platform.
            </p>
            <h2>Built for {capitalize(parsed.industry!)} scale</h2>
            <p>
              Whether you are managing a small team or a large enterprise, our modular architecture adapts to your specific needs.
              Stop paying for dozens of disjointed SaaS subscriptions.
            </p>
            <h2>Key benefits</h2>
            <ul>
              <li>Single source of truth for all customer data</li>
              <li>Automated compliance and reporting workflows</li>
              <li>Integrated client portals and communication channels</li>
            </ul>
          </>
        )}

        {parsed.type === 'for-role' && (
          <>
            <p>
              As a <strong>{capitalize(parsed.role!)}</strong>, your time is valuable. StepUp removes the friction from your daily tasks
              so you can focus on high-impact work.
            </p>
            <h2>Your personal command center</h2>
            <p>
              Get a customized dashboard that highlights exactly what needs your attention today, pulling data from across all departments.
            </p>
          </>
        )}

        {parsed.type === 'vs-competitor-industry' && (
          <>
            <p>
              Are you tired of the high costs and complex setups associated with <strong>{capitalize(parsed.competitor!)}</strong>?
              Many <strong>{capitalize(parsed.industry!)}</strong> leaders are making the switch to StepUp for a more streamlined, cost-effective experience.
            </p>
            <h2>The StepUp Advantage</h2>
            <p>
              While {capitalize(parsed.competitor!)} forces you into their rigid data models, StepUp gives you the flexibility to build
              workflows that match your actual business processes. Plus, our all-inclusive pricing means no hidden fees as you grow.
            </p>
            <div className="table-responsive mt-4">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr>
                    <th className="border-b p-2">Feature</th>
                    <th className="border-b p-2">StepUp</th>
                    <th className="border-b p-2">{capitalize(parsed.competitor!)}</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td className="border-b p-2">Unified CRM & Billing</td>
                    <td className="border-b p-2 font-bold text-green-600">Yes (Native)</td>
                    <td className="border-b p-2 text-red-600">Requires integration</td>
                  </tr>
                  <tr>
                    <td className="border-b p-2">Custom Tables</td>
                    <td className="border-b p-2 font-bold text-green-600">Unlimited</td>
                    <td className="border-b p-2 text-red-600">Add-on required</td>
                  </tr>
                  <tr>
                    <td className="border-b p-2">Pricing</td>
                    <td className="border-b p-2 font-bold text-green-600">Flat modular</td>
                    <td className="border-b p-2 text-red-600">Per-seat punitive</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </>
        )}

        {parsed.type === 'unknown' && (
          <p>
            Explore our tailored solutions to see how StepUp can transform your business operations, reduce overhead, and drive sustainable growth.
          </p>
        )}

        <div className="mt-8">
          <Link className="button button-primary" href="/signup">Book a personalized demo</Link>
        </div>
      </article>
    </SiteFrame>
  );
}
