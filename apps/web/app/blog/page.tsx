import { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Blog | StepUp Business OS",
  description:
    "Explore our comprehensive library of 100,000+ blogs covering business operations, GST, accounting, and more. StepUp OS helps you run your business efficiently.",
  openGraph: {
    title: "Blog | StepUp Business OS",
    description:
      "Explore our comprehensive library of 100,000+ blogs covering business operations, GST, accounting, and more.",
  },
};

export default function BlogIndex() {
  // Scaffolding for a scalable blog index page that will eventually
  // load data from a CMS or database and support pagination for 100,000+ blogs

  const sampleCategories = [
    "GST & Compliance",
    "Business Growth",
    "Accounting",
    "Automation",
    "HR & Payroll",
  ];

  const sampleRecentPosts = [
    { title: "GST Invoice Format in India", slug: "gst-invoice-format-india" },
    { title: "How to Create a GST Invoice", slug: "how-to-create-gst-invoice" },
  ];

  return (
    <div className="container mx-auto px-4 py-12 max-w-6xl">
      <header className="mb-12 text-center">
        <h1 className="text-4xl md:text-5xl font-bold mb-4">StepUp Blog</h1>
        <p className="text-xl text-gray-600 max-w-2xl mx-auto">
          Insights, guides, and strategies to help you scale your business
          operations and stay compliant.
        </p>
      </header>

      <div className="flex flex-col md:flex-row gap-8">
        <main className="flex-1">
          <section className="mb-12">
            <h2 className="text-2xl font-bold mb-6 border-b pb-2">
              Recent Posts
            </h2>
            <div className="grid gap-6 md:grid-cols-2">
              {sampleRecentPosts.map((post) => (
                <article
                  key={post.slug}
                  className="border rounded-lg p-6 hover:shadow-md transition-shadow"
                >
                  <h3 className="text-xl font-semibold mb-2">
                    <Link
                      href={`/blog/${post.slug}`}
                      className="hover:text-blue-600"
                    >
                      {post.title}
                    </Link>
                  </h3>
                  <p className="text-gray-600 mb-4">
                    Learn everything you need to know about{" "}
                    {post.title.toLowerCase()} for your business.
                  </p>
                  <Link
                    href={`/blog/${post.slug}`}
                    className="text-blue-600 font-medium hover:underline"
                  >
                    Read more →
                  </Link>
                </article>
              ))}

              {/* Pagination controls will go here for the rest of the 100,000+ blogs */}
            </div>
          </section>
        </main>

        <aside className="w-full md:w-64 shrink-0">
          <div className="bg-gray-50 p-6 rounded-lg mb-8">
            <h3 className="text-lg font-bold mb-4">Categories</h3>
            <ul className="space-y-2">
              {sampleCategories.map((category) => (
                <li key={category}>
                  <Link
                    href={`/blog/category/${category.toLowerCase().replace(/\s+/g, "-")}`}
                    className="text-gray-700 hover:text-blue-600"
                  >
                    {category}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div className="bg-blue-50 p-6 rounded-lg border border-blue-100">
            <h3 className="text-lg font-bold mb-2 text-blue-900">Subscribe</h3>
            <p className="text-sm text-blue-800 mb-4">
              Get the latest business insights delivered to your inbox.
            </p>
            <form className="flex flex-col gap-2">
              <input
                type="email"
                placeholder="Your email address"
                className="px-3 py-2 border rounded-md"
                required
              />
              <button
                type="submit"
                className="bg-blue-600 text-white py-2 rounded-md hover:bg-blue-700 font-medium transition-colors"
              >
                Subscribe
              </button>
            </form>
          </div>
        </aside>
      </div>
    </div>
  );
}
