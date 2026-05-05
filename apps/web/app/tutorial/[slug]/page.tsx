import { notFound } from 'next/navigation';
import { Metadata } from 'next';

type Props = {
  params: Promise<{ slug: string }>;
};

const TOTAL_TUTORIALS = 50000;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;

  const match = slug.match(/^tutorial-(\d+)$/);
  if (!match) {
    return {};
  }

  const id = parseInt(match[1], 10);
  if (id < 1 || id > TOTAL_TUTORIALS) {
    return {};
  }

  return {
    title: `Tutorial ${id} | StepUp`,
    description: `Step-by-step tutorial ${id} on StepUp. Master our tools and enhance your productivity.`,
  };
}

export default async function TutorialPage({ params }: Props) {
  const { slug } = await params;

  const match = slug.match(/^tutorial-(\d+)$/);
  if (!match) {
    notFound();
  }

  const id = parseInt(match[1], 10);
  if (id < 1 || id > TOTAL_TUTORIALS) {
    notFound();
  }

  return (
    <div className="container mx-auto py-12 px-4">
      <article className="prose lg:prose-xl mx-auto">
        <h1>Tutorial {id}</h1>
        <p>
          Welcome to tutorial {id}. This step-by-step guide will walk you through
          everything you need to know.
        </p>
        <h2>Step 1: Introduction</h2>
        <p>
          First, we will cover the basics. This foundation is essential for mastering
          the concepts in tutorial {id}.
        </p>
        <h2>Step 2: Advanced Topics</h2>
        <p>
          Now we dive into more complex scenarios. Follow along carefully to complete
          this section.
        </p>
      </article>
    </div>
  );
}
