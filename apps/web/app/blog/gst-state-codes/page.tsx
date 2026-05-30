import type { Metadata } from "next";
import Link from "next/link";
import { SiteFrame } from "../../../components/site-frame";
import { JsonLd } from "../../../components/json-ld";

export const metadata: Metadata = {
  title: "Complete List of GST State Codes in India (2024) | StepUp",
  description:
    "Find the complete list of 2-digit GST state codes used in GSTIN. Learn how state codes determine CGST, SGST, and IGST for your invoices.",
  alternates: {
    canonical: "/blog/gst-state-codes",
  },
};

const stateCodes = [
  { code: "01", name: "Jammu and Kashmir" },
  { code: "02", name: "Himachal Pradesh" },
  { code: "03", name: "Punjab" },
  { code: "04", name: "Chandigarh" },
  { code: "05", name: "Uttarakhand" },
  { code: "06", name: "Haryana" },
  { code: "07", name: "Delhi" },
  { code: "08", name: "Rajasthan" },
  { code: "09", name: "Uttar Pradesh" },
  { code: "10", name: "Bihar" },
  { code: "27", name: "Maharashtra" },
  { code: "29", name: "Karnataka" },
  { code: "33", name: "Tamil Nadu" },
];

export default function GstStateCodesPage() {
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: "Complete List of GST State Codes in India (2024)",
    description:
      "Find the complete list of 2-digit GST state codes used in GSTIN. Learn how state codes determine CGST, SGST, and IGST for your invoices.",
    author: {
      "@type": "Organization",
      name: "StepUp",
    },
    publisher: {
      "@type": "Organization",
      name: "StepUp",
      logo: {
        "@type": "ImageObject",
        url: "https://stepup-online.net/logo.png",
      },
    },
    mainEntityOfPage: {
      "@type": "WebPage",
      "@id": "https://stepup-online.net/blog/gst-state-codes",
    },
  };

  return (
    <SiteFrame>
      <JsonLd data={jsonLd} />
      <article className="panel legal-page seo-article">
        <div className="eyebrow">StepUp Blog</div>
        <h1>Complete List of GST State Codes in India</h1>
        <p>
          Every GSTIN (Goods and Services Tax Identification Number) in India is
          a 15-digit alphanumeric code. The first two digits represent the state
          code. Knowing the correct state code is essential for generating GST
          invoices correctly and calculating whether CGST + SGST or IGST
          applies.
        </p>

        <h2>Why are GST State Codes Important?</h2>
        <p>
          State codes determine the place of supply. If the supplier and buyer
          have the same state code, the transaction is intra-state, and CGST
          (Central GST) and SGST (State GST) are applied. If the state codes are
          different, the transaction is inter-state, and IGST (Integrated GST)
          is applied.
        </p>

        <h2>Common GST State Codes</h2>
        <table className="data-table">
          <thead>
            <tr>
              <th>State Code</th>
              <th>State/UT Name</th>
            </tr>
          </thead>
          <tbody>
            {stateCodes.map((state) => (
              <tr key={state.code}>
                <td>{state.code}</td>
                <td>{state.name}</td>
              </tr>
            ))}
          </tbody>
        </table>

        <p className="mt-8">
          Looking for an easy way to generate GST invoices? StepUp automatically
          applies the correct tax based on your and your clientclient'sapos;s
          state.
        </p>
        <p>
          <Link className="button button-primary" href="/gst-invoice">
            Use our Free GST Invoice Generator
          </Link>
        </p>
      </article>
    </SiteFrame>
  );
}
