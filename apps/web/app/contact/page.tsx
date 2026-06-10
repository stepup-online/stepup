import type { Metadata } from "next";
import Image from "next/image";
import { SiteFrame } from "../../components/site-frame";
import { marketingImages } from "../../lib/asset-map";

export const metadata: Metadata = {
  title: "Contact StepUp",
  description: "Get in touch with StepUp support and sales.",
  alternates: { canonical: "/contact" },
  openGraph: {
    title: "Contact StepUp",
    description: "Get in touch with StepUp support and sales.",
    url: "https://stepup-online.net/contact",
    siteName: "StepUp",
    locale: "en_US",
    type: "website",
  }
};

const contactChannels = [
  {
    title: "Founding conversations",
    detail: "For serious buyers, partners, and design partners evaluating StepUp as a company-wide operating layer."
  },
  {
    title: "Platform and implementation",
    detail: "For teams that want rollout planning, architecture support, and custom build-platform guidance."
  },
  {
    title: "Product access and demos",
    detail: "For teams that want walkthroughs of the suites, StepUp Build, and future tenant rollout paths."
  }
];

const contactActions = [
  "Book a product walkthrough",
  "Discuss implementation planning",
  "Review architecture and security posture",
  "Join the early design-partner track"
];

export default function ContactPage() {
  return (
    <SiteFrame>
      <section className="page-hero">
        <div className="page-copy">
          <div className="eyebrow">Contact</div>
          <h1>Talk to the team building StepUp.</h1>
          <p>
            This page is structured like a real product contact surface so it
            can later connect to StepUp Forms, CRM, and booking flows without
            redesigning the experience.
          </p>
        </div>
        <div className="page-visual panel">
          <Image
            src={marketingImages.contactHero}
            alt="StepUp contact visual"
            width={1200}
            height={900}
          />
        </div>
      </section>

      <section className="section split-grid">
        <article className="panel content-card">
          <div className="eyebrow">How to engage</div>
          <h2>Use contact as a conversion page, not a dead-end form.</h2>
          <div className="stack-list">
            {contactChannels.map((channel) => (
              <div className="stack-item" key={channel.title}>
                <strong>{channel.title}</strong>
                <p>{channel.detail}</p>
              </div>
            ))}
          </div>
        </article>

        <article className="panel contact-card">
          <div className="eyebrow">Contact Structure</div>
          <h2>Ready for forms, booking, and CRM wiring.</h2>
          <div className="contact-block">
            <strong>Email</strong>
            <p>hello@stepup-online.net</p>
          </div>
          <div className="contact-block">
            <strong>Primary domain</strong>
            <p>stepup-online.net</p>
          </div>
          <div className="contact-block">
            <strong>Location</strong>
            <p>Kota, Rajasthan, India</p>
          </div>
          <div className="contact-block">
            <strong>Best next step</strong>
            <p>Route serious interest into booking, demo, or implementation lanes.</p>
          </div>
          <ul className="feature-list">
            {contactActions.map((action) => (
              <li key={action}>{action}</li>
            ))}
          </ul>
        </article>
      </section>

      <section className="section panel statement-band">
        <div className="section-copy">
          <div className="eyebrow">Future Wiring</div>
          <h2>Next connection points are already obvious.</h2>
          <p>
            This page is designed to plug into StepUp Booking, StepUp CRM, StepUp
            Mail, and future lead-routing automations with minimal content
            changes.
          </p>
        </div>
      </section>
    </SiteFrame>
  );
}
