import type { Metadata } from "next";
import Image from "next/image";
import { SiteFrame } from "../../components/site-frame";
import { marketingImages } from "../../lib/asset-map";

export const metadata: Metadata = {
  title: "StepUp Security",
  description: "Security information for StepUp Business OS.",
  alternates: { canonical: "/security" },
  openGraph: {
    title: "StepUp Security",
    description: "Security information for StepUp Business OS.",
    url: "https://stepup-online.net/security",
    siteName: "StepUp",
    locale: "en_US",
    type: "website",
  }
};

const securityPillars = [
  {
    title: "Enterprise-grade security posture",
    copy:
      "Zero-knowledge vault direction, row-scoped tenant isolation, strict validation, auditability, TLS 1.3 in transit, and AES-256-grade positioning are now part of the security story."
  },
  {
    title: "1000-core scale path",
    copy:
      "PostgreSQL 16, Redis Cluster, BullMQ workers, Fastify, LiveKit, Docker, and Kubernetes are all named as the scale spine so the performance narrative matches a real deployment model."
  },
  {
    title: "Zero data loss mindset",
    copy:
      "The site now frames WAL-backed databases, streaming replication, point-in-time recovery, and MinIO durability as the default data durability philosophy for enterprise rollout."
  }
];

const securityRoadmap = [
  "Zero-knowledge vault and Signal-grade encrypted collaboration",
  "TenantId filtering and role-based access at the row level",
  "Tamper-evident audit trails with user, IP, and timestamp context",
  "Streaming replication, point-in-time recovery, and encrypted backups",
  "OWASP-oriented validation posture with Fastify and Zod on every input",
  "DPDP-ready, GDPR-ready, and enterprise control mapping for audit programs"
];

export default function SecurityPage() {
  return (
    <SiteFrame>
      <section className="page-hero">
        <div className="page-copy">
          <div className="eyebrow">Security</div>
          <h1>Scale, resilience, and trust are now described like an enterprise platform, not a placeholder.</h1>
          <p>
            StepUp is now positioned around 1000-core scale, zero-data-loss operations, enterprise-grade
            encryption and auditability, and collaborative institutional learning loops across Space,
            Learning, Documents, and Knowledge Base.
          </p>
        </div>
        <div className="page-visual panel">
          <Image
            src={marketingImages.securityHero}
            alt="StepUp security visual"
            width={1200}
            height={900}
          />
        </div>
      </section>

      <section className="section proof-grid">
        {securityPillars.map((pillar) => (
          <article className="panel proof-card" key={pillar.title}>
            <span className="chip">Security</span>
            <h3>{pillar.title}</h3>
            <p>{pillar.copy}</p>
          </article>
        ))}
      </section>

      <section className="section split-grid">
        <article className="panel content-card">
          <div className="eyebrow">Architecture</div>
          <h2>What the platform is aiming at</h2>
          <p>
            PostgreSQL replication, Redis Cluster, BullMQ horizontal workers, Fastify request handling,
            LiveKit media scale, Docker packaging, and Kubernetes autoscaling are now part of the
            explicit product story. That makes the scale claim legible to technical buyers.
          </p>
        </article>

        <article className="panel content-card">
          <div className="eyebrow">Controls</div>
          <h2>How trust gets enforced</h2>
          <ul className="feature-list">
            {securityRoadmap.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </article>
      </section>

      <section className="section panel statement-band">
        <div className="section-copy">
          <div className="eyebrow">Trust note</div>
          <h2>State the controls aggressively. Avoid claiming magic.</h2>
          <p>
            The right message is strong and specific: secure-by-default architecture, enterprise controls,
            scale-ready deployment primitives, and continuous verification. That is much more credible than
            promising literal invulnerability.
          </p>
        </div>
      </section>
    </SiteFrame>
  );
}
