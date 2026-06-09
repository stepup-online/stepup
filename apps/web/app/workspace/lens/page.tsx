"use client";

import { SiteFrame } from "../../../components/site-frame";

import { Home } from "lucide-react";

export default function LensPage() {

  return (
    <SiteFrame>
      <header className="page-header">
        <div className="page-title">
          <Home className="page-icon" />
          <div className="title-text">
            <h1>StepUp Lens</h1>
            <p>AR remote assistance</p>
          </div>
        </div>
      </header>
      <section className="page-content">
        <article className="panel">
          <h2>Overview</h2>
          <p>
            Browser-based AR support with annotation, recording, and object recognition.
          </p>
          <div className="workspace-list" style={{ marginTop: "1rem" }}>
            <div className="workspace-list-item">
              <div>
                <strong>AR session</strong>
                <p>Initiate and manage AR sessions.</p>
              </div>
              <span>Planned</span>
            </div>
            <div className="workspace-list-item">
              <div>
                <strong>Annotation layer</strong>
                <p>Add visual annotations to AR feed.</p>
              </div>
              <span>Planned</span>
            </div>
            <div className="workspace-list-item">
              <div>
                <strong>Recording</strong>
                <p>Record sessions for review and training.</p>
              </div>
              <span>Planned</span>
            </div>
             <div className="workspace-list-item">
              <div>
                <strong>Desk integration</strong>
                <p>Seamlessly integrate with StepUp Desk.</p>
              </div>
              <span>Planned</span>
            </div>
             <div className="workspace-list-item">
              <div>
                <strong>AI overlays</strong>
                <p>Provide intelligent contextual AI overlays.</p>
              </div>
              <span>Planned</span>
            </div>
          </div>
        </article>
      </section>
    </SiteFrame>
  );
}
