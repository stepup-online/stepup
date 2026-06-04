import { AppShell } from "@stepup/ui";

export default function BrowserPage() {
  return (
    <AppShell title="StepUp Browser">
      <div className="flex h-screen flex-col items-center justify-center p-4">
        <div className="max-w-2xl text-center">
          <h1 className="mb-4 text-4xl font-bold tracking-tight">
            StepUp Browser
          </h1>
          <p className="mb-8 text-muted-foreground">
            A secure, managed workspace browser optimized for StepUp
            applications.
          </p>
          <div className="overflow-hidden rounded-xl border bg-background shadow-lg">
            <div className="flex items-center gap-2 border-b bg-muted/50 p-3">
              <div className="flex gap-1.5">
                <div className="h-3 w-3 rounded-full bg-red-500"></div>
                <div className="h-3 w-3 rounded-full bg-yellow-500"></div>
                <div className="h-3 w-3 rounded-full bg-green-500"></div>
              </div>
              <div className="mx-4 h-6 w-full flex items-center rounded bg-background px-3 text-left text-sm text-muted-foreground">
                stepup-online.net
              </div>
            </div>
            <div className="p-12 text-center text-muted-foreground">
              Foundation ready
            </div>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
