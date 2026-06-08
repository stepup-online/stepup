import { SiteFrame } from "@/components/site-frame";

export default function TutorialsIndex() {
  return (
    <SiteFrame>
      <section>
        <h1>StepUp Tutorials</h1>
        <p>Comprehensive step-by-step tutorials to master StepUp Business OS.</p>
        <div>
          {/* Structured layout for tutorials list */}
          <article>
            <h2>Tutorial Topics</h2>
            <ul>
              <li>Getting Started</li>
              <li>Advanced Configuration</li>
              <li>Integrations Setup</li>
              <li>Billing Workflows</li>
            </ul>
          </article>
        </div>
      </section>
    </SiteFrame>
  );
}