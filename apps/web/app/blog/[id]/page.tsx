import type { Metadata } from "next";

type Props = {
  params: Promise<{ id: string }>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const resolvedParams = await params;
  return {
    title: `Blog Post ${resolvedParams.id} - StepUp`,
    description: `Read our comprehensive guide and blog post number ${resolvedParams.id}.`,
  };
}

export default async function BlogPostPage({ params }: Props) {
  const resolvedParams = await params;
  return (
    <main className="p-8 max-w-4xl mx-auto">
      <h1 className="text-4xl font-bold mb-4">Blog Post {resolvedParams.id}</h1>
      <p className="text-gray-700">
        Welcome to blog post {resolvedParams.id}. This is a comprehensive guide
        created to provide you with the best insights and tutorials on the
        platform.
      </p>
    </main>
  );
}
