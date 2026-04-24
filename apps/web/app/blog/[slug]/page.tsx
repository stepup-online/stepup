import { notFound } from "next/navigation";
import { appRegistry } from "@stepup/app-registry";
import { industries } from "../../../lib/pseo-engine";

export const dynamicParams = true;

export async function generateStaticParams() {
  // Return a subset to build at compile time, the rest will be ISR
  const paths = [];
  const someApps = appRegistry.slice(0, 5);
  const someIndustries = industries.slice(0, 5);

  for (const app of someApps) {
    for (const ind of someIndustries) {
      paths.push({ slug: `best-${app.slug}-for-${ind}-industry` });
    }
  }
  return paths;
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;

  const title = slug.split("-").map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(" ");
  return {
    title: `${title} | StepUp`,
    description: `Learn why StepUp is the best solution for the ${slug.replace(/-/g, ' ')}. Comprehensive guide, features, and benefits.`,
  };
}

export default async function BlogDynamicPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;

  // Extract info from slug: best-[app]-for-[industry]-industry
  const match = slug.match(/^best-(.+)-for-(.+)-industry$/);

  if (!match) {
    return notFound();
  }

  const appSlug = match[1];
  const industry = match[2];
  const app = appRegistry.find(a => a.slug === appSlug);

  if (!app) {
    return notFound();
  }

  const title = `The Best {app.name} Solution for the ${industry.charAt(0).toUpperCase() + industry.slice(1)} Industry`;

  return (
    <div className="container mx-auto py-12 px-4 max-w-4xl">
      <header className="mb-12">
        <h1 className="text-4xl font-bold tracking-tight mb-4">{title}</h1>
        <p className="text-xl text-muted-foreground">{app.description}</p>
      </header>

      <article className="prose prose-lg max-w-none">
        <h2>Why {industry} Needs {app.name}</h2>
        <p>In today's fast-paced {industry} sector, having the right tools is critical. {app.name} offers unparalleled capabilities designed specifically to meet these unique challenges.</p>

        <h3>Key Features for {industry}</h3>
        <ul>
          {app.initialFocus.map((feature, i) => (
            <li key={i}>{feature}</li>
          ))}
        </ul>

        <h2>How to Get Started</h2>
        <p>Implementing {app.name} in your {industry} business is straightforward. Our platform is designed to integrate seamlessly with your existing workflows.</p>

        <div className="mt-8 p-6 bg-primary/5 rounded-lg border">
          <h3 className="mt-0">Ready to transform your {industry} operations?</h3>
          <p>Get started with StepUp today and experience the difference.</p>
          <button className="bg-primary text-primary-foreground px-4 py-2 rounded-md font-medium">Try StepUp Free</button>
        </div>
      </article>
    </div>
  );
}
