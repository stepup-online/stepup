import React from "react";

export interface FeatureTemplateProps {
  title: string;
  description: string;
  children?: React.ReactNode;
}

/**
 * A generic React component skeleton to aid web app completion.
 * Used as a structural scaffold for new platform features.
 */
export function FeatureTemplate({
  title,
  description,
  children,
}: FeatureTemplateProps) {
  return (
    <div className="flex flex-col gap-4 p-6 bg-white rounded-lg shadow-sm border border-gray-100">
      <div className="flex flex-col gap-1">
        <h2 className="text-xl font-semibold text-gray-900">{title}</h2>
        <p className="text-sm text-gray-500">{description}</p>
      </div>

      <div className="mt-4">{children}</div>
    </div>
  );
}
