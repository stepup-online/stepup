import { SiteFrame } from "../../../components/site-frame";

export default function BrowserPage() {
  return (
    <SiteFrame>
      <section className="panel auth-card workspace-wide">
        <div className="eyebrow">StepUp Browser</div>
        <h2>Welcome to StepUp Browser</h2>
        <p className="muted">
          This is the structural scaffolding for the StepUp Browser module.
          Future implementation will provide full functionality as outlined in the roadmap.
        </p>
      </section>
    </SiteFrame>
  );
}
