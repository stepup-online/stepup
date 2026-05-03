import { notFound } from "next/navigation";
import { isValidSlug, parseSlug } from "../../../lib/seo";
import type { Metadata } from "next";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  if (!isValidSlug(slug)) {
    return {};
  }

  const { keyword, action, location, year } = parseSlug(slug);
  const title = `Complete ${keyword.charAt(0).toUpperCase() + keyword.slice(1)} ${action} in ${location} (${year})`;

  return {
    title,
    description: `Learn everything about ${keyword} ${action} specifically for ${location} in the year ${year}. StepUp provides the ultimate guide and software for your business needs.`,
    keywords: [keyword, action, location, year, "StepUp", "guide", "tutorial"],
  };
}

export default async function DynamicBlogPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;

  if (!isValidSlug(slug)) {
    notFound();
  }

  const { keyword, action, location, year } = parseSlug(slug);

  return (
    <div className="max-w-4xl mx-auto py-12 px-4 sm:px-6 lg:px-8">
      <h1 className="text-4xl font-extrabold text-gray-900 tracking-tight sm:text-5xl mb-8">
        The Ultimate {keyword.charAt(0).toUpperCase() + keyword.slice(1)} {action.charAt(0).toUpperCase() + action.slice(1)} for {location.charAt(0).toUpperCase() + location.slice(1)} ({year})
      </h1>

      <div className="prose prose-lg text-gray-500">
        <p className="lead">
          Welcome to the comprehensive guide on <strong>{keyword}</strong> tailored for <strong>{location}</strong> in <strong>{year}</strong>.
          Whether you are a startup or an established enterprise, understanding the right <strong>{action}</strong> is crucial for success.
        </p>

        <h2>Why {keyword.charAt(0).toUpperCase() + keyword.slice(1)} Matters in {year}</h2>
        <p>
          In today's fast-paced business environment, staying compliant and efficient with your {keyword} processes in {location} is more important than ever.
          This {action} covers all the essential practices, tools, and strategies you need to implement.
        </p>

        <h2>Best Practices for {keyword.charAt(0).toUpperCase() + keyword.slice(1)} {action}</h2>
        <ul>
          <li>Always keep your records updated for compliance in {location}.</li>
          <li>Utilize modern software platforms like StepUp to automate your {keyword}.</li>
          <li>Review the latest {year} regulations and tax codes to avoid penalties.</li>
          <li>Implement robust tracking and reporting mechanisms.</li>
        </ul>

        <h2>How StepUp Can Help</h2>
        <p>
          StepUp offers state-of-the-art tools designed specifically to streamline your {keyword} workflow. Our platform ensures that you are fully aligned with the requirements in {location} for {year} and beyond.
        </p>

        <div className="mt-10 bg-blue-50 p-6 rounded-lg">
          <h3 className="text-lg font-medium text-blue-900">Ready to optimize your {keyword}?</h3>
          <p className="mt-2 text-blue-700">Join thousands of businesses in {location} who trust StepUp for their {keyword} {action} needs.</p>
          <a href="/signup" className="mt-4 inline-flex items-center justify-center px-5 py-2 border border-transparent text-base font-medium rounded-md text-white bg-blue-600 hover:bg-blue-700">
            Get Started with StepUp
          </a>
        </div>
      </div>
    </div>
  );
}
