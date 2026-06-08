import type { Metadata } from "next";
import Link from "next/link";
import { SiteFrame } from "../../components/site-frame";

export const metadata: Metadata = {
  title: "Tutorials | StepUp",
  description: "Learn how to use StepUp with our comprehensive tutorials.",
  alternates: {
    canonical: "/tutorials"
  }
};

export default function TutorialsIndexPage() {
  return (
    <SiteFrame>
      <article>
        <div>StepUp Tutorials</div>
        <h1>StepUp Tutorials</h1>
        <p>Master the StepUp platform with our step-by-step tutorials and technical guides.</p>
        <div>
           <p>Select a category or search for specific features below to begin your learning journey.</p>
        </div>
      </article>
    </SiteFrame>
  );
}
