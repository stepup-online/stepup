import { notFound } from 'next/navigation';
import type { Metadata } from 'next';

type Props = {
  params: Promise<{ slug: string }>;
};

const VALID_SLUG_REGEX = /^seo-tutorial-(\d+)$/;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const match = slug.match(VALID_SLUG_REGEX);

  if (!match) {
    return { title: 'Not Found' };
  }

  const id = parseInt(match[1], 10);
  if (id < 1 || id > 100000) {
    return { title: 'Not Found' };
  }

  return {
    title: `StepUp Masterclass Tutorial ${id} - Expert Strategies`,
    description: `In-depth SEO tutorial ${id} showing you step-by-step how to optimize your operations.`,
  };
}

export default async function TutorialPage({ params }: Props) {
  const { slug } = await params;
  const match = slug.match(VALID_SLUG_REGEX);

  if (!match) {
    notFound();
  }

  const id = parseInt(match[1], 10);
  if (id < 1 || id > 100000) {
    notFound();
  }

  return (
    <div className="container mx-auto px-4 py-16 max-w-4xl">
      <h1 className="text-4xl font-bold mb-8">StepUp Masterclass Tutorial {id}</h1>
      <div className="prose lg:prose-xl">
        <p>
          Welcome to this exclusive masterclass tutorial. We believe in providing
          practical, hands-on learning experiences to help you master new skills.
        </p>
        <h2>Step-by-Step Instructions</h2>
        <p>
          In this specific tutorial (number {id} in our series), we will walk you
          through advanced techniques that the pros use.
        </p>
        <ul>
          <li>Step 1: Analyze your current performance metrics.</li>
          <li>Step 2: Identify areas for optimization.</li>
          <li>Step 3: Implement the strategies discussed in this guide.</li>
        </ul>
        <p>
          By following these steps, you will be well on your way to achieving
          your goals.
        </p>
      </div>
    </div>
  );
}
