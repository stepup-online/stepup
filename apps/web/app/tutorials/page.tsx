import { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Tutorials",
  description: "Comprehensive tutorials and guides to master StepUp OS.",
};

export default function TutorialsIndexPage() {
  return (
    <div className="container mx-auto px-4 py-16">
      <h1 className="text-4xl font-bold mb-8">StepUp Tutorials</h1>
      <p className="text-xl text-gray-600 mb-12">
        Master StepUp Business OS with our step-by-step guides and comprehensive
        tutorials.
      </p>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
        {/* Scaffolding for tutorial list */}
        <div className="border border-indigo-100 bg-indigo-50/30 rounded-lg p-6 shadow-sm hover:shadow-md transition-shadow">
          <div className="text-indigo-600 font-medium mb-2 text-sm uppercase tracking-wide">
            Getting Started
          </div>
          <Link href="/tutorials/setting-up-workspace">
            <h2 className="text-2xl font-semibold mb-2 hover:text-indigo-700">
              Setting up your Workspace
            </h2>
          </Link>
          <p className="text-gray-600 mb-4">
            Learn how to configure your initial StepUp workspace for maximum
            productivity.
          </p>
          <Link
            href="/tutorials/setting-up-workspace"
            className="text-indigo-600 font-medium flex items-center"
          >
            Start Tutorial
            <svg
              className="w-4 h-4 ml-1"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
              xmlns="http://www.w3.org/2000/svg"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M9 5l7 7-7 7"
              />
            </svg>
          </Link>
        </div>

        <div className="border border-indigo-100 bg-indigo-50/30 rounded-lg p-6 shadow-sm hover:shadow-md transition-shadow">
          <div className="text-indigo-600 font-medium mb-2 text-sm uppercase tracking-wide">
            Advanced
          </div>
          <Link href="/tutorials/automated-invoicing">
            <h2 className="text-2xl font-semibold mb-2 hover:text-indigo-700">
              Automated Invoicing
            </h2>
          </Link>
          <p className="text-gray-600 mb-4">
            Set up recurring invoices and automated payment reminders for your
            clients.
          </p>
          <Link
            href="/tutorials/automated-invoicing"
            className="text-indigo-600 font-medium flex items-center"
          >
            Start Tutorial
            <svg
              className="w-4 h-4 ml-1"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
              xmlns="http://www.w3.org/2000/svg"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M9 5l7 7-7 7"
              />
            </svg>
          </Link>
        </div>
      </div>

      {/* Intentionally structured to support dynamic fetching of massive scale tutorials when backend is implemented */}
    </div>
  );
}
