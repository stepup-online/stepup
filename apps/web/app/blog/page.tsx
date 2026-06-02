import Link from "next/link";
import { Metadata } from "next";

export const metadata: Metadata = {
  title: "Blog",
  description:
    "Read the latest news, updates, and articles from StepUp Business OS.",
};

export default function BlogIndexPage() {
  return (
    <div className="container mx-auto px-4 py-12 max-w-5xl">
      <h1 className="text-4xl font-bold mb-8">StepUp Blog</h1>
      <p className="text-lg text-gray-600 mb-12">
        Insights, updates, and tutorials to help you run your business better.
      </p>

      <div className="grid gap-8 md:grid-cols-2 lg:grid-cols-3">
        {/* Placeholder for dynamic blogs later */}
        <Link href="/blog/gst-invoice-format-india" className="block group">
          <div className="border rounded-lg overflow-hidden shadow-sm hover:shadow-md transition">
            <div className="h-48 bg-gray-100 flex items-center justify-center">
              <span className="text-gray-400">Image</span>
            </div>
            <div className="p-6">
              <h2 className="text-xl font-semibold mb-2 group-hover:text-blue-600">
                GST Invoice Format in India
              </h2>
              <p className="text-gray-600 mb-4 text-sm line-clamp-3">
                Learn about the mandatory fields and formatting requirements for
                creating valid GST invoices in India.
              </p>
              <span className="text-blue-600 text-sm font-medium">
                Read more &rarr;
              </span>
            </div>
          </div>
        </Link>

        <Link href="/blog/how-to-create-gst-invoice" className="block group">
          <div className="border rounded-lg overflow-hidden shadow-sm hover:shadow-md transition">
            <div className="h-48 bg-gray-100 flex items-center justify-center">
              <span className="text-gray-400">Image</span>
            </div>
            <div className="p-6">
              <h2 className="text-xl font-semibold mb-2 group-hover:text-blue-600">
                How to Create a GST Invoice
              </h2>
              <p className="text-gray-600 mb-4 text-sm line-clamp-3">
                A step-by-step guide to generating GST-compliant invoices for
                your business using StepUp OS.
              </p>
              <span className="text-blue-600 text-sm font-medium">
                Read more &rarr;
              </span>
            </div>
          </div>
        </Link>
      </div>
    </div>
  );
}
