import type { Metadata } from "next";
import Link from "next/link";
import { SiteFrame } from "../../components/site-frame";
import { AuthForm } from "../../components/auth/auth-form";

export const metadata: Metadata = {
  title: "Login to StepUp",
  description: "Log in to your StepUp account.",
  alternates: { canonical: "/login" },
  openGraph: {
    title: "Login to StepUp",
    description: "Log in to your StepUp account.",
    url: "https://stepup-online.net/login",
    siteName: "StepUp",
    locale: "en_US",
    type: "website",
  }
};

export default function LoginPage() {
  return (
    <SiteFrame>
      <section className="page-hero compact-hero">
        <div className="page-copy">
          <div className="eyebrow">Login</div>
          <h1>Sign into your StepUp workspace.</h1>
          <p>
            This is the first connected frontend surface for the real auth
            foundation already running in the API.
          </p>
        </div>
      </section>

      <section className="section auth-layout">
        <article className="panel auth-card">
          <div className="eyebrow">Welcome back</div>
          <h2>Enter your company slug and credentials.</h2>
          <p className="muted">
            Forgot-password and reset links are now available directly from this
            screen.
          </p>
          <AuthForm mode="login" />
          <p className="muted">
            New here? <Link href="/signup">Create a workspace</Link>
          </p>
        </article>
      </section>
    </SiteFrame>
  );
}
