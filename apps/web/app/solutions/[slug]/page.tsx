import { Metadata } from 'next';
import { parseSlugToData } from '../../../lib/pseo-engine';
import { notFound } from 'next/navigation';

export async function generateMetadata(props: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await props.params;
  const data = parseSlugToData(slug);
  return {
    title: data.title,
    description: data.description,
  };
}

export default async function SolutionsPage(props: { params: Promise<{ slug: string }> }) {
  const { slug } = await props.params;
  const data = parseSlugToData(slug);

  if (!data) return notFound();

  return (
    <div className="max-w-4xl mx-auto px-4 py-12">
      <h1 className="text-4xl font-bold mb-6">{data.h1}</h1>
      <div className="prose lg:prose-xl">
        <p>{data.content}</p>
      </div>
    </div>
  );
}
