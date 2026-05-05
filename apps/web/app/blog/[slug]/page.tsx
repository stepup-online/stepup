import { notFound } from 'next/navigation';
import { Metadata } from 'next';

type Props = {
  params: Promise<{ slug: string }>;
};

const TOTAL_BLOGS = 50000;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;

  const match = slug.match(/^blog-(\d+)$/);
  if (!match) {
    return {};
  }

  const id = parseInt(match[1], 10);
  if (id < 1 || id > TOTAL_BLOGS) {
    return {};
  }

  return {
    title: `Blog ${id} | StepUp`,
    description: `This is the comprehensive blog post ${id} on StepUp. Learn more about our platform and services.`,
  };
}

export default async function BlogPostPage({ params }: Props) {
  const { slug } = await params;

  const match = slug.match(/^blog-(\d+)$/);
  if (!match) {
    notFound();
  }

  const id = parseInt(match[1], 10);
  if (id < 1 || id > TOTAL_BLOGS) {
    notFound();
  }

  return (
    <div className="container mx-auto py-12 px-4">
      <article className="prose lg:prose-xl mx-auto">
        <h1>Blog Post {id}</h1>
        <p>
          Welcome to blog post {id}. This post is part of our massive content library
          designed to provide valuable insights and information to our users.
        </p>
        <h2>Section 1</h2>
        <p>
          Here is some detailed content for section 1. We cover a variety of topics
          to ensure you have the best resources available.
        </p>
        <h2>Section 2</h2>
        <p>
          More information is provided in section 2. Thank you for reading blog post {id}.
        </p>
      </article>
    </div>
  );
}
