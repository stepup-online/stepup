import Link from "next/link";
import { SiteFrame } from "../../components/site-frame";

export default function TutorialsIndex() {
  const topics = [
    "how-to-start-a-business",
    "gst-registration-process",
    "understanding-hsn-codes",
    "how-to-create-invoices-online",
    "manage-payroll-efficiently",
    "setup-business-email",
    "improve-seo-ranking",
    "marketing-for-small-business",
    "how-to-manage-inventory",
    "setting-up-crm",
    "best-accounting-practices",
    "human-resources-guide",
    "how-to-track-expenses",
    "what-is-tds-return",
    "income-tax-filing-guide",
  ];

  return (
    <SiteFrame>
      <div className="panel list-page">
        <h1>Business Tutorials</h1>
        <p>Learn everything you need to run your business successfully.</p>
        <ul className="tutorials-list">
          {topics.map((topic) => (
            <li key={topic}>
              <Link href={`/tutorials/${topic}`}>
                {topic
                  .split("-")
                  .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
                  .join(" ")}
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </SiteFrame>
  );
}
