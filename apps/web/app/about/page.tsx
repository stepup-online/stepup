import { Metadata } from "next";
import Image from "next/image";
import { SiteFrame } from "../../components/site-frame";
import { marketingImages } from "../../lib/asset-map";

export const metadata: Metadata = {
  title: "About Us",
  description: "Learn about the mission, vision, and principles behind StepUp Business OS. We are building the foundational operating layer for modern businesses.",
  keywords: ["About StepUp", "StepUp Mission", "Business OS Vision", "Company Principles"],
  openGraph: {
    title: "About StepUp | Business Operating System",
    description: "Discover the principles guiding StepUp Business OS—one shared platform spine for your business.",
    url: "https://stepup-online.net/about",
  }
};

const principles = [
  "One shared platform spine before feature sprawl",
  "India-first workflows without compromising global product quality",
  "AI that is context-aware, not ornamental",
  "A visual system that feels premium, not template-driven"
];

export default function AboutPage() {
  return (
    <SiteFrame>
      <section className="page-hero">
        <div className="page-copy">
          <div className="eyebrow">About StepUp</div>
          <h1>StepUp is being built as India&apos;s business operating system.</h1>
          <p>
            The ambition is straightforward: unify communication, finance,
            operations, support, automation, office productivity, vertical
            systems, and builder tooling inside one product language.
          </p>
        </div>
        <div className="page-visual panel">
          <Image
            src={marketingImages.aboutHero}
            alt="Founder reviewing StepUp"
            width={900}
            height={1100}
          />
        </div>
      </section>

      <section className="section split-grid">
        <article className="panel content-card">
          <div className="eyebrow">Mission</div>
          <h2>Make business software feel like one coherent environment.</h2>
          <p>
            Most companies buy disconnected systems and force their teams to
            become the integration layer. StepUp aims to invert that: one
            operating surface, one AI context, and one expansion path.
          </p>
        </article>
        <article className="panel content-card">
          <div className="eyebrow">Principles</div>
          <h2>How the product should behave as it grows.</h2>
          <ul className="feature-list">
            {principles.map((principle) => (
              <li key={principle}>{principle}</li>
            ))}
          </ul>
        </article>
      </section>

      <section className="section panel statement-band">
        <div className="section-copy">
          <div className="eyebrow">Current State</div>
          <h2>Foundation first, then app depth.</h2>
          <p>
            The codebase now has a real monorepo shell, product registry,
            hardened runtime defaults, a professional marketing surface, and an
            image-generation pipeline. From here, the work shifts into auth,
            data models, and module-by-module execution.
          </p>
        </div>
      </section>
    </SiteFrame>
  );
}
