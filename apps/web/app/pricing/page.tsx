import { Metadata } from "next";
import { SiteFrame } from "../../components/site-frame";
import Image from "next/image";
import { marketingImages } from "../../lib/asset-map";

export const metadata: Metadata = {
  title: "Pricing",
  description: "Explore StepUp Business OS pricing plans. Find the perfect tier for rolling out core apps and streamlining your organization's workflow.",
  keywords: ["StepUp Pricing", "Business OS Pricing", "SaaS Pricing", "Enterprise Software Cost"],
  openGraph: {
    title: "Pricing | StepUp Business OS",
    description: "Flexible deployment scope and pricing for StepUp Business OS core workspace and beyond.",
    url: "https://stepup-online.net/pricing",
  }
};

const tiers = [
  {
    name: "Core Workspace Launch",
    price: "No public subscription",
    annual: "Deployment scope set with the team",
    tagline:
      "Best for teams rolling out StepUp core apps together without forcing a public self-serve pricing model.",
    highlights: [
      "Core communication, finance, support, and automation apps",
      "Shared tenant, identity, and audit backbone",
      "Workspace rollout planning with the StepUp team",
      "No required per-user subscription packaging"
    ]
  },
  {
    name: "Operations Rollout",
    price: "Custom deployment",
    annual: "Implementation scope agreed per rollout",
    tagline:
      "For organizations deploying StepUp across selected departments, workflows, and operational modules.",
    highlights: [
      "Shared apps plus deeper ops rollout support",
      "Phased workspace adoption across teams",
      "Advanced automation and analytics setup",
      "Admin control and tenant configuration support"
    ]
  },
  {
    name: "Platform Delivery",
    price: "Partnered engagement",
    annual: "Architecture review included",
    tagline:
      "Adds StepUp Build, harder governance requirements, and deeper implementation support for complex environments.",
    highlights: [
      "StepUp Build and generated internal apps",
      "Integration and platform delivery support",
      "Security, HA, and compliance review",
      "Governance for larger rollouts"
    ]
  }
];

export default function PricingPage() {
  return (
    <SiteFrame>
      <section className="page-hero compact-hero">
        <div className="page-copy">
          <div className="eyebrow">Pricing</div>
          <h1>StepUp is packaged as a platform rollout, not a generic self-serve subscription.</h1>
          <p>
            The commercial story stays focused on deploying StepUp core apps well. We can still package
            launches in clear tiers, but the product direction is platform delivery and workspace rollout,
            not forcing a monthly public subscription story.
          </p>
        </div>
        <div className="page-visual panel">
          <Image
            src={marketingImages.pricingHero}
            alt="StepUp pricing visual"
            width={1200}
            height={900}
          />
        </div>
      </section>

      <section className="pricing-grid">
        {tiers.map((tier) => (
          <article className="panel pricing-card" key={tier.name}>
            <span className="chip">Tier</span>
            <h2>{tier.name}</h2>
            <strong>{tier.price}</strong>
            <p>{tier.annual}</p>
            <p>{tier.tagline}</p>
            <ul>
              {tier.highlights.map((highlight) => (
                <li key={highlight}>{highlight}</li>
              ))}
            </ul>
          </article>
        ))}
      </section>

      <section className="section split-grid">
        <article className="panel content-card">
          <div className="eyebrow">Feature Count</div>
          <h2>Keep the core suite obvious.</h2>
          <p>
            The commercial story should stay anchored to the core apps teams actually deploy:
            communication, operations, finance, support, automation, and shared AI across one tenant.
          </p>
        </article>

        <article className="panel content-card">
          <div className="eyebrow">Referral Motion</div>
          <h2>Bring partners into the revenue loop.</h2>
          <p>
            Consultants, agencies, and ecosystem operators can route customers into StepUp through the
            referral policy so pricing, distribution, and implementation feel like one coherent motion.
          </p>
        </article>
      </section>

      <section className="section panel statement-band">
        <div className="section-copy">
          <div className="eyebrow">Commercial Logic</div>
          <h2>Keep pricing secondary to delivery quality.</h2>
          <p>
            That means clearer rollout language, less subscription noise, and stronger differentiation
            through StepUp Build, core apps, one AI layer, and one visual/data spine.
          </p>
        </div>
      </section>
    </SiteFrame>
  );
}
