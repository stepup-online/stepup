import type { Metadata } from "next";
import { SiteFrame } from "../../components/site-frame";
import Image from "next/image";
import { marketingImages } from "../../lib/asset-map";

export const metadata: Metadata = {
  title: "Careers at StepUp",
  description: "Join the StepUp team.",
  alternates: { canonical: "/careers" },
  openGraph: {
    title: "Careers at StepUp",
    description: "Join the StepUp team.",
    url: "https://stepup-online.net/careers",
    siteName: "StepUp",
    locale: "en_US",
    type: "website",
  }
};

const careerThemes = [
  "Product-minded engineering",
  "AI-native systems thinking",
  "India-first operational empathy",
  "Design that feels intentional at scale"
];

export default function CareersPage() {
  return (
    <SiteFrame>
      <section className="page-hero compact-hero">
        <div className="page-copy">
          <div className="eyebrow">Careers</div>
          <h1>Build the operating system ambitious businesses deserve.</h1>
          <p>
            This page frames the company talent story before StepUp Recruit and
            the real careers pipeline are wired in.
          </p>
        </div>
        <div className="page-visual panel">
          <Image src={marketingImages.careersHero} alt="StepUp careers visual" width={1200} height={900} />
        </div>
      </section>

      <section className="section split-grid">
        <article className="panel content-card">
          <div className="eyebrow">Who belongs here</div>
          <h2>People who want to build systems, not just features.</h2>
          <ul className="feature-list">
            {careerThemes.map((theme) => (
              <li key={theme}>{theme}</li>
            ))}
          </ul>
        </article>

        <article className="panel content-card">
          <div className="eyebrow">Hiring posture</div>
          <h2>Early team, high ownership, product depth.</h2>
          <p>
            The careers surface is designed to later connect directly into StepUp
            Recruit, with role pages, applications, and interview scheduling
            handled inside the same ecosystem.
          </p>
        </article>
      </section>
    </SiteFrame>
  );
}
