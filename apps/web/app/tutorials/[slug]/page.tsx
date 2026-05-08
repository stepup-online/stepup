import { notFound } from "next/navigation";
import { Metadata } from "next";

interface Props {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const match = slug.match(/^tutorial-(\d+)$/);
  if (!match) return notFound();

  const id = parseInt(match[1], 10);
  if (id < 1 || id > 100000) return notFound();

  return {
    title: `Tutorial ${id} | StepUp`,
    description: `Comprehensive SEO optimized tutorial ${id} for StepUp`,
  };
}

export default async function TutorialPage({ params }: Props) {
  const { slug } = await params;
  const match = slug.match(/^tutorial-(\d+)$/);
  if (!match) return notFound();

  const id = parseInt(match[1], 10);
  if (id < 1 || id > 100000) return notFound();

  return (
    <div className="container mx-auto p-8">
      <h1 className="text-4xl font-bold mb-4">Tutorial {id}</h1>
      <p className="text-lg">
        This is the comprehensive SEO optimized tutorial number {id} for StepUp.
        It contains all things to rank top on google search results.
      </p>
    </div>
  );
}
