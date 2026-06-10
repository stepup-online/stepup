import { SiteFrame } from "../../components/site-frame";

export default function PocketPage() {
  return (
    <SiteFrame>
      <section className="container">
        <h1>StepUp Pocket</h1>
        <p>Your unique differentiator module is taking shape.</p>
        <article className="panel">
          <div className="eyebrow">Finance</div>
          <div role="region" aria-label="Wallet Overview">
            <h2>Wallet</h2>
            <ul>
              <li>Balance: $0.00</li>
              <li>Cards: 0 Linked</li>
            </ul>
          </div>
        </article>
      </section>
    </SiteFrame>
  );
}
