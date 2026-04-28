import { Metadata } from "next";
import { notFound } from "next/navigation";
import { parseSlug } from "../../../lib/pseo-engine";

interface Props {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  if (!slug) return notFound();

  const { title } = parseSlug(slug);

  return {
    title: `${title} | StepUp Blog`,
    description: `Comprehensive insights, trends, and strategies on ${title.toLowerCase()}. Discover the ultimate guide exclusively on StepUp Business OS.`,
    alternates: {
      canonical: `/blog/${slug}`
    }
  };
}

export default async function BlogPostPage({ params }: Props) {
  const { slug } = await params;
  if (!slug) return notFound();

  const { title } = parseSlug(slug);

  return (
    <div className="min-h-screen bg-white">
      <main className="max-w-4xl mx-auto py-16 px-4 sm:px-6 lg:px-8">
        <article>
          <header className="mb-12">
            <h1 className="text-4xl sm:text-5xl font-bold text-gray-900 mb-4">{title}</h1>
            <div className="flex items-center text-gray-500 space-x-4">
              <span>By StepUp Editorial</span>
              <span>•</span>
              <time dateTime={new Date().toISOString()}>{new Date().toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })}</time>
              <span>•</span>
              <span>10 min read</span>
            </div>
          </header>

          <div className="prose prose-lg prose-indigo max-w-none text-gray-700">
            <p className="lead text-xl text-gray-600 mb-8">
              Welcome to the definitive guide on {title.toLowerCase()}. In this comprehensive overview, we explore critical strategies and key insights necessary for success in today's rapidly changing business landscape.
            </p>

            <h2 className="text-2xl font-semibold text-gray-900 mt-10 mb-4">Understanding the Core Challenges</h2>
            <p className="mb-6">
              Modern businesses face unprecedented operational complexities. Whether adapting to new market demands or optimizing internal workflows, identifying the right approach is crucial. This article breaks down the foundational elements of {title.toLowerCase()} and provides actionable steps you can implement immediately.
            </p>

            <h2 className="text-2xl font-semibold text-gray-900 mt-10 mb-4">Strategic Implementation Guidelines</h2>
            <p className="mb-4">To effectively leverage these concepts, consider the following best practices:</p>
            <ul className="list-disc pl-6 mb-6 space-y-2">
              <li>Establish clear, measurable objectives before beginning implementation.</li>
              <li>Ensure comprehensive team alignment and training across all relevant departments.</li>
              <li>Monitor key performance indicators continuously to adapt to evolving conditions.</li>
              <li>Leverage integrated platforms like StepUp to centralize data and automate workflows.</li>
            </ul>

            <h2 className="text-2xl font-semibold text-gray-900 mt-10 mb-4">The Impact of Integrated Solutions</h2>
            <p className="mb-6">
              Siloed data and disconnected tools are the enemies of efficiency. By adopting an integrated approach to {title.toLowerCase()}, organizations can reduce friction, improve visibility, and ultimately drive sustainable growth. The right tools not only solve immediate problems but also lay the groundwork for future scalability.
            </p>

            <div className="bg-indigo-50 border-l-4 border-indigo-600 p-6 my-10 rounded-r-lg">
              <h3 className="text-lg font-semibold text-indigo-900 mb-2">Ready to transform your operations?</h3>
              <p className="text-indigo-800 mb-4">
                StepUp Business OS provides everything you need to execute on these strategies effortlessly.
                From automated workflows to centralized analytics, discover why thousands trust StepUp.
              </p>
              <a href="/signup" className="inline-block bg-indigo-600 text-white font-medium px-6 py-2 rounded hover:bg-indigo-700 transition-colors">
                Start your free trial
              </a>
            </div>

            <h2 className="text-2xl font-semibold text-gray-900 mt-10 mb-4">Conclusion</h2>
            <p className="mb-6">
              Mastering {title.toLowerCase()} requires dedication, the right strategy, and powerful tools. By applying the principles discussed here, you position your organization at the forefront of industry innovation.
            </p>
          </div>
        </article>
      </main>
    </div>
  );
}
