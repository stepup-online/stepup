import type { Metadata } from "next";
import { Zilla_Slab } from "next/font/google";
import Script from "next/script";
import { LocaleProvider } from "../components/locale-provider";
import "./globals.css";

const zillaSlab = Zilla_Slab({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL("https://stepup-online.net"),
  title: {
    default: "StepUp - All-in-One Business OS",
    template: "%s | StepUp Business OS",
  },
  description:
    "StepUp is a powerful all-in-one Business OS for everything from ERP to CRM to simple workspaces. Organize, manage and step up your business.",
  keywords: [
    "Business OS",
    "ERP",
    "CRM",
    "workspace",
    "business management",
    "productivity",
  ],
  openGraph: {
    title: "StepUp - All-in-One Business OS",
    description:
      "StepUp is a powerful all-in-one Business OS for everything from ERP to CRM to simple workspaces. Organize, manage and step up your business.",
    url: "https://stepup-online.net",
    siteName: "StepUp",
    images: [
      {
        url: "/og-image.png",
        width: 1200,
        height: 630,
        alt: "StepUp Business OS",
      },
    ],
    locale: "en_US",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "StepUp - All-in-One Business OS",
    description:
      "StepUp is a powerful all-in-one Business OS for everything from ERP to CRM to simple workspaces. Organize, manage and step up your business.",
    images: ["/og-image.png"],
  },
  alternates: {
    canonical: "/",
  },
};

const jsonLd = {
  "@context": "https://schema.org",
  "@type": "SoftwareApplication",
  name: "StepUp",
  operatingSystem: "Web",
  applicationCategory: "BusinessApplication",
  url: "https://stepup-online.net",
  description:
    "StepUp is a powerful all-in-one Business OS for everything from ERP to CRM to simple workspaces.",
  offers: {
    "@type": "Offer",
    price: "0",
    priceCurrency: "USD",
  },
};

export default function RootLayout({
  children,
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
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />
      </body>
    </html>
  );
}
