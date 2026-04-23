"use client";

import Link from "next/link";
import { useLocale } from "./locale-provider";

export function DashboardHero({
  totalApps,
  totalCategories
}: {
  totalApps: number;
  totalCategories: number;
}) {
  const { t } = useLocale();

  return (
    <div className="hero-copy">
      <div className="eyebrow">{t("dashboard.eyebrow")}</div>
      <h1>{t("dashboard.hero_title")}</h1>
      <p>{t("dashboard.hero_body")}</p>
      <div className="hero-actions">
        <Link className="button button-primary" href="#suites">
          {t("dashboard.see_platform")}
        </Link>
        <Link className="button button-secondary" href="#explorer">
          {t("dashboard.browse_apps", { count: totalApps })}
        </Link>
      </div>
      <div className="metrics">
        <article className="metric">
          <span className="muted">{t("dashboard.apps_registry")}</span>
          <strong>{totalApps}</strong>
        </article>
        <article className="metric">
          <span className="muted">{t("dashboard.product_categories")}</span>
          <strong>{totalCategories}</strong>
        </article>
        <article className="metric">
          <span className="muted">{t("dashboard.ai_control_layer")}</span>
          <strong>ATMA</strong>
        </article>
      </div>
    </div>
  );
}
