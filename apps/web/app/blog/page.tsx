import { SiteFrame } from "@/components/site-frame";

export default function BlogIndex() {
  return (
    <SiteFrame>
      <section>
        <h1>StepUp Blog</h1>
        <p>Explore our latest articles, insights, and guides to help you grow your business.</p>
        <div>
          <article>
            <h2><a href="/blog/gst-invoice-format-india">GST Invoice Format in India</a></h2>
            <p>Learn about the proper GST invoice format.</p>
          </article>
          <article>
            <h2><a href="/blog/how-to-create-gst-invoice">How to Create a GST Invoice</a></h2>
            <p>A step-by-step guide to creating your first GST invoice.</p>
          </article>
        </div>
      </section>
    </SiteFrame>
  );
}