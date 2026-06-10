import type { Metadata } from "next";
import { SiteFrame } from "../../components/site-frame";
import Image from "next/image";
import { marketingImages } from "../../lib/asset-map";

export const metadata: Metadata = {
  title: "StepUp Partners",
  description: "Become a StepUp partner.",
  alternates: { canonical: "/partners" },
  openGraph: {
    title: "StepUp Partners",
    description: "Become a StepUp partner.",
    url: "https://stepup-online.net/partners",
    siteName: "StepUp",
    locale: "en_US",
    type: "website",
  }
};

const partnerTracks = [
  "Implementation partners",
  "Technology and integration partners",
  "Channel and reseller partners",
  "Industry and vertical specialists"
];

export default function PartnersPage() {
  return (
    <SiteFrame>
      <section className="page-hero compact-hero">
        <div className="page-copy">
          <div className="eyebrow">Partners</div>
          <h1>Build an ecosystem around the operating system.</h1>
          <p>
            StepUp will need partner lanes for implementation, distribution,
            integrations, and industry expertise. This page gives that story a
            clear home in the marketing site.
          </p>
        </div>
        <div className="page-visual panel">
          <Image src={marketingImages.partnersHero} alt="StepUp partners visual" width={1200} height={900} />
        </div>
      </section>

      <section className="section proof-grid">
        {partnerTracks.map((track) => (
          <article className="panel proof-card" key={track}>
            <span className="chip">Partner Track</span>
            <h3>{track}</h3>
            <p>Structured for future onboarding, enablement, and joint go-to-market flows.</p>
          </article>
        ))}
      </section>
    </SiteFrame>
  );
}
