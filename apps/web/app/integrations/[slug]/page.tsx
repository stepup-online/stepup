import { notFound } from "next/navigation";
import { appRegistry } from "@stepup/app-registry";
import { competitors } from "../../../lib/pseo-engine";
import { SiteFrame } from "../../../components/site-frame";

export const dynamicParams = true;

export async function generateStaticParams() {
  const params = [];
  for (const app of appRegistry) {
    for (const competitor of competitors) {
      params.push({ slug: `${app.slug}-and-${competitor}-integration` });
    }
  }
  return params.slice(0, 10);
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  return {
    title: `${slug.replace(/-/g, ' ')} | StepUp Integrations`,
    description: `Learn how StepUp connects with other tools. Read about ${slug.replace(/-/g, ' ')}.`,
  };
}

export default async function IntegrationPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;

  return (
    <SiteFrame>
      <section className="section">
        <div className="section-copy">
          <div className="eyebrow">Integration Guide</div>
          <h1 className="capitalize">{slug.replace(/-/g, ' ')}</h1>
          <p>Connect your existing tools to the StepUp Business OS.</p>
        </div>
        <div className="content panel p-8 mt-8">
          <p>
            This page covers {slug.replace(/-/g, ' ')}. While StepUp can replace many tools,
            we also provide APIs and webhooks to connect with your existing stack.
          </p>
          <h2 className="mt-8 mb-4">How to connect</h2>
          <ul className="list-disc pl-6 space-y-2">
            <li>Generate an API key in your Workspace Settings</li>
            <li>Use the StepUp developer platform to build custom workflows</li>
            <li>Configure webhooks for real-time event syncing</li>
          </ul>
        </div>
      </section>
    </SiteFrame>
  );
}
