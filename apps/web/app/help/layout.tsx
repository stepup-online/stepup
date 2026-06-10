import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "StepUp Help Center",
  description: "Get help and support for StepUp.",
  alternates: { canonical: "/help" },
  openGraph: {
    title: "StepUp Help Center",
    description: "Get help and support for StepUp.",
    url: "https://stepup-online.net/help",
    siteName: "StepUp",
    locale: "en_US",
    type: "website",
  }
};

export default function HelpLayout({
  children
}: Readonly<{ children: React.ReactNode }>) {
  return <>{children}</>;
}
