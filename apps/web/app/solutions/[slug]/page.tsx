import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { SiteFrame } from "../../../components/site-frame";
import { allSolutions } from "../../../lib/pseo-engine";

interface Props {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  if (!allSolutions.includes(slug)) {
    return {};
  }

  // billing-software-for-industry-role
  const parts = slug.split("-");
  let industry = "";
  let role = "";

  const forIndex = parts.indexOf("for");
  if (forIndex !== -1) {
    // We know role is 2 words (department-title)
    const roleParts = parts.slice(-2);
    role = roleParts.join(" ");
    industry = parts.slice(forIndex + 1, -2).join(" ");
  }

  const title = `Billing Software for ${industry} ${role} | StepUp`;
  const description = `The ultimate billing software for a ${role} in the ${industry} industry. Streamline your invoicing, compliance, and cash flow with StepUp.`;

  return {
    title,
    description,
    alternates: {
      canonical: `/solutions/${slug}`
    }
  };
}

export default async function SolutionDynamicPage({ params }: Props) {
  const { slug } = await params;

  if (!allSolutions.includes(slug)) {
    notFound();
  }

  // billing-software-for-industry-role
  const parts = slug.split("-");
  let industry = "";
  let role = "";

  const forIndex = parts.indexOf("for");
  if (forIndex !== -1) {
    const roleParts = parts.slice(-2);
    role = roleParts.join(" ");
    industry = parts.slice(forIndex + 1, -2).join(" ");
  }

  return (
    <SiteFrame>
      <article className="panel legal-page seo-article">
        <div className="eyebrow">StepUp Solutions</div>
        <h1 className="capitalize">Billing Software for {industry} {role}</h1>
        <p>
          As a {role} in the {industry} space, you need billing software that is built for your unique workflows, compliance needs, and scale. StepUp is exactly that.
        </p>
        <h2>Why {industry} professionals choose StepUp</h2>
        <p>
          General-purpose billing tools often fall short when it comes to the specific requirements of the {industry} sector. A {role} needs granular control over invoices, automated tax calculations, and seamless reporting.
        </p>
        <ul>
          <li>Industry-specific invoice templates for {industry}</li>
          <li>Role-based access control ideal for a {role}</li>
          <li>Automated compliance tailored to your sector</li>
        </ul>
        <h2>Streamline your workflow</h2>
        <p>
          Stop wasting time on manual entry. StepUp integrates with your existing tools to provide a unified billing experience specifically optimized for {industry} teams.
        </p>
        <p>
          <a className="button button-primary" href="/signup">Get started with StepUp</a>
        </p>
      </article>
    </SiteFrame>
  );
}
