import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { AdBanner } from "../../components/ad-banner";
import { SiteFrame } from "../../components/site-frame";
import { SponsorBanner } from "../../components/sponsor-banner";
import { hsnDirectory } from "../../lib/hsn-data";

export const metadata: Metadata = {
  title: "StepUp | Business OS, ERP, HRMS, CRM, Invoicing",
  description: "StepUp is the complete Business OS with 78 interconnected apps for communication, finance, HR, support, and operations. Run your entire business from one place.",
  keywords: ["StepUp", "Business OS", "ERP", "CRM", "HRMS", "Invoicing", "GST Invoice Generator", "Free Tools"],
};


const launchMetrics = [
  { label: "Apps live locally", value: "55+", note: "real workspace surfaces already wired" },
  { label: "Core suite score", value: "84/100", note: "communication, docs, HR, support, finance" },
  { label: "Best entry hook", value: "GST", note: "high-intent traffic and fast conversion" }
];

const pillars = [
  {
    title: "Free GST invoice generation",
    copy: "Create compliant invoices, split CGST or IGST automatically, search HSN codes, preview everything, and download the PDF instantly."
  },
  {
    title: "One business operating system",
    copy: "Move from invoicing into workspace apps for mail, chat, projects, HR, support, analytics, and automation without switching stacks."
  },
  {
    title: "India-first growth surface",
    copy: "Use SEO pages, sponsor slots, branded landing pages, public support, and future ad flows to pull users into the product."
  }
];

const featureGroups = [
  {
    title: "Billing and finance",
    items: ["GST invoice generator", "HSN code directory", "Books sync", "Payment-link ready invoicing"]
  },
  {
    title: "Team and operations",
    items: ["Mail, Chat, Meet, Calendar", "Projects, Documents, Tables", "HR, Recruit, Leave, Attendance"]
  },
  {
    title: "Support and growth",
    items: ["Live Chat", "Desk", "Knowledge Base", "Landing Pages and Page Sense"]
  }
];

const routes = [
  {
    title: "Generate GST Invoice",
    copy: "Fastest value path for new visitors with live math, preview, and PDF export.",
    href: "/gst-invoice",
    cta: "Open generator"
  },
  {
    title: "Browse HSN Codes",
    copy: "Search common HSN entries and route users into the invoice tool from organic traffic.",
    href: "/hsn-codes",
    cta: "Open directory"
  },
  {
    title: "Open Workspace",
    copy: "Jump into the full StepUp suite for collaboration, support, HR, finance, and marketing flows.",
    href: "/workspace",
    cta: "Open workspace"
  },
  {
    title: "Try Public Live Chat",
    copy: "Show the customer support intake experience with article deflection and escalation.",
    href: "/live-chat",
    cta: "Open live chat"
  }
];

const timeline = [
  {
    step: "01",
    title: "Attract",
    copy: "SEO content, sponsor inventory, and a fast GST tool pull in buyers and small businesses."
  },
  {
    step: "02",
    title: "Convert",
    copy: "The landing experience pushes visitors into invoice generation, support, and workspace entry points."
  },
  {
    step: "03",
    title: "Expand",
    copy: "Once inside, StepUp grows into mail, chat, projects, HR, support, analytics, and automation."
  }
];

const faqs = [
  {
    question: "Why is the robot gone from the homepage?",
    answer: "The 3D hero was relying on an external scene. This landing page now uses a built-in premium visual so the experience stays stable in local development."
  },
  {
    question: "Is the GST invoice generator still the main CTA?",
    answer: "Yes. It remains the strongest acquisition hook, and the homepage now supports it with clearer product storytelling and stronger conversion layout."
  },
  {
    question: "Does the homepage show the broader StepUp platform now?",
    answer: "Yes. It now highlights the suite across finance, collaboration, HR, support, and growth instead of behaving like a single-tool page."
  }
];

export default function DashboardPage() {
  return (
    <SiteFrame>
      <AdBanner slot="2000000001" />
      <SponsorBanner />

      <section className="stepup-launch-hero">
        <div className="stepup-launch-copy">
          <div className="eyebrow">StepUp Business OS</div>
          <h1>Generate GST invoices fast. Grow into the full operating system after that.</h1>
          <p>
            StepUp now opens with a stronger conversion-first landing page: better visuals, clearer feature
            storytelling, product scorecards, and a more stable hero that does not vanish when dev reloads.
          </p>
          <div className="hero-actions">
            <Link className="button button-primary" href="/gst-invoice">Create Invoice Now</Link>
            <Link className="button button-secondary" href="/workspace">Open Workspace</Link>
          </div>
          <div className="stepup-launch-metrics">
            {launchMetrics.map((metric, index) => (
              <article
                key={metric.label}
                className="stepup-score-card"
                style={{ animationDelay: `${index * 120}ms` }}
              >
                <span>{metric.label}</span>
                <strong>{metric.value}</strong>
                <p>{metric.note}</p>
              </article>
            ))}
          </div>
        </div>

        <div className="stepup-launch-visual panel">
          <div className="stepup-visual-grid" />
          <Image
            src="/assets/generated/Premium_business_operating_system_command_center_f_6170ec25c6.jpeg"
            alt="StepUp premium business operating system visual"
            width={1400}
            height={1000}
            priority
          />
          <div className="stepup-visual-overlay">
            <div className="stepup-badge">Stable hero visual</div>
            <h2>No missing robot. Stronger conversion surface.</h2>
            <p>Built-in imagery, animated scorecards, and direct entry points into GST, workspace, support, and growth pages.</p>
          </div>
        </div>
      </section>

      <section className="section">
        <div className="section-copy">
          <div className="eyebrow">What StepUp does</div>
          <h2>Start with one urgent job. Stay for the whole suite.</h2>
        </div>
        <div className="story-grid">
          {pillars.map((pillar, index) => (
            <article key={pillar.title} className="panel story-card stepup-animated-card" style={{ animationDelay: `${index * 140}ms` }}>
              <div className="story-card-body">
                <span className="chip">Core value</span>
                <h3>{pillar.title}</h3>
                <p>{pillar.copy}</p>
              </div>
            </article>
          ))}
        </div>
      </section>

      <section className="section dark-band stepup-feature-band">
        <div className="section-copy">
          <div className="eyebrow">Platform score</div>
          <h2>The landing page now shows the product breadth properly.</h2>
          <p>
            Instead of a thin single-tool homepage, the StepUp frontend now shows the suite more honestly:
            finance, collaboration, HR, support, and growth surfaces all sit behind the first action.
          </p>
        </div>
        <div className="stepup-feature-columns">
          {featureGroups.map((group) => (
            <article key={group.title} className="stepup-feature-card">
              <h3>{group.title}</h3>
              <ul className="feature-list">
                {group.items.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </article>
          ))}
        </div>
      </section>

      <section className="section">
        <div className="section-copy">
          <div className="eyebrow">Best routes</div>
          <h2>Open the strongest entry points directly.</h2>
        </div>
        <div className="story-grid">
          {routes.map((route, index) => (
            <article key={route.href} className="panel story-card stepup-animated-card" style={{ animationDelay: `${index * 110}ms` }}>
              <div className="story-card-body">
                <span className="chip">Route</span>
                <h3>{route.title}</h3>
                <p>{route.copy}</p>
                <Link className="button button-primary" href={route.href}>
                  {route.cta}
                </Link>
              </div>
            </article>
          ))}
        </div>
      </section>

      <section className="section stepup-timeline-band">
        <div className="section-copy">
          <div className="eyebrow">Acquisition loop</div>
          <h2>How this frontend should pull users deeper into StepUp.</h2>
          <p>
            The homepage is now more deliberate: traffic comes in through GST and SEO, then moves into richer product
            surfaces instead of dead-ending on a single tool.
          </p>
        </div>
        <div className="stepup-timeline">
          {timeline.map((item) => (
            <article key={item.step} className="stepup-timeline-card">
              <span>{item.step}</span>
              <h3>{item.title}</h3>
              <p>{item.copy}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="section dark-band">
        <div className="section-copy">
          <div className="eyebrow">SEO support</div>
          <h2>Invoice traffic still has a real content engine behind it.</h2>
          <p>
            The invoice tool remains the lead magnet, supported by HSN search and article pages designed to capture
            purchase intent and route users into the product.
          </p>
        </div>
        <div className="metrics">
          <article className="metric">
            <strong>{hsnDirectory.length}+</strong>
            <span>Common HSN entries ready for search traffic</span>
          </article>
          <article className="metric">
            <strong>Public tools</strong>
            <span>GST invoice, HSN directory, public help, and live support entry points</span>
          </article>
          <article className="metric">
            <strong>Conversion-first</strong>
            <span>Every major section pushes visitors into a working product route</span>
          </article>
        </div>
      </section>

      <section className="section">
        <div className="section-copy">
          <div className="eyebrow">FAQ</div>
          <h2>What changed on the homepage.</h2>
        </div>
        <div className="story-grid">
          {faqs.map((faq) => (
            <article className="panel story-card" key={faq.question}>
              <div className="story-card-body">
                <h3>{faq.question}</h3>
                <p>{faq.answer}</p>
              </div>
            </article>
          ))}
        </div>
      </section>

      <section className="section legal-page seo-article">
        <div className="eyebrow">Legal</div>
        <h2>Disclaimer</h2>
        <p>
          This tool helps businesses generate GST invoice drafts quickly. Businesses remain responsible for checking
          tax treatment, invoice numbering, filing obligations, and customer-specific compliance before issuing invoices.
        </p>
      </section>

      <AdBanner slot="2000000002" />
    </SiteFrame>
  );
}
