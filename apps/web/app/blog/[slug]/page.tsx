import { SiteFrame } from "../../../components/site-frame";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  return {
    title: `${slug} | StepUp Blog`,
    description: `Read our comprehensive tutorial and guide about ${slug}. StepUp helps you manage your business.`,
    alternates: {
      canonical: `/blog/${slug}`
    }
  };
}

export default async function BlogPostPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;

  const structuredData = {
    "@context": "https://schema.org",
    "@type": "BlogPosting",
    "headline": "StepUp Blog Post: " + slug,
    "url": `https://stepup-online.net/blog/${slug}`
  };

  return (
    <SiteFrame>
      <article className="seo-article">
        <h1>{slug}</h1>
        <p>This is a dynamic blog post about {slug}. StepUp helps you step up your game.</p>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData) }}
        />
      </article>
    </SiteFrame>
  );
}
