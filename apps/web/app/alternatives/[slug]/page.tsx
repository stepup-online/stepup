import { notFound } from "next/navigation";
import { appRegistry } from "@stepup/app-registry";
import { competitors } from "../../../lib/pseo-engine";

export const dynamicParams = true;

export async function generateStaticParams() {
  const paths = [];
  const someApps = appRegistry.slice(0, 5);
  const someComps = competitors.slice(0, 5);

  for (const app of someApps) {
    for (const comp of someComps) {
      paths.push({ slug: `${app.slug}-vs-${comp}` });
    }
  }
  return paths;
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;

  const title = slug.split("-").map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(" ");
  return {
    title: `${title} | StepUp Comparison`,
    description: `Detailed comparison: ${slug.replace(/-/g, ' ')}. See why StepUp is the better alternative.`,
  };
}

export default async function AlternativeDynamicPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;

  // Extract info from slug: [app]-vs-[competitor]
  const match = slug.match(/^(.+)-vs-(.+)$/);

  if (!match) {
    return notFound();
  }

  const appSlug = match[1];
  const comp = match[2];
  const app = appRegistry.find(a => a.slug === appSlug);

  if (!app) {
    return notFound();
  }

  const compName = comp.charAt(0).toUpperCase() + comp.slice(1);
  const title = `${app.name} vs ${compName}: Which is Better?`;

  return (
    <div className="container mx-auto py-12 px-4 max-w-4xl">
      <header className="mb-12">
        <div className="text-sm font-medium text-primary mb-2">COMPARISON</div>
        <h1 className="text-4xl font-bold tracking-tight mb-4">{title}</h1>
        <p className="text-xl text-muted-foreground">An honest, feature-by-feature comparison between {app.name} and {compName}.</p>
      </header>

      <article className="prose prose-lg max-w-none">
        <h2>Overview</h2>
        <p>Choosing the right tool is critical for your team's success. While {compName} is a well-known option, {app.name} offers distinct advantages that might make it the better choice for your specific needs.</p>
        <p>{app.description}</p>

        <h2>Why Choose {app.name} Over {compName}?</h2>
        <p>Here are the key areas where {app.name} outshines the competition:</p>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 my-8 not-prose">
          <div className="border rounded-lg p-6 bg-primary/5">
            <h3 className="text-xl font-bold mb-4">{app.name}</h3>
            <ul className="space-y-2">
              {app.initialFocus.slice(0, 4).map((feature, i) => (
                <li key={i} className="flex items-center gap-2">
                  <span className="text-green-500">✓</span>
                  <span>Advanced {feature}</span>
                </li>
              ))}
              <li className="flex items-center gap-2">
                <span className="text-green-500">✓</span>
                <span>Transparent pricing</span>
              </li>
            </ul>
          </div>

          <div className="border rounded-lg p-6 bg-muted/30">
            <h3 className="text-xl font-bold mb-4">{compName}</h3>
            <ul className="space-y-2">
              {app.initialFocus.slice(0, 4).map((feature, i) => (
                <li key={i} className="flex items-center gap-2 text-muted-foreground">
                  <span className="text-red-400">✗</span>
                  <span>Basic {feature} only</span>
                </li>
              ))}
              <li className="flex items-center gap-2 text-muted-foreground">
                <span className="text-red-400">✗</span>
                <span>Complex pricing tiers</span>
              </li>
            </ul>
          </div>
        </div>

        <h2>Conclusion</h2>
        <p>If you're looking for a modern, unified platform that actually scales with your business without the enterprise price tag, {app.name} is the clear winner.</p>
      </article>
    </div>
  );
}
