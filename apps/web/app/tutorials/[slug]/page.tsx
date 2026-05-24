import type { Metadata } from "next";
import Link from "next/link";
import { SiteFrame } from "../../../components/site-frame";

type Props = {
  params: Promise<{ slug: string }>;
};

// Generates dynamic rich SEO metadata for each of the 100,000+ programmatic pages
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;

  // Convert slug back to readable title format
  // Example: "how-to-manage-payroll-management-1" -> "How To Manage Payroll Management 1"
  const formattedTitle = slug
    .split("-")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");

  const description = `Comprehensive guide and tutorial on ${formattedTitle}. Learn everything you need to know to optimize your business operations with StepUp Business OS.`;

  return {
    title: `${formattedTitle} | StepUp Tutorials`,
    description,
    keywords: [
      slug.replace(/-/g, ", "),
      "stepup tutorial",
      "business guide",
      "startup guide",
    ],
    alternates: {
      canonical: `/tutorials/${slug}`,
    },
    openGraph: {
      title: `${formattedTitle} | StepUp Tutorials`,
      description,
      type: "article",
      url: `https://stepup-online.net/tutorials/${slug}`,
    },
  };
}

export default async function TutorialPage({ params }: Props) {
  const { slug } = await params;

  // Format the slug for display
  const words = slug.split("-");

  // Check if there's a trailing number from our sitemap generator logic
  const lastWord = words[words.length - 1];
  const hasIndex = !isNaN(Number(lastWord));

  const titleWords = hasIndex ? words.slice(0, -1) : words;
  const index = hasIndex ? lastWord : "";

  const formattedTitle = titleWords
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");

  const topicCategory =
    titleWords.length > 2 ? titleWords.slice(0, 2).join(" ") : "Business Guide";

  return (
    <SiteFrame>
      <article className="panel legal-page seo-article">
        <div className="eyebrow">
          StepUp Academy {index ? `· Lesson ${index}` : ""}
        </div>
        <h1>{formattedTitle}</h1>

        <p className="lead">
          Welcome to the comprehensive guide on {formattedTitle.toLowerCase()}.
          In this tutorial, we will explore the best practices, common pitfalls,
          and the most effective strategies to implement this in your modern
          business workflow.
        </p>

        <h2>Understanding the fundamentals of {topicCategory}</h2>
        <p>
          Before diving deep into the specifics, it is essential to understand
          why this matters for growing businesses. Effective management in this
          area can reduce operational overhead by up to 30% and significantly
          improve team compliance.
        </p>

        <ul>
          <li>Streamlines daily operations and reduces manual entry</li>
          <li>Ensures compliance with local and federal regulations</li>
          <li>Provides actionable insights through real-time data</li>
          <li>Scales seamlessly as your headcount grows</li>
        </ul>

        <h2>Step-by-step implementation</h2>
        <p>
          Getting started is often the hardest part. Follow these standard
          procedures to deploy this framework within your organization:
        </p>

        <ol className="seo-steps">
          <li>
            <strong>Audit your current process:</strong> Document where the
            bottlenecks are occurring today.
          </li>
          <li>
            <strong>Consolidate your tools:</strong> Move away from fragmented
            spreadsheets into a unified Business OS.
          </li>
          <li>
            <strong>Train your team:</strong> Ensure all stakeholders understand
            the new standard operating procedure.
          </li>
          <li>
            <strong>Monitor and iterate:</strong> Review the analytics dashboard
            weekly to catch anomalies early.
          </li>
        </ol>

        <h2>Common mistakes to avoid</h2>
        <p>
          A frequent mistake companies make is treating this as a one-time
          project rather than an ongoing operational muscle. Do not set it up
          and forget it; assign a clear owner to maintain the system.
          Furthermore, ensure you are not relying on legacy disconnected tools
          which lead to data silos and duplicate data entry.
        </p>

        <div
          className="cta-box"
          style={{
            marginTop: "3rem",
            padding: "2rem",
            backgroundColor: "var(--color-background-elevated)",
            borderRadius: "var(--radius-lg)",
          }}
        >
          <h3>Ready to automate this workflow?</h3>
          <p>
            StepUp Business OS provides all the tools out-of-the-box to manage{" "}
            {formattedTitle.toLowerCase()}
            without the headache of integrating multiple software vendors.
          </p>
          <p>
            <Link className="button button-primary" href="/signup">
              Start your free trial
            </Link>
          </p>
        </div>
      </article>
    </SiteFrame>
  );
}
