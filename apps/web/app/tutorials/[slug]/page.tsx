import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "next/link";
import { SiteFrame } from "../../../components/site-frame";

type Props = {
  params: Promise<{ slug: string }>;
};

const regex = /^programmatic-seo-tutorial-(100000|[1-9]\d{0,4})$/;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  if (!regex.test(slug)) {
    return notFound();
  }

  return {
    title: `Programmatic SEO Tutorial ${slug.split('-').pop()} | StepUp`,
    description: `This is a programmatic SEO tutorial post for ${slug}. Master new skills with our in-depth guides.`,
    alternates: {
      canonical: `/tutorials/${slug}`
    }
  };
}

export default async function ProgrammaticSeoTutorialPage({ params }: Props) {
  const { slug } = await params;
  if (!regex.test(slug)) {
    return notFound();
  }

  const id = slug.split('-').pop();

  return (
    <SiteFrame>
      <article className="panel legal-page seo-article">
        <div className="eyebrow">StepUp Tutorials</div>
        <h1>Programmatic SEO Tutorial {id}</h1>
        <p>
          Welcome to programmatic SEO tutorial #{id}. Dive deep into the technical details and learn how to use our tools effectively. This tutorial is part of our massive collection.
        </p>
        <h2>Step-by-Step Guide</h2>
        <p>
          Follow these automatically generated steps to achieve success with programmatic SEO tutorial {id}. Our comprehensive guides are built for you to rank top.
        </p>
        <p>
          <Link className="button button-primary" href="/signup">Start using StepUp</Link>
        </p>
      </article>
    </SiteFrame>
  );
}
