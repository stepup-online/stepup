import type { Metadata } from "next";
import Link from "next/link";
import { SiteFrame } from "../../components/site-frame";

export const metadata: Metadata = {
  title: "StepUp Tutorials & Help Center | StepUp",
  description:
    "Learn how to use StepUp to its fullest potential with our comprehensive platform tutorials and setup guides.",
  alternates: {
    canonical: "/tutorials",
  },
};

export default function TutorialsIndexPage() {
  return (
    <SiteFrame>
      <div className="panel seo-article">
        <div className="eyebrow">StepUp Tutorials</div>
        <h1>Master Your Workspace</h1>
        <p>
          Find step-by-step instructions on setting up modules, inviting your
          team, and automating your daily tasks.
        </p>

        <div
          style={{
            marginTop: "2rem",
            display: "flex",
            flexDirection: "column",
            gap: "1rem",
          }}
        >
          <div
            style={{
              border: "1px solid #eee",
              padding: "1.5rem",
              borderRadius: "8px",
            }}
          >
            <h2>
              <Link
                href="/tutorials/getting-started"
                style={{ textDecoration: "none", color: "inherit" }}
              >
                Getting Started with StepUp
              </Link>
            </h2>
            <p style={{ marginTop: "0.5rem", color: "#555" }}>
              The essential first steps to setting up your workspace and
              profile.
            </p>
          </div>

          <div
            style={{
              border: "1px solid #eee",
              padding: "1.5rem",
              borderRadius: "8px",
            }}
          >
            <h2>
              <Link
                href="/tutorials/invoicing-setup"
                style={{ textDecoration: "none", color: "inherit" }}
              >
                How to Setup Invoicing
              </Link>
            </h2>
            <p style={{ marginTop: "0.5rem", color: "#555" }}>
              Configure your business details, logos, and taxes to start billing
              clients instantly.
            </p>
          </div>
        </div>
      </div>
    </SiteFrame>
  );
}
