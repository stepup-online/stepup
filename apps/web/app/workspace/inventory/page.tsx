"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useLocale } from "../../../components/locale-provider";
import { SiteFrame } from "../../../components/site-frame";
import { authorizedRequest } from "../../../lib/auth/api";
import { getAuthToken } from "../../../lib/auth/storage";

type StockMovement = {
  id: string;
  movementType: string;
  quantity: number;
  reference: string | null;
  notes: string | null;
  happenedAt: string;
};

type InventoryItem = {
  id: string;
  sku: string;
  barcode: string | null;
  name: string;
  category: string;
  warehouse: string;
  location: string | null;
  currentStock: number;
  reorderLevel: number;
  safetyStock?: number;
  leadTimeDays?: number;
  unitCost: number;
  salePrice: number;
  forecastDailyDemand?: number;
  executionStage?: string | null;
  nextCycleCountAt?: string | null;
  movements: StockMovement[];
};

type InventorySummary = {
  totalItems: number;
  totalStock: number;
  lowStock: number;
  stockValue: number;
  barcodeCoverage: number;
  warehouseCount: number;
  reorderCandidates: number;
};

type WarehouseSummary = {
  warehouse: string;
  itemCount: number;
  totalStock: number;
  lowStockItems: number;
  stockValue: number;
};

type PageMeta = {
  page: number;
  pageSize: number;
  total: number;
  hasNextPage: boolean;
};

type InventoryListResponse = {
  items: InventoryItem[];
  meta: PageMeta;
};

type InventoryExportResponse = {
  format: "json" | "csv";
  generatedAt: string;
  data: string | Record<string, unknown>;
};

type InventoryAvailability = {
  id: string;
  itemId: string;
  name: string;
  sku: string;
  warehouse: string;
  currentStock: number;
  reorderLevel: number;
  requestedQuantity: number | null;
  availableToPromise: number;
  projectedStock: number;
  canFulfill: boolean;
  shortageQuantity: number;
  outbound30d: number;
  avgDailyOutbound: number;
  forecastDailyDemand: number;
  daysOfCover: number | null;
  recommendedReorderQuantity: number;
  status: "HEALTHY" | "REPLENISH" | "SHORTAGE";
  recommendedAction: string;
  safetyStock: number;
  leadTimeDays: number;
  reorderTarget: number;
  executionStage: string;
  nextCycleCountAt: string;
};

type InventoryReplenishmentItem = InventoryAvailability & {
  location: string | null;
  category: string;
  unit: string;
  reorderGap: number;
  urgency: "CRITICAL" | "HIGH" | "MEDIUM" | "LOW";
};

type InventoryExecutionDrilldown = {
  total: number;
  replenish: number;
  cycleCount: number;
  healthy: number;
  items: Array<{
    id: string;
    sku: string;
    name: string;
    warehouse: string;
    currentStock: number;
    reorderLevel: number;
    safetyStock: number;
    reorderTarget: number;
    executionStage: string;
    nextCycleCountAt: string;
    reasons: string[];
    recommendedReorderQuantity: number;
  }>;
};

function downloadFile(filename: string, content: string, type: string) {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

export default function WorkspaceInventoryPage() {
  const { t } = useLocale();
  const [items, setItems] = useState<InventoryItem[]>([]);
  const [summary, setSummary] = useState<InventorySummary | null>(null);
  const [warehouses, setWarehouses] = useState<WarehouseSummary[]>([]);
  const [reorderItems, setReorderItems] = useState<InventoryItem[]>([]);
  const [meta, setMeta] = useState<PageMeta | null>(null);
  const [availability, setAvailability] = useState<InventoryAvailability | null>(null);
  const [replenishmentPlan, setReplenishmentPlan] = useState<InventoryReplenishmentItem[]>([]);
  const [execution, setExecution] = useState<InventoryExecutionDrilldown | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeItemId, setActiveItemId] = useState("");
  const [barcodeQuery, setBarcodeQuery] = useState("");
  const [movementPreview, setMovementPreview] = useState<InventoryAvailability | null>(null);
  const [transferPreview, setTransferPreview] = useState<InventoryAvailability | null>(null);

  const activeItem = items.find((item) => item.id === activeItemId) ?? items[0] ?? null;

  async function loadInventory() {
    const token = getAuthToken();
    if (!token) return;
    setLoading(true);
    const [itemResult, summaryResult] = await Promise.all([
      authorizedRequest<InventoryListResponse>("/api/v1/inventory/items", token),
      authorizedRequest<InventorySummary>("/api/v1/inventory/summary", token)
    ]);
    const [warehouseResult, reorderResult, replenishmentResult, executionResult] = await Promise.all([
      authorizedRequest<WarehouseSummary[]>("/api/v1/inventory/warehouses", token),
      authorizedRequest<InventoryItem[]>("/api/v1/inventory/reorder", token),
      authorizedRequest<InventoryReplenishmentItem[]>("/api/v1/inventory/replenishment-plan", token),
      authorizedRequest<InventoryExecutionDrilldown>("/api/v1/inventory/execution-drilldown", token)
    ]);
    setItems(itemResult.items);
    setMeta(itemResult.meta);
    setSummary(summaryResult);
    setWarehouses(warehouseResult);
    setReorderItems(reorderResult);
    setReplenishmentPlan(replenishmentResult);
    setExecution(executionResult);
    if (!activeItemId && itemResult.items[0]?.id) {
      setActiveItemId(itemResult.items[0].id);
    }
    setLoading(false);
  }

  useEffect(() => {
    void loadInventory();
  }, []);

  useEffect(() => {
    async function loadAvailability() {
      const token = getAuthToken();
      if (!token || !activeItemId) {
        setAvailability(null);
        return;
      }
      try {
        const snapshot = await authorizedRequest<InventoryAvailability>(
          `/api/v1/inventory/items/${encodeURIComponent(activeItemId)}/availability`,
          token
        );
        setAvailability(snapshot);
      } catch {
        setAvailability(null);
      }
    }

    void loadAvailability();
  }, [activeItemId]);

  async function handleCreateItem(formData: FormData) {
    const token = getAuthToken();
    if (!token) return;
    setMessage("Creating inventory item...");
    try {
      await authorizedRequest("/api/v1/inventory/items", token, {
        method: "POST",
        body: JSON.stringify({
          sku: String(formData.get("sku") ?? "").trim(),
          barcode: String(formData.get("barcode") ?? "").trim() || undefined,
          name: String(formData.get("name") ?? "").trim(),
          description: String(formData.get("description") ?? "").trim() || undefined,
          category: String(formData.get("category") ?? "").trim() || "GENERAL",
          unit: String(formData.get("unit") ?? "").trim() || "PCS",
          warehouse: String(formData.get("warehouse") ?? "").trim() || "Main Warehouse",
          location: String(formData.get("location") ?? "").trim() || "A-01",
          reorderLevel: Number(formData.get("reorderLevel") ?? 0),
          unitCost: Number(formData.get("unitCost") ?? 0),
          salePrice: Number(formData.get("salePrice") ?? 0)
        })
      });
      setMessage("Inventory item created.");
      await loadInventory();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Unable to create inventory item.");
    }
  }

  async function handleCreateMovement(formData: FormData) {
    const token = getAuthToken();
    if (!token || !activeItem) return;
    setMessage("Recording stock movement...");
    try {
      await authorizedRequest("/api/v1/inventory/movements", token, {
        method: "POST",
        body: JSON.stringify({
          inventoryItemId: activeItem.id,
          movementType: String(formData.get("movementType") ?? "IN"),
          quantity: Number(formData.get("quantity") ?? 1),
          reference: String(formData.get("reference") ?? "").trim() || undefined,
          notes: String(formData.get("notes") ?? "").trim() || undefined
        })
      });
      setMessage("Stock movement recorded.");
      setMovementPreview(null);
      await loadInventory();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Unable to record stock movement.");
    }
  }

  async function inspectMovementAvailability(formData: FormData) {
    const token = getAuthToken();
    if (!token || !activeItem) return;
    const quantity = Number(formData.get("quantity") ?? 0);
    const movementType = String(formData.get("movementType") ?? "OUT");
    if (!Number.isFinite(quantity) || quantity <= 0 || !["OUT", "TRANSFER"].includes(movementType)) {
      setMovementPreview(null);
      setMessage("Preview works for outbound and transfer quantities greater than zero.");
      return;
    }
    setMessage("Checking outbound availability...");
    try {
      const snapshot = await authorizedRequest<InventoryAvailability>(
        `/api/v1/inventory/items/${encodeURIComponent(activeItem.id)}/availability?quantity=${encodeURIComponent(String(quantity))}&mode=${encodeURIComponent(movementType)}`,
        token
      );
      setMovementPreview(snapshot);
      setMessage(snapshot.canFulfill ? "Availability check ready." : "This outbound move would overdraw stock.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Unable to inspect inventory availability.");
    }
  }

  async function handleBarcodeLookup() {
    const token = getAuthToken();
    if (!token || !barcodeQuery.trim()) return;
    setMessage(`Looking up barcode ${barcodeQuery}...`);
    try {
      const item = await authorizedRequest<InventoryItem>(`/api/v1/inventory/barcode/${encodeURIComponent(barcodeQuery.trim())}`, token);
      setActiveItemId(item.id);
      setMessage(`Found ${item.name} in ${item.warehouse}.`);
      await loadInventory();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Barcode not found.");
    }
  }

  async function handleTransferStock(formData: FormData) {
    const token = getAuthToken();
    if (!token || !activeItem) return;
    setMessage("Transferring stock...");
    try {
      await authorizedRequest("/api/v1/inventory/transfers", token, {
        method: "POST",
        body: JSON.stringify({
          inventoryItemId: activeItem.id,
          quantity: Number(formData.get("quantity") ?? 0),
          targetWarehouse: String(formData.get("targetWarehouse") ?? "").trim(),
          targetLocation: String(formData.get("targetLocation") ?? "").trim() || undefined,
          reference: String(formData.get("reference") ?? "").trim() || undefined,
          notes: String(formData.get("notes") ?? "").trim() || undefined
        })
      });
      setMessage("Warehouse transfer recorded.");
      setTransferPreview(null);
      await loadInventory();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Unable to transfer stock.");
    }
  }

  async function inspectTransferAvailability(formData: FormData) {
    const token = getAuthToken();
    if (!token || !activeItem) return;
    const quantity = Number(formData.get("quantity") ?? 0);
    if (!Number.isFinite(quantity) || quantity <= 0) {
      setTransferPreview(null);
      setMessage("Transfer preview needs a quantity greater than zero.");
      return;
    }
    setMessage("Checking transfer availability...");
    try {
      const snapshot = await authorizedRequest<InventoryAvailability>(
        `/api/v1/inventory/items/${encodeURIComponent(activeItem.id)}/availability?quantity=${encodeURIComponent(String(quantity))}&mode=TRANSFER`,
        token
      );
      setTransferPreview(snapshot);
      setMessage(snapshot.canFulfill ? "Transfer availability ready." : "Transfer would overdraw stock.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Unable to inspect transfer availability.");
    }
  }

  async function handleExportInventory(format: "json" | "csv") {
    const token = getAuthToken();
    if (!token) return;
    setMessage(`Exporting inventory ${format.toUpperCase()}...`);
    try {
      const response = await authorizedRequest<InventoryExportResponse>(
        `/api/v1/inventory/export?format=${format}`,
        token
      );
      const content = format === "json" ? JSON.stringify(response.data, null, 2) : String(response.data ?? "");
      downloadFile(
        `inventory-export-${new Date(response.generatedAt).toISOString().slice(0, 10)}.${format}`,
        content,
        format === "json" ? "application/json;charset=utf-8" : "text/csv;charset=utf-8"
      );
      setMessage(`Inventory ${format.toUpperCase()} exported.`);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Unable to export inventory.");
    }
  }

  async function handleExecutionSweep() {
    const token = getAuthToken();
    if (!token) return;
    setMessage("Running inventory execution sweep...");
    try {
      const result = await authorizedRequest<{ processed: number; replenish: number; cycleCount: number }>(
        "/api/v1/inventory/execution-sweep",
        token,
        {
          method: "POST",
          body: JSON.stringify({ cycleCountCadenceDays: 30 })
        }
      );
      setMessage(`Execution sweep processed ${result.processed} items, with ${result.replenish} replenishment and ${result.cycleCount} cycle-count priorities.`);
      await loadInventory();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Unable to run inventory execution sweep.");
    }
  }

  return (
    <SiteFrame>
      <section className="page-hero compact-hero">
        <div className="page-copy">
          <div className="eyebrow">{t("inventory.eyebrow")}</div>
          <h1>{t("inventory.hero_title")}</h1>
          <p>{t("inventory.hero_body")}</p>
          <div className="hero-actions">
            <Link className="button button-primary" href="/workspace/purchase">{t("inventory.open_purchase")}</Link>
            <Link className="button button-secondary" href="/workspace">{t("invoicing.back_to_workspace")}</Link>
          </div>
        </div>
        <div className="page-visual page-image-card">
          <Image
            src="/assets/generated/Futuristic_logistics_and_supply_chain_control_tower__2c10df164b.jpeg"
            alt="StepUp Inventory"
            width={960}
            height={720}
          />
        </div>
      </section>

      <section className="section workspace-grid">
        <article className="panel auth-card">
          <div className="eyebrow">{t("inventory.summary")}</div>
          <h2>{t("inventory.snapshot")}</h2>
          <div className="workspace-metrics">
            <div><strong>{t("inventory.items")}</strong><p>{summary?.totalItems ?? 0}</p></div>
            <div><strong>{t("inventory.units")}</strong><p>{summary?.totalStock ?? 0}</p></div>
            <div><strong>{t("inventory.low_stock")}</strong><p>{summary?.lowStock ?? 0}</p></div>
            <div><strong>Reorder candidates</strong><p>{summary?.reorderCandidates ?? 0}</p></div>
            <div><strong>{t("inventory.stock_value")}</strong><p>{summary?.stockValue ?? 0}</p></div>
            <div><strong>{t("inventory.barcode_ready")}</strong><p>{summary?.barcodeCoverage ?? 0}</p></div>
            <div><strong>Warehouses</strong><p>{summary?.warehouseCount ?? 0}</p></div>
            <div><strong>Cycle count due</strong><p>{execution?.cycleCount ?? 0}</p></div>
          </div>
          <div className="hero-actions">
            <button className="button button-secondary" type="button" onClick={() => void handleExportInventory("json")}>Export JSON</button>
            <button className="button button-secondary" type="button" onClick={() => void handleExportInventory("csv")}>Export CSV</button>
            <button className="button button-secondary" type="button" onClick={() => void handleExecutionSweep()}>Run execution sweep</button>
          </div>
          <div className="workspace-list">
            {warehouses.slice(0, 4).map((warehouse) => (
              <div className="workspace-list-item" key={warehouse.warehouse}>
                <div>
                  <strong>{warehouse.warehouse}</strong>
                  <p>{warehouse.itemCount} items | {warehouse.lowStockItems} low stock</p>
                </div>
                <span>{warehouse.totalStock}</span>
              </div>
            ))}
          </div>
        </article>

        <article className="panel auth-card">
          <div className="eyebrow">{t("inventory.create_item")}</div>
          <h2>{t("inventory.add_stock_item")}</h2>
          <form className="auth-form workspace-form" action={(fd) => void handleCreateItem(fd)}>
            <label className="field"><span>{t("inventory.sku")}</span><input name="sku" placeholder="FG-1001" required /></label>
            <label className="field"><span>{t("inventory.barcode")}</span><input name="barcode" placeholder="8901234567890" /></label>
            <label className="field"><span>{t("inventory.name")}</span><input name="name" placeholder="Industrial Valve" required /></label>
            <label className="field"><span>{t("inventory.description")}</span><textarea name="description" rows={3} placeholder="Core warehouse stock item." /></label>
            <label className="field"><span>{t("inventory.category")}</span><input name="category" placeholder="Finished Goods" /></label>
            <label className="field"><span>{t("inventory.unit")}</span><input name="unit" placeholder="PCS" /></label>
            <label className="field"><span>{t("inventory.warehouse")}</span><input name="warehouse" placeholder="Main Warehouse" /></label>
            <label className="field"><span>{t("inventory.location")}</span><input name="location" placeholder="A-01" /></label>
            <label className="field"><span>{t("inventory.reorder_level")}</span><input name="reorderLevel" type="number" defaultValue={0} /></label>
            <label className="field"><span>{t("inventory.unit_cost")}</span><input name="unitCost" type="number" defaultValue={0} /></label>
            <label className="field"><span>{t("inventory.sale_price")}</span><input name="salePrice" type="number" defaultValue={0} /></label>
            {message ? <p className="muted">{message}</p> : null}
            <button className="button button-secondary" type="submit">{t("inventory.create_item_action")}</button>
          </form>
        </article>

        <article className="panel auth-card workspace-wide">
          <div className="eyebrow">{t("inventory.stock_master")}</div>
          <h2>{activeItem?.name ?? t("inventory.choose_item")}</h2>
          <div className="auth-form workspace-form">
            <label className="field">
              <span>{t("inventory.scan_barcode")}</span>
              <input
                value={barcodeQuery}
                onChange={(event) => setBarcodeQuery(event.target.value)}
                placeholder="Use a barcode scanner or type code"
                inputMode="numeric"
              />
            </label>
            <button className="button button-primary" type="button" onClick={() => void handleBarcodeLookup()}>{t("inventory.find_by_barcode")}</button>
            <p className="muted">{t("inventory.barcode_help")}</p>
          </div>
          <div className="workspace-list">
            {items.length ? items.map((item) => (
              <button
                key={item.id}
                type="button"
                className={`workspace-list-item workspace-list-button${activeItem?.id === item.id ? " is-active" : ""}`}
                onClick={() => setActiveItemId(item.id)}
                >
                  <div>
                    <strong>{item.sku} - {item.name}</strong>
                    <p>{item.warehouse} / {item.location ?? "A-01"} | {t("inventory.reorder_at")} {item.reorderLevel}</p>
                    <p>{item.barcode ?? t("inventory.no_barcode")}</p>
                  </div>
                  <span>{item.currentStock}</span>
                </button>
            )) : <p className="muted">{loading ? t("inventory.loading_inventory") : t("inventory.no_items")}</p>}
          </div>
          {meta ? <p className="muted">Showing {items.length} of {meta.total} stock items.</p> : null}
          {activeItem ? (
            <>
              <div className="workspace-metrics">
                <div><strong>Available to promise</strong><p>{availability?.availableToPromise ?? activeItem.currentStock}</p></div>
                <div><strong>30d outbound</strong><p>{availability?.outbound30d ?? 0}</p></div>
                <div><strong>Daily usage</strong><p>{availability?.avgDailyOutbound ?? 0}</p></div>
                <div><strong>Forecast daily</strong><p>{availability?.forecastDailyDemand ?? 0}</p></div>
                <div><strong>Days of cover</strong><p>{availability?.daysOfCover ?? "Stable"}</p></div>
                <div><strong>Status</strong><p>{availability?.status ?? "HEALTHY"}</p></div>
                <div><strong>Recommended reorder</strong><p>{availability?.recommendedReorderQuantity ?? 0}</p></div>
                <div><strong>Safety stock</strong><p>{availability?.safetyStock ?? activeItem.safetyStock ?? 0}</p></div>
                <div><strong>Lead time</strong><p>{availability?.leadTimeDays ?? activeItem.leadTimeDays ?? 7}</p></div>
                <div><strong>Exec stage</strong><p>{availability?.executionStage ?? activeItem.executionStage ?? "HEALTHY"}</p></div>
                <div><strong>Next count</strong><p>{availability?.nextCycleCountAt ? new Date(availability.nextCycleCountAt).toLocaleDateString() : "--"}</p></div>
              </div>
              {availability ? <p className="muted">{availability.recommendedAction}</p> : null}
              <form className="auth-form workspace-form" action={(fd) => void handleCreateMovement(fd)}>
                <label className="field"><span>{t("inventory.movement")}</span><select name="movementType" defaultValue="IN"><option value="IN">IN</option><option value="OUT">OUT</option><option value="ADJUSTMENT">ADJUSTMENT</option><option value="TRANSFER">TRANSFER</option></select></label>
                <label className="field"><span>{t("invoicing.quantity")}</span><input name="quantity" type="number" defaultValue={1} /></label>
                <label className="field"><span>{t("inventory.reference")}</span><input name="reference" placeholder="GRN-001 or SO-002" /></label>
                <label className="field"><span>{t("inventory.notes")}</span><textarea name="notes" rows={2} placeholder="Batch received from warehouse intake." /></label>
                <button className="button button-secondary" type="submit" formAction={(fd) => void inspectMovementAvailability(fd)}>Preview availability</button>
                <button className="button button-primary" type="submit">{t("inventory.record_movement")}</button>
              </form>
              {movementPreview ? (
                <div className="workspace-list">
                  <div className="workspace-list-item">
                    <div>
                      <strong>Outbound preview</strong>
                      <p>Projected stock {movementPreview.projectedStock} | Requested {movementPreview.requestedQuantity ?? 0}</p>
                      <p>{movementPreview.recommendedAction}</p>
                    </div>
                    <span>{movementPreview.canFulfill ? "Ready" : `Short ${movementPreview.shortageQuantity}`}</span>
                  </div>
                </div>
              ) : null}
              <form className="auth-form workspace-form" action={(fd) => void handleTransferStock(fd)}>
                <label className="field"><span>Transfer quantity</span><input name="quantity" type="number" min={1} defaultValue={1} /></label>
                <label className="field"><span>Target warehouse</span><input name="targetWarehouse" placeholder="Secondary Warehouse" required /></label>
                <label className="field"><span>Target location</span><input name="targetLocation" placeholder="B-02" /></label>
                <label className="field"><span>Reference</span><input name="reference" placeholder="TRF-2026-001" /></label>
                <label className="field"><span>Notes</span><textarea name="notes" rows={2} placeholder="Transfer for replenishment or plant issue." /></label>
                <button className="button button-secondary" type="submit" formAction={(fd) => void inspectTransferAvailability(fd)}>Preview transfer</button>
                <button className="button button-secondary" type="submit">Transfer stock</button>
              </form>
              {transferPreview ? (
                <div className="workspace-list">
                  <div className="workspace-list-item">
                    <div>
                      <strong>Transfer preview</strong>
                      <p>Projected source stock {transferPreview.projectedStock} after moving {transferPreview.requestedQuantity ?? 0}</p>
                      <p>{transferPreview.recommendedAction}</p>
                    </div>
                    <span>{transferPreview.canFulfill ? "Ready" : `Short ${transferPreview.shortageQuantity}`}</span>
                  </div>
                </div>
              ) : null}
              <div className="workspace-list">
                {activeItem.movements.length ? activeItem.movements.map((movement) => (
                  <div className="workspace-list-item" key={movement.id}>
                    <div>
                      <strong>{movement.movementType}</strong>
                      <p>{movement.reference ?? t("inventory.no_reference")} | {new Date(movement.happenedAt).toLocaleDateString()}</p>
                      {movement.notes ? <p>{movement.notes}</p> : null}
                    </div>
                    <span>{movement.quantity}</span>
                  </div>
                )) : <p className="muted">{t("inventory.no_movement_history")}</p>}
              </div>
            </>
          ) : null}
        </article>

        <article className="panel auth-card workspace-wide">
          <div className="eyebrow">Reorder</div>
          <h2>Items needing replenishment</h2>
          <div className="workspace-list">
            {replenishmentPlan.length ? replenishmentPlan.map((item) => (
              <div className="workspace-list-item" key={item.id}>
                <div>
                  <strong>{item.sku} - {item.name}</strong>
                  <p>{item.warehouse} / {item.location ?? "A-01"} | {item.urgency}</p>
                  <p>Current {item.currentStock} | Reorder at {item.reorderLevel} | 30d outbound {item.outbound30d}</p>
                  <p>{item.recommendedAction}</p>
                </div>
                <span>{item.recommendedReorderQuantity}</span>
              </div>
            )) : reorderItems.length ? reorderItems.map((item) => (
              <div className="workspace-list-item" key={item.id}>
                <div>
                  <strong>{item.sku} - {item.name}</strong>
                  <p>{item.warehouse} / {item.location ?? "A-01"}</p>
                  <p>Current {item.currentStock} | Reorder at {item.reorderLevel}</p>
                </div>
                <span>{Math.max(0, item.reorderLevel - item.currentStock)}</span>
              </div>
            )) : <p className="muted">No items currently below reorder level.</p>}
          </div>
        </article>

        <article className="panel auth-card workspace-wide">
          <div className="eyebrow">Execution</div>
          <h2>Warehouse execution control</h2>
          <div className="workspace-list">
            <div className="workspace-list-item">
              <div>
                <strong>Execution queue</strong>
                <p>Forecast-aware replenishment and cycle-count priorities.</p>
              </div>
              <span>{execution?.items.length ?? 0}</span>
            </div>
            {execution?.items.length ? execution.items.map((item) => (
              <div className="workspace-list-item" key={`execution-${item.id}`}>
                <div>
                  <strong>{item.sku} - {item.name}</strong>
                  <p>{item.warehouse} | {item.executionStage}</p>
                  <p>Current {item.currentStock} | Reorder {item.reorderLevel} | Safety {item.safetyStock} | Target {item.reorderTarget}</p>
                  <p>{item.reasons.join(" ")}</p>
                </div>
                <div className="hero-actions">
                  <span>{item.recommendedReorderQuantity}</span>
                  <button className="button button-secondary" type="button" onClick={() => setActiveItemId(item.id)}>Focus</button>
                </div>
              </div>
            )) : <p className="muted">No warehouse execution issues right now.</p>}
          </div>
        </article>
      </section>
    </SiteFrame>
  );
}
