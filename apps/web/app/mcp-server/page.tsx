import { AppShell } from "@stepup/ui";

export default function McpServerPage() {
  return (
    <AppShell title="StepUp MCP Server">
      <div className="flex h-screen flex-col items-center justify-center p-4">
        <div className="max-w-md text-center">
          <h1 className="mb-4 text-4xl font-bold tracking-tight">
            MCP Server configuration
          </h1>
          <p className="mb-8 text-muted-foreground">
            Manage your Model Context Protocol server endpoints and API keys.
          </p>
          <div className="rounded-lg border bg-card p-6 text-card-foreground shadow-sm">
            <div className="mb-4 text-left">
              <label className="text-sm font-medium">Server Endpoint URL</label>
              <input
                type="text"
                disabled
                className="mt-1 flex w-full rounded-md border border-input bg-muted px-3 py-2 text-sm shadow-sm"
                value="https://api.stepup-online.net/mcp"
              />
            </div>
            <div className="text-left">
              <label className="text-sm font-medium">Status</label>
              <div className="mt-1 flex items-center gap-2">
                <div className="h-2 w-2 rounded-full bg-green-500"></div>
                <span className="text-sm text-muted-foreground">
                  Foundation ready
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
