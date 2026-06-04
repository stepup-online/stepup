import React from "react";
import { FeatureTemplate } from "../../components/FeatureTemplate";
import { PageShell } from "../../components/PageShell";

export default function FeatureTemplatePage() {
  return (
    <PageShell
      header={
        <div className="font-bold text-lg">Platform Feature Template</div>
      }
      sidebar={<div className="p-4">Sidebar Navigation Placeholder</div>}
    >
      <FeatureTemplate
        title="Welcome to the Platform Scaffolding"
        description="This is a newly created generic view shell to support remaining platform module development."
      >
        <div className="p-4 border border-dashed border-gray-300 rounded text-center text-gray-500">
          Content goes here.
        </div>
      </FeatureTemplate>
    </PageShell>
  );
}
