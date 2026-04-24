import { Metadata } from "next";
import { generateUniqueContent } from "../../../lib/pseo-engine";

export const dynamicParams = true;

export async function generateStaticParams() {
  return Array.from({ length: 100 }).map((_, i) => ({
    slug: `tutorial-${i + 1}`,
  }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const title = slug.replace(/-/g, " ");
  return {
    title: `How to master ${title} | StepUp Tutorials`,
    description: `Step by step tutorial on ${title} using StepUp tools.`,
  };
}

export default async function TutorialPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const title = slug.replace(/-/g, " ");
  const content = generateUniqueContent(`Tutorial Step for ${title}`, 5);

  return (
    <div className="container mx-auto py-16 px-4">
      <h1 className="text-4xl font-bold mb-8 capitalize">Tutorial: {title}</h1>
      <div className="prose lg:prose-xl">
        <h2>Introduction to {title}</h2>
        <p>
          In this tutorial, we will walk you through the essential steps to master {title} using StepUp.
        </p>
        {content.map((paragraph, i) => (
          <div key={i}>
             <h3>Step {i + 1}</h3>
             <p>{paragraph}</p>
          </div>
        ))}
        <h3>Conclusion</h3>
        <p>Always verify your output. Use our built in analytics to track progress.</p>
      </div>
    </div>
  );
}
