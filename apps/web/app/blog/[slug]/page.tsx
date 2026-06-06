import { Metadata } from "next";
import { notFound } from "next/navigation";

interface BlogPostProps {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({ params }: BlogPostProps): Promise<Metadata> {
  const { slug } = await params;

  if (!slug) {
    return { title: "Blog Post Not Found" };
  }

  const formattedTitle = slug.replace(/-/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());

  return {
    title: `${formattedTitle} | StepUp Blog`,
    description: `Read about ${formattedTitle} on the StepUp Business OS blog.`,
    openGraph: {
      title: `${formattedTitle} | StepUp Blog`,
      type: "article"
    }
  };
}

export default async function BlogPost({ params }: BlogPostProps) {
  const { slug } = await params;

  if (!slug) {
    notFound();
  }

  const formattedTitle = slug.replace(/-/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());

  return (
    <article className="max-w-3xl mx-auto py-12 px-4 sm:px-6 lg:px-8">
      <header className="mb-10">
        <h1 className="text-4xl font-bold tracking-tight text-gray-900 mb-4">{formattedTitle}</h1>
        <div className="text-gray-500">By StepUp Team</div>
      </header>
      <div className="prose prose-lg max-w-none text-gray-700">
        <p>This is a dynamically generated blog post about {formattedTitle}. We will be adding more content to this post soon.</p>
        <p>StepUp helps you manage your business operations smoothly and efficiently.</p>
      </div>
    </article>
  );
}
