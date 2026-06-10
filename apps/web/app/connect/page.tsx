import { SiteFrame } from "../../components/site-frame";

export default function ConnectPage() {
  return (
    <SiteFrame>
      <section className="container">
        <h1>StepUp Connect</h1>
        <p>Integration hub and communication platform.</p>
        <article className="panel">
          <div className="eyebrow">Integrations</div>
          <div role="region" aria-label="Active Connections">
            <h2>Connections</h2>
            <ul>
              <li>Slack: Disconnected</li>
              <li>Salesforce: Disconnected</li>
            </ul>
          </div>
        </article>
      </section>
    </SiteFrame>
  );
}
