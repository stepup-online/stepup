import { AppShell } from "@stepup/ui";

export default function ConnectPage() {
  return (
    <AppShell title="StepUp Connect">
      <div className="flex h-screen flex-col items-center justify-center p-4">
        <div className="max-w-md text-center">
          <h1 className="mb-4 text-4xl font-bold tracking-tight">
            StepUp Connect
          </h1>
          <p className="mb-8 text-muted-foreground">
            The unified integration hub. Connect your existing tools to the
            StepUp ecosystem.
          </p>
          <div className="flex flex-col gap-4">
            <div className="flex items-center justify-between rounded-lg border p-4 shadow-sm">
              <div className="text-left">
                <h3 className="font-semibold">Zapier Integration</h3>
                <p className="text-sm text-muted-foreground">
                  Foundation ready
                </p>
              </div>
              <button className="rounded-md border px-4 py-2 text-sm text-foreground">
                Configure
              </button>
            </div>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
