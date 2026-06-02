import { SiteFrame } from "../../../components/site-frame";

export default function PortalPage() {
  return (
    <SiteFrame>
      <section className="panel auth-card workspace-wide">
        <div className="eyebrow">Portal Engine</div>
        <h2>Welcome to Portal Engine</h2>
        <p className="muted">
          This is the structural scaffolding for the Portal Engine module.
          Future implementation will provide full functionality as outlined in the roadmap.
        </p>
      </section>
    </SiteFrame>
  );
}
