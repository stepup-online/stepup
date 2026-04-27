import { Metadata } from 'next';
import Link from 'next/link';
import { SiteFrame } from '../../../components/site-frame';
import { parsePseoSlug } from '../../../lib/pseo-engine';

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const { titleWords } = parsePseoSlug(slug);

  return {
    title: `${titleWords} | StepUp Tutorials`,
    description: `Step-by-step tutorial on ${titleWords}. Discover the best practices for your industry.`,
    alternates: {
      canonical: `/tutorials/${slug}`
    }
  };
}

export default async function PseoTutorialPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const { industry, role, feature, titleWords } = parsePseoSlug(slug);

  return (
    <SiteFrame>
      <article className="panel legal-page seo-article">
        <div className="eyebrow">StepUp Tutorials</div>
        <h1>{titleWords}</h1>
        <p>
          In this tutorial, we will walk you through <strong>{titleWords}</strong>.
          Whether you are a {role} or just getting started in {industry}, understanding {feature} is critical.
        </p>
        <h2>Step 1: Understanding {feature}</h2>
        <p>
          The first step to mastering {feature} in the {industry} space is setting up your workspace correctly. StepUp provides built-in tools tailored for this exact workflow.
        </p>
        <h2>Step 2: Automating as a {role}</h2>
        <p>
          Once your {feature} is configured, you can begin automating your daily tasks. This saves hours of manual work every week, allowing you to focus on high-impact projects.
        </p>
        <p>
          <Link className="button button-primary" href="/signup">Try StepUp for Free</Link>
        </p>
      </article>
    </SiteFrame>
  );
}
