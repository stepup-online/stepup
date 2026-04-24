import { notFound } from "next/navigation";
import { appRegistry } from "@stepup/app-registry";
import { industries, roles, useCases } from "../../../lib/pseo-engine";
import { SiteFrame } from "../../../components/site-frame";

export const dynamicParams = true;

export async function generateStaticParams() {
  const params = [];
  for (const app of appRegistry) {
    for (const industry of industries) {
      params.push({ slug: `how-to-use-${app.slug}-for-${industry}` });
    }
  }
  return params.slice(0, 10); // Prerender a few, let others be ISR
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  return {
    title: `Tutorial: ${slug.replace(/-/g, ' ')} | StepUp`,
    description: `Learn everything about ${slug.replace(/-/g, ' ')} with our comprehensive guide.`,
  };
}

export default async function TutorialPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;

  return (
    <SiteFrame>
      <section className="section">
        <div className="section-copy">
          <div className="eyebrow">Tutorial</div>
          <h1 className="capitalize">{slug.replace(/-/g, ' ')}</h1>
          <p>Learn how StepUp can transform your workflow.</p>
        </div>
        <div className="content panel p-8 mt-8">
          <p>
            This is a procedurally generated guide for {slug.replace(/-/g, ' ')}.
            StepUp Business OS offers a suite of tools designed to handle this exact scenario.
          </p>
          <h2 className="mt-8 mb-4">Getting Started</h2>
          <p>First, open your StepUp workspace. Navigate to the relevant app to begin.</p>
          <h2 className="mt-8 mb-4">Best Practices</h2>
          <ul className="list-disc pl-6 space-y-2">
            <li>Set up your tenant settings first.</li>
            <li>Invite your team members.</li>
            <li>Configure automation rules.</li>
          </ul>
        </div>
      </section>
    </SiteFrame>
  );
}
