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
    default: "StepUp | Business OS Foundation Dashboard",
    template: "%s | StepUp"
  },
  description: "StepUp Business OS foundation dashboard",
  keywords: ["Business OS", "Dashboard", "GST Invoice", "Business Management"],
  openGraph: {
    title: "StepUp | Business OS",
    description: "The complete OS for running your business smoothly.",
    url: "https://stepup-online.net",
    siteName: "StepUp",
    locale: "en_US",
    type: "website"
  },
  twitter: {
    card: "summary_large_image",
    title: "StepUp | Business OS",
    description: "The complete OS for running your business smoothly.",
    creator: "@stepuponline"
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
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify({
              "@context": "https://schema.org",
              "@type": "Organization",
              name: "StepUp",
              url: "https://stepup-online.net",
              logo: "https://stepup-online.net/logo.png",
              description: "StepUp Business OS foundation dashboard"
            })
          }}
        />
        <LocaleProvider>{children}</LocaleProvider>
      </body>
    </html>
  );
}
