import type { Metadata } from "next";
import Image from "next/image";
import { SiteFrame } from "../../components/site-frame";
import { marketingImages } from "../../lib/asset-map";

export const metadata: Metadata = {
  title: "StepUp Referrals",
  description: "Referral program for StepUp.",
  alternates: { canonical: "/referrals" },
  openGraph: {
    title: "StepUp Referrals",
    description: "Referral program for StepUp.",
    url: "https://stepup-online.net/referrals",
    siteName: "StepUp",
    locale: "en_US",
    type: "website",
  }
};

const policyCards = [
  {
    title: "Referral payout",
    copy: "20% of first-year net subscription revenue for qualified paid referrals. Enterprise custom contracts are reviewed manually."
  },
  {
    title: "Who qualifies",
    copy: "Referrals must be new accounts, not active pipeline opportunities, and must convert through an attributable referral link or partner code."
  },
  {
    title: "When payout happens",
    copy: "Payouts unlock after the customer remains active for 60 days and clears the first paid invoice cycle."
  }
];

export default function ReferralsPage() {
  return (
    <SiteFrame>
      <section className="page-hero">
        <div className="page-copy">
          <div className="eyebrow">Referral Policy</div>
          <h1>Reward operators, agencies, and partners who bring StepUp into the room.</h1>
          <p>
            StepUp&apos;s referral motion is designed for consultants, ecosystem partners, and implementation teams
            who can help businesses replace tool sprawl with one operating system.
          </p>
        </div>
        <div className="page-visual panel">
          <Image src={marketingImages.partnersHero} alt="StepUp referral ecosystem" width={1200} height={900} />
        </div>
      </section>

      <section className="section proof-grid">
        {policyCards.map((card) => (
          <article className="panel proof-card" key={card.title}>
            <span className="chip">Referral</span>
            <h3>{card.title}</h3>
            <p>{card.copy}</p>
          </article>
        ))}
      </section>

      <section className="section panel statement-band">
        <div className="section-copy">
          <div className="eyebrow">Partner note</div>
          <h2>Referrals work best when the implementation story feels enterprise-ready.</h2>
          <p>
            That is why StepUp now positions pricing, security, scale, and India-first business operations together.
          </p>
        </div>
      </section>
    </SiteFrame>
  );
}
