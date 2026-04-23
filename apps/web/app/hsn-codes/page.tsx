import type { Metadata } from "next";
import { SiteFrame } from "../../components/site-frame";
import { hsnDirectory } from "../../lib/hsn-data";

export const metadata: Metadata = {
  title: "HSN Codes Directory for GST Billing | StepUp",
  description:
    "Browse a searchable HSN code directory for GST billing in India, with categories and common GST rates.",
  alternates: {
    canonical: "/hsn-codes"
  }
};

export default function HsnCodesPage() {
  return (
    <SiteFrame>
      <section className="panel seo-article">
        <div className="eyebrow">HSN directory</div>
        <h1>HSN codes directory for GST billing</h1>
        <p>
          Use this directory to find common HSN entries and the GST rates usually applied to them. For faster billing,
          the same directory also powers the search field inside the StepUp GST invoice generator.
        </p>
        <div className="hsn-table-wrap">
          <table className="invoice-preview-table hsn-table">
            <thead>
              <tr>
                <th>HSN code</th>
                <th>Description</th>
                <th>Category</th>
                <th>GST rate</th>
              </tr>
            </thead>
            <tbody>
              {hsnDirectory.map((entry) => (
                <tr key={entry.code}>
                  <td>{entry.code}</td>
                  <td>{entry.title}</td>
                  <td>{entry.category}</td>
                  <td>{entry.gstRate}%</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </SiteFrame>
  );
}
