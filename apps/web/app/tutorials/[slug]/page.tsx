import { Metadata } from "next";
import DOMPurify from "isomorphic-dompurify";
import { SiteFrame } from "../../../components/site-frame";

type Props = {
  params: Promise<{ slug: string }>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const title = slug.split("-").map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(" ");
  return {
    title: `How to use ${title} | StepUp Tutorials`,
    description: `Learn how to master ${title} with StepUp.`,
  };
}

export default async function ProgrammaticTutorialPage({ params }: Props) {
  const { slug } = await params;
  const title = slug.split("-").map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(" ");

  const content = `
    <h2>Step-by-step guide for ${title}</h2>
    <p>Mastering ${title} is easy with StepUp. Follow these steps:</p>
    <ol>
      <li>Sign up for StepUp</li>
      <li>Navigate to the ${title} module</li>
      <li>Configure your settings</li>
    </ol>
  `;
  const cleanContent = DOMPurify.sanitize(content);

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "HowTo",
    "name": `How to use ${title}`,
    "description": `Learn how to master ${title} with StepUp.`,
    "step": [
      {
        "@type": "HowToStep",
        "text": "Sign up for StepUp"
      },
      {
        "@type": "HowToStep",
        "text": `Navigate to the ${title} module`
      },
      {
        "@type": "HowToStep",
        "text": "Configure your settings"
      }
    ]
  };

  return (
    <SiteFrame>
      <article className="panel legal-page seo-article">
        <div className="eyebrow">StepUp Tutorials</div>
        <h1>How to use {title}</h1>
        <div dangerouslySetInnerHTML={{ __html: cleanContent }} />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />
      </article>
    </SiteFrame>
  );
}
