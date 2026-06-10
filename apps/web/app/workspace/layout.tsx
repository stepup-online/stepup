import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "StepUp Workspace",
  description: "Access your StepUp workspace.",
  alternates: { canonical: "/workspace" },
  openGraph: {
    title: "StepUp Workspace",
    description: "Access your StepUp workspace.",
    url: "https://stepup-online.net/workspace",
    siteName: "StepUp",
    locale: "en_US",
    type: "website",
  }
};

export default function WorkspaceLayout({
  children
}: Readonly<{ children: React.ReactNode }>) {
  return <>{children}</>;
}
