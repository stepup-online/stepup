import type { Metadata } from "next";
import Link from "next/link";
import { SiteFrame } from "../../../components/site-frame";

export const metadata: Metadata = {
  title: "Why Digital Invoicing is the Future | StepUp",
  description:
    "Discover the benefits of switching to digital invoicing for your business, from faster payments to better record keeping.",
  alternates: {
    canonical: "/blog/why-digital-invoicing"
  }
};

const benefits = [
  "Instant delivery and faster payment cycles.",
  "Automated tax calculations and reduced human error.",
  "Easy storage and retrieval for tax audits.",
  "Professional templates that build brand trust.",
  "Seamless integration with accounting software."
];

export default function WhyDigitalInvoicingPage() {
  return (
    <SiteFrame>
      <article className="panel legal-page seo-article">
        <div className="eyebrow">StepUp Blog</div>
        <h1>Why Digital Invoicing is the Future</h1>
        <p>
          Moving away from paper and spreadsheets to a dedicated digital invoicing platform is one of the easiest
          ways to modernize your business operations and improve cash flow.
        </p>
        <h2>Key Benefits</h2>
        <ul>
          {benefits.map((benefit) => (
            <li key={benefit}>{benefit}</li>
          ))}
        </ul>
        <p>
          <Link className="button button-primary" href="/signup">Get Started with StepUp</Link>
        </p>
      </article>
    </SiteFrame>
  );
}
