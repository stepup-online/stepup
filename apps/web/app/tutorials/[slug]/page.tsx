import { Metadata } from "next";

type Props = {
  params: Promise<{ slug: string }>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const slug = (await params).slug;
  return {
    title: `Tutorial: ${slug} - StepUp`,
    description: `Detailed tutorial about ${slug} on StepUp.`,
  };
}

export default async function TutorialPage({ params }: Props) {
  const slug = (await params).slug;

  return (
    <main className="container mx-auto py-12 px-4 max-w-3xl">
      <h1 className="text-4xl font-bold mb-6 capitalize">{slug.replace(/-/g, ' ')}</h1>
      <div className="prose lg:prose-xl">
        <p>This is a foundational structural page for the <strong>{slug}</strong> tutorial. Detailed content and interactive examples will be added here to provide comprehensive learning resources.</p>
      </div>
    </main>
  );
}