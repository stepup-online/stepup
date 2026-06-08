import { SiteFrame } from "@/components/site-frame";

export default function McpServerPage() {
  return (
    <SiteFrame>
      <div className="flex flex-col gap-6 p-6">
        <h1 className="text-2xl font-bold tracking-tight">MCP Server</h1>
        <p className="text-muted-foreground">
          StepUp Model Context Protocol (MCP) server configuration and management.
        </p>
        <div className="rounded-lg border bg-card text-card-foreground shadow-sm">
          <div className="p-6">
            <h3 className="text-lg font-semibold mb-2">Server Settings</h3>
            <p className="text-sm text-muted-foreground mb-4">
              Configure your MCP server instance settings and access controls.
            </p>
            <div className="space-y-4">
              <div className="grid gap-2">
                <label className="text-sm font-medium">Server Status</label>
                <div className="flex items-center gap-2">
                  <div className="h-3 w-3 rounded-full bg-green-500"></div>
                  <span className="text-sm">Active</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </SiteFrame>
  );
}
