import { notFound } from "next/navigation";
import { industries, roles, competitors } from "@/lib/pseo-engine";

export const dynamicParams = true;

export async function generateStaticParams() {
  const params: { slug: string }[] = [];

  const sampleIndustries = industries.slice(0, 2);
  const sampleRoles = roles.slice(0, 2);

  // Example blog topics
  for (const industry of sampleIndustries) {
    params.push({ slug: `future-of-${industry}-management` });
  }

  for (const role of sampleRoles) {
    params.push({ slug: `essential-tools-for-every-${role}` });
  }

  return params;
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;

  const title = slug.split('-').map(word => word.charAt(0).toUpperCase() + word.slice(1)).join(' ');

  return {
    title: `${title} | StepUp Blog`,
    description: `Read our latest insights on ${title.toLowerCase()} and stay ahead of the curve with StepUp.`,
  };
}

export default async function BlogPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;

  const title = slug.split('-').map(word => word.charAt(0).toUpperCase() + word.slice(1)).join(' ');

  return (
    <div className="container mx-auto px-4 py-16 max-w-4xl">
      <h1 className="text-4xl font-bold mb-8">{title}</h1>
      <div className="prose lg:prose-xl">
        <p className="lead text-xl text-gray-600 mb-8">
          Welcome to the StepUp blog. Today we are diving deep into <strong>{title.toLowerCase()}</strong>.
        </p>

        <h2>The Current Landscape</h2>
        <p>
          The industry is evolving rapidly. Staying updated with the latest trends and tools is no
          longer optional, it's a necessity. StepUp is at the forefront of this evolution, providing
          cutting-edge solutions.
        </p>

        <h2>Actionable Insights</h2>
        <p>
          In this post, we'll share practical strategies you can implement right away. From optimizing
          your daily workflows to leveraging advanced analytics, we cover it all.
        </p>

        <h2>Looking Ahead</h2>
        <p>
          As we look to the future, the integration of intelligent tools will become even more prevalent.
          Make sure your team is prepared by adopting StepUp today.
        </p>
      </div>
    </div>
  );
}
