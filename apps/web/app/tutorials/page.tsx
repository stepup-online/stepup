import type { Metadata } from "next";
import Link from "next/link";
import { SiteFrame } from "../../components/site-frame";

export const metadata: Metadata = {
  title: "Tutorials | StepUp",
  description: "Step-by-step tutorials to master StepUp Business OS and streamline your workflows.",
  alternates: {
    canonical: "/tutorials"
  }
};

export default function TutorialsIndexPage() {
  return (
    <SiteFrame>
      <article className="panel">
        <div className="eyebrow">StepUp Tutorials</div>
        <h1>Platform Tutorials</h1>
        <p className="lead">
          Explore our collection of tutorials to build efficient systems, manage teams, and scale your operations.
        </p>
        <div className="grid grid-cols-1 gap-4 mt-8">
          <section className="tutorial-category">
            <h2>Getting Started</h2>
            <ul className="list-disc pl-5 mt-2">
              <li><Link href="/tutorials/setting-up-workspace">Setting Up Your Workspace</Link></li>
              <li><Link href="/tutorials/user-management-basics">User Management Basics</Link></li>
            </ul>
          </section>
          <section className="tutorial-category mt-4">
            <h2>Advanced Features</h2>
            <ul className="list-disc pl-5 mt-2">
              <li><Link href="/tutorials/automating-payroll">Automating Payroll Tasks</Link></li>
              <li><Link href="/tutorials/custom-analytics-reports">Custom Analytics Reports</Link></li>
            </ul>
          </section>
        </div>
      </article>
    </SiteFrame>
  );
}
