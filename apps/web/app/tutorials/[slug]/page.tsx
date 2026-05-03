import { notFound } from "next/navigation";
import { isValidSlug, parseSlug } from "../../../lib/seo-data";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const resolvedParams = await params;
  if (!isValidSlug(resolvedParams.slug)) {
    return { title: "Not Found" };
  }

  const parsed = parseSlug(resolvedParams.slug);
  if (!parsed) return { title: "Not Found" };

  const { role, app, industry } = parsed;

  return {
    title: `${role.toUpperCase()} Guide to ${app} for ${industry.charAt(0).toUpperCase() + industry.slice(1)} | StepUp`,
    description: `A comprehensive tutorial for ${role.toUpperCase()}s on how to use StepUp ${app} in the ${industry} industry.`,
    alternates: {
      canonical: `/tutorials/${resolvedParams.slug}`
    }
  };
}

export default async function TutorialPage({ params }: { params: Promise<{ slug: string }> }) {
  const resolvedParams = await params;

  if (!isValidSlug(resolvedParams.slug)) {
    notFound();
  }

  const parsed = parseSlug(resolvedParams.slug);
  if (!parsed) notFound();

  const { role, app, industry } = parsed;

  return (
    <div className="panel seo-article">
      <div className="eyebrow">Tutorial</div>
      <h1>{role.toUpperCase()} Guide to {app} for the {industry} industry</h1>
      <p>
        Welcome to the ultimate guide designed specifically for {role.toUpperCase()}s in the {industry} sector.
        In this tutorial, you will learn how to maximize your productivity and leverage the full power of StepUp's {app} application.
      </p>

      <h2>Why {app} matters for {industry}</h2>
      <p>
        The {industry} industry requires robust tools to stay ahead. {app} provides the critical infrastructure needed to streamline operations, enhance communication, and drive growth.
      </p>

      <h2>Key Features for a {role.toUpperCase()}</h2>
      <ul>
        <li>Advanced reporting tailored for executive decision-making.</li>
        <li>Seamless integration with your existing workflow.</li>
        <li>Real-time collaboration across your entire organization.</li>
      </ul>

      <p>
        Ready to take your operations to the next level? Start using StepUp {app} today and experience the difference.
      </p>
    </div>
  );
}
