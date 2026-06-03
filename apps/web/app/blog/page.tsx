import { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Blog",
  description: "Read our latest blog posts and updates.",
};

export default function BlogIndexPage() {
  return (
    <div className="container mx-auto px-4 py-16">
      <h1 className="text-4xl font-bold mb-8">StepUp Blog</h1>
      <p className="text-xl text-gray-600 mb-12">
        Insights, updates, and thoughts from the StepUp team.
      </p>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
        {/* Scaffolding for blog posts list */}
        <div className="border rounded-lg p-6 shadow-sm hover:shadow-md transition-shadow">
          <Link href="/blog/gst-invoice-format-india">
            <h2 className="text-2xl font-semibold mb-2 hover:text-blue-600">
              GST Invoice Format in India
            </h2>
          </Link>
          <p className="text-gray-500 mb-4">
            Learn about the mandatory fields and format for GST invoices in
            India.
          </p>
          <Link
            href="/blog/gst-invoice-format-india"
            className="text-blue-600 font-medium"
          >
            Read more →
          </Link>
        </div>

        <div className="border rounded-lg p-6 shadow-sm hover:shadow-md transition-shadow">
          <Link href="/blog/how-to-create-gst-invoice">
            <h2 className="text-2xl font-semibold mb-2 hover:text-blue-600">
              How to Create a GST Invoice
            </h2>
          </Link>
          <p className="text-gray-500 mb-4">
            A step-by-step guide to generating compliant GST invoices.
          </p>
          <Link
            href="/blog/how-to-create-gst-invoice"
            className="text-blue-600 font-medium"
          >
            Read more →
          </Link>
        </div>
      </div>

      {/* Intentionally structured to support dynamic fetching of 100000+ blogs when backend is implemented */}
    </div>
  );
}
