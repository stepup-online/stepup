import { notFound } from "next/navigation";
import { Metadata } from "next";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  if (!slug.startsWith("seo-post-")) {
    return notFound();
  }
  return {
    title: `Blog Post: ${slug}`,
    description: `This is the programmatic SEO content for ${slug}.`,
  };
}

export default async function BlogPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;

  if (!slug.startsWith("seo-post-")) {
    return notFound();
  }

  return (
    <div className="container mx-auto p-8">
      <h1 className="text-4xl font-bold mb-4">Blog Post: {slug}</h1>
      <p className="text-lg">This is the programmatic SEO content for {slug}.</p>
    </div>
  );
}
