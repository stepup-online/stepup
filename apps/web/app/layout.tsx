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
    template: "%s | StepUp",
    default: "StepUp Business OS | Finance, HR, Mail, Docs in one platform",
  },
  description:
    "StepUp Business OS foundation dashboard. The all-in-one platform for managing GST invoices, payroll, HR, internal communication, analytics, and business automation in India.",
  keywords: [
    "business os",
    "gst invoice generator",
    "hr software",
    "payroll management",
    "business analytics",
    "startup tools",
    "india sme software",
  ],
  alternates: {
    canonical: "/",
  },
  openGraph: {
    title: "StepUp Business OS",
    description:
      "The all-in-one platform for managing GST invoices, payroll, HR, internal communication, analytics, and business automation.",
    url: "https://stepup-online.net",
    siteName: "StepUp",
    locale: "en_IN",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "StepUp Business OS",
    description: "The all-in-one platform for managing your business.",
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
