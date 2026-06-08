import { SiteFrame } from "@/components/site-frame";

export default function ContractsPage() {
  return (
    <SiteFrame>
      <div className="flex flex-col gap-6 p-6">
        <h1 className="text-2xl font-bold tracking-tight">Contracts</h1>
        <p className="text-muted-foreground">
          Manage legal contracts, templates, and signature workflows.
        </p>
        <div className="rounded-lg border bg-card text-card-foreground shadow-sm">
          <div className="p-6">
            <h3 className="text-lg font-semibold mb-2">Recent Contracts</h3>
            <div className="border rounded-md">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b bg-muted/50">
                    <th className="h-10 px-4 text-left font-medium">Title</th>
                    <th className="h-10 px-4 text-left font-medium">Status</th>
                    <th className="h-10 px-4 text-left font-medium">Date</th>
                  </tr>
                </thead>
                <tbody>
                  <tr className="border-b">
                    <td className="p-4">Standard NDA</td>
                    <td className="p-4">Signed</td>
                    <td className="p-4">Oct 24, 2023</td>
                  </tr>
                  <tr>
                    <td className="p-4">Service Agreement</td>
                    <td className="p-4">Pending</td>
                    <td className="p-4">Oct 25, 2023</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    </SiteFrame>
  );
}
