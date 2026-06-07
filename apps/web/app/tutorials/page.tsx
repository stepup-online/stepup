import type { Metadata } from "next";
import Link from "next/link";
import { SiteFrame } from "../../components/site-frame";

export const metadata: Metadata = {
  title: "StepUp Tutorials & Guides | Learn How to Use StepUp",
  description:
    "Comprehensive tutorials and guides to help you get the most out of StepUp, India's business operating system.",
  alternates: {
    canonical: "/tutorials"
  }
};

const tutorials = [
  {
    title: "Getting Started with StepUp Workspace",
    description: "Learn the basics of setting up your StepUp workspace, inviting team members, and configuring your first project.",
    slug: "getting-started"
  },
  {
    title: "How to Configure GST Settings",
    description: "A step-by-step guide to setting up your GSTIN, state codes, and tax preferences for automated invoicing.",
    slug: "configure-gst-settings"
  },
  {
    title: "Mastering StepUp Invoicing",
    description: "Learn how to create, send, and track invoices, manage recurring billing, and handle payments.",
    slug: "mastering-invoicing"
  }
];

export default function TutorialsPage() {
  return (
    <SiteFrame>
      <section className="page-hero">
        <div className="page-copy">
          <div className="eyebrow">Resources</div>
          <h1>Tutorials & Guides</h1>
          <p>
            Learn how to use StepUp to manage your business operations, finance, and team collaboration.
          </p>
        </div>
      </section>

      <section className="section split-grid">
        {tutorials.map((tutorial) => (
          <article key={tutorial.slug} className="panel content-card">
            <h2>{tutorial.title}</h2>
            <p>{tutorial.description}</p>
            <p>
              <Link className="button button-secondary" href={`/tutorials/${tutorial.slug}`}>Read Tutorial</Link>
            </p>
          </article>
        ))}
      </section>
    </SiteFrame>
  );
}
