import { SiteFrame } from "@/components/site-frame";

export default function PocketPage() {
  return (
    <SiteFrame>
      <div className="flex flex-col gap-6 p-6">
        <h1 className="text-2xl font-bold tracking-tight">Pocket</h1>
        <p className="text-muted-foreground">
          Your personal data locker and quick-access utility.
        </p>
        <div className="grid gap-6 md:grid-cols-2">
          <div className="rounded-lg border bg-card text-card-foreground shadow-sm">
            <div className="p-6">
              <h3 className="text-lg font-semibold mb-2">Saved Items</h3>
              <ul className="space-y-2 text-sm">
                <li className="flex justify-between p-2 hover:bg-muted rounded-md">
                  <span>Project Notes</span>
                  <span className="text-muted-foreground">2 mins ago</span>
                </li>
                <li className="flex justify-between p-2 hover:bg-muted rounded-md">
                  <span>Design Assets</span>
                  <span className="text-muted-foreground">1 hour ago</span>
                </li>
              </ul>
            </div>
          </div>
          <div className="rounded-lg border bg-card text-card-foreground shadow-sm">
            <div className="p-6">
              <h3 className="text-lg font-semibold mb-2">Quick Actions</h3>
              <div className="flex gap-2">
                <button className="px-4 py-2 bg-primary text-primary-foreground rounded-md text-sm font-medium">
                  Save Link
                </button>
                <button className="px-4 py-2 border rounded-md text-sm font-medium hover:bg-muted">
                  New Note
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </SiteFrame>
  );
}
