import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "StepUp Live Chat",
  description: "Chat with StepUp support live.",
  alternates: { canonical: "/live-chat" },
  openGraph: {
    title: "StepUp Live Chat",
    description: "Chat with StepUp support live.",
    url: "https://stepup-online.net/live-chat",
    siteName: "StepUp",
    locale: "en_US",
    type: "website",
  }
};

export default function LiveChatLayout({
  children
}: Readonly<{ children: React.ReactNode }>) {
  return <>{children}</>;
}
