import { notFound } from 'next/navigation';
import { Metadata } from 'next';

const TOTAL_ITEMS = 100000;

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const match = slug.match(/^blog-(\d+)$/);
  if (!match) return notFound();

  const id = parseInt(match[1], 10);
  if (id < 0 || id >= TOTAL_ITEMS) return notFound();

  return {
    title: `Blog ${id}`,
    description: `This is blog post ${id}.`,
  };
}

export default async function BlogPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const match = slug.match(/^blog-(\d+)$/);
  if (!match) return notFound();

  const id = parseInt(match[1], 10);
  if (id < 0 || id >= TOTAL_ITEMS) return notFound();

  return (
    <div>
      <h1>Blog {id}</h1>
      <p>Content for blog {id}.</p>
    </div>
  );
}
