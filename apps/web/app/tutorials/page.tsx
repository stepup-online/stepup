import type { Metadata } from "next";
import Link from "next/link";
import { SiteFrame } from "../../components/site-frame";

export const metadata: Metadata = {
  title: "StepUp Tutorials & Guides | Learn StepUp OS",
  description:
    "Explore our comprehensive library of tutorials and guides to master StepUp Business OS, from basic setup to advanced automations.",
  alternates: {
    canonical: "/tutorials"
  }
};

const tutorials = [
  {
    title: "Getting Started with StepUp OS",
    slug: "getting-started-with-stepup",
    description: "Learn the basics of setting up your workspace and inviting your team.",
    category: "Basics"
  },
  {
    title: "Automating Invoice Reminders",
    slug: "automating-invoice-reminders",
    description: "Set up flow rules to automatically chase unpaid invoices.",
    category: "Finance"
  },
  {
    title: "Managing Leave Policies",
    slug: "managing-leave-policies",
    description: "Configure custom leave types and approval workflows in HR.",
    category: "HR"
  }
];

export default function TutorialsPage() {
  return (
    <SiteFrame>
      <div className="bg-white py-16 sm:py-24">
        <div className="mx-auto max-w-7xl px-6 lg:px-8">
          <div className="mx-auto max-w-2xl text-center">
            <h1 className="text-3xl font-bold tracking-tight text-gray-900 sm:text-4xl">
              Tutorials & Guides
            </h1>
            <p className="mt-2 text-lg leading-8 text-gray-600">
              Learn how to get the most out of StepUp Business OS with our step-by-step guides.
            </p>
          </div>
          <div className="mx-auto mt-16 grid max-w-2xl grid-cols-1 gap-x-8 gap-y-20 lg:mx-0 lg:max-w-none lg:grid-cols-3">
            {tutorials.map((tutorial) => (
              <article key={tutorial.slug} className="flex flex-col items-start justify-between">
                <div className="flex items-center gap-x-4 text-xs">
                  <span className="relative z-10 rounded-full bg-blue-50 px-3 py-1.5 font-medium text-blue-600">
                    {tutorial.category}
                  </span>
                </div>
                <div className="group relative">
                  <h3 className="mt-3 text-lg font-semibold leading-6 text-gray-900 group-hover:text-gray-600">
                    <Link href={`/tutorials/${tutorial.slug}`}>
                      <span className="absolute inset-0" />
                      {tutorial.title}
                    </Link>
                  </h3>
                  <p className="mt-5 line-clamp-3 text-sm leading-6 text-gray-600">
                    {tutorial.description}
                  </p>
                </div>
              </article>
            ))}
          </div>
        </div>
      </div>
    </SiteFrame>
  );
}
