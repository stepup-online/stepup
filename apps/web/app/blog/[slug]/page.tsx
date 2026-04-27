import { Metadata } from 'next';
import Link from 'next/link';
import { SiteFrame } from '../../../components/site-frame';
import { parsePseoSlug } from '../../../lib/pseo-engine';

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const { titleWords } = parsePseoSlug(slug);

  return {
    title: `${titleWords} | StepUp Blog`,
    description: `Read our comprehensive guide on ${titleWords}. Learn how StepUp can help you optimize your workflows.`,
    alternates: {
      canonical: `/blog/${slug}`
    }
  };
}

export default async function PseoBlogPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const { industry, role, competitor, feature, titleWords } = parsePseoSlug(slug);

  return (
    <SiteFrame>
      <article className="panel legal-page seo-article">
        <div className="eyebrow">StepUp Blog</div>
        <h1>{titleWords}</h1>
        <p>
          Welcome to our detailed guide on <strong>{titleWords}</strong>.
          As a {role} in the {industry} sector, leveraging {feature} capabilities can significantly improve your operations.
        </p>
        <h2>Why {feature} matters in {industry}</h2>
        <p>
          Modern {industry} companies are moving faster than ever. When evaluating tools like {competitor}, it's essential to consider how comprehensive your {feature} solution truly is. StepUp provides an integrated platform designed to scale with your needs.
        </p>
        <h2>The role of a {role}</h2>
        <p>
          Every {role} knows that efficiency is key. By adopting advanced {feature} software, you can automate manual tasks and focus on strategic growth. Unlike {competitor}, StepUp ensures your entire workspace is connected.
        </p>
        <p>
          <Link className="button button-primary" href="/signup">Get Started with StepUp Today</Link>
        </p>
      </article>
    </SiteFrame>
  );
}
