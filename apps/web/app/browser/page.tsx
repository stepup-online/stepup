import { SiteFrame } from "../../components/site-frame";

export default function BrowserPage() {
  return (
    <SiteFrame>
      <section className="container">
        <h1>StepUp Browser</h1>
        <p>A specialized organizational browsing context.</p>
        <article className="panel">
          <div className="eyebrow">Web</div>
          <div role="region" aria-label="Browser Policies">
            <h2>Browser Policies</h2>
            <ul>
              <li>Default Policy: Unrestricted</li>
            </ul>
          </div>
        </article>
      </section>
    </SiteFrame>
  );
}
