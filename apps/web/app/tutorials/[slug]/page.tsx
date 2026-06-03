import type { Metadata } from "next";

type Props = {
  params: Promise<{ slug: string }>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const title = slug
    .replace(/-/g, " ")
    .replace(/\b\w/g, (l) => l.toUpperCase());

  return {
    title: `${title} | StepUp Tutorial`,
    description: `Comprehensive guide and tutorial on ${title} by StepUp.`,
  };
}

export default async function TutorialPost({ params }: Props) {
  const { slug } = await params;
  const title = slug
    .replace(/-/g, " ")
    .replace(/\b\w/g, (l) => l.toUpperCase());

  return (
    <article className="max-w-3xl mx-auto py-16 px-4 sm:px-6 lg:px-8">
      <header className="mb-10">
        <h1 className="text-4xl font-extrabold tracking-tight text-gray-900 sm:text-5xl mb-4">
          {title}
        </h1>
        <p className="text-xl text-gray-500">
          Learn everything you need to know about {title} with this complete
          StepUp guide.
        </p>
      </header>
      <div className="prose prose-lg text-gray-700">
        <p>
          This is a placeholder for the extensive tutorial content. In a
          production environment, this dynamic route would fetch the content for{" "}
          <strong>{slug}</strong> from a CMS or markdown files.
        </p>
        <h2>Getting Started</h2>
        <p>
          Welcome to the comprehensive guide. Here we cover the basic concepts
          and advanced strategies to optimize your business operations using
          StepUp's tools.
        </p>
        {/* Further content scaffolding can go here */}
      </div>
    </article>
  );
}
