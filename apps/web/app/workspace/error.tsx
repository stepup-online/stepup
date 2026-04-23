"use client";

type WorkspaceErrorPageProps = {
  error: Error & { digest?: string };
  reset: () => void;
};

export default function WorkspaceErrorPage({ error, reset }: WorkspaceErrorPageProps) {
  return (
    <div className="section">
      <article className="panel auth-card" style={{ maxWidth: "760px", margin: "48px auto" }}>
        <div className="eyebrow">Workspace error</div>
        <h1>Something went wrong in this workspace view.</h1>
        <p className="muted">
          {error.message || "The page hit an unexpected problem while loading or rendering."}
        </p>
        <div className="hero-actions">
          <button className="button button-primary" type="button" onClick={() => reset()}>
            Try again
          </button>
          <a className="button button-secondary" href="/workspace">
            Back to workspace
          </a>
        </div>
      </article>
    </div>
  );
}
