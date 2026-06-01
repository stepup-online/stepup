import { Metadata, ResolvingMetadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

type Props = {
  params: { slug: string };
};

// Helper to format slug into title case
function formatTitle(slug: string) {
  return slug
    .split("-")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}

// Generate dynamic metadata for SEO scaling
export async function generateMetadata(
  { params }: Props,
  parent: ResolvingMetadata,
): Promise<Metadata> {
  const slug = (await params).slug;
  const title = formatTitle(slug);

  return {
    title: `${title} | StepUp Tutorial`,
    description: `Comprehensive guide and tutorial on ${title}. Learn how to implement this using StepUp Business OS.`,
    openGraph: {
      title: `${title} | StepUp Tutorial`,
      description: `Comprehensive guide and tutorial on ${title}. Learn how to implement this using StepUp Business OS.`,
      url: `https://stepup-online.net/tutorials/${slug}`,
      type: "article",
    },
    twitter: {
      card: "summary_large_image",
      title: `${title} | StepUp Tutorial`,
      description: `Comprehensive guide and tutorial on ${title}. Learn how to implement this using StepUp Business OS.`,
    },
  };
}

export default async function TutorialPage({ params }: Props) {
  const slug = (await params).slug;
  const title = formatTitle(slug);

  // In a real application, this would fetch from a database or CMS
  // This scaffolding supports the requested 100,000+ dynamically

  return (
    <article className="container mx-auto px-4 py-12 max-w-4xl">
      <div className="mb-8">
        <Link href="/tutorials" className="text-blue-600 hover:underline">
          ← Back to all tutorials
        </Link>
      </div>

      <header className="mb-10 pb-6 border-b">
        <h1 className="text-4xl font-bold mb-4">{title}</h1>
        <div className="flex items-center text-gray-500 text-sm">
          <span>By StepUp Team</span>
          <span className="mx-2">•</span>
          <span>Updated recently</span>
        </div>
      </header>

      <div className="prose prose-lg max-w-none">
        <p className="lead text-xl text-gray-600 mb-8">
          Welcome to the comprehensive guide on {title}. This tutorial will walk
          you through everything you need to know.
        </p>

        <h2 className="text-2xl font-semibold mt-8 mb-4">
          Introduction to {title}
        </h2>
        <p className="mb-4">
          Understanding {title.toLowerCase()} is crucial for maximizing your
          efficiency. StepUp Business OS provides powerful tools to handle this
          aspect of your business seamlessly.
        </p>

        <h2 className="text-2xl font-semibold mt-8 mb-4">Step-by-Step Guide</h2>
        <ul className="list-disc pl-6 mb-6 space-y-2">
          <li>Access the relevant module in your StepUp dashboard.</li>
          <li>Configure your baseline settings.</li>
          <li>Invite team members to collaborate.</li>
          <li>Review analytics and reporting features.</li>
        </ul>

        <div className="bg-blue-50 p-6 rounded-lg border border-blue-100 my-8">
          <h3 className="text-lg font-medium text-blue-800 mb-2">Pro Tip</h3>
          <p className="text-blue-900 mb-0">
            Combine this feature with our automation tools to save hours of
            manual work each week.
          </p>
        </div>

        <h2 className="text-2xl font-semibold mt-8 mb-4">Conclusion</h2>
        <p className="mb-4">
          Mastering {title.toLowerCase()} is just the beginning. Explore our
          other tutorials to discover the full power of StepUp Business OS.
        </p>
      </div>
    </article>
  );
}
