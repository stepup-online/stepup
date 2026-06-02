import { SiteFrame } from "../../../components/site-frame";

export default function CmsPage() {
  return (
    <SiteFrame>
      <section className="panel auth-card workspace-wide">
        <div className="eyebrow">CMS Engine</div>
        <h2>Welcome to CMS Engine</h2>
        <p className="muted">
          This is the structural scaffolding for the CMS Engine module.
          Future implementation will provide full functionality as outlined in the roadmap.
        </p>
      </section>
    </SiteFrame>
  );
}
