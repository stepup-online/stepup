import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "StepUp Tutorials | Comprehensive Business Guides",
  description:
    "Explore 100,000+ tutorials and guides for managing and scaling your business with StepUp.",
};

export default function TutorialsPage() {
  return (
    <div className="max-w-4xl mx-auto py-12 px-4 sm:px-6 lg:px-8">
      <h1 className="text-4xl font-bold tracking-tight text-gray-900 mb-8">
        StepUp Tutorials & Guides
      </h1>
      <p className="text-xl text-gray-600 mb-12">
        Welcome to the ultimate resource hub. Browse our growing library of
        guides covering every aspect of modern business operations.
      </p>

      <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
        {/* Scaffolding for categories/featured tutorials */}
        {[1, 2, 3, 4, 5, 6].map((i) => (
          <div
            key={i}
            className="border rounded-lg p-6 hover:shadow-lg transition-shadow"
          >
            <h3 className="text-lg font-semibold mb-2">Category {i}</h3>
            <p className="text-gray-500 mb-4 text-sm">
              Explore guides and tutorials relating to category {i}.
            </p>
            <Link
              href={`/tutorials/sample-tutorial-${i}`}
              className="text-indigo-600 hover:text-indigo-800 font-medium text-sm"
            >
              View tutorials &rarr;
            </Link>
          </div>
        ))}
      </div>
    </div>
  );
}
