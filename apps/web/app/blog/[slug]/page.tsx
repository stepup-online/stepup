import { Metadata } from "next";

type Props = {
  params: Promise<{ slug: string }>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const slug = (await params).slug;
  const title = slug
    .replace(/-/g, " ")
    .replace(/\b\w/g, (c) => c.toUpperCase());
  return {
    title: `${title} | StepUp Blog`,
    description: `Read about ${title} and learn how to improve your business operations with StepUp Business OS.`,
    openGraph: {
      title: `${title} | StepUp Blog`,
      description: `Read about ${title} and learn how to improve your business operations with StepUp Business OS.`,
      type: "article",
    },
  };
}

export default async function BlogPost({ params }: Props) {
  const slug = (await params).slug;
  const title = slug
    .replace(/-/g, " ")
    .replace(/\b\w/g, (c) => c.toUpperCase());

  return (
    <article className="max-w-4xl mx-auto px-4 py-16">
      <header className="mb-10 text-center">
        <h1 className="text-4xl font-bold tracking-tight text-gray-900 mb-4">
          {title}
        </h1>
        <p className="text-lg text-gray-600">
          In-depth insights and strategies for modern businesses.
        </p>
      </header>
      <div className="prose prose-lg mx-auto">
        <p>
          Welcome to our comprehensive guide on <strong>{title}</strong>. In
          today's fast-paced business environment, staying ahead means
          understanding the nuances of everything from operations to scaling
          effectively.
        </p>
        <h2>Why {title} Matters</h2>
        <p>
          Implementing strong practices around this topic can transform how your
          organization functions. StepUp Business OS provides the tools to
          manage these processes seamlessly in one unified platform.
        </p>
        <h2>Best Practices</h2>
        <ul>
          <li>Establish clear goals and metrics.</li>
          <li>Leverage automation tools in your workspace.</li>
          <li>Continuously review and iterate your approach.</li>
        </ul>
      </div>
    </article>
  );
}
