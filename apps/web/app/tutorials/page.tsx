import { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "StepUp Tutorials & Guides | Learn Business OS",
  description:
    "Explore our comprehensive library of tutorials, guides, and resources to help you master StepUp Business OS.",
  openGraph: {
    title: "StepUp Tutorials & Guides | Learn Business OS",
    description:
      "Explore our comprehensive library of tutorials, guides, and resources to help you master StepUp Business OS.",
  },
};

export default function TutorialsIndex() {
  // Mock data to demonstrate the structure for infinite scalable pages
  const featuredTutorials = [
    {
      slug: "getting-started-invoicing",
      title: "Getting Started with Invoicing",
    },
    { slug: "setting-up-payroll", title: "Setting Up Payroll for Your Team" },
    {
      slug: "managing-inventory-effectively",
      title: "Managing Inventory Effectively",
    },
    {
      slug: "crm-best-practices",
      title: "CRM Best Practices for Small Business",
    },
  ];

  return (
    <div className="container mx-auto px-4 py-12">
      <header className="mb-12 text-center">
        <h1 className="text-4xl font-bold mb-4">StepUp Tutorials</h1>
        <p className="text-xl text-gray-600 max-w-2xl mx-auto">
          Learn how to grow your business with our comprehensive guides covering
          every aspect of the StepUp ecosystem.
        </p>
      </header>

      <main>
        <section className="mb-12">
          <h2 className="text-2xl font-semibold mb-6">Featured Guides</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            {featuredTutorials.map((tutorial) => (
              <Link
                key={tutorial.slug}
                href={`/tutorials/${tutorial.slug}`}
                className="block p-6 border rounded-lg hover:shadow-lg transition-shadow bg-white"
              >
                <h3 className="text-lg font-medium text-blue-600 mb-2">
                  {tutorial.title}
                </h3>
                <p className="text-gray-500 text-sm">Read the full guide →</p>
              </Link>
            ))}
          </div>
        </section>

        <section className="text-center py-8">
          <p className="text-gray-500 italic">
            This library is constantly expanding with thousands of new guides
            covering everything from basic setup to advanced workflow
            automation.
          </p>
        </section>
      </main>
    </div>
  );
}
