import { Metadata } from "next";
import { industries } from "../../../lib/pseo-engine";

export const dynamicParams = true;

export async function generateStaticParams() {
  return industries.map((i) => ({
    slug: i.slug,
  }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const industry = industries.find((i) => i.slug === slug) || { name: slug };

  return {
    title: `StepUp for ${industry.name} | Industry Solutions`,
    description: `Discover how StepUp empowers the ${industry.name} industry with specialized tools and workflows.`,
  };
}

export default async function IndustryPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const industry = industries.find((i) => i.slug === slug) || { name: slug };

  return (
    <div className="container mx-auto py-16 px-4">
      <h1 className="text-4xl font-bold mb-8">StepUp for {industry.name}</h1>
      <div className="prose lg:prose-xl">
        <h2>Transforming {industry.name}</h2>
        <p>
          The {industry.name} industry is evolving rapidly. StepUp provides the foundational tools necessary to stay ahead of the curve, optimizing everything from operations to customer success.
        </p>
        <p>
          Whether you need robust backoffice systems or client-facing portals, our suite adapts to the unique challenges of the {industry.name} sector.
        </p>
      </div>
    </div>
  );
}
