import { notFound } from 'next/navigation';
import { Metadata } from 'next';

const TUTORIAL_PATTERN = /^tutorial-(\d+)$/;
const MAX_TUTORIAL_ID = 99999;

type Props = {
  params: Promise<{ slug: string }>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const match = slug.match(TUTORIAL_PATTERN);

  if (!match) {
    notFound();
  }

  const id = parseInt(match[1], 10);
  if (id < 0 || id > MAX_TUTORIAL_ID) {
    notFound();
  }

  return {
    title: `StepUp Tutorial: Learn Step-by-Step ${id}`,
    description: `A comprehensive tutorial on topic ${id}. Follow along to master the skills you need with StepUp.`,
  };
}

export default async function TutorialPage({ params }: Props) {
  const { slug } = await params;
  const match = slug.match(TUTORIAL_PATTERN);

  if (!match) {
    notFound();
  }

  const id = parseInt(match[1], 10);
  if (id < 0 || id > MAX_TUTORIAL_ID) {
    notFound();
  }

  return (
    <div className="container mx-auto px-4 py-12 max-w-4xl">
      <h1 className="text-4xl font-bold mb-6">StepUp Tutorial: Master Topic {id}</h1>
      <div className="prose lg:prose-xl">
        <p className="lead text-gray-600 mb-8">
          Welcome to the step-by-step tutorial for topic {id}. In this guide, we will walk you through the practical aspects of implementing and mastering this subject.
        </p>
        <h2 className="text-2xl font-semibold mb-4">Prerequisites</h2>
        <p className="mb-6">
          Before we begin, ensure you have a basic understanding of the fundamentals and have your environment set up.
        </p>
        <h2 className="text-2xl font-semibold mb-4">Step-by-Step Instructions</h2>
        <ol className="list-decimal pl-6 mb-6">
          <li className="mb-2"><strong>Step 1:</strong> Initialize your project and set up the necessary tools.</li>
          <li className="mb-2"><strong>Step 2:</strong> Implement the core features as outlined in the documentation.</li>
          <li className="mb-2"><strong>Step 3:</strong> Test your implementation thoroughly.</li>
          <li className="mb-2"><strong>Step 4:</strong> Deploy your solution to production.</li>
        </ol>
        <h2 className="text-2xl font-semibold mb-4">Summary</h2>
        <p>
          Congratulations on completing this tutorial! You now have the skills required to successfully apply the concepts learned in topic {id}.
        </p>
      </div>
    </div>
  );
}
