import type { Metadata } from "next";
import Link from "next/link";
import { SiteFrame } from "../../components/site-frame";

export const metadata: Metadata = {
  title: "Tutorials | StepUp",
  description: "Learn how to use StepUp efficiently to manage your business operations.",
  alternates: {
    canonical: "/tutorials"
  }
};

export default function TutorialsIndexPage() {
  const upcomingTutorials = [
    { slug: "getting-started", title: "Getting Started with StepUp", description: "Learn the basics of setting up your StepUp workspace." },
    { slug: "advanced-gst", title: "Advanced GST Invoicing", description: "Master GST invoicing and automated tax calculations." }
  ];

  return (
    <SiteFrame>
      <div className="panel">
        <div className="eyebrow">StepUp Learning</div>
        <h1>StepUp Tutorials</h1>
        <p>Explore our library of tutorials and guides to master StepUp.</p>
        <div className="grid gap-4 mt-8">
          {upcomingTutorials.map((t) => (
            <div key={t.slug} className="card border p-4">
              <h2><Link href={`/tutorials/${t.slug}`}>{t.title}</Link></h2>
              <p>{t.description}</p>
            </div>
          ))}
        </div>
      </div>
    </SiteFrame>
  );
}