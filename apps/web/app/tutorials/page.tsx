import Link from "next/link";
import { Metadata } from "next";

export const metadata: Metadata = {
  title: "Tutorials - StepUp",
  description: "Learn how to use StepUp with our comprehensive tutorials.",
};

export default function TutorialsIndex() {
  return (
    <main className="container mx-auto py-12 px-4">
      <h1 className="text-4xl font-bold mb-8">StepUp Tutorials</h1>
      <p className="text-lg text-gray-600 mb-8">Master the platform with these guides.</p>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        <article className="border p-6 rounded-lg shadow-sm">
          <h2 className="text-xl font-semibold mb-2">
            <Link href="/tutorials/getting-started" className="hover:underline">
              Getting Started with StepUp
            </Link>
          </h2>
          <p className="text-gray-600 mb-4">The ultimate guide to setting up your workspace.</p>
          <Link href="/tutorials/getting-started" className="text-blue-600 font-medium">Read more →</Link>
        </article>
      </div>
    </main>
  );
}