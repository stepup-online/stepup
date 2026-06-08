import { SiteFrame } from "@/components/site-frame";

export default function BookingPage() {
  return (
    <SiteFrame>
      <div className="flex flex-col gap-6 p-6">
        <h1 className="text-2xl font-bold tracking-tight">Booking</h1>
        <p className="text-muted-foreground">
          Manage appointments, scheduling, and service reservations.
        </p>
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          <div className="lg:col-span-2 rounded-lg border bg-card text-card-foreground shadow-sm">
            <div className="p-6">
              <div className="flex justify-between items-center mb-4">
                <h3 className="text-lg font-semibold">Calendar View</h3>
                <div className="flex gap-2">
                  <button className="px-3 py-1 border rounded-md text-sm">Day</button>
                  <button className="px-3 py-1 border rounded-md text-sm bg-muted">Week</button>
                  <button className="px-3 py-1 border rounded-md text-sm">Month</button>
                </div>
              </div>
              <div className="h-[400px] border rounded-md bg-muted/10 flex items-center justify-center">
                <p className="text-muted-foreground text-sm">Interactive calendar component will be loaded here.</p>
              </div>
            </div>
          </div>
          <div className="rounded-lg border bg-card text-card-foreground shadow-sm">
            <div className="p-6">
              <h3 className="text-lg font-semibold mb-4">Upcoming Appointments</h3>
              <div className="space-y-4">
                <div className="border p-3 rounded-md">
                  <div className="font-medium">Consultation Call</div>
                  <div className="text-xs text-muted-foreground mt-1">Today, 2:00 PM - 2:30 PM</div>
                  <div className="text-xs mt-2 bg-blue-100 text-blue-800 w-fit px-2 py-0.5 rounded-full">Confirmed</div>
                </div>
                <div className="border p-3 rounded-md">
                  <div className="font-medium">Onboarding Session</div>
                  <div className="text-xs text-muted-foreground mt-1">Tomorrow, 10:00 AM - 11:00 AM</div>
                  <div className="text-xs mt-2 bg-yellow-100 text-yellow-800 w-fit px-2 py-0.5 rounded-full">Pending</div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </SiteFrame>
  );
}
