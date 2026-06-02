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
    default: "StepUp Business OS",
    template: "%s | StepUp Business OS",
  },
  description:
    "StepUp Business OS provides everything you need to run your business: invoicing, accounting, GST compliance, HR, and more.",
  keywords: [
    "business os",
    "gst billing software",
    "accounting software",
    "inventory management",
    "hr payroll software",
    "india gst",
  ],
  authors: [{ name: "StepUp" }],
  creator: "StepUp",
  publisher: "StepUp",
  formatDetection: {
    email: false,
    address: false,
    telephone: false,
  },
  alternates: {
    canonical: "/",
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
  openGraph: {
    type: "website",
    locale: "en_IN",
    url: "https://stepup-online.net",
    title: "StepUp Business OS",
    description:
      "StepUp Business OS provides everything you need to run your business: invoicing, accounting, GST compliance, HR, and more.",
    siteName: "StepUp Business OS",
  },
  twitter: {
    card: "summary_large_image",
    title: "StepUp Business OS",
    description:
      "StepUp Business OS provides everything you need to run your business: invoicing, accounting, GST compliance, HR, and more.",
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
      </body>
    </html>
  );
}
