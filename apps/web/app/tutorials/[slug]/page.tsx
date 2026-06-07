import type { Metadata } from "next";
import Link from "next/link";
import { SiteFrame } from "../../../components/site-frame";
import { notFound } from "next/navigation";

export const metadata: Metadata = {
  title: "StepUp Tutorial | StepUp",
  description: "Learn how to use StepUp with our comprehensive tutorials.",
};

const tutorialsContent: Record<string, { title: string, content: string }> = {
  "getting-started": {
    title: "Getting Started with StepUp Workspace",
    content: "StepUp Workspace is designed to give you a unified view of your business. In this tutorial, we will cover how to set up your profile, invite team members, and navigate the dashboard."
  },
  "configure-gst-settings": {
    title: "How to Configure GST Settings",
    content: "Configuring your GST settings correctly is crucial for compliant invoicing. Learn how to add your GSTIN, set your default state code, and manage tax rates."
  },
  "mastering-invoicing": {
    title: "Mastering StepUp Invoicing",
    content: "StepUp's invoicing module allows you to create professional invoices in seconds. We'll show you how to add line items, apply discounts, and track payment status."
  }
};

type Props = {
  params: Promise<{ slug: string }>;
};

export default async function TutorialPostPage({ params }: Props) {
  const { slug } = await params;
  const tutorial = tutorialsContent[slug];

  if (!tutorial) {
    notFound();
  }

  return (
    <SiteFrame>
      <article className="panel legal-page seo-article">
        <div className="eyebrow">StepUp Tutorials</div>
        <h1>{tutorial.title}</h1>
        <p>{tutorial.content}</p>
        <p>
          <Link className="button button-secondary" href="/tutorials">Back to Tutorials</Link>
        </p>
      </article>
    </SiteFrame>
  );
}
