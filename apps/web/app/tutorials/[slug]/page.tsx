import { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "next/link";
import DOMPurify from "isomorphic-dompurify";

interface Props {
  params: {
    slug: string;
  };
}

// In a real application, you would fetch this from your database or CMS
async function getTutorial(slug: string) {
  // Simulate fetching data for any tutorial requested
  // This allows you to generate 100,000+ tutorials dynamically based on the URL
  // Sanitize the slug to prevent XSS
  const sanitizedSlug = DOMPurify.sanitize(slug);
  const title = sanitizedSlug
    .split("-")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");

  return {
    title: `${title} Tutorial - StepUp Guide`,
    description: `Learn everything about ${title} with our comprehensive tutorial. Master the skills you need to succeed with StepUp Business OS.`,
    topic: title,
    date: new Date().toISOString().split("T")[0],
    author: "StepUp Team",
  };
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const tutorial = await getTutorial(params.slug);

  if (!tutorial) {
    return {};
  }

  return {
    title: tutorial.title,
    description: tutorial.description,
    openGraph: {
      title: tutorial.title,
      description: tutorial.description,
      type: "article",
      publishedTime: tutorial.date,
      authors: [tutorial.author],
    },
    twitter: {
      card: "summary_large_image",
      title: tutorial.title,
      description: tutorial.description,
    },
  };
}

export default async function TutorialPage({ params }: Props) {
  const tutorial = await getTutorial(params.slug);

  if (!tutorial) {
    notFound();
  }

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: tutorial.title,
    description: tutorial.description,
    author: {
      "@type": "Organization",
      name: tutorial.author,
    },
    datePublished: tutorial.date,
  };

  const sanitizedSlug = DOMPurify.sanitize(params.slug).replace(/-/g, " ");

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900 pt-24 pb-16">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
        <nav className="mb-8 flex text-sm text-gray-500 dark:text-gray-400">
          <Link href="/" className="hover:text-blue-600 transition-colors">
            Home
          </Link>
          <span className="mx-2">›</span>
          <span>Tutorials</span>
          <span className="mx-2">›</span>
          <span className="text-gray-900 dark:text-white capitalize truncate">
            {sanitizedSlug}
          </span>
        </nav>

        <article className="bg-white dark:bg-gray-800 rounded-2xl shadow-sm p-8 md:p-12 border border-gray-100 dark:border-gray-700">
          <header className="mb-10 text-center">
            <h1 className="text-3xl md:text-5xl font-bold text-gray-900 dark:text-white mb-6 leading-tight">
              {tutorial.title}
            </h1>
            <div className="flex items-center justify-center space-x-4 text-sm text-gray-500 dark:text-gray-400">
              <span className="flex items-center">
                <svg
                  className="w-4 h-4 mr-2"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth="2"
                    d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z"
                  ></path>
                </svg>
                {tutorial.date}
              </span>
              <span className="flex items-center">
                <svg
                  className="w-4 h-4 mr-2"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth="2"
                    d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z"
                  ></path>
                </svg>
                {tutorial.author}
              </span>
            </div>
          </header>

          <div className="prose prose-lg prose-blue dark:prose-invert max-w-none prose-headings:font-bold prose-a:text-blue-600 hover:prose-a:text-blue-500">
            <h2>Introduction to {tutorial.topic}</h2>
            <p>
              Welcome to our comprehensive guide on {tutorial.topic}. In this
              tutorial, we will cover all the essential concepts and advanced
              techniques you need to master this topic.
            </p>

            <h3>Why Learn {tutorial.topic}?</h3>
            <p>
              Understanding {tutorial.topic} is crucial for optimizing your
              workflow and maximizing productivity with StepUp Business OS.
            </p>

            <h3>Getting Started</h3>
            <p>
              To begin working with {tutorial.topic}, ensure you have your
              StepUp dashboard set up correctly. Follow the initial
              configuration steps outlined in our documentation.
            </p>

            <h3>Advanced Techniques</h3>
            <p>
              Once you are comfortable with the basics, you can explore advanced{" "}
              {tutorial.topic} configurations to truly customize your
              experience.
            </p>

            <h3>Conclusion</h3>
            <p>
              By mastering {tutorial.topic}, you are taking a significant step
              towards full operational efficiency.
            </p>
          </div>

          <footer className="mt-12 pt-8 border-t border-gray-100 dark:border-gray-700">
            <div className="bg-blue-50 dark:bg-blue-900/20 rounded-xl p-6 flex flex-col sm:flex-row items-center justify-between">
              <div>
                <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-2">
                  Ready to level up?
                </h3>
                <p className="text-gray-600 dark:text-gray-300">
                  Start using StepUp Business OS today and apply what you've
                  learned.
                </p>
              </div>
              <Link
                href="/signup"
                className="mt-4 sm:mt-0 inline-flex items-center justify-center px-6 py-3 border border-transparent text-base font-medium rounded-md text-white bg-blue-600 hover:bg-blue-700 transition-colors"
              >
                Get Started Free
              </Link>
            </div>
          </footer>
        </article>
      </div>
    </div>
  );
}
