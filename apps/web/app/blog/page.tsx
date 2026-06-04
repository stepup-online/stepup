import type { Metadata } from "next";
import Link from "next/link";
import { SiteFrame } from "../../components/site-frame";

export const metadata: Metadata = {
  title: "StepUp Blog | Resources and Tutorials for Business Growth",
  description:
    "Explore our collection of 100,000+ blogs, tutorials, and guides to help you master StepUp and grow your business.",
  alternates: {
    canonical: "/blog"
  }
};

export default function BlogIndexPage() {
  return (
    <SiteFrame>
      <div className="panel max-w-4xl mx-auto p-8">
        <h1 className="text-4xl font-bold mb-4">StepUp Blog & Resources</h1>
        <p className="text-lg text-gray-600 mb-8">
          Welcome to the ultimate resource hub. We are building a massive library of tutorials, guides, and business
          insights to help you succeed.
        </p>

        <div className="grid gap-6">
          <div className="border rounded-lg p-6 hover:shadow-md transition-shadow">
            <h2 className="text-2xl font-semibold mb-2">
              <Link href="/blog/gst-invoice-format-india">GST Invoice Format in India (2026 Guide)</Link>
            </h2>
            <p className="text-gray-600">
              Learn the GST invoice format used in India, the mandatory fields to include, and how to create a
              compliant invoice quickly.
            </p>
          </div>

          <div className="border rounded-lg p-6 hover:shadow-md transition-shadow">
            <h2 className="text-2xl font-semibold mb-2">
              <Link href="/blog/how-to-create-gst-invoice">How to Create a GST Invoice</Link>
            </h2>
            <p className="text-gray-600">
              A step-by-step guide to generating compliant GST invoices for your business.
            </p>
          </div>

          <div className="border rounded-lg p-6 hover:shadow-md transition-shadow">
            <h2 className="text-2xl font-semibold mb-2">
              <Link href="/blog/seo-best-practices">SEO Best Practices for Business</Link>
            </h2>
            <p className="text-gray-600">
              Discover how to optimize your online presence and rank higher on search engines.
            </p>
          </div>
        </div>
      </div>
    </SiteFrame>
  );
}
