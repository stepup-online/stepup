import { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Tutorials | StepUp Business OS",
  description:
    "Master StepUp Business OS with our comprehensive collection of 100,000+ tutorials and guides. Learn how to optimize your workflow.",
  openGraph: {
    title: "Tutorials | StepUp Business OS",
    description:
      "Master StepUp Business OS with our comprehensive collection of 100,000+ tutorials and guides.",
  },
};

export default function TutorialsIndex() {
  // Scaffolding for a scalable tutorials index page that will eventually
  // load data from a CMS or database and support pagination for 100,000+ tutorials

  const tutorialModules = [
    { name: "Workspace & Setup", slug: "workspace-setup" },
    { name: "Invoicing & GST", slug: "invoicing-gst" },
    { name: "Accounting & Books", slug: "accounting-books" },
    { name: "HR & Payroll", slug: "hr-payroll" },
    { name: "Inventory Management", slug: "inventory-management" },
    { name: "CRM & Sales", slug: "crm-sales" },
  ];

  const samplePopularTutorials = [
    {
      title: "Getting Started with StepUp Workspace",
      slug: "getting-started-workspace",
    },
    {
      title: "Setting up Automated GST Invoicing",
      slug: "setup-automated-gst-invoicing",
    },
    {
      title: "How to Reconcile Bank Statements",
      slug: "reconcile-bank-statements",
    },
    {
      title: "Managing Employee Leave and Attendance",
      slug: "managing-leave-attendance",
    },
  ];

  return (
    <div className="container mx-auto px-4 py-12 max-w-6xl">
      <header className="mb-16 text-center">
        <h1 className="text-4xl md:text-5xl font-bold mb-4">
          StepUp Tutorials
        </h1>
        <p className="text-xl text-gray-600 max-w-3xl mx-auto mb-8">
          Step-by-step guides, video tutorials, and documentation to help you
          master every aspect of your StepUp Business OS.
        </p>

        <div className="max-w-2xl mx-auto">
          <form className="relative">
            <input
              type="search"
              placeholder="Search tutorials, features, or guides..."
              className="w-full px-6 py-4 text-lg border-2 border-gray-200 rounded-full focus:border-blue-500 focus:outline-none shadow-sm"
            />
            <button
              type="submit"
              className="absolute right-3 top-3 p-2 bg-blue-600 text-white rounded-full hover:bg-blue-700"
            >
              <svg
                xmlns="http://www.w3.org/2000/svg"
                className="h-6 w-6"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
                />
              </svg>
              <span className="sr-only">Search</span>
            </button>
          </form>
        </div>
      </header>

      <section className="mb-16">
        <h2 className="text-2xl font-bold mb-8 text-center">
          Browse by Module
        </h2>
        <div className="grid grid-cols-2 md:grid-cols-3 gap-6">
          {tutorialModules.map((module) => (
            <Link
              href={`/tutorials/module/${module.slug}`}
              key={module.slug}
              className="bg-white border border-gray-200 rounded-xl p-6 text-center hover:border-blue-500 hover:shadow-md transition-all group"
            >
              <div className="w-12 h-12 bg-blue-50 text-blue-600 rounded-full flex items-center justify-center mx-auto mb-4 group-hover:bg-blue-600 group-hover:text-white transition-colors">
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  className="h-6 w-6"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 002-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10"
                  />
                </svg>
              </div>
              <h3 className="font-semibold text-gray-900">{module.name}</h3>
            </Link>
          ))}
        </div>
      </section>

      <section>
        <div className="flex justify-between items-end mb-6 border-b pb-2">
          <h2 className="text-2xl font-bold">Popular Tutorials</h2>
          <Link href="/tutorials/all" className="text-blue-600 hover:underline">
            View all
          </Link>
        </div>

        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-4">
          {samplePopularTutorials.map((tutorial) => (
            <Link
              href={`/tutorials/${tutorial.slug}`}
              key={tutorial.slug}
              className="group"
            >
              <div className="border rounded-lg overflow-hidden flex flex-col h-full bg-white hover:shadow-lg transition-shadow">
                <div className="bg-gray-100 aspect-video flex items-center justify-center relative">
                  <div className="w-12 h-12 bg-white/80 rounded-full flex items-center justify-center group-hover:bg-blue-600 group-hover:text-white transition-colors">
                    <svg
                      xmlns="http://www.w3.org/2000/svg"
                      className="h-6 w-6 ml-1"
                      fill="none"
                      viewBox="0 0 24 24"
                      stroke="currentColor"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M14.752 11.168l-3.197-2.132A1 1 0 0010 9.87v4.263a1 1 0 001.555.832l3.197-2.132a1 1 0 000-1.664z"
                      />
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
                      />
                    </svg>
                  </div>
                </div>
                <div className="p-5 flex-1">
                  <h3 className="font-semibold text-lg mb-2 group-hover:text-blue-600 transition-colors line-clamp-2">
                    {tutorial.title}
                  </h3>
                  <p className="text-sm text-gray-500">
                    Video + Guide • 5 min read
                  </p>
                </div>
              </div>
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
