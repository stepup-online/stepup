import { SiteFrame } from "@/components/site-frame";

export default function LensPage() {
  return (
    <SiteFrame>
      <div className="flex flex-col gap-6 p-6">
        <h1 className="text-2xl font-bold tracking-tight">Lens</h1>
        <p className="text-muted-foreground">
          Advanced data visualization and reporting.
        </p>
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-lg border bg-card text-card-foreground shadow-sm p-6">
            <h3 className="text-sm font-medium text-muted-foreground">Total Views</h3>
            <p className="text-2xl font-bold mt-2">12,345</p>
            <p className="text-xs text-green-600 mt-1">+12% from last month</p>
          </div>
          <div className="rounded-lg border bg-card text-card-foreground shadow-sm p-6">
            <h3 className="text-sm font-medium text-muted-foreground">Engagement</h3>
            <p className="text-2xl font-bold mt-2">4.2%</p>
            <p className="text-xs text-green-600 mt-1">+0.8% from last month</p>
          </div>
        </div>
        <div className="rounded-lg border bg-card text-card-foreground shadow-sm min-h-[300px] flex items-center justify-center bg-muted/20">
          <p className="text-muted-foreground text-sm">Chart Visualization Area</p>
        </div>
      </div>
    </SiteFrame>
  );
}
