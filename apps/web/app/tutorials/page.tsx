import { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "StepUp Tutorials - Learn the Platform",
  description: "Step-by-step guides and tutorials to help you get the most out of StepUp.",
  openGraph: {
    title: "StepUp Tutorials",
    description: "Step-by-step guides and tutorials to help you get the most out of StepUp."
  }
};

export default function TutorialsIndex() {
  return (
    <main className="max-w-4xl mx-auto py-12 px-4 sm:px-6 lg:px-8">
      <h1 className="text-4xl font-bold tracking-tight text-gray-900 mb-8">Tutorials</h1>
      <p className="text-lg text-gray-600 mb-12">Master StepUp with our comprehensive, step-by-step guides.</p>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="border border-gray-200 rounded-lg p-6 shadow-sm hover:shadow-md transition-shadow">
          <h2 className="text-xl font-semibold mb-2">
            <Link href="/tutorials/getting-started" className="hover:text-blue-600">
              Getting Started with StepUp
            </Link>
          </h2>
          <p className="text-gray-600 text-sm">A quick overview of the main features and how to set up your account.</p>
        </div>
      </div>
    </main>
  );
}
