import type { Metadata } from "next";
import Link from "next/link";
import { SiteFrame } from "../../../components/site-frame";

export const metadata: Metadata = {
  title: "Human Resources Guide | StepUp Tutorials",
  description: "Learn Human Resources Guide with our comprehensive guide.",
  alternates: {
    canonical: "/tutorials/human-resources-guide",
  },
};

export default function TutorialPage() {
  return (
    <SiteFrame>
      <article className="panel legal-page seo-article">
        <div className="eyebrow">StepUp Tutorial</div>
        <h1>Human Resources Guide</h1>
        <p>
          Welcome to our comprehensive guide on Human Resources Guide. In this
          tutorial, we will cover the essential steps and best practices to help
          you succeed.
        </p>

        <h2>Introduction</h2>
        <p>
          Understanding human resources guide is crucial for modern business
          operations. It helps streamline processes and improve overall
          efficiency.
        </p>

        <h2>Key Concepts</h2>
        <ul>
          <li>Planning and strategy</li>
          <li>Implementation steps</li>
          <li>Common pitfalls to avoid</li>
          <li>Measuring success</li>
        </ul>

        <h2>Conclusion</h2>
        <p>
          By following these guidelines, you'll be well-equipped to handle human
          resources guide effectively. For more resources, explore our other
          tutorials.
        </p>

        <p>
          <Link className="button button-secondary" href="/tutorials">
            Back to Tutorials
          </Link>
        </p>
      </article>
    </SiteFrame>
  );
}
