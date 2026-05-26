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
  title: "StepUp - Complete Business OS & Management Software",
  description: "StepUp Business OS foundation dashboard. Manage invoicing, checkout, support tickets, and more from a single platform.",
  alternates: {
    canonical: "/"
  },
  openGraph: {
    title: "StepUp - Complete Business OS & Management Software",
    description: "StepUp Business OS foundation dashboard. Manage invoicing, checkout, support tickets, and more from a single platform.",
    url: "https://stepup-online.net",
    siteName: "StepUp",
    locale: "en_US",
    type: "website"
  },
  twitter: {
    card: "summary_large_image",
    title: "StepUp - Complete Business OS & Management Software",
    description: "StepUp Business OS foundation dashboard. Manage invoicing, checkout, support tickets, and more from a single platform.",
    creator: "@stepup"
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-video-preview": -1,
      "max-image-preview": "large",
      "max-snippet": -1
    }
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
