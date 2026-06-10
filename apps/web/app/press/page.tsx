import type { Metadata } from "next";
import { SiteFrame } from "../../components/site-frame";
import Image from "next/image";
import { marketingImages } from "../../lib/asset-map";

export const metadata: Metadata = {
  title: "StepUp Press",
  description: "Press releases and media resources for StepUp.",
  alternates: { canonical: "/press" },
  openGraph: {
    title: "StepUp Press",
    description: "Press releases and media resources for StepUp.",
    url: "https://stepup-online.net/press",
    siteName: "StepUp",
    locale: "en_US",
    type: "website",
  }
};

const pressAssets = [
  "Company boilerplate",
  "Brand assets and logos",
  "Product screenshots and renders",
  "Founder and company profile",
  "Launch announcements and updates"
];

export default function PressPage() {
  return (
    <SiteFrame>
      <section className="page-hero compact-hero">
        <div className="page-copy">
          <div className="eyebrow">Press</div>
          <h1>A proper press surface for launches, stories, and media requests.</h1>
          <p>
            This page gives StepUp a media-ready shell so future announcements,
            assets, and company narrative have a dedicated home.
          </p>
        </div>
        <div className="page-visual panel">
          <Image src={marketingImages.pressHero} alt="StepUp press visual" width={1200} height={900} />
        </div>
      </section>

      <section className="section split-grid">
        <article className="panel content-card">
          <div className="eyebrow">Media kit</div>
          <h2>Everything press needs in one place.</h2>
          <ul className="feature-list">
            {pressAssets.map((asset) => (
              <li key={asset}>{asset}</li>
            ))}
          </ul>
        </article>

        <article className="panel content-card">
          <div className="eyebrow">Narrative</div>
          <h2>Tell the company story clearly.</h2>
          <p>
            StepUp should present itself as a serious business platform with a
            coherent product vision, not as a grab bag of feature claims.
          </p>
        </article>
      </section>
    </SiteFrame>
  );
}
