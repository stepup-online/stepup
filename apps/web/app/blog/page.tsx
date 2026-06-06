import { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "StepUp Blog - Insights & Updates",
  description: "Read the latest news, updates, and deep dives from the StepUp team.",
  openGraph: {
    title: "StepUp Blog",
    description: "Read the latest news, updates, and deep dives from the StepUp team."
  }
};

export default function BlogIndex() {
  return (
    <main className="max-w-4xl mx-auto py-12 px-4 sm:px-6 lg:px-8">
      <h1 className="text-4xl font-bold tracking-tight text-gray-900 mb-8">StepUp Blog</h1>
      <p className="text-lg text-gray-600 mb-12">Discover articles, product updates, and business insights.</p>
      <div className="grid gap-8">
        <article className="border border-gray-200 rounded-lg p-6 shadow-sm">
          <h2 className="text-2xl font-semibold mb-2">
            <Link href="/blog/gst-invoice-format-india" className="hover:text-blue-600 transition-colors">
              GST Invoice Format India
            </Link>
          </h2>
          <p className="text-gray-600 mb-4">Learn about GST Invoice Format in India.</p>
          <div className="text-sm text-gray-500">Published recently</div>
        </article>
      </div>
    </main>
  );
}
