"use client";

import Image from "next/image";
import Link from "next/link";
import { LocaleSwitcher, useLocale } from "./locale-provider";
import { SiteChatbot } from "./site-chatbot";

type SiteFrameProps = {
  children: React.ReactNode;
};

export function SiteFrame({ children }: SiteFrameProps) {
  const { t } = useLocale();

  return (
    <main>
      <div className="shell">
        <header className="site-header">
          <div className="brand">
            <Image
              src="/assets/stepup-logo-mark.svg"
              alt="StepUp logo"
              width={56}
              height={56}
            />
            <div className="brand-copy">
              <strong>{t("platform.brand")}</strong>
              <span>{t("platform.tagline")}</span>
            </div>
          </div>
          <nav className="nav-links">
            <Link href="/">{t("nav.platform")}</Link>
            <Link href="/gst-invoice">GST Invoice</Link>
            <Link href="/hsn-codes">HSN Codes</Link>
            <Link href="/build">{t("nav.build")}</Link>
            <Link href="/docs">{t("nav.docs")}</Link>
            <Link href="/blog">Blog</Link>
            <Link href="/tutorials">Tutorials</Link>
            <Link href="/pricing">{t("nav.pricing")}</Link>
            <Link href="/referrals">{t("nav.referrals")}</Link>
            <Link href="/about">{t("nav.about")}</Link>
            <Link href="/security">{t("nav.security")}</Link>
            <Link href="/contact">{t("nav.contact")}</Link>
          </nav>
          <div className="header-actions">
            <LocaleSwitcher />
            <Link className="button button-secondary" href="/login">
              {t("nav.login")}
            </Link>
            <Link className="button button-secondary" href="/#explorer">
              {t("nav.explore_apps")}
            </Link>
            <Link className="button button-primary" href="/signup">
              {t("nav.create_workspace")}
            </Link>
          </div>
        </header>

        {children}

        <footer className="site-footer">
          <div className="footer-brand">
            <Image
              src="/assets/stepup-logo-lockup.svg"
              alt="StepUp"
              width={320}
              height={90}
            />
            <p>{t("footer.platform_copy")}</p>
          </div>
          <div className="footer-links">
            <div>
              <strong>{t("footer.product")}</strong>
              <Link href="/#platform">{t("nav.platform")}</Link>
              <Link href="/gst-invoice">GST Invoice</Link>
              <Link href="/#suites">Suites</Link>
              <Link href="/pricing">{t("nav.pricing")}</Link>
              <Link href="/referrals">{t("nav.referrals")}</Link>
              <Link href="/security">{t("nav.security")}</Link>
              <Link href="/docs">{t("nav.docs")}</Link>
            </div>
            <div>
              <strong>{t("footer.explore")}</strong>
              <Link href="/#explorer">App Explorer</Link>
              <Link href="/build">StepUp Build</Link>
              <Link href="/blog">Blog</Link>
              <Link href="/tutorials">Tutorials</Link>
              <Link href="/about">{t("nav.about")}</Link>
              <Link href="/contact">{t("nav.contact")}</Link>
            </div>
            <div>
              <strong>{t("footer.company")}</strong>
              <Link href="/careers">Careers</Link>
              <Link href="/partners">Partners</Link>
              <Link href="/press">Press</Link>
            </div>
            <div>
              <strong>{t("footer.legal")}</strong>
              <Link href="/privacy">Privacy</Link>
              <Link href="/terms">Terms</Link>
              <span>Security posture live</span>
            </div>
          </div>
        </footer>
        <SiteChatbot />
      </div>
    </main>
  );
}
