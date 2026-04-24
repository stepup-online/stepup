import { Metadata } from "next";
import { appRegistry } from "@stepup/app-registry";
import { competitors } from "../../../lib/pseo-engine";

export const dynamicParams = true;

export async function generateStaticParams() {
  // Only generate a subset to avoid slow builds, rest are dynamic
  const params = [];
  for (const app of appRegistry.slice(0, 5)) {
    for (const competitor of competitors.slice(0, 5)) {
      params.push({
        slug: `${app.slug}-with-${competitor.slug}`,
      });
    }
  }
  return params;
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const [appSlug, competitorSlug] = slug.split("-with-");
  const app = appRegistry.find((a) => a.slug === appSlug) || { name: appSlug };
  const competitor = competitors.find((c) => c.slug === competitorSlug) || { name: competitorSlug };

  return {
    title: `Integrate ${app.name} with ${competitor.name} | StepUp Integrations`,
    description: `Learn how to connect and sync data between ${app.name} and ${competitor.name} effortlessly.`,
  };
}

export default async function IntegrationPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const [appSlug, competitorSlug] = slug.split("-with-");
  const app = appRegistry.find((a) => a.slug === appSlug) || { name: appSlug };
  const competitor = competitors.find((c) => c.slug === competitorSlug) || { name: competitorSlug };

  return (
    <div className="container mx-auto py-16 px-4">
      <h1 className="text-4xl font-bold mb-8">Integrate {app.name} with {competitor.name}</h1>
      <div className="prose lg:prose-xl">
        <h2>Seamless Data Sync</h2>
        <p>
          Connecting {app.name} to {competitor.name} unlocks new workflow possibilities. By integrating these two powerful tools, you can ensure your team always has the right data at the right time.
        </p>
        <h3>How to connect:</h3>
        <ol>
          <li>Navigate to your StepUp dashboard.</li>
          <li>Go to the Integrations tab and select {app.name}.</li>
          <li>Authenticate with your {competitor.name} account.</li>
          <li>Map your custom fields and start syncing!</li>
        </ol>
      </div>
    </div>
  );
}
