import type { Metadata } from "next";
import Link from "next/link";
import { SiteFrame } from "../../components/site-frame";

export const metadata: Metadata = {
  title: "Tutorials | StepUp",
  description: "Learn how to use StepUp with our comprehensive tutorials.",
  alternates: {
    canonical: "/tutorials",
  },
};

export default function TutorialsPage() {
  return (
    <SiteFrame>
      <div className="panel legal-page seo-article">
        <h1>StepUp Tutorials</h1>
        <p>
          Welcome to StepUp Tutorials. Master StepUp with step-by-step guides.
        </p>

        <h2>Getting Started</h2>
        <ul>
          <li>
            <Link href="/docs">View Documentation</Link>
          </li>
          <li>
            <Link href="/help">Help Center</Link>
          </li>
        </ul>
      </div>
    </SiteFrame>
  );
}
