import { notFound } from "next/navigation";
import type { Metadata } from "next";

function isValidSlug(slug: string) {
  if (!slug.startsWith("blog-")) return false;
  const idStr = slug.substring(5);
  const id = parseInt(idStr, 10);
  return !isNaN(id) && id.toString() === idStr && id >= 1 && id <= 100000;
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  if (!isValidSlug(slug)) {
    return {};
  }
  return {
    title: `Blog ${slug.substring(5)} - StepUp`,
    description: `Comprehensive guide and SEO optimized blog post ${slug.substring(5)} for StepUp Business OS.`,
  };
}

export default async function BlogPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;

  if (!isValidSlug(slug)) {
    notFound();
  }

  const id = slug.substring(5);

  return (
    <main style={{ padding: "40px", maxWidth: "800px", margin: "0 auto", fontFamily: "sans-serif" }}>
      <h1>Blog Post {id}</h1>
      <p>Welcome to the ultimate SEO optimized blog post number {id} for StepUp Business OS. This comprehensive guide covers everything you need to know about our foundation dashboard and how to maximize your productivity.</p>
    </main>
  );
}
