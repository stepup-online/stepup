import { notFound } from "next/navigation";
import { Metadata } from "next";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const match = slug.match(/^blog-(\d+)$/);
  if (!match || parseInt(match[1], 10) >= 100000) {
    return { title: "Not Found" };
  }
  const id = match[1];
  return {
    title: `Amazing Blog Post ${id} - StepUp`,
    description: `Comprehensive insights and tips in our blog post ${id} to help you step up your business.`,
  };
}

export default async function BlogPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const match = slug.match(/^blog-(\d+)$/);
  if (!match || parseInt(match[1], 10) >= 100000) {
    notFound();
  }

  const id = match[1];
  return (
    <div className="max-w-4xl mx-auto py-12 px-4">
      <h1 className="text-4xl font-bold mb-6">Amazing Blog Post {id}</h1>
      <p className="text-lg text-gray-700 mb-4">
        Welcome to our comprehensive blog post {id}. At StepUp, we are committed
        to providing the best business tools and insights.
      </p>
      <p className="text-lg text-gray-700">
        This is a programmatically generated SEO page designed to rank high on
        search engines. We cover all things of each thing!
      </p>
    </div>
  );
}
