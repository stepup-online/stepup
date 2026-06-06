import type { Metadata } from "next";
import { SiteFrame } from "../../components/site-frame";

export const metadata: Metadata = {
  title: "StepUp Tutorials | Learn How to Use StepUp",
  description: "Step-by-step tutorials and guides to help you get the most out of StepUp.",
  alternates: {
    canonical: "/tutorials"
  }
};

export default function TutorialsIndexPage() {
  return (
    <SiteFrame>
      <article>
        <div>StepUp Tutorials</div>
        <h1>All Tutorials</h1>
        <section>
          <h2>Getting Started</h2>
          <ul>
            <li>Platform Overview</li>
            <li>Account Setup Guide</li>
          </ul>
        </section>
        <section>
          <h2>Advanced Workflows</h2>
          <ul>
            <li>Custom Integration Walkthroughs</li>
            <li>Invoice & Billing Automation</li>
          </ul>
        </section>
      </article>
    </SiteFrame>
  );
}