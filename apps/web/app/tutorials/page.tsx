import type { Metadata } from "next";
import Link from "next/link";
import { SiteFrame } from "../../components/site-frame";

export const metadata: Metadata = {
  title: "StepUp Tutorials | Learn How to Grow Your Business",
  description:
    "Master StepUp with our comprehensive library of tutorials. Step-by-step guides for everything from basic setup to advanced automation.",
  alternates: {
    canonical: "/tutorials"
  }
};

export default function TutorialsIndexPage() {
  return (
    <SiteFrame>
      <div className="panel max-w-4xl mx-auto p-8">
        <h1 className="text-4xl font-bold mb-4">StepUp Tutorials</h1>
        <p className="text-lg text-gray-600 mb-8">
          Step-by-step guides to help you get the most out of the StepUp platform. Whether you are a beginner or a
          seasoned pro, our tutorials will help you level up your business.
        </p>

        <div className="grid md:grid-cols-2 gap-6">
          <div className="border rounded-lg p-6 hover:shadow-md transition-shadow">
            <h2 className="text-2xl font-semibold mb-2">
              <Link href="/tutorials/getting-started-with-stepup">Getting Started with StepUp</Link>
            </h2>
            <p className="text-gray-600 text-sm">
              The foundational tutorial for setting up your workspace, adding team members, and configuring your first project.
            </p>
          </div>

          <div className="border rounded-lg p-6 hover:shadow-md transition-shadow">
            <h2 className="text-2xl font-semibold mb-2">
              <Link href="/tutorials/automating-invoices">Automating Invoices</Link>
            </h2>
            <p className="text-gray-600 text-sm">
              Learn how to set up recurring invoices, automated reminders, and payment gateways.
            </p>
          </div>

          <div className="border rounded-lg p-6 hover:shadow-md transition-shadow">
            <h2 className="text-2xl font-semibold mb-2">
              <Link href="/tutorials/mastering-seo-for-ecommerce">Mastering SEO for E-commerce</Link>
            </h2>
            <p className="text-gray-600 text-sm">
              A comprehensive guide to optimizing your product pages, managing meta tags, and increasing organic traffic.
            </p>
          </div>

          <div className="border rounded-lg p-6 hover:shadow-md transition-shadow">
            <h2 className="text-2xl font-semibold mb-2">
              <Link href="/tutorials/advanced-analytics">Advanced Analytics Dashboard</Link>
            </h2>
            <p className="text-gray-600 text-sm">
              Dive deep into your business metrics. Learn how to create custom reports and track key performance indicators.
            </p>
          </div>
        </div>
      </div>
    </SiteFrame>
  );
}
