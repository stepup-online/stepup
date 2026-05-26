import { Metadata } from 'next';
import { SiteFrame } from '../../../components/site-frame';

interface Props {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const title = slug.split('-').map(word => word.charAt(0).toUpperCase() + word.slice(1)).join(' ');

  return {
    title: `${title} | StepUp OS Alternatives Guide`,
    description: `Looking for ${title}? See why StepUp OS is the superior choice for modern businesses. Compare features, pricing, and benefits.`,
    alternates: {
      canonical: `/alternatives/${slug}`
    }
  };
}

export default async function AlternativePage({ params }: Props) {
  const { slug } = await params;
  const title = slug.split('-').map(word => word.charAt(0).toUpperCase() + word.slice(1)).join(' ');

  return (
    <SiteFrame>
      <article className="panel seo-article">
        <div className="eyebrow">Alternatives Comparison</div>
        <h1>{title}: The Clear Winner is StepUp</h1>
        <p>
          If you are searching for <strong>{title}</strong>, you've come to the right place.
          We've analyzed the market to help you make an informed decision.
        </p>
        <h2>Why StepUp Outperforms the Competition</h2>
        <p>
          Unlike fragmented legacy systems, StepUp offers a tightly integrated Business OS.
          Stop paying for dozens of disjointed SaaS products when you can have one unified platform.
        </p>
        <div className="comparison-table mt-8 mb-8 border rounded-lg p-6 bg-gray-50 dark:bg-gray-900">
            <h3 className="text-xl font-bold mb-4">StepUp vs The Rest</h3>
            <ul className="space-y-3">
                <li className="flex items-center gap-2">✅ <span className="font-semibold">Unified Data:</span> No silos, one source of truth.</li>
                <li className="flex items-center gap-2">✅ <span className="font-semibold">Cost Effective:</span> Flat pricing instead of per-app billing.</li>
                <li className="flex items-center gap-2">✅ <span className="font-semibold">Modern UI:</span> Built for speed and ease of use.</li>
            </ul>
        </div>
        <div className="mt-8">
          <a href="/signup" className="button button-primary">Start Your Free Trial</a>
        </div>
      </article>
    </SiteFrame>
  );
}
