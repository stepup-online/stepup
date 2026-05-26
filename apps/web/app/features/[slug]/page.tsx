import { Metadata } from 'next';
import { SiteFrame } from '../../../components/site-frame';

interface Props {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const title = slug.split('-').map(word => word.charAt(0).toUpperCase() + word.slice(1)).join(' ');

  return {
    title: `${title} | StepUp OS`,
    description: `Discover the ultimate guide on ${title}. StepUp OS provides the best integrated solutions for your business needs.`,
    alternates: {
      canonical: `/features/${slug}`
    }
  };
}

export default async function FeaturePage({ params }: Props) {
  const { slug } = await params;
  const title = slug.split('-').map(word => word.charAt(0).toUpperCase() + word.slice(1)).join(' ');

  return (
    <SiteFrame>
      <article className="panel seo-article">
        <div className="eyebrow">Feature Guide</div>
        <h1>{title}</h1>
        <p>
          Welcome to our comprehensive guide on <strong>{title}</strong>.
          In today's fast-paced business environment, finding the right tools and strategies is crucial for success.
        </p>
        <h2>Why You Need This</h2>
        <p>
          StepUp OS is designed to help you streamline operations, improve efficiency, and scale your business effortlessly.
          By implementing the right solutions, you can focus on what matters most: growth.
        </p>
        <h2>Key Benefits</h2>
        <ul>
          <li>All-in-one unified platform</li>
          <li>Real-time analytics and reporting</li>
          <li>Seamless integrations with your favorite tools</li>
          <li>Enterprise-grade security and compliance</li>
        </ul>
        <div className="mt-8">
          <a href="/pricing" className="button button-primary">Get Started Today</a>
        </div>
      </article>
    </SiteFrame>
  );
}
