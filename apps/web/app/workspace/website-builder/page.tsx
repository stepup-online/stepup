import { SiteFrame } from "@/components/site-frame";

export default function WebsiteBuilderPage() {
  return (
    <SiteFrame>
      <div className="flex flex-col gap-6 p-6">
        <h1 className="text-2xl font-bold tracking-tight">Website Builder</h1>
        <p className="text-muted-foreground">
          Create and manage your public website with an easy-to-use visual editor.
        </p>
        <div className="grid gap-6 md:grid-cols-2">
          <div className="rounded-lg border bg-card text-card-foreground shadow-sm">
            <div className="p-6">
              <h3 className="text-lg font-semibold mb-2">Pages</h3>
              <ul className="space-y-2 text-sm">
                <li className="flex justify-between p-2 hover:bg-muted rounded-md border-b">
                  <span>Home</span>
                  <span className="text-green-600">Published</span>
                </li>
                <li className="flex justify-between p-2 hover:bg-muted rounded-md border-b">
                  <span>About Us</span>
                  <span className="text-yellow-600">Draft</span>
                </li>
                <li className="flex justify-between p-2 hover:bg-muted rounded-md">
                  <span>Contact</span>
                  <span className="text-green-600">Published</span>
                </li>
              </ul>
              <button className="mt-4 px-4 py-2 bg-primary text-primary-foreground rounded-md text-sm font-medium w-full">
                Add New Page
              </button>
            </div>
          </div>
          <div className="rounded-lg border bg-card text-card-foreground shadow-sm">
            <div className="p-6">
              <h3 className="text-lg font-semibold mb-2">Global Settings</h3>
              <div className="space-y-4">
                <div className="grid gap-2">
                  <label className="text-sm font-medium">Site Theme</label>
                  <select className="border rounded-md px-3 py-2 text-sm">
                    <option>Modern Light</option>
                    <option>Corporate Blue</option>
                    <option>Dark Mode</option>
                  </select>
                </div>
                <div className="grid gap-2">
                  <label className="text-sm font-medium">Custom Domain</label>
                  <input type="text" placeholder="www.yourcompany.com" className="border rounded-md px-3 py-2 text-sm" />
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </SiteFrame>
  );
}
