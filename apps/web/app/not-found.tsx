export default function NotFoundPage() {
  return (
    <main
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
          We couldn&apos;t find that page.
        </h1>
        <p style={{ margin: 0, lineHeight: 1.75 }}>
          The route may have moved, or the page may not be published yet. Head back to the main
          workspace shell and continue from there.
        </p>
      </div>
    </main>
  );
}
