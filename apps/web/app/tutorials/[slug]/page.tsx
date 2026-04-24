import { notFound } from "next/navigation";
import { appRegistry } from "@stepup/app-registry";
import { roles } from "../../../lib/pseo-engine";

export const dynamicParams = true;

export async function generateStaticParams() {
  const paths = [];
  const someApps = appRegistry.slice(0, 5);
  const someRoles = roles.slice(0, 5);

  for (const app of someApps) {
    for (const role of someRoles) {
      paths.push({ slug: `how-to-use-${app.slug}-for-${role}s` });
    }
  }
  return paths;
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;

  const title = slug.split("-").map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(" ");
  return {
    title: `${title} | StepUp Tutorials`,
    description: `Complete step-by-step tutorial on ${slug.replace(/-/g, ' ')}. Learn pro tips and best practices.`,
  };
}

export default async function TutorialDynamicPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;

  // Extract info from slug: how-to-use-[app]-for-[role]s
  const match = slug.match(/^how-to-use-(.+)-for-(.+)s$/);

  if (!match) {
    return notFound();
  }

  const appSlug = match[1];
  const role = match[2];
  const app = appRegistry.find(a => a.slug === appSlug);

  if (!app) {
    return notFound();
  }

  const title = `How to Use ${app.name} for ${role.charAt(0).toUpperCase() + role.slice(1)}s`;

  return (
    <div className="container mx-auto py-12 px-4 max-w-4xl">
      <header className="mb-12">
        <div className="text-sm font-medium text-primary mb-2">TUTORIAL</div>
        <h1 className="text-4xl font-bold tracking-tight mb-4">{title}</h1>
        <p className="text-xl text-muted-foreground">Master {app.name} with this comprehensive guide designed specifically for {role}s.</p>
      </header>

      <article className="prose prose-lg max-w-none">
        <h2>Introduction</h2>
        <p>As a {role}, your time is valuable. {app.name} provides the exact tools you need to streamline your daily workflows. In this tutorial, we'll walk through everything you need to know.</p>

        <h2>Step 1: Setting up your workspace</h2>
        <p>The first thing any {role} should do is configure their environment. {app.description}</p>

        <h2>Step 2: Leveraging core features</h2>
        <p>Make sure you take advantage of these capabilities:</p>
        <ul>
          {app.initialFocus.map((feature, i) => (
            <li key={i}><strong>{feature}</strong>: Essential for your day-to-day operations.</li>
          ))}
        </ul>

        <h2>Advanced Tips for {role}s</h2>
        <p>Once you've mastered the basics, explore our advanced configuration options to truly customize the experience to your needs.</p>
      </article>
    </div>
  );
}
