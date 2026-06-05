import type { Metadata } from "next";
import { Zilla_Slab } from "next/font/google";
import Script from "next/script";
import { LocaleProvider } from "../components/locale-provider";
import "./globals.css";

const zillaSlab = Zilla_Slab({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  display: "swap"
});

export const metadata: Metadata = {
  metadataBase: new URL("https://stepup-online.net"),
  title: {
    default: "StepUp | Business OS Foundation",
    template: "%s | StepUp Business OS"
  },
  description: "StepUp is the ultimate Business OS platform, offering comprehensive tools for administration, workspace management, analytics, and seamless operations scaling.",
  keywords: ["Business OS", "Workspace Management", "Analytics", "Operations", "SaaS", "Enterprise Tools"],
  openGraph: {
    type: "website",
    locale: "en_US",
    url: "https://stepup-online.net",
    title: "StepUp | Comprehensive Business OS",
    description: "Empower your organization with StepUp's integrated workspace tools and administration dashboards.",
    siteName: "StepUp"
  },
  twitter: {
    card: "summary_large_image",
    title: "StepUp | Comprehensive Business OS",
    description: "Empower your organization with StepUp's integrated workspace tools and administration dashboards."
  },
  alternates: {
    canonical: "/"
  }
};

export default function RootLayout({
  children
}: Readonly<{ children: React.ReactNode }>) {
  const adsenseClient = process.env.NEXT_PUBLIC_ADSENSE_CLIENT?.trim();

  return (
    <html lang="en">
      <body className={zillaSlab.className}>
        {adsenseClient && adsenseClient.startsWith("ca-pub-") ? (
          <Script
            src={`https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${adsenseClient}`}
            strategy="lazyOnload"
            crossOrigin="anonymous"
          />
        ) : null}
        <LocaleProvider>{children}</LocaleProvider>
      </body>
    </html>
  );
}
