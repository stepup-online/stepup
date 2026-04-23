import type { NextPageContext } from "next";

type ErrorPageProps = {
  statusCode?: number;
};

function ErrorPage({ statusCode }: ErrorPageProps) {
  return (
    <main
      style={{
        minHeight: "100vh",
        display: "grid",
        placeItems: "center",
        padding: "2rem",
        background: "linear-gradient(180deg, #f7efe4 0%, #f1dcc4 100%)",
        color: "#2b170d",
        fontFamily: "Georgia, serif"
      }}
    >
      <div style={{ maxWidth: 560, textAlign: "center" }}>
        <p style={{ letterSpacing: "0.18em", textTransform: "uppercase", fontSize: "0.75rem", marginBottom: "1rem" }}>
          StepUp
        </p>
        <h1 style={{ fontSize: "2.5rem", marginBottom: "1rem" }}>
          {statusCode ? `Error ${statusCode}` : "Something went wrong"}
        </h1>
        <p style={{ lineHeight: 1.6, margin: 0 }}>
          The page could not be rendered right now. Please head back to the workspace and try again.
        </p>
      </div>
    </main>
  );
}

ErrorPage.getInitialProps = ({ res, err }: NextPageContext) => {
  const statusCode = res?.statusCode ?? err?.statusCode ?? 500;
  return { statusCode };
};

export default ErrorPage;
