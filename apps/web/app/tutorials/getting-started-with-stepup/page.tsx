import type { Metadata } from "next";
import Link from "next/link";
import { SiteFrame } from "../../../components/site-frame";

export const metadata: Metadata = {
  title: "Getting Started with StepUp OS | Tutorials | StepUp",
  description:
    "Learn the basics of StepUp Business OS. This comprehensive tutorial covers setting up your workspace, adding team members, and configuring modules.",
  alternates: {
    canonical: "/tutorials/getting-started-with-stepup"
  }
};

const steps = [
  "Sign up for a new StepUp account and verify your email.",
  "Create your first workspace and enter your company details.",
  "Navigate to the Admin Console to manage roles and permissions.",
  "Invite your team members via email or shareable links.",
  "Enable modules like Invoicing, Projects, or HR from the App Store.",
  "Explore the main dashboard to access your customized layout."
];

export default function GettingStartedTutorial() {
  return (
    <SiteFrame>
      <div className="mx-auto max-w-4xl px-4 py-16 sm:px-6 lg:px-8">
        <nav className="mb-8 flex" aria-label="Breadcrumb">
          <ol className="flex items-center space-x-2 text-sm text-gray-500">
            <li>
              <Link href="/" className="hover:text-gray-900">
                Home
              </Link>
            </li>
            <li>
              <svg
                className="h-4 w-4 flex-shrink-0 text-gray-400"
                viewBox="0 0 20 20"
                fill="currentColor"
                aria-hidden="true"
              >
                <path
                  fillRule="evenodd"
                  d="M7.21 14.77a.75.75 0 01.02-1.06L11.168 10 7.23 6.29a.75.75 0 111.04-1.08l4.5 4.25a.75.75 0 010 1.08l-4.5 4.25a.75.75 0 01-1.06-.02z"
                  clipRule="evenodd"
                />
              </svg>
            </li>
            <li>
              <Link href="/tutorials" className="hover:text-gray-900">
                Tutorials
              </Link>
            </li>
            <li>
              <svg
                className="h-4 w-4 flex-shrink-0 text-gray-400"
                viewBox="0 0 20 20"
                fill="currentColor"
                aria-hidden="true"
              >
                <path
                  fillRule="evenodd"
                  d="M7.21 14.77a.75.75 0 01.02-1.06L11.168 10 7.23 6.29a.75.75 0 111.04-1.08l4.5 4.25a.75.75 0 010 1.08l-4.5 4.25a.75.75 0 01-1.06-.02z"
                  clipRule="evenodd"
                />
              </svg>
            </li>
            <li className="text-gray-900 font-medium" aria-current="page">
              Getting Started
            </li>
          </ol>
        </nav>

        <article className="prose prose-blue max-w-none lg:prose-lg">
          <h1 className="text-3xl font-extrabold tracking-tight text-gray-900 sm:text-4xl mb-4">
            Getting Started with StepUp OS
          </h1>
          <p className="text-xl text-gray-500 mb-8">
            Master the fundamentals of your new Business Operating System.
          </p>

          <div className="bg-blue-50 border-l-4 border-blue-500 p-4 mb-8 rounded-r-md">
            <div className="flex">
              <div className="flex-shrink-0">
                <svg className="h-5 w-5 text-blue-400" viewBox="0 0 20 20" fill="currentColor">
                  <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7-4a1 1 0 11-2 0 1 1 0 012 0zM9 9a1 1 0 000 2v3a1 1 0 001 1h1a1 1 0 100-2v-3a1 1 0 00-1-1H9z" clipRule="evenodd" />
                </svg>
              </div>
              <div className="ml-3">
                <p className="text-sm text-blue-700">
                  This tutorial assumes you have administrative access to a new workspace.
                </p>
              </div>
            </div>
          </div>

          <h2>Step-by-Step Setup</h2>
          <p>
            Follow these essential steps to configure your StepUp environment and get your team onboarded quickly.
          </p>

          <ol className="mt-8 space-y-6">
            {steps.map((step, index) => (
              <li key={index} className="flex">
                <span className="flex-shrink-0 flex items-center justify-center w-8 h-8 rounded-full bg-blue-100 text-blue-600 font-bold text-sm">
                  {index + 1}
                </span>
                <span className="ml-4 text-gray-700 mt-1">{step}</span>
              </li>
            ))}
          </ol>

          <h2 className="mt-12">Next Steps</h2>
          <p>
            Once your workspace is configured and your team is active, consider exploring advanced modules like the automation flow builder or custom analytics reports.
          </p>

          <div className="mt-8 border-t border-gray-200 pt-8 flex justify-between">
            <Link href="/tutorials" className="text-blue-600 hover:text-blue-500 font-medium flex items-center">
              <svg className="mr-2 h-5 w-5" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor">
                <path fillRule="evenodd" d="M9.707 16.707a1 1 0 01-1.414 0l-6-6a1 1 0 010-1.414l6-6a1 1 0 011.414 1.414L5.414 9H17a1 1 0 110 2H5.414l4.293 4.293a1 1 0 010 1.414z" clipRule="evenodd" />
              </svg>
              Back to Tutorials
            </Link>
          </div>
        </article>
      </div>
    </SiteFrame>
  );
}
