import type { Metadata } from "next";
import { SiteFrame } from "../../../components/site-frame";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  return {
    title: `${slug.replace(/-/g, " ")} | StepUp Tutorials`,
    description: `Learn how to master ${slug.replace(/-/g, " ")} with our comprehensive StepUp tutorial.`,
  };
}

export default async function TutorialPostPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  return (
    <SiteFrame>
      <article>
        <div>StepUp Tutorials</div>
        <header>
          <h1>{slug.replace(/-/g, " ")}</h1>
        </header>
        <section>
          <h2>Tutorial Overview</h2>
          <p>This comprehensive guide will walk you through the essential steps and concepts required to master {slug.replace(/-/g, " ")}.</p>
        </section>
        <section>
          <h2>Step-by-Step Instructions</h2>
          <ol>
            <li>Preparation and prerequisites.</li>
            <li>Executing the core workflow.</li>
            <li>Verifying the final results.</li>
          </ol>
        </section>
        <footer>
          <p>Follow along with our other tutorials to maximize your platform efficiency.</p>
        </footer>
      </article>
    </SiteFrame>
  );
}