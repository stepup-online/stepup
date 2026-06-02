import Link from "next/link";
import { Metadata } from "next";

export const metadata: Metadata = {
  title: "Tutorials",
  description:
    "Learn how to master StepUp Business OS with our comprehensive tutorials.",
};

export default function TutorialsIndexPage() {
  return (
    <div className="container mx-auto px-4 py-12 max-w-5xl">
      <h1 className="text-4xl font-bold mb-8">StepUp Tutorials</h1>
      <p className="text-lg text-gray-600 mb-12">
        Master every module in StepUp Business OS with step-by-step guides.
      </p>

      <div className="grid gap-8 md:grid-cols-2 lg:grid-cols-3">
        {/* Placeholder for dynamic tutorials later */}
        <Link
          href="/tutorials/getting-started-with-stepup"
          className="block group"
        >
          <div className="border rounded-lg overflow-hidden shadow-sm hover:shadow-md transition">
            <div className="h-40 bg-blue-50 flex items-center justify-center border-b">
              <span className="text-blue-400 font-semibold">
                Getting Started
              </span>
            </div>
            <div className="p-6">
              <h2 className="text-xl font-semibold mb-2 group-hover:text-blue-600">
                Getting Started with StepUp
              </h2>
              <p className="text-gray-600 mb-4 text-sm line-clamp-3">
                Learn the basics of navigating your workspace and setting up
                your first company profile.
              </p>
              <span className="text-blue-600 text-sm font-medium">
                Start tutorial &rarr;
              </span>
            </div>
          </div>
        </Link>

        <Link href="/tutorials/setting-up-payroll" className="block group">
          <div className="border rounded-lg overflow-hidden shadow-sm hover:shadow-md transition">
            <div className="h-40 bg-green-50 flex items-center justify-center border-b">
              <span className="text-green-400 font-semibold">Payroll</span>
            </div>
            <div className="p-6">
              <h2 className="text-xl font-semibold mb-2 group-hover:text-blue-600">
                Setting up Payroll
              </h2>
              <p className="text-gray-600 mb-4 text-sm line-clamp-3">
                Configure tax brackets, employee deductions, and automate your
                monthly pay runs.
              </p>
              <span className="text-blue-600 text-sm font-medium">
                Start tutorial &rarr;
              </span>
            </div>
          </div>
        </Link>

        <Link href="/tutorials/advanced-invoicing" className="block group">
          <div className="border rounded-lg overflow-hidden shadow-sm hover:shadow-md transition">
            <div className="h-40 bg-purple-50 flex items-center justify-center border-b">
              <span className="text-purple-400 font-semibold">Invoicing</span>
            </div>
            <div className="p-6">
              <h2 className="text-xl font-semibold mb-2 group-hover:text-blue-600">
                Advanced Invoicing
              </h2>
              <p className="text-gray-600 mb-4 text-sm line-clamp-3">
                Learn how to set up recurring invoices, payment gateways, and
                automated reminders.
              </p>
              <span className="text-blue-600 text-sm font-medium">
                Start tutorial &rarr;
              </span>
            </div>
          </div>
        </Link>
      </div>
    </div>
  );
}
