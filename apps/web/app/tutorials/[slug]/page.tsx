import { notFound } from "next/navigation";
import type { Metadata } from "next";
import Link from "next/link";
import { SiteFrame } from "../../../components/site-frame";
import { getSeoPostBySlug } from "../../../lib/seo-data";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const post = getSeoPostBySlug(slug);

  if (!post) {
    return {};
  }

  return {
    title: `${post.title} | StepUp Tutorials`,
    description: `Complete ${post.title.toLowerCase()} with our step-by-step tutorial. Learn about ${post.subject.replace(/-/g, " ")} and improve your compliance today.`,
    alternates: {
      canonical: `/tutorials/${post.slug}`
    }
  };
}

export default async function TutorialPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const post = getSeoPostBySlug(slug);

  if (!post) {
    notFound();
  }

  const subjectText = post.subject.replace(/-/g, " ");
  const actionText = post.action.replace(/-/g, " ");
  const targetText = post.target.replace(/-/g, " ");

  return (
    <SiteFrame>
      <article className="panel legal-page seo-article">
        <div className="eyebrow">StepUp Tutorials</div>
        <h1>{post.title}</h1>
        <p>
          Welcome to our comprehensive {actionText} on {subjectText} specifically tailored {targetText}.
          Understanding the nuances of GST compliance is crucial, and this resource is designed to help you navigate
          the complexities with ease.
        </p>

        <h2>Why {subjectText} matters</h2>
        <p>
          Proper handling of {subjectText} ensures that you remain compliant with tax authorities, avoiding unnecessary
          penalties and smoothing out your operational workflows. Whether you are dealing with input tax credits,
          invoicing, or e-way bills, staying updated is your best defense against compliance issues.
        </p>

        <h2>Key steps in this {actionText}</h2>
        <ul>
          <li>Review the latest regulations concerning {subjectText}.</li>
          <li>Ensure all mandatory fields and documents are correctly maintained.</li>
          <li>Use automated tools to calculate rates and formats without error.</li>
          <li>Keep an audit trail to support any future reconciliations or refunds.</li>
        </ul>

        <h2>Next steps {targetText}</h2>
        <p>
          Now that you understand the basics of this {actionText}, it is time to put it into practice. Use our free
          tools to generate compliant documents in seconds.
        </p>

        <p>
          <Link className="button button-primary" href="/gst-invoice">Open the free GST invoice generator</Link>
        </p>
      </article>
    </SiteFrame>
  );
}
