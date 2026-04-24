import { notFound } from "next/navigation";
import { appCategories } from "@stepup/app-registry";

export const dynamicParams = true;

export async function generateStaticParams() {
  return appCategories.map((category) => ({
    slug: category.id,
  }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const category = appCategories.find((c) => c.id === slug);

  if (!category) {
    return { title: 'Solution Not Found' };
  }

  return {
    title: `${category.name} Solutions | StepUp`,
    description: `Discover how StepUp's ${category.name.toLowerCase()} solutions can help your business. ${category.description}`,
  };
}

export default async function SolutionPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const category = appCategories.find((c) => c.id === slug);

  if (!category) {
    notFound();
  }

  return (
    <div className="container mx-auto px-4 py-16 max-w-4xl">
      <h1 className="text-4xl font-bold mb-4">{category.name} Solutions</h1>
      <p className="text-xl text-gray-600 mb-8">{category.description}</p>

      <div className="prose lg:prose-xl">
        <h2>Transform Your {category.name} Workflows</h2>
        <p>
          StepUp provides a comprehensive suite of tools designed specifically for
          <strong> {category.name.toLowerCase()}</strong>. Our platform integrates seamlessly
          with your existing processes, allowing you to streamline operations and boost productivity.
        </p>

        <h2>Key Features</h2>
        <ul>
          <li>Advanced automation for repetitive tasks</li>
          <li>Real-time analytics and reporting</li>
          <li>Seamless integrations with third-party tools</li>
          <li>Enterprise-grade security and compliance</li>
        </ul>

        <h2>Get Started Today</h2>
        <p>
          Join thousands of businesses that trust StepUp for their {category.name.toLowerCase()} needs.
          Sign up for a free trial or contact our sales team to learn more.
        </p>
      </div>
    </div>
  );
}
