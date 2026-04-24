import { Metadata } from "next";
import { competitors } from "../../../lib/pseo-engine";

export const dynamicParams = true;

export async function generateStaticParams() {
  return competitors.map((c) => ({
    slug: `stepup-vs-${c.slug}`,
  }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const competitorSlug = slug.replace("stepup-vs-", "");
  const competitor = competitors.find((c) => c.slug === competitorSlug) || { name: competitorSlug };

  return {
    title: `StepUp vs ${competitor.name} | The Better Alternative`,
    description: `Compare StepUp and ${competitor.name}. See why StepUp is the preferred alternative for scaling businesses.`,
  };
}

export default async function AlternativePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const competitorSlug = slug.replace("stepup-vs-", "");
  const competitor = competitors.find((c) => c.slug === competitorSlug) || { name: competitorSlug };

  return (
    <div className="container mx-auto py-16 px-4">
      <h1 className="text-4xl font-bold mb-8">StepUp vs {competitor.name}</h1>
      <div className="prose lg:prose-xl">
        <h2>Why Choose StepUp over {competitor.name}?</h2>
        <p>
          While {competitor.name} offers a decent solution, StepUp provides a comprehensive, all-in-one ecosystem designed to scale with your business without the enterprise bloat.
        </p>
        <ul>
          <li><strong>Integrated Suite:</strong> Everything you need in one place.</li>
          <li><strong>Cost-Effective:</strong> Better features at a fraction of the price.</li>
          <li><strong>Developer Friendly:</strong> Robust APIs and extensibility.</li>
        </ul>
        <p>
          Switching from {competitor.name} to StepUp is seamless with our migration tools.
        </p>
      </div>
    </div>
  );
}
