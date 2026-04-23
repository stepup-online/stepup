"use client";

export default function GlobalErrorPage() {
  return (
    <html lang="en">
      <body
        style={{
          minHeight: "100vh",
          display: "grid",
          placeItems: "center",
          padding: "32px",
          background: "linear-gradient(180deg, #F7F9FB 0%, #D9E8F1 100%)",
          color: "#1A3D54",
          fontFamily: "\"Zilla Slab\", Georgia, serif"
        }}
      >
        <div style={{ maxWidth: "640px", width: "100%" }}>
          <p style={{ margin: 0, letterSpacing: "0.14em", textTransform: "uppercase", fontSize: "12px" }}>
            StepUp
          </p>
          <h1 style={{ margin: "12px 0 16px", fontSize: "clamp(2.5rem, 6vw, 4rem)", lineHeight: 0.94, fontWeight: 400 }}>
            Something went wrong.
          </h1>
          <p style={{ margin: 0, lineHeight: 1.75 }}>
            The app hit an unexpected error while rendering this page. Return to the main
            workspace and try again.
          </p>
        </div>
      </body>
    </html>
  );
}
