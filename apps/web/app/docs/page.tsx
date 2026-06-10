import type { Metadata } from "next";
import { SiteFrame } from "../../components/site-frame";
import Image from "next/image";
import { marketingImages } from "../../lib/asset-map";

export const metadata: Metadata = {
  title: "StepUp Documentation",
  description: "Documentation for StepUp Business OS.",
  alternates: { canonical: "/docs" },
  openGraph: {
    title: "StepUp Documentation",
    description: "Documentation for StepUp Business OS.",
    url: "https://stepup-online.net/docs",
    siteName: "StepUp",
    locale: "en_US",
    type: "website",
  }
};

const docTracks = [
  {
    title: "Platform overview",
    copy: "How the StepUp operating system is structured across apps, suites, shared contracts, and AI."
  },
  {
    title: "Developer docs",
    copy: "How StepUp Build, MCP, integrations, and generated modules fit into the product platform."
  },
  {
    title: "Admin guides",
    copy: "How tenants, permissions, settings, and rollout controls should be understood by operators."
  }
];

const docSections = [
  "Architecture and platform concepts",
  "App registry and product map",
  "Admin and tenant management",
  "Integration and API guides",
  "Build and MCP tooling",
  "Security and operational controls"
];

export default function DocsPage() {
  return (
    <SiteFrame>
      <section className="page-hero compact-hero">
        <div className="page-copy">
          <div className="eyebrow">Docs</div>
          <h1>Documentation should explain the system, not just the screens.</h1>
          <p>
            This marketing docs page acts as the top-level structure for future
            product, admin, and developer documentation once the deeper modules
            start landing.
          </p>
        </div>
        <div className="page-visual panel">
          <Image src={marketingImages.docsHero} alt="StepUp docs visual" width={1200} height={900} />
        </div>
      </section>

      <section className="section split-grid">
        {docTracks.map((track) => (
          <article className="panel content-card" key={track.title}>
            <div className="eyebrow">Track</div>
            <h2>{track.title}</h2>
            <p>{track.copy}</p>
          </article>
        ))}
      </section>

      <section className="section panel statement-band">
        <div className="section-copy">
          <div className="eyebrow">Planned sections</div>
          <h2>Documentation lanes already mapped.</h2>
          <ul className="feature-list">
            {docSections.map((section) => (
              <li key={section}>{section}</li>
            ))}
          </ul>
        </div>
      </section>
    </SiteFrame>
  );
}
