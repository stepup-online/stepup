import { SiteFrame } from "../../../components/site-frame";

export default function McpServerPage() {
  return (
    <SiteFrame>
      <section className="panel auth-card workspace-wide">
        <div className="eyebrow">StepUp MCP Server</div>
        <h2>Welcome to StepUp MCP Server</h2>
        <p className="muted">
          This is the structural scaffolding for the StepUp MCP Server module.
          Future implementation will provide full functionality as outlined in the roadmap.
        </p>
      </section>
    </SiteFrame>
  );
}
