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
    default: "StepUp | Modern Business Operating System",
    template: "%s | StepUp Business OS"
  },
  description: "StepUp is a modern Business Operating System (OS) for global businesses. Streamline operations, invoicing, finance, and team collaboration in one platform.",
  keywords: ["Business OS", "ERP", "Invoicing Software", "Business Operations", "StepUp", "SaaS", "Finance Automation"],
  authors: [{ name: "StepUp Team", url: "https://stepup-online.net" }],
  creator: "StepUp",
  openGraph: {
    type: "website",
    locale: "en_US",
    url: "https://stepup-online.net",
    title: "StepUp | Modern Business Operating System",
    description: "Streamline your business operations with StepUp Business OS.",
    siteName: "StepUp",
    images: [
      {
        url: "/og-image.jpg",
        width: 1200,
        height: 630,
        alt: "StepUp Business OS Dashboard",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "StepUp | Modern Business Operating System",
    description: "Streamline your business operations with StepUp Business OS.",
    images: ["/twitter-image.jpg"],
    creator: "@stepup_os",
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-video-preview": -1,
      "max-image-preview": "large",
      "max-snippet": -1,
    },
  },
  alternates: {
    canonical: "/"
  }
};

const jsonLd = {
  "@context": "https://schema.org",
  "@type": "SoftwareApplication",
  "name": "StepUp Business OS",
  "operatingSystem": "All",
  "applicationCategory": "BusinessApplication",
  "offers": {
    "@type": "Offer",
    "price": "0",
    "priceCurrency": "USD"
  },
  "url": "https://stepup-online.net",
  "description": "StepUp is a modern Business Operating System (OS) for global businesses.",
  "publisher": {
    "@type": "Organization",
    "name": "StepUp",
    "url": "https://stepup-online.net"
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
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />
      </body>
    </html>
  );
}
