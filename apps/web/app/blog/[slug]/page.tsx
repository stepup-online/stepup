import { notFound } from "next/navigation";
import { Metadata } from "next";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  if (!slug.startsWith("seo-blog-")) {
    return notFound();
  }

  const id = slug.replace("seo-blog-", "");

  return {
    title: `SEO Blog ${id} - Best Guide | StepUp`,
    description: `Read our comprehensive guide on SEO in blog post ${id}. Learn everything about maximizing your search engine ranking.`,
  };
}

export default async function BlogPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  if (!slug.startsWith("seo-blog-")) {
    return notFound();
  }

  const id = slug.replace("seo-blog-", "");

  return (
    <div className="max-w-4xl mx-auto py-12 px-4 sm:px-6 lg:px-8">
      <h1 className="text-4xl font-bold mb-8">SEO Blog Post {id}: The Ultimate Guide</h1>
      <div className="prose prose-lg">
        <p>
          Welcome to our comprehensive guide on Search Engine Optimization. This is post number {id}
          in our extensive series covering everything you need to know about SEO.
        </p>
        <h2>Why SEO Matters</h2>
        <p>
          Search Engine Optimization is crucial for any modern business. It ensures that your
          website ranks high on search engines like Google, driving organic traffic and increasing
          visibility.
        </p>
        <h2>Key Strategies</h2>
        <ul>
          <li>Keyword Research</li>
          <li>On-Page Optimization</li>
          <li>Link Building</li>
          <li>Technical SEO</li>
        </ul>
        <p>
          Stay tuned for more insights and detailed tutorials in our upcoming posts!
        </p>
      </div>
    </div>
  );
}
