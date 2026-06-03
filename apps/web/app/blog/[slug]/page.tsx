import { Metadata } from "next";
import { notFound } from "next/navigation";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const slug = (await params).slug;

  // Format slug for title (basic formatting)
  const title = slug
    .split("-")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");

  return {
    title: title,
    description: `Read about ${title} on the StepUp blog.`,
    openGraph: {
      title: title,
      description: `Read about ${title} on the StepUp blog.`,
      type: "article",
    },
  };
}

export default async function BlogPostPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const slug = (await params).slug;

  // Format slug for title (basic formatting)
  const title = slug
    .split("-")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");

  return (
    <article className="container mx-auto px-4 py-16 max-w-3xl">
      <header className="mb-8">
        <h1 className="text-4xl font-bold mb-4">{title}</h1>
        <div className="text-gray-500">
          Published on{" "}
          {new Date().toLocaleDateString("en-US", {
            year: "numeric",
            month: "long",
            day: "numeric",
          })}
        </div>
      </header>

      <div className="prose lg:prose-xl max-w-none">
        {/* Scaffolding for dynamic content.
            When backend is implemented, this will render content for 100000+ blogs
        */}
        <p>
          This is a dynamically generated placeholder for the blog post:{" "}
          <strong>{title}</strong>. When the full content management system is
          integrated, the detailed article content will be rendered here.
        </p>
        <p>
          Stay tuned for more updates as we scale our content delivery to
          provide comprehensive guides, insights, and news.
        </p>
      </div>
    </article>
  );
}
