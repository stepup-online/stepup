"use client";

import { useState } from "react";

export function StoreClient({ initialProducts, initialOrders, tenantId }: { initialProducts: any[], initialOrders: any[], tenantId: string }) {
  const [products, setProducts] = useState(initialProducts);
  const [orders, setOrders] = useState(initialOrders);
  const [activeTab, setActiveTab] = useState<"products" | "orders">("products");

  async function createProduct(formData: FormData) {
    const name = formData.get("name") as string;
    const description = formData.get("description") as string;
    const price = parseInt(formData.get("price") as string, 10);
    const inventoryCount = parseInt(formData.get("inventoryCount") as string, 10);

    const res = await fetch("/api/v1/store/products", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, description, price, inventoryCount, status: "ACTIVE" })
    });

    if (res.ok) {
      const product = await res.json();
      setProducts([product, ...products]);
      (document.getElementById("create-product-form") as HTMLFormElement)?.reset();
    }
  }

  async function updateOrderStatus(orderId: string, status: string) {
    const res = await fetch(`/api/v1/store/orders/${orderId}/status`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status })
    });

    if (res.ok) {
      const updated = await res.json();
      setOrders(orders.map((o) => (o.id === orderId ? updated : o)));
    }
  }

  return (
    <div className="workspace-tab-container">
      <div className="workspace-tabs">
        <button
          className={activeTab === "products" ? "active" : ""}
          onClick={() => setActiveTab("products")}
        >
          Products
        </button>
        <button
          className={activeTab === "orders" ? "active" : ""}
          onClick={() => setActiveTab("orders")}
        >
          Orders
        </button>
      </div>

      {activeTab === "products" && (
        <div className="workspace-tab-content">
          <div className="hero-actions">
            <h2>Products</h2>
            <form id="create-product-form" className="workspace-inline-form" action={(fd) => void createProduct(fd)}>
              <input name="name" placeholder="Product name" required />
              <input name="description" placeholder="Description" />
              <input name="price" type="number" placeholder="Price (cents)" min="0" required />
              <input name="inventoryCount" type="number" placeholder="Inventory" min="0" required />
              <button className="button button-primary" type="submit">Add Product</button>
            </form>
          </div>
          <div className="workspace-list">
            {products.length ? (
              products.map((p) => (
                <div key={p.id} className="workspace-list-item">
                  <div>
                    <strong>{p.name}</strong>
                    <p>{p.description}</p>
                    <p>Price: ${(p.price / 100).toFixed(2)} | Inventory: {p.inventoryCount}</p>
                  </div>
                  <span>{p.status}</span>
                </div>
              ))
            ) : (
              <p className="muted">No products yet.</p>
            )}
          </div>
        </div>
      )}

      {activeTab === "orders" && (
        <div className="workspace-tab-content">
          <h2>Recent Orders</h2>
          <div className="workspace-list">
            {orders.length ? (
              orders.map((o) => (
                <div key={o.id} className="workspace-list-item">
                  <div>
                    <strong>{o.customerName} ({o.customerEmail})</strong>
                    <p>Total: ${(o.totalAmount / 100).toFixed(2)} {o.currency}</p>
                    <p>Status: {o.status}</p>
                    <div className="muted" style={{ marginTop: "0.5rem" }}>
                      {o.items.map((item: any) => (
                        <div key={item.id}>
                          {item.quantity}x {item.product?.name ?? "Unknown"} (${(item.unitPrice / 100).toFixed(2)})
                        </div>
                      ))}
                    </div>
                  </div>
                  <div className="hero-actions">
                    <select
                      value={o.status}
                      onChange={(e) => void updateOrderStatus(o.id, e.target.value)}
                    >
                      <option value="PENDING">PENDING</option>
                      <option value="PAID">PAID</option>
                      <option value="SHIPPED">SHIPPED</option>
                      <option value="DELIVERED">DELIVERED</option>
                      <option value="CANCELLED">CANCELLED</option>
                    </select>
                  </div>
                </div>
              ))
            ) : (
              <p className="muted">No orders yet.</p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
