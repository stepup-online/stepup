import type { Metadata } from "next";
import { SiteFrame } from "../../components/site-frame";
import Image from "next/image";
import { marketingImages } from "../../lib/asset-map";

export const metadata: Metadata = {
  title: "StepUp Privacy Policy",
  description: "Privacy policy for StepUp Business OS.",
  alternates: { canonical: "/privacy" },
  openGraph: {
    title: "StepUp Privacy Policy",
    description: "Privacy policy for StepUp Business OS.",
    url: "https://stepup-online.net/privacy",
    siteName: "StepUp",
    locale: "en_US",
    type: "website",
  }
};

const privacyTopics = [
  "What data the marketing site and product may collect",
  "How tenant and user data boundaries are handled",
  "Use of analytics, logs, and operational telemetry",
  "Communication preferences and contact handling",
  "Future rights for export, deletion, and access requests"
];

export default function PrivacyPage() {
  return (
    <SiteFrame>
      <section className="page-hero compact-hero">
        <div className="page-copy">
          <div className="eyebrow">Privacy</div>
          <h1>Privacy needs a visible home before product scale arrives.</h1>
          <p>
            This is the marketing-ready privacy shell. Later it can be replaced
            with jurisdiction-aware policy text and linked data governance flows.
          </p>
        </div>
        <div className="page-visual panel">
          <Image src={marketingImages.privacyHero} alt="StepUp privacy visual" width={1200} height={900} />
        </div>
      </section>

      <section className="section panel legal-page">
        <div className="legal-stack">
          {privacyTopics.map((topic) => (
            <article className="legal-block" key={topic}>
              <h2>{topic}</h2>
              <p>
                Detailed policy language will be added as the live product
                surface, analytics stack, and customer data flows are finalized.
              </p>
            </article>
          ))}
        </div>
      </section>
    </SiteFrame>
  );
}
