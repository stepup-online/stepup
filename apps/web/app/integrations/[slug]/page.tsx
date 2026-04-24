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
      paths.push({ slug: `how-to-integrate-${app.slug}-with-${comp}` });
    }
  }
  return paths;
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;

  const title = slug.split("-").map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(" ");
  return {
    title: `${title} | StepUp Integrations`,
    description: `Connect your tools together. Learn how to integrate ${slug.replace(/-/g, ' ')} seamlessly.`,
  };
}

export default async function IntegrationDynamicPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;

  // Extract info from slug: how-to-integrate-[app]-with-[competitor]
  const match = slug.match(/^how-to-integrate-(.+)-with-(.+)$/);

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
  const title = `How to Integrate ${app.name} with ${compName}`;

  return (
    <div className="container mx-auto py-12 px-4 max-w-4xl">
      <header className="mb-12">
        <div className="text-sm font-medium text-primary mb-2">INTEGRATION GUIDE</div>
        <h1 className="text-4xl font-bold tracking-tight mb-4">{title}</h1>
        <p className="text-xl text-muted-foreground">Connect your data and automate workflows between {app.name} and {compName}.</p>
      </header>

      <article className="prose prose-lg max-w-none">
        <h2>Why Connect {app.name} and {compName}?</h2>
        <p>Integrating these two powerful platforms eliminates manual data entry, reduces errors, and keeps your team in sync. {app.description}</p>

        <h2>Prerequisites</h2>
        <ul>
          <li>An active {app.name} account</li>
          <li>Admin access to your {compName} workspace</li>
          <li>API keys generated from both platforms</li>
        </ul>

        <h2>Step-by-Step Setup</h2>
        <h3>1. Connect the Accounts</h3>
        <p>Navigate to the Integrations settings in your StepUp workspace. Find {compName} and click "Connect".</p>

        <h3>2. Configure Data Sync</h3>
        <p>Choose which of your {app.name} features you want to sync:</p>
        <ul>
          {app.initialFocus.map((feature, i) => (
            <li key={i}>Sync {feature} data automatically</li>
          ))}
        </ul>

        <h3>3. Test the Connection</h3>
        <p>Run a test payload to ensure everything is communicating correctly before enabling live sync.</p>
      </article>
    </div>
  );
}
