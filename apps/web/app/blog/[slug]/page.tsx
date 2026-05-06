import { notFound } from 'next/navigation';
import { Metadata } from 'next';

type Props = {
  params: Promise<{ slug: string }>;
};

// For 100,000+ programmatic SEO posts, we validate the format instead of a small Set.
// Let's assume the slugs are "post-0" to "post-100000" or other programmatic names.
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;

  // Basic validation to prevent Content Spoofing. Only allow specific formats.
  if (!slug.match(/^(post-\d+|[a-z0-9-]+)$/)) {
    return { title: 'Not Found' };
  }

  const title = slug.split('-').map(word => word.charAt(0).toUpperCase() + word.slice(1)).join(' ');

  return {
    title: `${title} | StepUp Blog`,
    description: `Read the complete guide and review about ${title.toLowerCase()} on the StepUp blog. Learn everything you need to know.`,
    openGraph: {
      title: `${title} | StepUp Blog`,
      description: `Read the complete guide and review about ${title.toLowerCase()} on the StepUp blog.`,
      type: 'article',
    }
  };
}

export default async function BlogPost({ params }: Props) {
  const { slug } = await params;

  // Basic validation
  if (!slug.match(/^(post-\d+|[a-z0-9-]+)$/)) {
    notFound();
  }

  const title = slug.split('-').map(word => word.charAt(0).toUpperCase() + word.slice(1)).join(' ');

  // Programmatic content generation based on the slug
  return (
    <article className="container mx-auto px-4 py-12 max-w-4xl">
      <header className="mb-10">
        <h1 className="text-4xl md:text-5xl font-bold mb-4 text-gray-900">{title}</h1>
        <p className="text-xl text-gray-600">
          Everything you need to know about {title.toLowerCase()} in 2024.
        </p>
      </header>

      <div className="prose lg:prose-xl max-w-none text-gray-800">
        <h2>Introduction</h2>
        <p>
          Welcome to our comprehensive guide on <strong>{title.toLowerCase()}</strong>.
          Whether you are a beginner or looking for advanced tips, this post covers all aspects of {title.toLowerCase()} to help you succeed.
        </p>

        <h2>Why {title} Matters</h2>
        <p>
          In today's fast-paced environment, understanding {title.toLowerCase()} is crucial for maximizing efficiency and staying ahead of the curve.
          Many professionals are adopting new strategies to incorporate {title.toLowerCase()} into their daily workflows.
        </p>

        <h2>Key Benefits</h2>
        <ul>
          <li>Improved productivity and streamlined processes.</li>
          <li>Better insights and data-driven decision making.</li>
          <li>Cost reduction through optimization.</li>
        </ul>

        <h2>Conclusion</h2>
        <p>
          Mastering {title.toLowerCase()} takes time, but the rewards are substantial.
          Stay tuned to the StepUp blog for more tutorials and deep dives.
        </p>
      </div>
    </article>
  );
}
