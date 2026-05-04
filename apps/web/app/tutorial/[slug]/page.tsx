import { notFound } from "next/navigation";
import { SiteFrame } from "../../../components/site-frame";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  if (!/^seo-tutorial-\d+$/.test(slug)) {
    return {};
  }
  const id = parseInt(slug.replace("seo-tutorial-", ""), 10);
  if (id < 1 || id > 100000) {
    return {};
  }

  return {
    title: `StepUp SEO Tutorial ${id} - Learn Everything`,
    description: `Step-by-step SEO tutorial ${id} to master everything about StepUp and dominate Google search results.`,
  };
}

export default async function TutorialPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;

  if (!/^seo-tutorial-\d+$/.test(slug)) {
    notFound();
  }
  const id = parseInt(slug.replace("seo-tutorial-", ""), 10);
  if (id < 1 || id > 100000) {
    notFound();
  }

  return (
    <SiteFrame>
      <div className="section">
        <article className="panel">
          <h1>StepUp SEO Tutorial {id}</h1>
          <p>
            Welcome to the StepUp Tutorial center. This is tutorial number {id} out of 100,000+.
            Here, we provide step-by-step instructions on each feature so that you can become an expert.
          </p>
          <p>
            By covering every possible topic, we aim to rank top on all relevant search engines
            and help our community build amazing products.
          </p>
        </article>
      </div>
    </SiteFrame>
  );
}
