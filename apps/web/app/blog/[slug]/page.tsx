import { Metadata } from 'next';
import { SiteFrame } from '../../../components/site-frame';

interface Props {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const title = slug.split('-').map(word => word.charAt(0).toUpperCase() + word.slice(1)).join(' ');

  return {
    title: `${title} | StepUp OS Blog`,
    description: `Read our latest insights on ${title}. StepUp OS helps businesses scale and optimize their operations.`,
    alternates: {
      canonical: `/blog/${slug}`
    }
  };
}

export default async function BlogPage({ params }: Props) {
  const { slug } = await params;
  const title = slug.split('-').map(word => word.charAt(0).toUpperCase() + word.slice(1)).join(' ');

  return (
    <SiteFrame>
      <article className="panel seo-article">
        <div className="eyebrow">StepUp Blog</div>
        <h1>{title}</h1>
        <p>
          <strong>{title}</strong> is a trending topic in the business software space.
          In this article, we explore the nuances, best practices, and actionable advice to help your organization stay ahead.
        </p>
        <h2>Understanding the Landscape</h2>
        <p>
          The shift towards unified business operating systems is undeniable.
          Companies are tired of managing a patchwork of specialized apps. They want cohesion, simplicity, and unified reporting.
        </p>
        <h2>Actionable Insights</h2>
        <ul>
          <li>Audit your current software stack to identify redundancies.</li>
          <li>Focus on platforms that offer seamless cross-departmental data sharing.</li>
          <li>Invest in training to ensure your team maximizes the value of new tools.</li>
        </ul>
        <div className="mt-8">
          <a href="/pricing" className="button button-primary">Explore StepUp OS</a>
        </div>
      </article>
    </SiteFrame>
  );
}
