import { notFound } from "next/navigation";
import { Metadata } from "next";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const match = slug.match(/^tutorial-(\d+)$/);
  if (!match || parseInt(match[1], 10) >= 100000) {
    return { title: "Not Found" };
  }
  const id = match[1];
  return {
    title: `Step-by-Step Tutorial ${id} - StepUp`,
    description: `Learn everything you need with our detailed tutorial ${id}. Master your business processes with StepUp.`,
  };
}

export default async function TutorialPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const match = slug.match(/^tutorial-(\d+)$/);
  if (!match || parseInt(match[1], 10) >= 100000) {
    notFound();
  }

  const id = match[1];
  return (
    <div className="max-w-4xl mx-auto py-12 px-4">
      <h1 className="text-4xl font-bold mb-6">Step-by-Step Tutorial {id}</h1>
      <p className="text-lg text-gray-700 mb-4">
        Welcome to tutorial {id}. Here you will learn how to make the most of
        your StepUp Business OS.
      </p>
      <p className="text-lg text-gray-700">
        This tutorial provides detailed, step-by-step instructions. We ensure
        you learn all things of each thing!
      </p>
    </div>
  );
}
