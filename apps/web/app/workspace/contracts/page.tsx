"use client";

import { SiteFrame } from "../../../components/site-frame";
import Link from "next/link";

export default function ContractsPage() {
  return (
    <SiteFrame>
      <section className="hero">
        <div className="hero-content text-center">
          <h1>StepUp Contracts</h1>
          <p>Draft, negotiate, and sign business agreements.</p>
        </div>
      </section>

      <section className="dashboard-grid">
        <article className="panel auth-card workspace-wide">
          <div className="flex-between mb-4">
            <div>
              <div className="eyebrow">Legal</div>
              <h2>Active Contracts</h2>
            </div>
            <button className="button button-primary">New Contract</button>
          </div>

          <div className="workspace-list">
            <div className="workspace-list-item">
              <div>
                <strong>Master Service Agreement 2024</strong>
                <p>Acme Corp | Initiated by Jane Doe</p>
              </div>
              <span className="badge">Draft</span>
            </div>
            <div className="workspace-list-item">
              <div>
                <strong>Non-Disclosure Agreement (NDA)</strong>
                <p>Stark Industries | Initiated by John Smith</p>
              </div>
              <span className="badge badge-success">Signed</span>
            </div>
            <div className="workspace-list-item">
              <div>
                <strong>Vendor Partnership Contract</strong>
                <p>Global Supplies Ltd | Initiated by Sarah Connor</p>
              </div>
              <span className="badge badge-warning">Under Review</span>
            </div>
          </div>
        </article>
      </section>
    </SiteFrame>
  );
}