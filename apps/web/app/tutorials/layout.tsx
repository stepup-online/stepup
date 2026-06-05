import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "StepUp Tutorials | Learn Business Management",
  description:
    "Comprehensive guides and tutorials for managing your business efficiently.",
};

export default function TutorialsLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <div className="tutorials-layout">{children}</div>;
}
