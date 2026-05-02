import { notFound } from "next/navigation";
import { parseSlug } from "../../../lib/seo-data";
import { SiteFrame } from "../../../components/site-frame";
import { Metadata } from "next";

interface Props {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  const params = await props.params;
  const data = parseSlug(params.slug);
  if (!data) {
    return { title: "Not Found" };
  }

  const formattedTopic = data.topic.replace(/-/g, " ");
  const formattedCity = data.city.replace(/-/g, " ");

  const title = `${formattedTopic} in ${formattedCity} | StepUp`;
  const description = `Discover the best resources and services for ${formattedTopic} in ${formattedCity}. Learn more with StepUp.`;

  return {
    title: title.replace(/\b\w/g, (c: string) => c.toUpperCase()),
    description,
  };
}

export default async function ProgrammaticSeoPage(props: Props) {
  const params = await props.params;
  const data = parseSlug(params.slug);

  if (!data) {
    notFound();
  }

  const { topic, city } = data;
  const formattedTopic = topic.replace(/-/g, " ").replace(/\b\w/g, (c: string) => c.toUpperCase());
  const formattedCity = city.replace(/-/g, " ").replace(/\b\w/g, (c: string) => c.toUpperCase());

  return (
    <SiteFrame>
      <article className="panel legal-page seo-article">
        <div className="eyebrow">StepUp Guides</div>
        <h1>
          The Ultimate Guide to {formattedTopic} in {formattedCity}
        </h1>
        <p>
          Are you looking for information about <strong>{formattedTopic}</strong> in <strong>{formattedCity}</strong>?
          You have come to the right place. StepUp provides the most comprehensive tools and resources to help you manage
          your {formattedTopic.toLowerCase()} needs effectively in {formattedCity}.
        </p>

        <h2>Why {formattedTopic} Matters in {formattedCity}</h2>
        <p>
          In a bustling area like {formattedCity}, staying on top of {formattedTopic.toLowerCase()} is crucial for business success.
          Whether you are a startup or an established enterprise, having the right systems in place ensures compliance,
          efficiency, and growth.
        </p>

        <h2>How StepUp Can Help</h2>
        <p>
          StepUp offers a suite of features specifically designed for {formattedTopic.toLowerCase()}. Our platform simplifies the
          entire process, saving you time and reducing errors. Join thousands of businesses in {formattedCity} who trust StepUp.
        </p>

        <p>
          <a className="button button-primary" href="/signup">
            Get Started with StepUp Today
          </a>
        </p>
      </article>
    </SiteFrame>
  );
}
