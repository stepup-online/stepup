import type { Metadata } from "next";
import Link from "next/link";
import { SiteFrame } from "../../../components/site-frame";
import { parseSlug, capitalize } from "../../../lib/pseo-engine";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const resolvedParams = await params;
  const parsed = parseSlug(resolvedParams.slug);

  if (parsed.type === 'setup-workflow') {
    return {
      title: `Setting up ${capitalize(parsed.workflow!)} in StepUp | StepUp Tutorials`,
      description: `Step-by-step tutorial on how to set up and automate ${capitalize(parsed.workflow!)} using StepUp. Improve your team's efficiency today.`,
      alternates: { canonical: `/tutorials/${resolvedParams.slug}` }
    };
  }

  // Handle automating-workflow-in-industry
  const match = resolvedParams.slug.match(/^automating-(.+)-in-(.+)$/);
  if (match) {
    return {
      title: `Automating ${capitalize(match[1])} in ${capitalize(match[2])} | StepUp Tutorials`,
      description: `Learn how to automate ${capitalize(match[1])} specifically for the ${capitalize(match[2])} industry using StepUp's powerful workflow engine.`,
      alternates: { canonical: `/tutorials/${resolvedParams.slug}` }
    };
  }

  return {
    title: `${capitalize(resolvedParams.slug.replace(/-/g, ' '))} | StepUp Tutorials`,
    description: `Comprehensive tutorial on ${resolvedParams.slug.replace(/-/g, ' ')}. Master StepUp with our easy-to-follow guides.`,
  };
}

export default async function DynamicTutorialPage({ params }: { params: Promise<{ slug: string }> }) {
  const resolvedParams = await params;
  const parsed = parseSlug(resolvedParams.slug);
  const match = resolvedParams.slug.match(/^automating-(.+)-in-(.+)$/);

  let title = capitalize(resolvedParams.slug.replace(/-/g, ' '));
  let workflow = '';
  let industry = '';

  if (parsed.type === 'setup-workflow') {
    title = `How to set up ${capitalize(parsed.workflow!)} in StepUp`;
    workflow = parsed.workflow!;
  } else if (match) {
    title = `Automating ${capitalize(match[1])} workflows in the ${capitalize(match[2])} industry`;
    workflow = match[1];
    industry = match[2];
  }

  return (
    <SiteFrame>
      <article className="panel legal-page seo-article">
        <div className="eyebrow">StepUp Tutorials</div>
        <h1>{title}</h1>

        <p>
          Welcome to this comprehensive tutorial. Today, we'll walk through exactly how to configure your StepUp workspace
          to handle <strong>{capitalize(workflow || resolvedParams.slug.replace(/-/g, ' '))}</strong>{industry ? ` tailored for ${capitalize(industry)}` : ''}.
        </p>

        <h2>Prerequisites</h2>
        <ul>
          <li>An active StepUp account (Admin or Owner role)</li>
          <li>Basic understanding of your team's current manual processes</li>
          {industry && <li>Industry-specific data ready for import</li>}
        </ul>

        <h2>Step 1: Initial Configuration</h2>
        <p>
          Navigate to your workspace settings and ensure the relevant modules are enabled. StepUp's modular architecture means
          you only see what you need.
        </p>

        <h2>Step 2: Building the Workflow</h2>
        <p>
          Use the visual automation builder to define your triggers and actions. For {capitalize(workflow || 'this process')},
          common triggers include incoming emails, form submissions, or specific time intervals.
        </p>

        <h2>Step 3: Testing and Deployment</h2>
        <p>
          Always run a test execution before rolling out to your entire team. Check the audit logs to verify that all data
          mapped correctly.
        </p>

        <div className="mt-8">
          <Link className="button button-primary" href="/signup">Try this workflow in StepUp</Link>
        </div>
      </article>
    </SiteFrame>
  );
}
