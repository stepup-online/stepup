import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "next/link";
import { SiteFrame } from "../../../components/site-frame";

type Props = {
  params: Promise<{ slug: string }>;
};

const regex = /^programmatic-seo-blog-(100000|[1-9]\d{0,4})$/;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  if (!regex.test(slug)) {
    return notFound();
  }

  return {
    title: `Programmatic SEO Blog ${slug.split('-').pop()} | StepUp`,
    description: `This is a programmatic SEO blog post for ${slug}. Learn more about our amazing products.`,
    alternates: {
      canonical: `/blog/${slug}`
    }
  };
}

export default async function ProgrammaticSeoBlogPage({ params }: Props) {
  const { slug } = await params;
  if (!regex.test(slug)) {
    return notFound();
  }

  const id = slug.split('-').pop();

  return (
    <SiteFrame>
      <article className="panel legal-page seo-article">
        <div className="eyebrow">StepUp Blog</div>
        <h1>Programmatic SEO Blog {id}</h1>
        <p>
          Welcome to programmatic SEO blog post #{id}. We have over 100,000 generated articles covering every single detail about our products to ensure you can find us easily on search engines.
        </p>
        <h2>Detailed Information</h2>
        <p>
          This section contains automatically generated content designed to rank highly on search engines for specific long-tail keywords related to programmatic SEO blog {id}.
        </p>
        <p>
          <Link className="button button-primary" href="/signup">Sign up for StepUp</Link>
        </p>
      </article>
    </SiteFrame>
  );
}
