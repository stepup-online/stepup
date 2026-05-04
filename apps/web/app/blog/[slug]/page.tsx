import { notFound } from "next/navigation";
import { SiteFrame } from "../../../components/site-frame";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  if (!/^seo-blog-\d+$/.test(slug)) {
    return {};
  }
  const id = parseInt(slug.replace("seo-blog-", ""), 10);
  if (id < 1 || id > 100000) {
    return {};
  }

  return {
    title: `StepUp SEO Blog ${id} - Maximize Your Ranking`,
    description: `Read our comprehensive SEO blog ${id} to learn everything about ranking top on Google Search with StepUp.`,
  };
}

export default async function BlogPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;

  if (!/^seo-blog-\d+$/.test(slug)) {
    notFound();
  }
  const id = parseInt(slug.replace("seo-blog-", ""), 10);
  if (id < 1 || id > 100000) {
    notFound();
  }

  return (
    <SiteFrame>
      <div className="section">
        <article className="panel">
          <h1>StepUp SEO Blog {id}</h1>
          <p>
            Welcome to our expansive blog network! This is blog post number {id} of 100,000+.
            We cover all things to ensure StepUp ranks top on Google search results.
          </p>
          <p>
            In this article, we delve deep into the intricacies of programmatic SEO, automated content generation,
            and providing immense value to our users through detailed guides and tutorials.
          </p>
        </article>
      </div>
    </SiteFrame>
  );
}
