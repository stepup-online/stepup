import { SiteFrame } from "@/components/site-frame";

export default function BrowserPage() {
  return (
    <SiteFrame>
      <div className="flex flex-col h-[calc(100vh-4rem)] p-6 gap-4">
        <div className="flex flex-col gap-2">
          <h1 className="text-2xl font-bold tracking-tight">Browser</h1>
          <p className="text-muted-foreground">
            Secure internal enterprise browser environment.
          </p>
        </div>
        <div className="flex items-center gap-2 p-2 border rounded-lg bg-background">
          <div className="flex gap-1 px-2 text-muted-foreground">
            <button className="p-1 hover:bg-muted rounded">←</button>
            <button className="p-1 hover:bg-muted rounded">→</button>
            <button className="p-1 hover:bg-muted rounded">↻</button>
          </div>
          <input
            type="text"
            placeholder="Search or enter web address"
            className="flex-1 bg-transparent border-none outline-none text-sm px-4 py-1"
            readOnly
            value="internal://dashboard"
          />
        </div>
        <div className="flex-1 border rounded-lg bg-muted/10 flex items-center justify-center">
          <div className="text-center">
            <div className="h-16 w-16 bg-primary/10 rounded-xl mx-auto mb-4 flex items-center justify-center">
              <span className="text-2xl">🌐</span>
            </div>
            <h3 className="text-lg font-medium">Internal Network Protected</h3>
            <p className="text-sm text-muted-foreground mt-1">Ready to browse internal resources securely.</p>
          </div>
        </div>
      </div>
    </SiteFrame>
  );
}
