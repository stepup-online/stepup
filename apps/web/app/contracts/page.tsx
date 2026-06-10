import { SiteFrame } from "../../components/site-frame";

export default function ContractsPage() {
  return (
    <SiteFrame>
      <section className="container">
        <h1>StepUp Contracts</h1>
        <p>This module provides foundational contract management.</p>
        <article className="panel">
          <div className="eyebrow">Legal</div>
          <div role="region" aria-label="Contract Details">
            <h2>Contract Details</h2>
            <ul>
              <li>Name: Sample Contract</li>
              <li>Status: Active</li>
            </ul>
          </div>
        </article>
      </section>
    </SiteFrame>
  );
}
