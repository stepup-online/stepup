import type { Metadata } from "next";
import Link from "next/link";
import { SiteFrame } from "../../components/site-frame";

export const metadata: Metadata = {
  title: "StepUp Tutorials | Learn How to Use the Platform",
  description:
    "Step-by-step tutorials and guides for setting up and mastering StepUp's business tools.",
  alternates: {
    canonical: "/tutorials",
  },
};

const featuredTutorials = [
  {
    title: "Setting up your first Workspace",
    excerpt: "Learn how to create a workspace and invite your team.",
    slug: "setting-up-workspace",
    category: "Getting Started",
  },
  {
    title: "Automating invoice generation",
    excerpt: "Connect the GST tool to your CRM for automatic invoicing.",
    slug: "automating-invoices",
    category: "Finance",
  },
];

export default function TutorialsIndexPage() {
  return (
    <SiteFrame>
      <section className="section">
        <div className="section-copy">
          <div className="eyebrow">Tutorials</div>
          <h1>Master the StepUp platform</h1>
          <p>
            Step-by-step instructions to help you get the most out of every
            tool.
          </p>
        </div>

        <div className="story-grid">
          {featuredTutorials.map((tutorial) => (
            <article key={tutorial.slug} className="panel story-card">
              <div className="story-card-body">
                <span className="chip">{tutorial.category}</span>
                <h3>
                  <Link href={`/tutorials/${tutorial.slug}`}>
                    {tutorial.title}
                  </Link>
                </h3>
                <p>{tutorial.excerpt}</p>
                <Link
                  className="button button-secondary"
                  href={`/tutorials/${tutorial.slug}`}
                >
                  Start tutorial
                </Link>
              </div>
            </article>
          ))}
        </div>
      </section>
    </SiteFrame>
  );
}
