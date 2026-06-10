import type { Metadata } from "next";
import Link from "next/link";
import { SiteFrame } from "../../components/site-frame";
import { AuthForm } from "../../components/auth/auth-form";

export const metadata: Metadata = {
  title: "Sign Up for StepUp",
  description: "Create a new StepUp account.",
  alternates: { canonical: "/signup" },
  openGraph: {
    title: "Sign Up for StepUp",
    description: "Create a new StepUp account.",
    url: "https://stepup-online.net/signup",
    siteName: "StepUp",
    locale: "en_US",
    type: "website",
  }
};

export default function SignupPage() {
  return (
    <SiteFrame>
      <section className="page-hero compact-hero">
        <div className="page-copy">
          <div className="eyebrow">Create workspace</div>
          <h1>Start a tenant and owner account inside StepUp.</h1>
          <p>
            This connects directly to the tenant-aware register flow in the API
            and creates the first owner user for a company workspace.
          </p>
        </div>
      </section>

      <section className="section auth-layout">
        <article className="panel auth-card">
          <div className="eyebrow">Create tenant</div>
          <h2>Set up your company workspace.</h2>
          <AuthForm mode="signup" />
          <p className="muted">
            Already have a workspace? <Link href="/login">Sign in</Link>
          </p>
        </article>
      </section>
    </SiteFrame>
  );
}

