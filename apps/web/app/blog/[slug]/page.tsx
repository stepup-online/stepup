import type { Metadata } from "next";
import { SiteFrame } from "../../../components/site-frame";

export const metadata: Metadata = {
  title: "StepUp Business Blogs & Insights",
  description: "Read our comprehensive blogs. Join 100000+ readers learning about business.",
};

export default function BlogPost() {
  return (
    <SiteFrame>
      <article className="panel legal-page seo-article">
        <div className="eyebrow">StepUp Blog</div>
        <h1 className="capitalize">Ultimate Business Guide</h1>
        <p>Welcome to the ultimate guide. Here you will find in-depth insights and strategies.</p>
        <div className="mt-8">
          <p>This is one of our 100000+ high-quality blogs designed to help you step up your business game.</p>
        </div>
      </article>
    </SiteFrame>
  );
}
