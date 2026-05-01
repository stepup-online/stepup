import Image from "next/image";
import { notFound } from "next/navigation";
import { getAppBySlug } from "@stepup/app-registry";
import { SiteFrame } from "../../../components/site-frame";
import { appImageBySlug, fallbackAppImage } from "../../../lib/asset-map";

type AppPageProps = {
  params: Promise<{ slug: string }>;
};

export default async function AppPage({ params }: AppPageProps) {
  const { slug } = await params;
  const app = getAppBySlug(slug);

  if (!app) {
    notFound();
  }

  const image = appImageBySlug[app.slug] ?? fallbackAppImage;

  return (
    <SiteFrame>
      <section className="page-hero">
        <section className="panel app-hero">
          <div className="eyebrow">{app.code}</div>
          <h1>{app.name}</h1>
          <p>{app.description}</p>
          <span className="chip">Status: {app.status}</span>
        </section>
        <div className="page-visual panel">
          <Image src={image} alt={app.name} width={1200} height={900} />
        </div>
      </section>
      <div className="section-title">
        <h2>Initial build focus</h2>
        <span>{app.status}</span>
      </div>
      <section className="panel feature-panel">
        <ul className="feature-list">
          {app.initialFocus.map((focus: string) => (
            <li key={focus}>{focus}</li>
          ))}
        </ul>
      </section>
      <section className="section split-grid">
        <article className="panel content-card">
          <div className="eyebrow">Product Shell</div>
          <h2>What this app will become inside StepUp.</h2>
          <p>
            This product page is now image-backed and registry-driven so each
            StepUp app can evolve from a shell into a full module without changing
            the route structure or visual system.
          </p>
        </article>
        <article className="panel content-card">
          <div className="eyebrow">Execution</div>
          <h2>Next real layer for this module.</h2>
          <p>
            Backend CRUD, tenant-aware data models, protected UI flows, audits,
            jobs, and AI-assisted workflows will be added module by module on
            top of the shared StepUp platform foundation.
          </p>
        </article>
      </section>
    </SiteFrame>
  );
}
