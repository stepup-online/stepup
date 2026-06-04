import type { Metadata } from "next";
import Link from "next/link";
import { SiteFrame } from "../../../components/site-frame";

type Props = {
  params: Promise<{ slug: string }>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const resolvedParams = await params;
  const { slug } = resolvedParams;
  const formattedTitle = slug
    .split("-")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");

  return {
    title: `${formattedTitle} | StepUp Blog`,
    description: `Comprehensive guide and tutorial on ${formattedTitle}. Learn everything you need to know about ${formattedTitle} with StepUp.`,
    alternates: {
      canonical: `/blog/${slug}`
    }
  };
}

export default async function BlogPostPage({ params }: Props) {
  const resolvedParams = await params;
  const { slug } = resolvedParams;
  const formattedTitle = slug
    .split("-")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");

  return (
    <SiteFrame>
      <article className="panel max-w-3xl mx-auto p-8 seo-article">
        <div className="eyebrow text-sm font-semibold text-blue-600 mb-2 tracking-wider uppercase">
          StepUp Blog
        </div>
        <h1 className="text-4xl font-bold mb-6">{formattedTitle}</h1>

        <div className="prose prose-lg max-w-none text-gray-700">
          <p className="lead text-xl mb-8">
            Welcome to our comprehensive guide on {formattedTitle}. In this extensive tutorial, we will cover
            everything you need to know to master this topic and leverage it for your business growth.
          </p>

          <h2 className="text-2xl font-bold mt-8 mb-4">Introduction to {formattedTitle}</h2>
          <p className="mb-4">
            Understanding {formattedTitle} is crucial for modern businesses. Whether you are just starting out
            or looking to scale, mastering these concepts will provide a solid foundation for your operations.
          </p>

          <h2 className="text-2xl font-bold mt-8 mb-4">Key Concepts and Best Practices</h2>
          <p className="mb-4">
            To get the most out of {formattedTitle}, it's important to follow industry best practices.
            This involves proper planning, execution, and continuous monitoring of your strategies.
          </p>
          <ul className="list-disc pl-6 mb-6 space-y-2">
            <li>Define clear objectives for your implementation.</li>
            <li>Utilize the right tools and platforms to automate processes.</li>
            <li>Regularly review and optimize your approach based on analytics.</li>
          </ul>

          <h2 className="text-2xl font-bold mt-8 mb-4">Next Steps</h2>
          <p className="mb-6">
            Ready to dive deeper? Explore our other resources or start implementing what you've learned today
            with StepUp's comprehensive suite of tools.
          </p>

          <div className="mt-12 pt-8 border-t">
            <Link
              className="inline-flex items-center justify-center px-6 py-3 border border-transparent text-base font-medium rounded-md text-white bg-blue-600 hover:bg-blue-700 transition-colors"
              href="/workspace"
            >
              Explore StepUp Workspace
            </Link>
          </div>
        </div>
      </article>
    </SiteFrame>
  );
}
