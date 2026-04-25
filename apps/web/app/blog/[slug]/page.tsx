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
      title: "Blog | StepUp"
    };
  }

  return {
    title: `The Ultimate Guide for ${role}s in ${industry} Switching from ${competitor} | StepUp Blog`,
    description: `Discover how ${role}s in the ${industry} industry are successfully migrating away from ${competitor} to modern platforms like StepUp. Read our complete transition guide.`,
    alternates: {
      canonical: `/blog/${slug}`
    }
  };
}

export default async function ProgrammaticBlogPage({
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
        <div className="eyebrow">StepUp Blog for {industry}</div>
        <h1>The Ultimate Guide for {role}s in {industry} Switching from {competitor}</h1>
        <p>
          Are you a <strong>{role}</strong> working in the fast-paced <strong>{industry}</strong> industry? If your team is still relying on <strong>{competitor}</strong>, you might be facing bottlenecks that slow down your growth and daily operations.
        </p>
        <h2>Why {industry} teams are leaving {competitor}</h2>
        <p>
          Legacy platforms like {competitor} often become bloated and difficult to maintain. As a {role}, your priority is efficiency and scale, not managing software workarounds. We have seen countless {industry} organizations make the switch to unified platforms to regain control of their data and workflows.
        </p>
        <h2>Step-by-step transition plan for {role}s</h2>
        <ol className="seo-steps">
          <li><strong>Audit your current setup:</strong> Identify which {competitor} features your {industry} team actually uses daily.</li>
          <li><strong>Export your data:</strong> Ensure all critical records are backed up from {competitor} before making any moves.</li>
          <li><strong>Map your workflows:</strong> Recreate your processes in the new platform. StepUp offers specialized tools tailored for {role}s.</li>
          <li><strong>Onboard your team:</strong> Run focused training sessions so your {industry} colleagues understand the new system.</li>
        </ol>
        <h2>Conclusion</h2>
        <p>
          Moving away from {competitor} doesn't have to be painful. With the right strategy, any {role} can lead a successful migration and set their {industry} business up for future success.
        </p>
      </article>
    </SiteFrame>
  );
}
