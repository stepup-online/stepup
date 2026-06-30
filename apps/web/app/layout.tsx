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
    default: "StepUp",
    template: "%s | StepUp"
  },
  description: "StepUp Business OS foundation dashboard, providing 100000+ blogs and tutorials on all things business.",
  keywords: ["StepUp", "Business OS", "dashboard", "blogs", "tutorials"],
  openGraph: {
    type: "website",
    locale: "en_US",
    url: "https://stepup-online.net",
    title: "StepUp",
    description: "StepUp Business OS foundation dashboard, providing 100000+ blogs and tutorials on all things business.",
    siteName: "StepUp"
  },
  twitter: {
    card: "summary_large_image",
    title: "StepUp",
    description: "StepUp Business OS foundation dashboard, providing 100000+ blogs and tutorials on all things business."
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
