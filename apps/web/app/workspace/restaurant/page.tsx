"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { SiteFrame } from "../../../components/site-frame";
import { authorizedRequest } from "../../../lib/auth/api";
import { getAuthToken } from "../../../lib/auth/storage";

type RestaurantTable = {
  id: string;
  tableNumber: string;
  area: string | null;
  capacity: number;
  status: string;
};

type RestaurantMenuItem = {
  id: string;
  name: string;
  category: string | null;
  price: number;
  isVegetarian: boolean;
  isAvailable: boolean;
  prepStation: string | null;
};

type RestaurantOrderItem = {
  id: string;
  quantity: number;
  unitPrice: number;
  lineTotal: number;
  menuItem: RestaurantMenuItem;
};

type RestaurantOrder = {
  id: string;
  orderNo: string;
  guestName: string | null;
  covers: number;
  subtotal: number;
  status: "OPEN" | "KOT" | "SERVED" | "CLOSED" | "CANCELLED";
  paymentStatus: "UNPAID" | "PARTIAL" | "PAID";
  notes: string | null;
  table: RestaurantTable;
  orderItems: RestaurantOrderItem[];
};

type RestaurantSummary = {
  totalTables: number;
  occupiedTables: number;
  availableMenuItems: number;
  openOrders: number;
  pendingSettlement: number;
};

type RestaurantOrderReadiness = {
  order: {
    id: string;
    orderNo: string;
    status: string;
    paymentStatus: string;
    tableNumber: string | null;
    guestName: string | null;
  };
  blockers: string[];
  warnings: string[];
  recommendedAction: string;
  metrics: {
    itemCount: number;
    subtotal: number;
    hasGuestName: boolean;
    isPaid: boolean;
  };
};

type RestaurantOpsQueue = {
  summary: { total: number; critical: number; high: number; medium: number };
  items: Array<{ id: string; kind: string; title: string; priority: string; reasons: string[]; recommendedAction: string; updatedAt: string }>;
};

type RestaurantSettlementQueue = {
  summary: { total: number; high: number; medium: number };
  items: Array<{
    id: string;
    orderNo: string;
    tableNumber: string | null;
    guestName: string | null;
    status: string;
    paymentStatus: string;
    subtotal: number;
    itemCount: number;
    ageHours: number;
    priority: string;
    recommendedAction: string;
  }>;
};

export default function WorkspaceRestaurantPage() {
  const [tables, setTables] = useState<RestaurantTable[]>([]);
  const [menuItems, setMenuItems] = useState<RestaurantMenuItem[]>([]);
  const [orders, setOrders] = useState<RestaurantOrder[]>([]);
  const [summary, setSummary] = useState<RestaurantSummary | null>(null);
  const [opsQueue, setOpsQueue] = useState<RestaurantOpsQueue | null>(null);
  const [settlementQueue, setSettlementQueue] = useState<RestaurantSettlementQueue | null>(null);
  const [activeOrderId, setActiveOrderId] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [readiness, setReadiness] = useState<RestaurantOrderReadiness | null>(null);

  const activeOrder = useMemo(
    () => orders.find((order) => order.id === activeOrderId) ?? orders[0] ?? null,
    [activeOrderId, orders]
  );

  async function load() {
    const token = getAuthToken();
    if (!token) return;

    const [tableResult, menuResult, orderResult, summaryResult, opsResult, settlementResult] = await Promise.all([
      authorizedRequest<RestaurantTable[]>("/api/v1/restaurant/tables", token),
      authorizedRequest<RestaurantMenuItem[]>("/api/v1/restaurant/menu-items", token),
      authorizedRequest<RestaurantOrder[]>("/api/v1/restaurant/orders", token),
      authorizedRequest<RestaurantSummary>("/api/v1/restaurant/summary", token),
      authorizedRequest<RestaurantOpsQueue>("/api/v1/restaurant/ops-queue", token),
      authorizedRequest<RestaurantSettlementQueue>("/api/v1/restaurant/settlement-queue", token)
    ]);

    setTables(tableResult);
    setMenuItems(menuResult);
    setOrders(orderResult);
    setSummary(summaryResult);
    setOpsQueue(opsResult);
    setSettlementQueue(settlementResult);
    setActiveOrderId((current) => (orderResult.some((order) => order.id === current) ? current : orderResult[0]?.id ?? ""));
  }

  useEffect(() => {
    void load();
  }, []);

  useEffect(() => {
    const token = getAuthToken();
    if (!token || !activeOrder) {
      setReadiness(null);
      return;
    }

    void authorizedRequest<RestaurantOrderReadiness>(`/api/v1/restaurant/orders/${activeOrder.id}/readiness`, token)
      .then(setReadiness)
      .catch(() => setReadiness(null));
  }, [activeOrder?.id]);

  async function handleCreateTable(formData: FormData) {
    const token = getAuthToken();
    if (!token) return;
    setMessage("Adding table...");
    await authorizedRequest("/api/v1/restaurant/tables", token, {
      method: "POST",
      body: JSON.stringify({
        tableNumber: String(formData.get("tableNumber") ?? "").trim(),
        area: String(formData.get("area") ?? "").trim() || undefined,
        capacity: Number(formData.get("capacity") ?? 2)
      })
    });
    setMessage("Table added.");
    await load();
  }

  async function handleCreateMenuItem(formData: FormData) {
    const token = getAuthToken();
    if (!token) return;
    setMessage("Adding menu item...");
    await authorizedRequest("/api/v1/restaurant/menu-items", token, {
      method: "POST",
      body: JSON.stringify({
        name: String(formData.get("name") ?? "").trim(),
        category: String(formData.get("category") ?? "").trim() || undefined,
        price: Number(formData.get("price") ?? 0),
        isVegetarian: Boolean(formData.get("isVegetarian")),
        isAvailable: true,
        prepStation: String(formData.get("prepStation") ?? "").trim() || undefined
      })
    });
    setMessage("Menu item added.");
    await load();
  }

  async function handleCreateOrder(formData: FormData) {
    const token = getAuthToken();
    if (!token) return;
    setMessage("Opening table order...");
    await authorizedRequest("/api/v1/restaurant/orders", token, {
      method: "POST",
      body: JSON.stringify({
        orderNo: String(formData.get("orderNo") ?? "").trim(),
        tableId: String(formData.get("tableId") ?? "").trim(),
        guestName: String(formData.get("guestName") ?? "").trim() || undefined,
        covers: Number(formData.get("covers") ?? 1),
        notes: String(formData.get("notes") ?? "").trim() || undefined
      })
    });
    setMessage("Order opened.");
    await load();
  }

  async function handleAddItem(formData: FormData) {
    const token = getAuthToken();
    if (!token || !activeOrder) return;
    setMessage(`Adding item to ${activeOrder.orderNo}...`);
    await authorizedRequest(`/api/v1/restaurant/orders/${activeOrder.id}/items`, token, {
      method: "POST",
      body: JSON.stringify({
        menuItemId: String(formData.get("menuItemId") ?? "").trim(),
        quantity: Number(formData.get("quantity") ?? 1),
        notes: String(formData.get("notes") ?? "").trim() || undefined
      })
    });
    setMessage("Order item added.");
    await load();
  }

  async function handleStatus(status: RestaurantOrder["status"], paymentStatus?: RestaurantOrder["paymentStatus"]) {
    const token = getAuthToken();
    if (!token || !activeOrder) return;
    setMessage(`Updating ${activeOrder.orderNo} to ${status}...`);
    await authorizedRequest(`/api/v1/restaurant/orders/${activeOrder.id}/status`, token, {
      method: "PATCH",
      body: JSON.stringify({
        status,
        paymentStatus
      })
    });
    setMessage("Order updated.");
    await load();
  }

  async function handleCollectPayment(paymentStatus: "PARTIAL" | "PAID") {
    const token = getAuthToken();
    if (!token || !activeOrder) return;
    setMessage(`Recording ${paymentStatus.toLowerCase()} payment for ${activeOrder.orderNo}...`);
    await authorizedRequest(`/api/v1/restaurant/orders/${activeOrder.id}/collect-payment`, token, {
      method: "POST",
      body: JSON.stringify({ paymentStatus })
    });
    setMessage("Payment recorded.");
    await load();
  }

  return (
    <SiteFrame>
      <section className="page-hero compact-hero">
        <div className="page-copy">
          <div className="eyebrow">Restaurant Management</div>
          <h1>Run tables, menu setup, KOT flow, and order closure from one workspace.</h1>
          <p>
            This first restaurant slice adds dine-in table control, menu setup, active order management, kitchen handoff,
            and payment-aware order closure.
          </p>
          <div className="hero-actions">
            <Link className="button button-primary" href="/workspace">Workspace</Link>
            <Link className="button button-secondary" href="/workspace/build">Open StepUp Build</Link>
          </div>
        </div>
      </section>

      <section className="section workspace-grid">
        <article className="panel auth-card">
          <div className="eyebrow">Summary</div>
          <h2>Floor snapshot</h2>
          <div className="workspace-metrics">
            <div><strong>Tables</strong><p>{summary?.totalTables ?? 0}</p></div>
            <div><strong>Occupied</strong><p>{summary?.occupiedTables ?? 0}</p></div>
            <div><strong>Menu live</strong><p>{summary?.availableMenuItems ?? 0}</p></div>
            <div><strong>Open orders</strong><p>{summary?.openOrders ?? 0}</p></div>
            <div><strong>Unsettled</strong><p>{summary?.pendingSettlement ?? 0}</p></div>
          </div>
          {opsQueue ? (
            <div className="workspace-metrics">
              <div><strong>Ops items</strong><p>{opsQueue.summary.total}</p></div>
              <div><strong>Critical</strong><p>{opsQueue.summary.critical}</p></div>
              <div><strong>High</strong><p>{opsQueue.summary.high}</p></div>
              <div><strong>Medium</strong><p>{opsQueue.summary.medium}</p></div>
            </div>
          ) : null}
          {settlementQueue ? (
            <div className="workspace-metrics">
              <div><strong>Settlement queue</strong><p>{settlementQueue.summary.total}</p></div>
              <div><strong>High</strong><p>{settlementQueue.summary.high}</p></div>
              <div><strong>Medium</strong><p>{settlementQueue.summary.medium}</p></div>
            </div>
          ) : null}
        </article>

        <article className="panel auth-card">
          <div className="eyebrow">Floor setup</div>
          <h2>Add table</h2>
          <form className="auth-form workspace-form" action={(fd) => void handleCreateTable(fd)}>
            <label className="field"><span>Table number</span><input name="tableNumber" placeholder="T-01" required /></label>
            <label className="field"><span>Area</span><input name="area" placeholder="Main hall" /></label>
            <label className="field"><span>Capacity</span><input name="capacity" type="number" defaultValue={4} /></label>
            {message ? <p className="muted">{message}</p> : null}
            <button className="button button-primary" type="submit">Add table</button>
          </form>
        </article>

        <article className="panel auth-card">
          <div className="eyebrow">Menu setup</div>
          <h2>Add menu item</h2>
          <form className="auth-form workspace-form" action={(fd) => void handleCreateMenuItem(fd)}>
            <label className="field"><span>Name</span><input name="name" placeholder="Paneer Tikka" required /></label>
            <label className="field"><span>Category</span><input name="category" placeholder="Starters" /></label>
            <label className="field"><span>Price</span><input name="price" type="number" defaultValue={0} /></label>
            <label className="field"><span>Prep station</span><input name="prepStation" placeholder="Tandoor" /></label>
            <label className="field"><span><input name="isVegetarian" type="checkbox" /> Vegetarian</span></label>
            <button className="button button-secondary" type="submit">Add item</button>
          </form>
        </article>

        <article className="panel auth-card">
          <div className="eyebrow">Order intake</div>
          <h2>Open order</h2>
          <form className="auth-form workspace-form" action={(fd) => void handleCreateOrder(fd)}>
            <label className="field"><span>Order no</span><input name="orderNo" placeholder="ORD-2026-001" required /></label>
            <label className="field"><span>Table</span><select name="tableId" defaultValue="" required><option value="" disabled>Select table</option>{tables.map((table) => <option key={table.id} value={table.id}>{table.tableNumber} | {table.status}</option>)}</select></label>
            <label className="field"><span>Guest name</span><input name="guestName" placeholder="Walk-in / reservation name" /></label>
            <label className="field"><span>Covers</span><input name="covers" type="number" defaultValue={2} /></label>
            <label className="field"><span>Notes</span><textarea name="notes" rows={3} placeholder="Birthday table, no onion in one dish." /></label>
            <button className="button button-secondary" type="submit">Open order</button>
          </form>
        </article>

        <article className="panel auth-card workspace-wide">
          <div className="eyebrow">Order desk</div>
          <h2>{activeOrder?.orderNo ?? "Choose an order"}</h2>
          <div className="workspace-list">
            {orders.length ? orders.map((order) => (
              <button
                key={order.id}
                type="button"
                className={`workspace-list-item workspace-list-button${activeOrder?.id === order.id ? " is-active" : ""}`}
                onClick={() => setActiveOrderId(order.id)}
              >
                <div>
                  <strong>{order.table.tableNumber} | {order.orderNo}</strong>
                  <p>{order.guestName ?? "Walk-in"} | {order.covers} covers | {order.orderItems.length} items</p>
                </div>
                <span>{order.status}</span>
              </button>
            )) : <p className="muted">No restaurant orders yet.</p>}
          </div>
          {activeOrder ? (
            <>
              {readiness ? (
                <div className="stack-list">
                  <div className="stack-item">
                    <strong>
                      {readiness.blockers.length > 0
                        ? "Order readiness blocked"
                        : readiness.warnings.length > 0
                          ? "Order needs follow-up"
                          : "Order is healthy"}
                    </strong>
                    <p>
                      Recommended action: {readiness.recommendedAction.replace(/_/g, " ")} | Items: {readiness.metrics.itemCount} | Subtotal: {readiness.metrics.subtotal}
                    </p>
                    <p>
                      Guest name: {readiness.metrics.hasGuestName ? "Yes" : "No"} | Paid: {readiness.metrics.isPaid ? "Yes" : "No"}
                    </p>
                  </div>
                  {readiness.blockers.map((blocker) => (
                    <div className="stack-item" key={`blocker-${blocker}`}>
                      <strong>Blocker</strong>
                      <p>{blocker}</p>
                    </div>
                  ))}
                  {readiness.warnings.map((warning) => (
                    <div className="stack-item" key={`warning-${warning}`}>
                      <strong>Warning</strong>
                      <p>{warning}</p>
                    </div>
                  ))}
                </div>
              ) : null}

              <form className="auth-form workspace-form" action={(fd) => void handleAddItem(fd)}>
                <div className="eyebrow">Add line item</div>
                <label className="field"><span>Menu item</span><select name="menuItemId" defaultValue="" required><option value="" disabled>Select item</option>{menuItems.filter((item) => item.isAvailable).map((item) => <option key={item.id} value={item.id}>{item.name} | {item.price}</option>)}</select></label>
                <label className="field"><span>Quantity</span><input name="quantity" type="number" defaultValue={1} /></label>
                <label className="field"><span>Notes</span><input name="notes" placeholder="Extra spicy / no garlic" /></label>
                <button className="button button-secondary" type="submit">Add item</button>
              </form>

              <div className="hero-actions">
                <button className="button button-primary" type="button" onClick={() => void handleStatus("KOT")}>Send to KOT</button>
                <button className="button button-secondary" type="button" onClick={() => void handleStatus("SERVED")}>Mark served</button>
                <button className="button button-secondary" type="button" onClick={() => void handleCollectPayment("PARTIAL")}>Mark partial pay</button>
                <button className="button button-secondary" type="button" onClick={() => void handleCollectPayment("PAID")}>Mark paid</button>
                <button className="button button-secondary" type="button" onClick={() => void handleStatus("CLOSED", "PAID")}>Close & pay</button>
                <button className="button button-secondary" type="button" onClick={() => void handleStatus("CANCELLED")}>Cancel</button>
              </div>

              <div className="workspace-list">
                {activeOrder.orderItems.length ? activeOrder.orderItems.map((item) => (
                  <div className="workspace-list-item" key={item.id}>
                    <div>
                      <strong>{item.menuItem.name}</strong>
                      <p>{item.quantity} x {item.unitPrice} | {item.menuItem.category ?? "Menu item"}</p>
                    </div>
                    <span>{item.lineTotal}</span>
                  </div>
                )) : <p className="muted">No order items yet.</p>}
              </div>
              <div className="workspace-list">
                <div className="workspace-list-item">
                  <div>
                    <strong>Settlement queue</strong>
                    <p>Served or closed orders that still need payment collection follow-up.</p>
                  </div>
                  <span>{settlementQueue?.summary.total ?? 0}</span>
                </div>
                {settlementQueue?.items.length ? settlementQueue.items.map((item) => (
                  <div className="workspace-list-item" key={`settlement-${item.id}`}>
                    <div>
                      <strong>{item.orderNo} | {item.tableNumber ?? "No table"}</strong>
                      <p>{item.guestName ?? "Walk-in"} | {item.status} | {item.paymentStatus}</p>
                      <p>Subtotal {item.subtotal} | {item.itemCount} items | {item.ageHours}h pending</p>
                      <p>{item.recommendedAction.replace(/_/g, " ")}</p>
                    </div>
                    <div className="hero-actions">
                      <span>{item.priority}</span>
                      <button className="button button-secondary" type="button" onClick={() => setActiveOrderId(item.id)}>Focus</button>
                    </div>
                  </div>
                )) : <p className="muted">No unsettled served tables right now.</p>}
              </div>
            </>
          ) : null}
        </article>

        <article className="panel auth-card workspace-wide">
          <div className="eyebrow">Restaurant ops</div>
          <h2>Table, menu, and order issues that need follow-up</h2>
          <div className="workspace-list">
            {opsQueue?.items.length ? (
              opsQueue.items.map((item) => (
                <button
                  key={`${item.kind}-${item.id}`}
                  type="button"
                  className={`workspace-list-item workspace-list-button${activeOrder?.id === item.id ? " is-active" : ""}`}
                  onClick={() => {
                    if (item.kind === "order") {
                      setActiveOrderId(item.id);
                    }
                  }}
                >
                  <div>
                    <strong>{item.title}</strong>
                    <p>{item.kind.toUpperCase()} | {item.priority.toUpperCase()}</p>
                    <p>{item.reasons[0]}</p>
                  </div>
                  <span>{item.recommendedAction.replace(/_/g, " ")}</span>
                </button>
              ))
            ) : (
              <p className="muted">Restaurant queue is healthy right now.</p>
            )}
          </div>
        </article>
      </section>
    </SiteFrame>
  );
}
