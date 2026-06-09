import { SiteFrame } from "@/components/site-frame"

export default function NotificationsPage() {
  return (
    <SiteFrame>
      <div className="flex flex-col gap-4 p-8 max-w-4xl mx-auto w-full">
        <h1 className="text-2xl font-bold tracking-tight">Notifications</h1>
        <div className="rounded-lg border bg-card text-card-foreground shadow-sm">
          <div className="p-6">
            <h3 className="text-lg font-medium">Recent Activity</h3>
            <p className="text-sm text-muted-foreground mb-4">View your recent notifications and alerts.</p>
            <div className="flex flex-col items-center justify-center py-12 text-center border-t">
              <div className="rounded-full bg-muted p-4 mb-4">
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  width="24"
                  height="24"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className="text-muted-foreground"
                >
                  <path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9" />
                  <path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" />
                </svg>
              </div>
              <h4 className="text-sm font-semibold">No notifications yet</h4>
              <p className="text-sm text-muted-foreground max-w-sm mt-1">
                When you have new activity, alerts, or mentions, they will appear here.
              </p>
            </div>
          </div>
        </div>
      </div>
    </SiteFrame>
  )
}
