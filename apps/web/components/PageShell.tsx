import React from "react";

export interface PageShellProps {
  children: React.ReactNode;
  header?: React.ReactNode;
  sidebar?: React.ReactNode;
}

/**
 * A generic layout wrapper component skeleton to aid web app completion.
 * Provides a standardized structural scaffold for new platform pages.
 */
export function PageShell({ children, header, sidebar }: PageShellProps) {
  return (
    <div className="flex min-h-screen bg-gray-50">
      {sidebar && (
        <aside className="w-64 flex-shrink-0 bg-white border-r border-gray-200 hidden md:block">
          {sidebar}
        </aside>
      )}

      <div className="flex-1 flex flex-col min-w-0">
        {header && (
          <header className="h-16 bg-white border-b border-gray-200 flex items-center px-6">
            {header}
          </header>
        )}

        <main className="flex-1 overflow-auto p-6">
          <div className="max-w-7xl mx-auto">{children}</div>
        </main>
      </div>
    </div>
  );
}
