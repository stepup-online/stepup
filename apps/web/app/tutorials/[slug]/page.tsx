import type { Metadata } from 'next';
import { SiteFrame } from '../../../components/site-frame';
import { notFound } from 'next/navigation';

interface Props {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const resolvedParams = await params;
  const { slug } = resolvedParams;
  const title = slug.replace(/-/g, ' ').replace(/\b\w/g, l => l.toUpperCase());

  return {
    title: `${title} Tutorial | StepUp`,
    description: `Comprehensive guide and tutorial on ${title}. Learn everything about ${title} with StepUp Business OS.`,
    alternates: {
      canonical: `/tutorials/${slug}`,
    },
    openGraph: {
      title: `${title} Tutorial | StepUp`,
      description: `Comprehensive guide and tutorial on ${title}. Learn everything about ${title} with StepUp Business OS.`,
      type: 'article',
    },
  };
}

export default async function TutorialPage({ params }: Props) {
  const resolvedParams = await params;
  const { slug } = resolvedParams;

  if (!slug) {
    notFound();
  }

  const title = slug.replace(/-/g, ' ').replace(/\b\w/g, l => l.toUpperCase());

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Article',
    headline: `${title} Tutorial`,
    description: `Comprehensive guide and tutorial on ${title}.`,
    author: {
      '@type': 'Organization',
      name: 'StepUp',
    },
    publisher: {
      '@type': 'Organization',
      name: 'StepUp',
      logo: {
        '@type': 'ImageObject',
        url: 'https://stepup-online.net/logo.png',
      },
    },
  };

  return (
    <SiteFrame>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <article className="panel legal-page seo-article">
        <div className="eyebrow">StepUp Tutorials</div>
        <h1>{title}</h1>
        <p>
          Welcome to the comprehensive guide on <strong>{title}</strong>. This tutorial covers everything you need to know about {title} to rank highly and provide massive value.
        </p>

        <h2>Introduction to {title}</h2>
        <p>
          Understanding {title} is crucial for modern business operations. In this guide, we break down the core concepts and practical applications.
        </p>

        <h2>Step-by-Step Guide</h2>
        <ol className="seo-steps">
          <li>Understand the fundamentals of {title}.</li>
          <li>Set up your environment for {title}.</li>
          <li>Apply best practices for {title}.</li>
          <li>Optimize and scale your {title} implementation.</li>
        </ol>

        <h2>Conclusion</h2>
        <p>
          By following this tutorial, you now have a solid understanding of {title}. Continue exploring StepUp for more business OS tools and guides.
        </p>
      </article>
    </SiteFrame>
  );
}
