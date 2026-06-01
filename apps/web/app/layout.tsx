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
  title: "StepUp - Complete Business Operating System",
  description:
    "StepUp is the all-in-one Business OS for invoices, payroll, CRM, inventory, HR, project management, and everything your business needs to grow.",
  keywords: [
    "business os",
    "erp software",
    "business management software",
    "invoice software",
    "payroll software",
    "crm",
    "inventory management",
    "hr software",
    "project management",
    "stepup",
  ],
  openGraph: {
    title: "StepUp - Complete Business Operating System",
    description:
      "StepUp is the all-in-one Business OS for invoices, payroll, CRM, inventory, HR, project management, and everything your business needs to grow.",
    url: "https://stepup-online.net",
    siteName: "StepUp",
    images: [
      {
        url: "/og-image.jpg",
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
    title: "StepUp - Complete Business Operating System",
    description:
      "StepUp is the all-in-one Business OS for invoices, payroll, CRM, inventory, HR, project management, and everything your business needs to grow.",
    images: ["/og-image.jpg"],
  },
  alternates: {
    canonical: "/",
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
