import { AppShell } from "@stepup/ui";

export default function LensPage() {
  return (
    <AppShell title="StepUp Lens">
      <div className="flex h-screen flex-col items-center justify-center p-4">
        <div className="max-w-md text-center">
          <h1 className="mb-4 text-4xl font-bold tracking-tight">
            StepUp Lens
          </h1>
          <p className="mb-8 text-muted-foreground">
            Advanced business intelligence and AI-driven insights across your
            entire organization.
          </p>
          <div className="rounded-lg border p-8 shadow-sm">
            <div className="mb-4 h-32 w-full animate-pulse rounded bg-muted"></div>
            <p className="text-sm font-medium">Foundation ready</p>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
