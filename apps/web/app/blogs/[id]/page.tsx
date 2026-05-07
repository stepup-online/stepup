import { notFound } from 'next/navigation';
import { Metadata } from 'next';

interface Props {
  params: Promise<{ id: string }>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const resolvedParams = await params;
  const idNum = parseInt(resolvedParams.id, 10);
  if (isNaN(idNum) || idNum < 0 || idNum >= 100000) {
    return {};
  }

  return {
    title: `Blog Post ${resolvedParams.id} | StepUp`,
    description: `Read our comprehensive guide and insights in Blog Post ${resolvedParams.id}.`,
  };
}

export default async function BlogPage({ params }: Props) {
  const resolvedParams = await params;
  const idNum = parseInt(resolvedParams.id, 10);

  if (isNaN(idNum) || idNum < 0 || idNum >= 100000) {
    notFound();
  }

  return (
    <div className="container mx-auto py-12 px-4">
      <h1 className="text-4xl font-bold mb-6">Blog Post {resolvedParams.id}</h1>
      <article className="prose lg:prose-xl">
        <p>This is the full content for blog post {resolvedParams.id}. Learn everything you need to know about this topic.</p>
        <p>StepUp provides industry-leading insights to help your business grow.</p>
      </article>
    </div>
  );
}