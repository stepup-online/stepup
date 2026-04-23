import Link from "next/link";
import { SiteFrame } from "../../components/site-frame";
import { AuthForm } from "../../components/auth/auth-form";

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
