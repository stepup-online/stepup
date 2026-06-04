import { AppShell } from "@stepup/ui";

export default function PocketPage() {
  return (
    <AppShell title="StepUp Pocket">
      <div className="flex h-screen flex-col items-center justify-center p-4">
        <div className="max-w-md text-center">
          <h1 className="mb-4 text-4xl font-bold tracking-tight">
            StepUp Pocket
          </h1>
          <p className="mb-8 text-muted-foreground">
            Your personal digital vault and offline sync companion. Access your
            critical business data anywhere.
          </p>
          <div className="grid grid-cols-2 gap-4">
            <div className="rounded-lg border p-4 text-left shadow-sm">
              <h3 className="font-semibold">Offline Sync</h3>
              <p className="text-sm text-muted-foreground">Foundation ready</p>
            </div>
            <div className="rounded-lg border p-4 text-left shadow-sm">
              <h3 className="font-semibold">Secure Vault</h3>
              <p className="text-sm text-muted-foreground">Foundation ready</p>
            </div>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
