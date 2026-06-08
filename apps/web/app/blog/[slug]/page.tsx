import { SiteFrame } from "@/components/site-frame";
import { Metadata } from "next";
import { notFound } from "next/navigation";

type PageProps = { params: Promise<{ slug: string }> }

const validSlugs = ["gst-invoice-format-india", "how-to-create-gst-invoice"];

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const resolvedParams = await params;
  const { slug } = resolvedParams;

  if (!validSlugs.includes(slug)) {
    return {};
  }

  return {
    title: `Blog: ${slug.split('-').join(' ')}`,
    description: `Read our comprehensive guide on ${slug.split('-').join(' ')} to improve your business operations.`
  };
}

export default async function BlogPostPage({ params }: PageProps) {
  const resolvedParams = await params;

  if (!validSlugs.includes(resolvedParams.slug)) {
    notFound();
  }

  return (
    <SiteFrame>
      <article>
        <h1>Blog: {resolvedParams.slug}</h1>
        <div>
          <p>This is the definitive guide on {resolvedParams.slug}. We cover all the aspects required to achieve the best results.</p>
        </div>
      </article>
    </SiteFrame>
  );
}