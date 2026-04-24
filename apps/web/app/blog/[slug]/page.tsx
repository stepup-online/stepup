import { Metadata } from "next";
import { generateUniqueContent } from "../../../lib/pseo-engine";

export const dynamicParams = true;

export async function generateStaticParams() {
  return Array.from({ length: 100 }).map((_, i) => ({
    slug: `post-${i + 1}`,
  }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const title = slug.replace(/-/g, " ");
  return {
    title: `${title} | StepUp Blog`,
    description: `Read the latest insights and guides on ${title} from StepUp.`,
  };
}

export default async function BlogPostPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const title = slug.replace(/-/g, " ");
  const content = generateUniqueContent(title, 20);

  return (
    <div className="container mx-auto py-16 px-4">
      <h1 className="text-4xl font-bold mb-8 capitalize">{title}</h1>
      <div className="prose lg:prose-xl">
        <p>
          Welcome to the comprehensive guide on {title}. At StepUp, we believe in providing top-tier content to help you scale your operations.
        </p>
        <p>
          This is dynamically generated programmatic SEO content designed to cover the breadth of topics related to our ecosystem.
        </p>
        {content.map((paragraph, i) => (
          <p key={i}>{paragraph}</p>
        ))}
      </div>
    </div>
  );
}
