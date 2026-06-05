import Link from "next/link";
import { Metadata } from "next";

export const metadata: Metadata = {
  title: "Blog - StepUp",
  description: "Read the latest news, updates, and articles from StepUp.",
};

export default function BlogIndex() {
  return (
    <main className="container mx-auto py-12 px-4">
      <h1 className="text-4xl font-bold mb-8">StepUp Blog</h1>
      <p className="text-lg text-gray-600 mb-8">Latest news and insights.</p>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        <article className="border p-6 rounded-lg shadow-sm">
          <h2 className="text-xl font-semibold mb-2">
            <Link href="/blog/gst-invoice-format-india" className="hover:underline">
              GST Invoice Format in India
            </Link>
          </h2>
          <p className="text-gray-600 mb-4">Learn about the standard format for GST invoices in India.</p>
          <Link href="/blog/gst-invoice-format-india" className="text-blue-600 font-medium">Read more →</Link>
        </article>

        <article className="border p-6 rounded-lg shadow-sm">
          <h2 className="text-xl font-semibold mb-2">
            <Link href="/blog/how-to-create-gst-invoice" className="hover:underline">
              How to Create a GST Invoice
            </Link>
          </h2>
          <p className="text-gray-600 mb-4">A step-by-step guide to generating GST-compliant invoices.</p>
          <Link href="/blog/how-to-create-gst-invoice" className="text-blue-600 font-medium">Read more →</Link>
        </article>
      </div>
    </main>
  );
}