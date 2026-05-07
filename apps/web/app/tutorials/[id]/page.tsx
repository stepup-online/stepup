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
    title: `Tutorial ${resolvedParams.id} | StepUp`,
    description: `Master new skills with Tutorial ${resolvedParams.id} by StepUp.`,
  };
}

export default async function TutorialPage({ params }: Props) {
  const resolvedParams = await params;
  const idNum = parseInt(resolvedParams.id, 10);

  if (isNaN(idNum) || idNum < 0 || idNum >= 100000) {
    notFound();
  }

  return (
    <div className="container mx-auto py-12 px-4">
      <h1 className="text-4xl font-bold mb-6">Tutorial {resolvedParams.id}</h1>
      <article className="prose lg:prose-xl">
        <p>Welcome to Tutorial {resolvedParams.id}. Follow these steps carefully.</p>
        <p>By the end of this tutorial, you will have gained a new superpower.</p>
      </article>
    </div>
  );
}