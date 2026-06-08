import { SiteFrame } from "../../components/site-frame";

export default function PlatformPage() {
  return (
    <SiteFrame>
      <section className="page-hero">
        <div className="page-copy">
          <div className="eyebrow">Platform Overview</div>
          <h1>StepUp Ecosystem</h1>
          <p>
            The StepUp platform is designed to seamlessly integrate across all devices. We provide a single coherent environment across the Web, Android, and Apple ecosystems.
          </p>
        </div>
        <div className="page-visual panel" style={{ display: "flex", alignItems: "center", justifyContent: "center", minHeight: "300px", background: "var(--color-surface-dim)", borderRadius: "var(--radius-lg)" }}>
          {/* Visual placeholder indicating platform unification */}
          <div style={{ textAlign: "center", padding: "2rem" }}>
            <h2 style={{ margin: 0, fontSize: "1.5rem", color: "var(--color-text)" }}>One Operating Surface</h2>
            <p style={{ color: "var(--color-text-dim)" }}>Web, Android, and Apple united.</p>
          </div>
        </div>
      </section>

      <section className="section split-grid">
        <article className="panel content-card">
          <div className="eyebrow">Android</div>
          <h2>Native Experience</h2>
          <p>
            Our Android application ensures that the power of StepUp is always within reach. Designed with Kotlin and native components, it provides unparalleled performance and deep system integration on mobile devices.
          </p>
        </article>
        <article className="panel content-card">
          <div className="eyebrow">Apple</div>
          <h2>iOS & macOS Supported</h2>
          <p>
            Built with Swift and SwiftUI, the StepUp Apple app extends across iOS and macOS platforms. This allows our users to maintain productivity and sync seamlessly within the entire Apple ecosystem.
          </p>
        </article>
        <article className="panel content-card">
          <div className="eyebrow">Web</div>
          <h2>Universal Accessibility</h2>
          <p>
            The foundation of our platform. Our React and Next.js-powered web client delivers the complete business operating system experience right to your browser with exceptional speed and reliability.
          </p>
        </article>
      </section>
    </SiteFrame>
  );
}
