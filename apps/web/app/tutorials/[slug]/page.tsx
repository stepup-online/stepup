import type { Metadata } from "next";
import { SiteFrame } from "../../../components/site-frame";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const slug = (await params).slug;
  const title = slug.replace(/-/g, " ").replace(/\b\w/g, l => l.toUpperCase());
  return {
    title: `${title} Tutorial | StepUp`,
    description: `Step-by-step tutorial on ${title} using StepUp.`,
    alternates: {
      canonical: `/tutorials/${slug}`
    }
  };
}

export default async function TutorialDetailPage({ params }: { params: Promise<{ slug: string }> }) {
  const slug = (await params).slug;
  const title = slug.replace(/-/g, " ").replace(/\b\w/g, l => l.toUpperCase());
  return (
    <SiteFrame>
      <article className="panel legal-page seo-article">
        <div className="eyebrow">StepUp Tutorial</div>
        <h1>{title}</h1>
        <p>This is the beginning of the comprehensive tutorial for <strong>{title}</strong>. StepUp provides seamless tools to handle your business needs from one unified platform.</p>
        <h2>Prerequisites</h2>
        <p>Ensure you have set up your workspace and configured your basic settings before diving into this tutorial.</p>
        <ol className="seo-steps">
          <li>Sign in to your StepUp workspace.</li>
          <li>Navigate to the relevant module.</li>
          <li>Follow the documented best practices.</li>
        </ol>
        <h2>Next Steps</h2>
        <p>Stay tuned for more in-depth content as we expand our tutorial library.</p>
      </article>
    </SiteFrame>
  );
}