import type { Metadata } from "next";
import { SiteFrame } from "../../components/site-frame";
import Image from "next/image";
import { marketingImages } from "../../lib/asset-map";

export const metadata: Metadata = {
  title: "StepUp Terms of Service",
  description: "Terms of service for StepUp Business OS.",
  alternates: { canonical: "/terms" },
  openGraph: {
    title: "StepUp Terms of Service",
    description: "Terms of service for StepUp Business OS.",
    url: "https://stepup-online.net/terms",
    siteName: "StepUp",
    locale: "en_US",
    type: "website",
  }
};

const termsTopics = [
  "Use of the StepUp website and marketing materials",
  "Trial, demo, and future product access conditions",
  "Acceptable use and prohibited behavior",
  "Ownership of customer data and generated outputs",
  "Platform availability, roadmap, and service boundaries",
  "Legal notices, liability framing, and governing law"
];

export default function TermsPage() {
  return (
    <SiteFrame>
      <section className="page-hero compact-hero">
        <div className="page-copy">
          <div className="eyebrow">Terms</div>
          <h1>Terms should exist before growth starts, not after.</h1>
          <p>
            This page provides the legal surface for future website and product
            terms, ready to be expanded as StepUp moves toward live customer use.
          </p>
        </div>
        <div className="page-visual panel">
          <Image src={marketingImages.termsHero} alt="StepUp terms visual" width={1200} height={900} />
        </div>
      </section>

      <section className="section panel legal-page">
        <div className="legal-stack">
          {termsTopics.map((topic) => (
            <article className="legal-block" key={topic}>
              <h2>{topic}</h2>
              <p>
                Final legal text will be added alongside real account flows,
                customer terms, billing behavior, and deployment commitments.
              </p>
            </article>
          ))}
        </div>
      </section>
    </SiteFrame>
  );
}
