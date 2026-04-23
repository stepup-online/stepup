import type { Metadata } from 'next';
import { SiteFrame } from '../../../components/site-frame';

interface Props {
  params: { slug: string };
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;

  const formattedTitle = slug
    .split('-')
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');

  return {
    title: `${formattedTitle} Tutorial | StepUp Learn`,
    description: `Step-by-step tutorial on ${formattedTitle}. Learn how to implement, optimize, and master ${formattedTitle} with our comprehensive guide.`,
    alternates: {
      canonical: `/tutorials/${slug}`,
    },
  };
}

export default async function TutorialPage({ params }: Props) {
  const { slug } = await params;

  const formattedTitle = slug
    .split('-')
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');

  return (
    <SiteFrame>
      <article className="panel legal-page seo-article">
        <div className="eyebrow">StepUp Tutorials</div>
        <h1>How to Master {formattedTitle}</h1>
        <div className="prose">
          <p>
            Welcome to this comprehensive tutorial on <strong>{formattedTitle}</strong>.
            Whether you are a beginner looking to understand the basics or an experienced professional aiming to refine your skills,
            this guide will take you step-by-step through the entire process.
          </p>

          <h2>Step 1: Introduction and Setup</h2>
          <p>
            Before diving into the technical details, it's crucial to understand what {formattedTitle.toLowerCase()} entails.
            Start by defining your objectives and gathering the necessary tools.
            If you're using StepUp Business OS, ensure your environment is correctly configured to support the workflow we'll be discussing.
          </p>

          <h2>Step 2: Core Concepts</h2>
          <p>
            The foundation of {formattedTitle.toLowerCase()} lies in its core principles. We'll break down the key components:
          </p>
          <ul>
            <li><strong>Architecture:</strong> Understanding how different elements interact.</li>
            <li><strong>Execution:</strong> The practical steps to implement the concepts.</li>
            <li><strong>Optimization:</strong> Tweaking the process for maximum efficiency.</li>
          </ul>

          <h2>Step 3: Practical Implementation</h2>
          <p>
            Now let's put theory into practice. Begin by creating your first project related to {formattedTitle.toLowerCase()}.
            Follow best practices for naming conventions, modularity, and error handling.
            As you progress, test your implementation iteratively to catch and resolve issues early.
          </p>

          <h2>Step 4: Advanced Techniques</h2>
          <p>
            Once you have the basics down, you can explore advanced strategies.
            This includes automation, integrating third-party APIs, and scaling your solution to handle larger workloads.
            Always refer to the official documentation and community forums for the latest updates and advanced use cases.
          </p>

          <h2>Conclusion</h2>
          <p>
            Congratulations on completing this tutorial on {formattedTitle.toLowerCase()}!
            You now have the knowledge and tools to effectively apply these concepts in your projects.
            Continue practicing and exploring related topics to further enhance your expertise.
          </p>
        </div>
      </article>
    </SiteFrame>
  );
}
