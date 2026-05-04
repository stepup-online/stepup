import { notFound } from 'next/navigation';
import type { Metadata } from 'next';

const TOTAL_TUTORIALS = 100000;

function isValidSlug(slug: string): boolean {
  if (!slug.startsWith('tutorial-')) return false;
  const idStr = slug.replace('tutorial-', '');
  const id = parseInt(idStr, 10);
  return !isNaN(id) && id >= 1 && id <= TOTAL_TUTORIALS && id.toString() === idStr;
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  if (!isValidSlug(slug)) {
    notFound();
  }
  const id = slug.replace('tutorial-', '');
  return {
    title: `Tutorial ${id} | Stepup`,
    description: `Comprehensive guide for Tutorial ${id} covering all essential topics.`,
  };
}

export default async function TutorialPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  if (!isValidSlug(slug)) {
    notFound();
  }
  const id = slug.replace('tutorial-', '');
  return (
    <div className="container mx-auto px-4 py-8">
      <h1 className="text-4xl font-bold mb-4">Tutorial {id}</h1>
      <div className="prose lg:prose-xl">
        <p>This is the comprehensive content for tutorial {id}. Here you will learn everything you need to know about this specific topic.</p>
      </div>
    </div>
  );
}