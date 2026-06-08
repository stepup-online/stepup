import { SiteFrame } from "@/components/site-frame";

export default function ConnectPage() {
  return (
    <SiteFrame>
      <div className="flex flex-col gap-6 p-6">
        <h1 className="text-2xl font-bold tracking-tight">Connect</h1>
        <p className="text-muted-foreground">
          Unified integration hub and API management.
        </p>
        <div className="rounded-lg border bg-card text-card-foreground shadow-sm">
          <div className="p-6">
            <h3 className="text-lg font-semibold mb-4">Active Integrations</h3>
            <div className="grid gap-4 md:grid-cols-3">
              <div className="border rounded-md p-4 flex flex-col items-center text-center gap-2">
                <div className="h-12 w-12 rounded-full bg-blue-100 flex items-center justify-center text-blue-600 font-bold">
                  G
                </div>
                <h4 className="font-medium">Google Workspace</h4>
                <span className="text-xs text-green-600 font-medium bg-green-50 px-2 py-1 rounded-full">Connected</span>
              </div>
              <div className="border rounded-md p-4 flex flex-col items-center text-center gap-2">
                <div className="h-12 w-12 rounded-full bg-slate-100 flex items-center justify-center text-slate-600 font-bold">
                  S
                </div>
                <h4 className="font-medium">Slack</h4>
                <button className="text-xs text-blue-600 font-medium bg-blue-50 px-3 py-1 rounded-full hover:bg-blue-100">Connect</button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </SiteFrame>
  );
}
