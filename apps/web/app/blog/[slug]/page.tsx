import { notFound } from "next/navigation";
import { Metadata } from "next";

type Props = {
  params: Promise<{ slug: string }>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const slug = (await params).slug;
  const title = slug
    .replace(/-/g, " ")
    .replace(/\b\w/g, (l) => l.toUpperCase());

  return {
    title,
    description: `Read our comprehensive guide and insights on ${title}.`,
  };
}

export default async function BlogPostPage({ params }: Props) {
  const slug = (await params).slug;

  // Scaffolding for actual CMS or MDX fetching logic
  if (!slug) {
    notFound();
  }

  const title = slug
    .replace(/-/g, " ")
    .replace(/\b\w/g, (l) => l.toUpperCase());

  return (
    <article className="container mx-auto px-4 py-12 max-w-3xl">
      <header className="mb-10">
        <h1 className="text-4xl md:text-5xl font-bold mb-4">{title}</h1>
        <div className="flex items-center text-gray-500 text-sm">
          <span>By StepUp Team</span>
          <span className="mx-2">&bull;</span>
          <span>{new Date().toLocaleDateString()}</span>
        </div>
      </header>

      <div className="prose prose-lg max-w-none">
        <p className="lead">
          This is a dynamically generated scaffold for the blog post:{" "}
          <strong>{title}</strong>. In the future, this content will be loaded
          from a headless CMS, MDX files, or a database to support 100,000+
          blogs.
        </p>

        <h2>Introduction</h2>
        <p>
          Managing a business effectively requires the right tools and
          knowledge. Our Business OS provides the infrastructure, while this
          blog provides the insights.
        </p>

        <h2>Deep Dive</h2>
        <p>
          We are building the complete scaffolding to allow programmatic SEO
          scaling. This route handles any slug provided, allowing us to generate
          endless SEO-optimized pages.
        </p>

        <h2>Conclusion</h2>
        <p>Stay tuned for the actual content implementation!</p>
      </div>
    </article>
  );
}
