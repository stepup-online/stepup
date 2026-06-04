import { AppShell } from "@stepup/ui";

export default function ContractsPage() {
  return (
    <AppShell title="StepUp Contracts">
      <div className="flex h-screen flex-col items-center justify-center p-4">
        <div className="max-w-md text-center">
          <h1 className="mb-4 text-4xl font-bold tracking-tight">
            StepUp Contracts
          </h1>
          <p className="mb-8 text-muted-foreground">
            Secure digital signatures and contract lifecycle management.
          </p>
          <div className="flex w-full flex-col gap-3 text-left">
            <div className="cursor-pointer rounded border p-3 text-sm text-muted-foreground transition-colors hover:bg-muted/50">
              + Create New Contract
            </div>
            <div className="cursor-pointer rounded border p-3 text-sm text-muted-foreground transition-colors hover:bg-muted/50">
              Upload Template
            </div>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
