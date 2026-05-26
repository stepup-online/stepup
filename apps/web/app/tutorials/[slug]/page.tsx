import { Metadata } from 'next';
import { SiteFrame } from '../../../components/site-frame';

interface Props {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const title = slug.split('-').map(word => word.charAt(0).toUpperCase() + word.slice(1)).join(' ');

  return {
    title: `${title} | StepUp OS Tutorial`,
    description: `A step-by-step tutorial on ${title}. Learn how to implement and optimize this solution with StepUp OS.`,
    alternates: {
      canonical: `/tutorials/${slug}`
    }
  };
}

export default async function TutorialPage({ params }: Props) {
  const { slug } = await params;
  const title = slug.split('-').map(word => word.charAt(0).toUpperCase() + word.slice(1)).join(' ');

  return (
    <SiteFrame>
      <article className="panel seo-article">
        <div className="eyebrow">Step-by-Step Tutorial</div>
        <h1>{title}</h1>
        <p>
          This tutorial will guide you through <strong>{title}</strong>.
          By the end of this guide, you will have a solid understanding of how to implement this in your own workflows using StepUp.
        </p>
        <h2>Step 1: Preparation</h2>
        <p>
          Before diving in, ensure you have your StepUp workspace set up.
          Identify your core objectives and the teams that will be involved in the process.
        </p>
        <h2>Step 2: Configuration</h2>
        <p>
          Navigate to the relevant module in your StepUp dashboard.
          Customize the settings to match your specific business requirements. Our flexible architecture allows for deep customization without code.
        </p>
        <h2>Step 3: Execution and Monitoring</h2>
        <p>
          Once configured, roll out the changes to your team.
          Use StepUp's built-in analytics to monitor performance and make data-driven adjustments over time.
        </p>
        <div className="mt-8">
          <a href="/docs" className="button button-primary">Read the Full Documentation</a>
        </div>
      </article>
    </SiteFrame>
  );
}
