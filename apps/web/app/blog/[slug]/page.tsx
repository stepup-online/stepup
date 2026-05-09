import type { Metadata } from 'next'
import { SiteFrame } from '../../../components/site-frame'

type Props = {
  params: Promise<{ slug: string }>
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params
  return {
    title: `${slug} | StepUp Blog`,
    description: `Read our comprehensive guide on ${slug}`,
  }
}

export default async function BlogPostPage({ params }: Props) {
  const { slug } = await params
  return (
    <SiteFrame>
      <article className="panel legal-page seo-article">
        <div className="eyebrow">StepUp Blog</div>
        <h1>{slug}</h1>
        <p>Welcome to our comprehensive article: {slug}. We provide deep insights and actionable steps to help your business grow.</p>
      </article>
    </SiteFrame>
  )
}
