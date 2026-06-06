import type { Metadata } from "next";
import { SiteFrame } from "../../../components/site-frame";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  return {
    title: `${slug.replace(/-/g, " ")} | StepUp Blog`,
    description: `Read more about ${slug.replace(/-/g, " ")} on the StepUp Blog.`,
  };
}

export default async function BlogPostPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  return (
    <SiteFrame>
      <article>
        <div>StepUp Blog</div>
        <header>
          <h1>{slug.replace(/-/g, " ")}</h1>
        </header>
        <section>
          <h2>Introduction</h2>
          <p>Explore the details, insights, and comprehensive guides regarding {slug.replace(/-/g, " ")}.</p>
        </section>
        <section>
          <h2>Key Takeaways</h2>
          <ul>
            <li>Essential aspects and overview of {slug.replace(/-/g, " ")}.</li>
            <li>Practical applications and step-by-step methods.</li>
            <li>Common mistakes and best practices.</li>
          </ul>
        </section>
        <footer>
          <p>For more detailed business OS guides, keep checking the StepUp Blog.</p>
        </footer>
      </article>
    </SiteFrame>
  );
}