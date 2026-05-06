import { notFound } from 'next/navigation';
import { Metadata } from 'next';

type Props = {
  params: Promise<{ slug: string }>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;

  if (!slug.match(/^(tutorial-\d+|[a-z0-9-]+)$/)) {
    return { title: 'Not Found' };
  }

  const title = slug.split('-').map(word => word.charAt(0).toUpperCase() + word.slice(1)).join(' ');

  return {
    title: `${title} | StepUp Tutorials`,
    description: `Step-by-step tutorial on ${title.toLowerCase()}. Learn how to master this with StepUp's expert guides.`,
    openGraph: {
      title: `${title} | StepUp Tutorials`,
      description: `Step-by-step tutorial on ${title.toLowerCase()}.`,
      type: 'article',
    }
  };
}

export default async function TutorialPost({ params }: Props) {
  const { slug } = await params;

  if (!slug.match(/^(tutorial-\d+|[a-z0-9-]+)$/)) {
    notFound();
  }

  const title = slug.split('-').map(word => word.charAt(0).toUpperCase() + word.slice(1)).join(' ');

  return (
    <article className="container mx-auto px-4 py-12 max-w-4xl">
      <header className="mb-10">
        <h1 className="text-4xl md:text-5xl font-bold mb-4 text-indigo-900">{title} Tutorial</h1>
        <p className="text-xl text-gray-600">
          A step-by-step guide to mastering {title.toLowerCase()}.
        </p>
      </header>

      <div className="prose lg:prose-xl max-w-none text-gray-800">
        <h2>Overview</h2>
        <p>
          This tutorial will walk you through everything you need to know about <strong>{title.toLowerCase()}</strong>.
          By the end of this guide, you will have a solid foundation and practical skills.
        </p>

        <h2>Prerequisites</h2>
        <p>
          Before getting started, make sure you have a basic understanding of the core concepts and an active StepUp account.
        </p>

        <h2>Step 1: Getting Started</h2>
        <p>
          First, navigate to your dashboard and look for the {title.toLowerCase()} section.
          Initialize your environment by following the on-screen prompts.
        </p>

        <h2>Step 2: Configuration</h2>
        <p>
          Proper configuration is essential. Ensure that your settings align with the best practices for {title.toLowerCase()} to avoid common pitfalls.
        </p>

        <h2>Step 3: Execution and Testing</h2>
        <p>
          Run your initial tests. Verify the output logs to confirm that {title.toLowerCase()} is functioning as expected.
        </p>

        <h2>Summary</h2>
        <p>
          Congratulations! You have successfully completed the {title.toLowerCase()} tutorial.
          Keep exploring our documentation for more advanced use cases.
        </p>
      </div>
    </article>
  );
}
