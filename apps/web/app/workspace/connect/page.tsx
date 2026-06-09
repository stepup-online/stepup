"use client";

import { SiteFrame } from "../../../components/site-frame";

import { Home } from "lucide-react";

export default function ConnectPage() {

  return (
    <SiteFrame>
      <header className="page-header">
        <div className="page-title">
          <Home className="page-icon" />
          <div className="title-text">
            <h1>StepUp Connect</h1>
            <p>ONDC commerce integration</p>
          </div>
        </div>
      </header>
      <section className="page-content">
        <article className="panel">
          <h2>Overview</h2>
          <p>
            Publish catalog and manage ONDC orders from one StepUp workflow.
          </p>
          <div className="workspace-list" style={{ marginTop: "1rem" }}>
            <div className="workspace-list-item">
              <div>
                <strong>ONDC catalog sync</strong>
                <p>Sync your products to ONDC.</p>
              </div>
              <span>Planned</span>
            </div>
            <div className="workspace-list-item">
              <div>
                <strong>Order sync</strong>
                <p>Manage and track orders.</p>
              </div>
              <span>Planned</span>
            </div>
            <div className="workspace-list-item">
              <div>
                <strong>Fulfillment</strong>
                <p>Process order fulfillment workflows.</p>
              </div>
              <span>Planned</span>
            </div>
             <div className="workspace-list-item">
              <div>
                <strong>GST invoicing</strong>
                <p>Generate GST-ready invoices automatically.</p>
              </div>
              <span>Planned</span>
            </div>
             <div className="workspace-list-item">
              <div>
                <strong>Channel analytics</strong>
                <p>Measure and track channel performance.</p>
              </div>
              <span>Planned</span>
            </div>
          </div>
        </article>
      </section>
    </SiteFrame>
  );
}
