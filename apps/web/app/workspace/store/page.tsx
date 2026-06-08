import { SiteFrame } from "@/components/site-frame";

export default function StorePage() {
  return (
    <SiteFrame>
      <div className="flex flex-col gap-6 p-6">
        <h1 className="text-2xl font-bold tracking-tight">Store</h1>
        <p className="text-muted-foreground">
          Manage your e-commerce catalog, orders, and fulfillment.
        </p>
        <div className="grid gap-6 md:grid-cols-3">
          <div className="rounded-lg border bg-card text-card-foreground shadow-sm p-6 text-center">
            <h3 className="font-semibold text-muted-foreground">Total Sales</h3>
            <p className="text-2xl font-bold mt-2">$0.00</p>
          </div>
          <div className="rounded-lg border bg-card text-card-foreground shadow-sm p-6 text-center">
            <h3 className="font-semibold text-muted-foreground">Active Orders</h3>
            <p className="text-2xl font-bold mt-2">0</p>
          </div>
          <div className="rounded-lg border bg-card text-card-foreground shadow-sm p-6 text-center">
            <h3 className="font-semibold text-muted-foreground">Products Listed</h3>
            <p className="text-2xl font-bold mt-2">0</p>
          </div>
        </div>
        <div className="rounded-lg border bg-card text-card-foreground shadow-sm">
          <div className="p-6">
            <div className="flex justify-between items-center mb-4">
              <h3 className="text-lg font-semibold">Product Catalog</h3>
              <button className="px-4 py-2 bg-primary text-primary-foreground rounded-md text-sm font-medium">
                Add Product
              </button>
            </div>
            <div className="min-h-[200px] border border-dashed rounded-md flex items-center justify-center bg-muted/20 text-muted-foreground">
              No products found. Add your first product to start selling.
            </div>
          </div>
        </div>
      </div>
    </SiteFrame>
  );
}
