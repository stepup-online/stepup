import type { Metadata } from "next";
import { SiteFrame } from "../../../components/site-frame";

export const metadata: Metadata = {
  title: "StepUp Business Tutorials",
  description: "Master business concepts with this step-by-step tutorial from StepUp.",
};

export default function TutorialPage() {
  return (
    <SiteFrame>
      <article className="panel legal-page seo-article">
        <div className="eyebrow">StepUp Tutorial</div>
        <h1 className="capitalize">How to Master Business Operations</h1>
        <p>Follow this comprehensive tutorial to become an expert.</p>
        <section className="space-y-6 mt-8">
          <div>
            <h2>Step 1: Introduction</h2>
            <p>Understand the basics and why it matters for your business.</p>
          </div>
          <div>
            <h2>Step 2: Implementation</h2>
            <p>Learn how to implement step-by-step with real-world examples.</p>
          </div>
        </section>
      </article>
    </SiteFrame>
  );
}
