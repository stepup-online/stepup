"use client";

import { SiteFrame } from "../../../components/site-frame";

import { Home } from "lucide-react";

export default function BrowserPage() {

  return (
    <SiteFrame>
      <header className="page-header">
        <div className="page-title">
          <Home className="page-icon" />
          <div className="title-text">
            <h1>StepUp Browser</h1>
            <p>Secure workspace browser</p>
          </div>
        </div>
      </header>
      <section className="page-content">
        <article className="panel">
          <h2>Overview</h2>
          <p>
            A Chromium-based business browser with tenant profiles, workspace isolation, AI sidebar, policy controls, and deep StepUp-native workflows.
          </p>
          <div className="workspace-list" style={{ marginTop: "1rem" }}>
            <div className="workspace-list-item">
              <div>
                <strong>Chromium shell</strong>
                <p>Built on the fast and secure Chromium engine.</p>
              </div>
              <span>Planned</span>
            </div>
            <div className="workspace-list-item">
              <div>
                <strong>Profile isolation</strong>
                <p>Keep your workspaces and data separate.</p>
              </div>
              <span>Planned</span>
            </div>
            <div className="workspace-list-item">
              <div>
                <strong>Policy engine</strong>
                <p>Enforce organizational security policies.</p>
              </div>
              <span>Planned</span>
            </div>
             <div className="workspace-list-item">
              <div>
                <strong>ATMA sidebar</strong>
                <p>Integrated AI assistant for quick access.</p>
              </div>
              <span>Planned</span>
            </div>
             <div className="workspace-list-item">
              <div>
                <strong>StepUp deep links</strong>
                <p>Direct integration and linking with StepUp applications.</p>
              </div>
              <span>Planned</span>
            </div>
          </div>
        </article>
      </section>
    </SiteFrame>
  );
}
