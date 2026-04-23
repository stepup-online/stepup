import type { Metadata } from 'next';
import { SiteFrame } from '../../../components/site-frame';

interface Props {
  params: { slug: string };
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params; // Next.js 15 requires awaiting params

  // Format slug into title (e.g., "my-awesome-post" -> "My Awesome Post")
  const formattedTitle = slug
    .split('-')
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');

  return {
    title: `${formattedTitle} | StepUp Blog`,
    description: `Read our comprehensive guide and latest insights on ${formattedTitle}. Discover actionable tips, expert tutorials, and in-depth analysis on StepUp.`,
    alternates: {
      canonical: `/blog/${slug}`,
    },
  };
}

export default async function BlogPostPage({ params }: Props) {
  const { slug } = await params;

  const formattedTitle = slug
    .split('-')
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');

  return (
    <SiteFrame>
      <article className="panel legal-page seo-article">
        <div className="eyebrow">StepUp Blog</div>
        <h1>{formattedTitle}</h1>
        <div className="prose">
          <p>
            Welcome to our comprehensive guide on <strong>{formattedTitle}</strong>.
            In today's rapidly evolving business landscape, staying updated with the latest practices is crucial.
            This article provides an in-depth look into everything you need to know about {formattedTitle.toLowerCase()}.
          </p>

          <h2>Understanding {formattedTitle}</h2>
          <p>
            The concept of {formattedTitle.toLowerCase()} has transformed how modern organizations operate.
            By leveraging advanced strategies and robust tools like StepUp Business OS, companies can streamline their processes,
            enhance productivity, and achieve scalable growth.
          </p>

          <h2>Key Benefits</h2>
          <ul>
            <li>Improved operational efficiency and reduced overhead.</li>
            <li>Enhanced compliance and accurate reporting.</li>
            <li>Streamlined workflows tailored to your business needs.</li>
            <li>Data-driven insights for informed decision-making.</li>
          </ul>

          <h2>Implementing Best Practices</h2>
          <p>
            To successfully integrate {formattedTitle.toLowerCase()} into your daily operations, it's essential to follow industry standards.
            Start by assessing your current workflows, identifying bottlenecks, and adopting an integrated platform that supports your goals.
            Regular audits and continuous training will ensure long-term success and adaptability.
          </p>

          <h2>Conclusion</h2>
          <p>
            Mastering {formattedTitle.toLowerCase()} is a journey that requires the right resources and mindset.
            With StepUp, you have the foundation to build, manage, and scale your business efficiently.
            Stay tuned for more updates and deep dives into essential business operations.
          </p>
        </div>
      </article>
    </SiteFrame>
  );
}
