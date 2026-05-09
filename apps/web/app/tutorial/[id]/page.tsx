import type { Metadata } from "next";

type Props = {
  params: Promise<{ id: string }>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const resolvedParams = await params;
  return {
    title: `Tutorial ${resolvedParams.id} - StepUp`,
    description: `Learn step by step with our comprehensive tutorial number ${resolvedParams.id}.`,
  };
}

export default async function TutorialPage({ params }: Props) {
  const resolvedParams = await params;
  return (
    <main className="p-8 max-w-4xl mx-auto">
      <h1 className="text-4xl font-bold mb-4">Tutorial {resolvedParams.id}</h1>
      <p className="text-gray-700">
        Welcome to tutorial {resolvedParams.id}. This comprehensive tutorial
        will guide you step by step to master new skills on the StepUp platform.
      </p>
    </main>
  );
}
