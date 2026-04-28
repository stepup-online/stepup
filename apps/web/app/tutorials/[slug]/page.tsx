import { Metadata } from "next";
import { notFound } from "next/navigation";
import { parseSlug } from "../../../lib/pseo-engine";

interface Props {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  if (!slug) return notFound();

  const { title } = parseSlug(slug);

  return {
    title: `${title} | StepUp Tutorials`,
    description: `Step-by-step tutorial on ${title.toLowerCase()}. Learn how to master this capability using StepUp Business OS.`,
    alternates: {
      canonical: `/tutorials/${slug}`
    }
  };
}

export default async function TutorialPage({ params }: Props) {
  const { slug } = await params;
  if (!slug) return notFound();

  const { title } = parseSlug(slug);

  return (
    <div className="min-h-screen bg-slate-50">
      <main className="max-w-4xl mx-auto py-16 px-4 sm:px-6 lg:px-8">
        <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
          <div className="bg-slate-900 px-8 py-12 text-center text-white">
            <span className="inline-block px-3 py-1 bg-blue-500/20 text-blue-300 rounded-full text-sm font-semibold tracking-wide mb-4">
              Step-by-Step Tutorial
            </span>
            <h1 className="text-3xl sm:text-4xl font-bold mb-4">{title}</h1>
            <p className="text-slate-300 max-w-2xl mx-auto text-lg">
              Follow along to master this critical capability and level up your organization's operational efficiency.
            </p>
          </div>

          <div className="p-8 sm:p-12">
            <div className="prose prose-lg prose-slate max-w-none">
              <h2>Overview</h2>
              <p>
                In this tutorial, we will walk you through {title.toLowerCase()}. Implementing this effectively is vital for scaling processes and eliminating manual bottlenecks.
              </p>

              <h2>Prerequisites</h2>
              <ul>
                <li>An active StepUp Business OS account.</li>
                <li>Administrator or Manager permissions.</li>
                <li>Basic familiarity with your industry's standard operating procedures.</li>
              </ul>

              <h2>Step 1: Initial Setup</h2>
              <p>
                Navigate to your workspace dashboard. Locate the specific module related to this task in the left-hand navigation menu. Ensure that your foundational data (such as user roles, departments, or inventory lists) is properly configured before proceeding.
              </p>

              <h2>Step 2: Configuration</h2>
              <p>
                Click on 'Settings' within the module. Here, you will map your existing workflows to the digital platform. Define your custom fields, set up required approval hierarchies, and establish automated notification triggers.
              </p>

              <h2>Step 3: Execution and Testing</h2>
              <p>
                Run a sandbox test. Input sample data to verify that the automated actions trigger correctly and that data flows seamlessly into your reporting dashboard. Check for any validation errors and adjust your settings accordingly.
              </p>

              <h2>Step 4: Rollout</h2>
              <p>
                Once verified, publish the workflow to your team. We recommend a phased rollout, starting with a small group of power users before expanding to the entire department.
              </p>

              <div className="mt-12 p-6 bg-blue-50 rounded-xl border border-blue-100 flex items-start gap-4">
                <div className="flex-shrink-0 w-12 h-12 bg-blue-600 rounded-full flex items-center justify-center text-white font-bold text-xl">
                  ✓
                </div>
                <div>
                  <h3 className="text-xl font-bold text-slate-900 mt-0 mb-2">Need help implementing this?</h3>
                  <p className="text-slate-600 mb-4">
                    Our dedicated onboarding team specializes in setting up complex workflows just like this. Let us help you accelerate your time-to-value.
                  </p>
                  <a href="/contact" className="inline-block text-blue-600 font-semibold hover:text-blue-800">
                    Contact Support →
                  </a>
                </div>
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
