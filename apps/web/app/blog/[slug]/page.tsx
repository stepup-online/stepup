import type { Metadata } from "next";
import Link from "next/link";
import { SiteFrame } from "../../../components/site-frame";

type Props = {
  params: Promise<{ slug: string }>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const title = slug.replace(/-/g, " ").replace(/\b\w/g, c => c.toUpperCase());
  return {
    title: `${title} | StepUp Blog`,
    description: `Read about ${title} and explore business strategies with StepUp.`,
    alternates: {
      canonical: `/blog/${slug}`
    }
  };
}

export default async function BlogPostPage({ params }: Props) {
  const { slug } = await params;
  const title = slug.replace(/-/g, " ").replace(/\b\w/g, c => c.toUpperCase());

  return (
    <SiteFrame>
      <article className="panel seo-article">
        <div className="eyebrow">StepUp Blog</div>
        <h1>{title}</h1>
        <p className="lead">
          This comprehensive guide explores the core concepts of {title}. Understanding these fundamentals ensures strong operational efficiency for your business.
        </p>
        <h2>Introduction to {title}</h2>
        <p>
          Managing workflows accurately is vital for scaling. We focus on reliable data management, compliance tracking, and structured reporting to maintain visibility across departments.
        </p>
        <h2>Key Components</h2>
        <ul>
          <li>Strategic planning and goal alignment.</li>
          <li>Real-time tracking of operational metrics.</li>
          <li>Regulatory compliance and standardized procedures.</li>
        </ul>
        <h2>Best Practices</h2>
        <p>
          Implementation requires consistent monitoring and regular audits. Automating routine tasks where possible reduces error margins and speeds up delivery cycles.
        </p>
        <p className="mt-8">
          <Link className="button button-primary" href="/blog">Return to Blog</Link>
        </p>
      </article>
    </SiteFrame>
  );
}
