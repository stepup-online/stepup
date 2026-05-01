import { notFound } from "next/navigation";
import { Metadata } from "next";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  if (!slug.startsWith("seo-tutorial-")) {
    return notFound();
  }

  const id = slug.replace("seo-tutorial-", "");

  return {
    title: `SEO Tutorial ${id} - Step-by-Step | StepUp`,
    description: `Follow our step-by-step tutorial ${id} to master SEO techniques and improve your website's performance.`,
  };
}

export default async function TutorialPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  if (!slug.startsWith("seo-tutorial-")) {
    return notFound();
  }

  const id = slug.replace("seo-tutorial-", "");

  return (
    <div className="max-w-4xl mx-auto py-12 px-4 sm:px-6 lg:px-8">
      <h1 className="text-4xl font-bold mb-8">SEO Tutorial {id}: Step-by-Step Mastery</h1>
      <div className="prose prose-lg">
        <p>
          Welcome to tutorial number {id}. In this session, we will dive deep into actionable SEO
          techniques that you can apply immediately to improve your site's ranking.
        </p>
        <h2>Step 1: Analyzing Your Current Performance</h2>
        <p>
          Before making changes, it's essential to understand where you currently stand. Use tools
          like Google Analytics and Search Console to gather baseline data.
        </p>
        <h2>Step 2: Optimizing Content</h2>
        <p>
          Ensure your content is relevant, engaging, and structured properly with headings,
          meta tags, and alt text for images.
        </p>
        <h2>Step 3: Monitoring and Adjusting</h2>
        <p>
          SEO is an ongoing process. Regularly monitor your performance and be prepared to adjust
          your strategies as search engine algorithms evolve.
        </p>
      </div>
    </div>
  );
}
