"use client";

import { SiteFrame } from "../../../components/site-frame";

import { Home } from "lucide-react";

export default function PocketPage() {

  return (
    <SiteFrame>
      <header className="page-header">
        <div className="page-title">
          <Home className="page-icon" />
          <div className="title-text">
            <h1>StepUp Pocket</h1>
            <p>Mobile business health score</p>
          </div>
        </div>
      </header>
      <section className="page-content">
        <article className="panel">
          <h2>Overview</h2>
          <p>
            StepUp Pocket is a single-screen founder dashboard with alerts, actions, and AI morning briefs.
          </p>
          <div className="workspace-list" style={{ marginTop: "1rem" }}>
            <div className="workspace-list-item">
              <div>
                <strong>Score engine</strong>
                <p>Calculates and tracks key metrics.</p>
              </div>
              <span>Planned</span>
            </div>
            <div className="workspace-list-item">
              <div>
                <strong>Morning digest</strong>
                <p>Daily briefing and insights.</p>
              </div>
              <span>Planned</span>
            </div>
            <div className="workspace-list-item">
              <div>
                <strong>Role-based views</strong>
                <p>Tailored dashboards for different users.</p>
              </div>
              <span>Planned</span>
            </div>
             <div className="workspace-list-item">
              <div>
                <strong>WhatsApp delivery</strong>
                <p>Receive updates directly on WhatsApp.</p>
              </div>
              <span>Planned</span>
            </div>
             <div className="workspace-list-item">
              <div>
                <strong>Action cards</strong>
                <p>Actionable items right in your pocket.</p>
              </div>
              <span>Planned</span>
            </div>
          </div>
        </article>
      </section>
    </SiteFrame>
  );
}
