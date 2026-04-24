import { notFound } from "next/navigation";
import { appRegistry } from "@stepup/app-registry";
import { competitors } from "../../../lib/pseo-engine";
import { SiteFrame } from "../../../components/site-frame";

export const dynamicParams = true;

export async function generateStaticParams() {
  const params = [];
  for (const app of appRegistry) {
    for (const competitor of competitors) {
      params.push({ slug: `${app.slug}-vs-${competitor}` });
    }
  }
  return params.slice(0, 10);
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  return {
    title: `${slug.replace(/-/g, ' ')} | Compare StepUp`,
    description: `Read our comprehensive comparison of ${slug.replace(/-/g, ' ')} to find the best business OS.`,
  };
}

export default async function AlternativePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;

  return (
    <SiteFrame>
      <section className="section">
        <div className="section-copy">
          <div className="eyebrow">Comparison</div>
          <h1 className="capitalize">{slug.replace(/-/g, ' ')}</h1>
          <p>Why StepUp Business OS is the superior choice for your team.</p>
        </div>
        <div className="content panel p-8 mt-8">
          <p>
            When evaluating {slug.replace(/-/g, ' ')}, consider the total cost of ownership
            and the friction of integrating multiple point solutions.
          </p>
          <h2 className="mt-8 mb-4">The StepUp Advantage</h2>
          <p>StepUp provides a unified workspace with everything you need natively integrated.</p>
          <ul className="list-disc pl-6 mt-4 space-y-2">
            <li>No integration friction</li>
            <li>Unified billing and user management</li>
            <li>Consistent user experience across modules</li>
          </ul>
        </div>
      </section>
    </SiteFrame>
  );
}
