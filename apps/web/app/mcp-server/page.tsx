import { SiteFrame } from "../../components/site-frame";

export default function McpServerPage() {
  return (
    <SiteFrame>
      <section className="container">
        <h1>StepUp MCP Server</h1>
        <p>Developer platform capabilities.</p>
        <article className="panel">
          <div className="eyebrow">Developer platform</div>
          <div role="region" aria-label="Server Status Overview">
            <h2>Server Status</h2>
            <ul>
              <li>Port: 8080</li>
              <li>Status: Running</li>
            </ul>
          </div>
        </article>
      </section>
    </SiteFrame>
  );
}
