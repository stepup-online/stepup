import { SiteFrame } from "../../components/site-frame";

export default function LensPage() {
  return (
    <SiteFrame>
      <section className="container">
        <h1>StepUp Lens</h1>
        <p>Advanced computer vision and analysis.</p>
        <article className="panel">
          <div className="eyebrow">Vision AI</div>
          <div role="region" aria-label="Lens Captured Feed">
            <h2>Lens Feed</h2>
            <ul>
              <li>No recent captures</li>
            </ul>
          </div>
        </article>
      </section>
    </SiteFrame>
  );
}
