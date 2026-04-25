import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getSlugData } from "../../../lib/pseo-engine";
import { SiteFrame } from "../../../components/site-frame";

export async function generateMetadata({
  params
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const { industry, role, competitor } = getSlugData(slug);

  if (!industry || !role || !competitor) {
    return {
      title: "Tutorials | StepUp"
    };
  }

  return {
    title: `How to Migrate from ${competitor}: A Tutorial for ${role}s in ${industry} | StepUp`,
    description: `Step-by-step tutorial for ${industry} ${role}s on migrating data and workflows away from ${competitor}. Learn best practices and avoid common pitfalls.`,
    alternates: {
      canonical: `/tutorials/${slug}`
    }
  };
}

export default async function ProgrammaticTutorialPage({
  params
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const { industry, role, competitor } = getSlugData(slug);

  if (!industry || !role || !competitor) {
    notFound();
  }

  return (
    <SiteFrame>
      <article className="panel legal-page seo-article">
        <div className="eyebrow">StepUp Tutorials • {industry}</div>
        <h1>How to Migrate from {competitor}: A Tutorial for {role}s in {industry}</h1>
        <p>
          Migrating systems is never easy, especially in the <strong>{industry}</strong> space. This tutorial is specifically designed for any <strong>{role}</strong> who is tasked with moving their team away from <strong>{competitor}</strong>.
        </p>
        <h2>Prerequisites</h2>
        <ul>
          <li>Admin access to your {competitor} workspace.</li>
          <li>A clear list of your {industry} data requirements.</li>
          <li>A new platform ready to receive the data (like StepUp).</li>
        </ul>
        <h2>Phase 1: Exporting from {competitor}</h2>
        <p>
          First, locate the data export tools within {competitor}. As a {role}, you should focus on exporting core entities such as customers, projects, and historical logs relevant to {industry}. Download everything as CSV or JSON files.
        </p>
        <h2>Phase 2: Data Cleaning</h2>
        <p>
          Before importing, clean your data. Remove duplicates and outdated records that your {industry} team no longer needs. This step ensures your new system starts fresh and fast.
        </p>
        <h2>Phase 3: The Import</h2>
        <p>
          Map your clean {competitor} data columns to the fields in your new platform. Take your time here—accurate mapping is crucial for maintaining the integrity of your {industry} records.
        </p>
        <h2>Phase 4: Validation</h2>
        <p>
          Finally, run a spot check. Compare a few records in the new system against your old {competitor} instance. If everything matches, you are ready to onboard the rest of your {role} team!
        </p>
      </article>
    </SiteFrame>
  );
}
