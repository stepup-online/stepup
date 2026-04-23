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
    default: "StepUp | The Complete Business OS",
    template: "%s | StepUp",
  },
  description: "StepUp is the complete Business OS with 78 interconnected apps for communication, finance, HR, support, and operations. Start growing today.",
  keywords: ["Business OS", "ERP", "CRM", "HRMS", "StepUp", "Small Business Software"],
  openGraph: {
    title: "StepUp | The Complete Business OS",
    description: "StepUp is the complete Business OS with 78 interconnected apps for communication, finance, HR, support, and operations.",
    url: "https://stepup-online.net",
    siteName: "StepUp",
    locale: "en_US",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "StepUp | The Complete Business OS",
    description: "StepUp is the complete Business OS with 78 interconnected apps.",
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
