import { SiteFrame } from "../../../components/site-frame";

export default function BackofficePage() {
  return (
    <SiteFrame>
      <section className="panel auth-card workspace-wide">
        <div className="eyebrow">Backoffice Engine</div>
        <h2>Welcome to Backoffice Engine</h2>
        <p className="muted">
          This is the structural scaffolding for the Backoffice Engine module.
          Future implementation will provide full functionality as outlined in the roadmap.
        </p>
      </section>
    </SiteFrame>
  );
}
