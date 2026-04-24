import { notFound } from "next/navigation";
import { industries, roles, competitors } from "@/lib/pseo-engine";

export const dynamicParams = true;

export async function generateStaticParams() {
  const params: { slug: string }[] = [];

  // Generate a subset of static params to avoid long build times
  // We'll generate the rest dynamically using dynamicParams = true
  const sampleIndustries = industries.slice(0, 2);
  const sampleRoles = roles.slice(0, 2);
  const sampleCompetitors = competitors.slice(0, 2);

  // Example paths:
  // /tutorials/how-to-manage-restaurant-as-ceo
  for (const industry of sampleIndustries) {
    for (const role of sampleRoles) {
      params.push({ slug: `how-to-manage-${industry}-as-${role}` });
    }
  }

  // Example paths:
  // /tutorials/stepup-vs-salesforce
  for (const competitor of sampleCompetitors) {
    params.push({ slug: `stepup-vs-${competitor}` });
  }

  return params;
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;

  // Basic capitalization for title
  const title = slug.split('-').map(word => word.charAt(0).toUpperCase() + word.slice(1)).join(' ');

  return {
    title: `${title} | StepUp Tutorials`,
    description: `Learn everything about ${title.toLowerCase()} with StepUp's comprehensive tutorial.`,
  };
}

export default async function TutorialPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;

  // Basic title generation
  const title = slug.split('-').map(word => word.charAt(0).toUpperCase() + word.slice(1)).join(' ');

  return (
    <div className="container mx-auto px-4 py-16 max-w-4xl">
      <h1 className="text-4xl font-bold mb-8">{title}</h1>
      <div className="prose lg:prose-xl">
        <p className="lead text-xl text-gray-600 mb-8">
          Welcome to our comprehensive guide on <strong>{title.toLowerCase()}</strong>.
          This tutorial will walk you through everything you need to know.
        </p>

        <h2>Introduction</h2>
        <p>
          Whether you're just getting started or looking to optimize your existing workflow,
          understanding the nuances of this topic is critical for success. StepUp provides
          all the tools you need to excel in this area.
        </p>

        <h2>Key Concepts</h2>
        <p>
          In this guide, we'll cover the fundamental principles, best practices, and advanced
          strategies to master this subject. With StepUp's powerful platform, you can automate
          tasks, streamline communication, and gain deep insights.
        </p>

        <h2>Conclusion</h2>
        <p>
          We hope this tutorial has provided valuable insights. For more detailed information,
          explore our other guides or contact our support team.
        </p>
      </div>
    </div>
  );
}
