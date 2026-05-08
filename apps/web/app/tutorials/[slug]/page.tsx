import { notFound } from 'next/navigation';
import { Metadata } from 'next';

const TOTAL_ITEMS = 100000;

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const match = slug.match(/^tutorial-(\d+)$/);
  if (!match) return notFound();

  const id = parseInt(match[1], 10);
  if (id < 0 || id >= TOTAL_ITEMS) return notFound();

  return {
    title: `Tutorial ${id}`,
    description: `This is tutorial ${id}.`,
  };
}

export default async function TutorialPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const match = slug.match(/^tutorial-(\d+)$/);
  if (!match) return notFound();

  const id = parseInt(match[1], 10);
  if (id < 0 || id >= TOTAL_ITEMS) return notFound();

  return (
    <div>
      <h1>Tutorial {id}</h1>
      <p>Content for tutorial {id}.</p>
    </div>
  );
}
