import { notFound } from "next/navigation";
import type { Metadata } from "next";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  if (!slug.startsWith("tutorial-post-")) {
    return {};
  }
  return {
    title: `Tutorial ${slug.replace("tutorial-post-", "")} | StepUp`
  };
}

export default async function TutorialPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;

  if (!slug.startsWith("tutorial-post-")) {
    notFound();
  }

  const tutorialId = slug.replace("tutorial-post-", "");

  return (
    <div className="p-8 max-w-4xl mx-auto">
      <h1 className="text-3xl font-bold mb-4">Tutorial {tutorialId}</h1>
      <p className="mb-4">This is the dynamically generated content for tutorial {tutorialId}.</p>
      <p>By creating a catch-all route without generateStaticParams, we can enable massive programmatic SEO to rank top on google search results for 100000+ blogs and tutorials.</p>
    </div>
  );
}
