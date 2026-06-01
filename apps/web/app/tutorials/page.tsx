import type { Metadata } from "next";
import Link from "next/link";
import { SiteFrame } from "../../components/site-frame";

export const metadata: Metadata = {
  title: "StepUp Tutorials | Learn how to use StepUp",
  description:
    "Explore 100,000+ tutorials on how to master StepUp and improve your workflow.",
  alternates: {
    canonical: "/tutorials",
  },
};

const DUMMY_TUTORIALS = [
  { slug: "getting-started", title: "Getting Started with StepUp" },
  { slug: "advanced-workflows", title: "Advanced Workflows" },
  { slug: "team-collaboration", title: "Team Collaboration Secrets" },
];

export default function TutorialsPage() {
  return (
    <SiteFrame>
      <div className="panel list-page">
        <div className="eyebrow">StepUp Tutorials</div>
        <h1>Master StepUp with our comprehensive tutorials</h1>
        <p>
          Browse our extensive library of tutorials designed to help you get the
          most out of StepUp.
        </p>

        <ul className="mt-8 space-y-4">
          {DUMMY_TUTORIALS.map((tutorial) => (
            <li key={tutorial.slug} className="border p-4 rounded-md">
              <Link
                href={`/tutorials/${tutorial.slug}`}
                className="text-xl font-semibold text-blue-600 hover:underline"
              >
                {tutorial.title}
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </SiteFrame>
  );
}
