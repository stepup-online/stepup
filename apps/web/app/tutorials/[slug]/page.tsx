import type { Metadata } from 'next'
import { SiteFrame } from '../../../components/site-frame'

type Props = {
  params: Promise<{ slug: string }>
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params
  return {
    title: `${slug} | StepUp Tutorials`,
    description: `Learn how to master ${slug} with StepUp`,
  }
}

export default async function TutorialPage({ params }: Props) {
  const { slug } = await params
  return (
    <SiteFrame>
      <article className="panel legal-page seo-article">
        <div className="eyebrow">StepUp Tutorial</div>
        <h1>{slug}</h1>
        <p>This is a detailed tutorial about {slug}. Follow these steps to implement best practices for your business operations.</p>
      </article>
    </SiteFrame>
  )
}
