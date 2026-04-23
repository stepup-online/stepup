"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useLocale } from "../../../components/locale-provider";
import { SiteFrame } from "../../../components/site-frame";
import { authorizedRequest } from "../../../lib/auth/api";
import { getAuthToken } from "../../../lib/auth/storage";

type Vendor = {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
  gstin: string | null;
  city: string | null;
  status: string;
};

type PurchaseOrder = {
  id: string;
  poNumber: string;
  status: string;
  approvalRequired?: boolean;
  approvalStatus?: string;
  approvedAt?: string | null;
  approvedBy?: string | null;
  approvalNotes?: string | null;
  subtotal: number;
  taxAmount: number;
  totalAmount: number;
  orderedQuantity: number;
  receivedQuantity: number;
  remainingQuantity: number;
  receiptProgress: number;
  expectedDate: string | null;
  vendor: Vendor;
  threeWayMatch?: {
    status: "PENDING" | "EXCEPTION" | "MATCHED";
    issues: string[];
    billTotal: number;
    amountDelta: number;
    receiptComplete: boolean;
    allLinesLinked: boolean;
  };
  lines: Array<{
    id: string;
    description: string;
    quantity: number;
    receivedQuantity: number;
    remainingQuantity: number;
    unitPrice: number;
    taxRate: number;
    lineTotal: number;
    inventoryItemId?: string | null;
    inventoryItem?: {
      id: string;
      sku: string;
      name: string;
    } | null;
  }>;
};

type PurchaseBill = {
  id: string;
  invoiceNumber: string;
  invoiceDate: string | null;
  subtotal: number;
  taxAmount: number;
  totalAmount: number;
  status: string;
  matchingStatus: string;
  matchingIssues?: string[] | null;
  notes: string | null;
  reviewedAt?: string | null;
  reviewedBy?: string | null;
  resolutionNote?: string | null;
  varianceAccepted?: boolean;
  booksReference?: string | null;
  postedAt?: string | null;
  voidedAt?: string | null;
  settledAt?: string | null;
  paymentStatus?: string;
  paymentDueDate?: string | null;
  paymentMethod?: string | null;
  paymentReference?: string | null;
  paymentNotes?: string | null;
  paidOutAt?: string | null;
  createdAt: string;
};

type PurchaseReceipt = {
  id: string;
  receiptNumber: string;
  receivedQuantity: number;
  notes: string | null;
  createdAt: string;
  lineSummaryJson?: Array<{
    lineId: string;
    description: string;
    receivedQuantity: number;
    inventoryItemId: string;
    inventorySku: string;
  }> | null;
};

type PaginatedResponse<T> = {
  items: T[];
  meta: {
    page: number;
    pageSize: number;
    total: number;
    hasNextPage: boolean;
  };
};

function getMatchingSummary(order: PurchaseOrder | null) {
  if (!order) {
    return {
      linkedLines: 0,
      receivedLines: 0,
      matchedLines: 0,
      totalLines: 0
    };
  }

  const totalLines = order.lines.length;
  const linkedLines = order.lines.filter((line) => Boolean(line.inventoryItemId || line.inventoryItem)).length;
  const receivedLines = order.lines.filter((line) => line.receivedQuantity > 0).length;
  const matchedLines = order.lines.filter(
    (line) => Boolean(line.inventoryItemId || line.inventoryItem) && line.receivedQuantity >= line.quantity
  ).length;

  return {
    linkedLines,
    receivedLines,
    matchedLines,
    totalLines
  };
}

type InventoryItemOption = {
  id: string;
  sku: string;
  name: string;
  unit: string;
  warehouse: string;
  location: string | null;
  unitCost: number;
  category: string;
};

type PurchaseSummary = {
  totalVendors: number;
  totalOrders: number;
  openOrders: number;
  totalRfqs: number;
  quotedRfqs: number;
  committedSpend: number;
  matchedOrders: number;
  exceptionOrders: number;
};

type PurchaseRfq = {
  id: string;
  rfqNumber: string;
  title: string;
  status: string;
  quotedAmount: number | null;
  expectedDate: string | null;
  vendor: Vendor;
};

type VendorScorecard = {
  id: string;
  name: string;
  status: string;
  orderCount: number;
  rfqCount: number;
  totalSpend: number;
  onTimeRate: number;
  fillRate: number;
};

type PurchaseReadiness = {
  orderId: string;
  blockers: string[];
  warnings: string[];
  recommendedActions: string[];
  canOrder: boolean;
  canClose: boolean;
};

type PurchaseOpsItem = {
  id: string;
  poNumber: string;
  vendorName: string;
  status: string;
  priority: "CRITICAL" | "HIGH" | "MEDIUM";
  reasons: string[];
  totalAmount: number;
};

type PurchaseOpsQueue = {
  items: PurchaseOpsItem[];
  total: number;
  critical: number;
  high: number;
  medium: number;
};

type PurchaseBillSettlementSummary = {
  billId: string;
  invoiceNumber: string;
  status: string;
  matchingStatus: string;
  booksReference: string | null;
  settledAt: string | null;
  paymentStatus: string;
  paymentDueDate: string | null;
  paymentMethod: string | null;
  paymentReference: string | null;
  paidOutAt: string | null;
  matchedStatementLine: {
    id: string;
    txnDate: string;
    amount: number;
    direction: string;
    reference: string | null;
    narration: string;
    status: string;
    statementImportId: string;
    importPeriodLabel: string;
    bankAccountName: string;
  } | null;
  journals: Array<{
    reference: string;
    description: string;
    entryDate: string;
    debit: number;
    credit: number;
    lines: Array<{
      accountId: string;
      code: string;
      name: string;
      category: string;
      debit: number;
      credit: number;
      balance: number;
    }>;
  }>;
  totalDebit: number;
  totalCredit: number;
};

export default function WorkspacePurchasePage() {
  const { t } = useLocale();
  const [vendors, setVendors] = useState<Vendor[]>([]);
  const [orders, setOrders] = useState<PurchaseOrder[]>([]);
  const [inventoryItems, setInventoryItems] = useState<InventoryItemOption[]>([]);
  const [summary, setSummary] = useState<PurchaseSummary | null>(null);
  const [rfqs, setRfqs] = useState<PurchaseRfq[]>([]);
  const [scorecards, setScorecards] = useState<VendorScorecard[]>([]);
  const [receipts, setReceipts] = useState<PurchaseReceipt[]>([]);
  const [bills, setBills] = useState<PurchaseBill[]>([]);
  const [opsQueue, setOpsQueue] = useState<PurchaseOpsQueue | null>(null);
  const [readiness, setReadiness] = useState<PurchaseReadiness | null>(null);
  const [selectedBillId, setSelectedBillId] = useState("");
  const [billSettlementSummary, setBillSettlementSummary] = useState<PurchaseBillSettlementSummary | null>(null);
  const [ordersMeta, setOrdersMeta] = useState<PaginatedResponse<PurchaseOrder>["meta"] | null>(null);
  const [orderPage, setOrderPage] = useState(1);
  const [message, setMessage] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeOrderId, setActiveOrderId] = useState("");
  const [billActionState, setBillActionState] = useState<Record<string, string>>({});
  const [paymentReference, setPaymentReference] = useState("");
  const [paymentMethod, setPaymentMethod] = useState("BANK_TRANSFER");
  const [paymentNotes, setPaymentNotes] = useState("");
  const [paymentPaidOutAt, setPaymentPaidOutAt] = useState(() => new Date().toISOString().slice(0, 16));

  const activeOrder = orders.find((order) => order.id === activeOrderId) ?? orders[0] ?? null;
  const matchingSummary = getMatchingSummary(activeOrder);
  const selectedBill = bills.find((bill) => bill.id === selectedBillId) ?? null;

  async function loadPurchase() {
    const token = getAuthToken();
    if (!token) return;
    setLoading(true);
    const [vendorResult, orderResult, summaryResult, inventoryResult, rfqResult, scorecardResult, opsResult] = await Promise.all([
      authorizedRequest<Vendor[]>("/api/v1/purchase/vendors", token),
      authorizedRequest<PaginatedResponse<PurchaseOrder>>(
        `/api/v1/purchase/orders?page=${orderPage}&pageSize=8`,
        token
      ),
      authorizedRequest<PurchaseSummary>("/api/v1/purchase/summary", token),
      authorizedRequest<PaginatedResponse<InventoryItemOption>>(
        "/api/v1/inventory/items?page=1&pageSize=50",
        token
      ),
      authorizedRequest<PurchaseRfq[]>("/api/v1/purchase/rfqs", token),
      authorizedRequest<VendorScorecard[]>("/api/v1/purchase/vendor-scorecards", token),
      authorizedRequest<PurchaseOpsQueue>("/api/v1/purchase/ops-queue", token)
    ]);
    setVendors(vendorResult);
    setOrders(orderResult.items);
    setOrdersMeta(orderResult.meta);
    setSummary(summaryResult);
    setInventoryItems(inventoryResult.items);
    setRfqs(rfqResult);
    setScorecards(scorecardResult);
    setOpsQueue(opsResult);
    const nextActiveOrderId =
      orderResult.items.find((order) => order.id === activeOrderId)?.id ??
      orderResult.items[0]?.id ??
      "";
    setActiveOrderId(nextActiveOrderId);
    if (nextActiveOrderId) {
      const [receiptResult, billResult] = await Promise.all([
        authorizedRequest<PurchaseReceipt[]>(
          `/api/v1/purchase/orders/${nextActiveOrderId}/receipts`,
          token
        ),
        authorizedRequest<PurchaseBill[]>(
          `/api/v1/purchase/orders/${nextActiveOrderId}/bills`,
          token
        )
      ]);
      setReceipts(receiptResult);
      setBills(billResult);
    } else {
      setReceipts([]);
      setBills([]);
    }
    setLoading(false);
  }

  useEffect(() => {
    void loadPurchase();
  }, [orderPage]);

  useEffect(() => {
    const token = getAuthToken();
    if (!token || !activeOrderId) {
      setReceipts([]);
      setBills([]);
      setReadiness(null);
      return;
    }
    void Promise.all([
      authorizedRequest<PurchaseReceipt[]>(
        `/api/v1/purchase/orders/${activeOrderId}/receipts`,
        token
      ),
      authorizedRequest<PurchaseBill[]>(
        `/api/v1/purchase/orders/${activeOrderId}/bills`,
        token
      ),
      authorizedRequest<PurchaseReadiness>(
        `/api/v1/purchase/orders/${activeOrderId}/readiness`,
        token
      )
    ])
      .then(([receiptResult, billResult, readinessResult]) => {
      setReceipts(receiptResult);
      setBills(billResult);
      setReadiness(readinessResult);
      setSelectedBillId((current) => billResult.find((bill) => bill.id === current)?.id ?? billResult[0]?.id ?? "");
    })
      .catch(() => {
        setReceipts([]);
        setBills([]);
        setReadiness(null);
        setSelectedBillId("");
        setBillSettlementSummary(null);
      });
  }, [activeOrderId]);

  useEffect(() => {
    const token = getAuthToken();
    if (!token || !selectedBillId) {
      setBillSettlementSummary(null);
      return;
    }

    void authorizedRequest<PurchaseBillSettlementSummary>(
      `/api/v1/purchase/bills/${selectedBillId}/settlement-summary`,
      token
    )
      .then(setBillSettlementSummary)
      .catch(() => setBillSettlementSummary(null));
  }, [selectedBillId, bills]);

  useEffect(() => {
    if (!selectedBill) return;
    setPaymentReference(selectedBill.paymentReference ?? "");
    setPaymentMethod(selectedBill.paymentMethod ?? "BANK_TRANSFER");
    setPaymentNotes(selectedBill.paymentNotes ?? "");
    setPaymentPaidOutAt(
      selectedBill.paidOutAt
        ? new Date(selectedBill.paidOutAt).toISOString().slice(0, 16)
        : new Date().toISOString().slice(0, 16)
    );
  }, [selectedBill?.id]);

  async function handleCreateBill(formData: FormData) {
    const token = getAuthToken();
    if (!token || !activeOrder) return;
    setMessage("Capturing vendor bill...");
    try {
      await authorizedRequest(`/api/v1/purchase/orders/${activeOrder.id}/bills`, token, {
        method: "POST",
        body: JSON.stringify({
          invoiceNumber: String(formData.get("invoiceNumber") ?? "").trim(),
          invoiceDate: String(formData.get("invoiceDate") ?? "").trim() || undefined,
          subtotal: Number(formData.get("subtotal") ?? 0),
          taxAmount: Number(formData.get("taxAmount") ?? 0),
          totalAmount: Number(formData.get("totalAmount") ?? 0),
          paymentDueDate: String(formData.get("paymentDueDate") ?? "").trim() || undefined,
          notes: String(formData.get("notes") ?? "").trim() || undefined
        })
      });
      setMessage("Vendor bill captured.");
      await loadPurchase();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Unable to create purchase bill.");
    }
  }

  async function handleBillStatusUpdate(
    bill: PurchaseBill,
    status: "REVIEW" | "VERIFIED" | "VOIDED"
  ) {
    const token = getAuthToken();
    if (!token) return;

    const note = billActionState[bill.id]?.trim() || undefined;
    setMessage(`Updating bill ${bill.invoiceNumber}...`);

    try {
      await authorizedRequest(`/api/v1/purchase/bills/${bill.id}`, token, {
        method: "PUT",
        body: JSON.stringify({
          status,
          notes: note,
          varianceAccepted: status === "VERIFIED" && Boolean(note)
        })
      });
      setMessage(`Bill ${bill.invoiceNumber} marked ${status}.`);
      await loadPurchase();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Unable to update purchase bill.");
    }
  }

  async function handleCreateVendor(formData: FormData) {
    const token = getAuthToken();
    if (!token) return;
    setMessage("Creating vendor...");
    try {
      await authorizedRequest("/api/v1/purchase/vendors", token, {
        method: "POST",
        body: JSON.stringify({
          name: String(formData.get("name") ?? "").trim(),
          email: String(formData.get("email") ?? "").trim() || undefined,
          phone: String(formData.get("phone") ?? "").trim() || undefined,
          gstin: String(formData.get("gstin") ?? "").trim() || undefined,
          city: String(formData.get("city") ?? "").trim() || undefined
        })
      });
      setMessage("Vendor created.");
      await loadPurchase();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Unable to create vendor.");
    }
  }

  async function handleCreateOrder(formData: FormData) {
    const token = getAuthToken();
    if (!token) return;
    setMessage("Creating purchase order...");
    try {
      await authorizedRequest("/api/v1/purchase/orders", token, {
        method: "POST",
        body: JSON.stringify({
          poNumber: String(formData.get("poNumber") ?? "").trim(),
          vendorId: String(formData.get("vendorId") ?? "").trim(),
          expectedDate: String(formData.get("expectedDate") ?? "").trim() || undefined,
          approvalRequired: String(formData.get("approvalRequired") ?? "") === "true",
          notes: String(formData.get("notes") ?? "").trim() || undefined,
          items: [
            {
              description: String(formData.get("description") ?? "").trim(),
              quantity: Number(formData.get("quantity") ?? 1),
              unitPrice: Number(formData.get("unitPrice") ?? 0),
              taxRate: Number(formData.get("taxRate") ?? 18)
            }
          ]
        })
      });
      setMessage("Purchase order created.");
      await loadPurchase();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Unable to create purchase order.");
    }
  }

  async function handleStatusUpdate(status: string) {
    const token = getAuthToken();
    if (!token || !activeOrder) return;
    setMessage("Updating purchase order...");
    try {
      await authorizedRequest(`/api/v1/purchase/orders/${activeOrder.id}/status`, token, {
        method: "PUT",
        body: JSON.stringify({
          status,
          notes: status === "APPROVED" ? "Procurement approval recorded from workspace." : undefined
        })
      });
      setMessage(`Purchase order marked ${status}.`);
      await loadPurchase();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Unable to update purchase order.");
    }
  }

  async function handleReceiveLine(lineId: string, formData: FormData) {
    const token = getAuthToken();
    if (!token || !activeOrder) return;

    const inventoryItemId = String(formData.get("inventoryItemId") ?? "").trim();
    const shouldCreateNew = !inventoryItemId || inventoryItemId === "__new";

    setMessage("Receiving stock into inventory...");

    try {
      await authorizedRequest(`/api/v1/purchase/orders/${activeOrder.id}/receive`, token, {
        method: "POST",
        body: JSON.stringify({
          receipts: [
            {
              lineId,
              quantity: Number(formData.get("quantity") ?? 0),
              inventoryItemId: shouldCreateNew ? undefined : inventoryItemId,
              inventoryItem: shouldCreateNew
                ? {
                    sku: String(formData.get("sku") ?? "").trim(),
                    name: String(formData.get("name") ?? "").trim(),
                    barcode: String(formData.get("barcode") ?? "").trim() || undefined,
                    description: String(formData.get("itemDescription") ?? "").trim() || undefined,
                    category: String(formData.get("category") ?? "").trim() || "PURCHASED",
                    unit: String(formData.get("unit") ?? "").trim() || "PCS",
                    warehouse: String(formData.get("warehouse") ?? "").trim() || "Main Warehouse",
                    location: String(formData.get("location") ?? "").trim() || "A-01",
                    reorderLevel: Number(formData.get("reorderLevel") ?? 0),
                    unitCost: Number(formData.get("unitCost") ?? 0),
                    salePrice: Number(formData.get("salePrice") ?? 0)
                  }
                : undefined,
              notes: String(formData.get("notes") ?? "").trim() || undefined
            }
          ]
        })
      });

      setMessage("Purchase receipt posted to inventory.");
      await loadPurchase();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Unable to receive stock.");
    }
  }

  async function handleCreateRfq(formData: FormData) {
    const token = getAuthToken();
    if (!token) return;
    setMessage("Creating RFQ...");
    try {
      await authorizedRequest("/api/v1/purchase/rfqs", token, {
        method: "POST",
        body: JSON.stringify({
          rfqNumber: String(formData.get("rfqNumber") ?? "").trim(),
          vendorId: String(formData.get("vendorId") ?? "").trim(),
          title: String(formData.get("title") ?? "").trim(),
          quotedAmount: Number(formData.get("quotedAmount") ?? 0) || undefined,
          expectedDate: String(formData.get("expectedDate") ?? "").trim() || undefined,
          notes: String(formData.get("notes") ?? "").trim() || undefined
        })
      });
      setMessage("RFQ created.");
      await loadPurchase();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Unable to create RFQ.");
    }
  }

  async function handleRfqStatus(rfqId: string, status: string) {
    const token = getAuthToken();
    if (!token) return;
    setMessage("Updating RFQ...");
    try {
      await authorizedRequest(`/api/v1/purchase/rfqs/${rfqId}/status`, token, {
        method: "PUT",
        body: JSON.stringify({ status })
      });
      setMessage(`RFQ marked ${status}.`);
      await loadPurchase();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Unable to update RFQ.");
    }
  }

  async function handleRecordBillPayment() {
    const token = getAuthToken();
    if (!token || !selectedBill) return;
    setMessage(`Recording payment for ${selectedBill.invoiceNumber}...`);
    try {
      await authorizedRequest(`/api/v1/purchase/bills/${selectedBill.id}/payment`, token, {
        method: "POST",
        body: JSON.stringify({
          method: paymentMethod,
          reference: paymentReference.trim() || undefined,
          notes: paymentNotes.trim() || undefined,
          paidOutAt: paymentPaidOutAt ? new Date(paymentPaidOutAt).toISOString() : undefined
        })
      });
      setMessage(`Payment recorded for ${selectedBill.invoiceNumber}.`);
      await loadPurchase();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Unable to record vendor payment.");
    }
  }

  return (
    <SiteFrame>
      <section className="page-hero compact-hero">
        <div className="page-copy">
          <div className="eyebrow">{t("purchase.eyebrow")}</div>
          <h1>{t("purchase.hero_title")}</h1>
          <p>{t("purchase.hero_body")}</p>
          <div className="hero-actions">
            <Link className="button button-primary" href="/workspace/inventory">{t("purchase.open_inventory")}</Link>
            <Link className="button button-secondary" href="/workspace">{t("invoicing.back_to_workspace")}</Link>
          </div>
        </div>
        <div className="page-visual page-image-card">
          <Image
            src="/assets/generated/Futuristic_procurement_and_vendor_management_dashboard_112d11a31c.jpeg"
            alt="StepUp Purchase"
            width={960}
            height={720}
          />
        </div>
      </section>

      <section className="section workspace-grid">
        <article className="panel auth-card">
          <div className="eyebrow">{t("purchase.summary")}</div>
          <h2>{t("purchase.snapshot")}</h2>
          <div className="workspace-metrics">
            <div><strong>{t("purchase.vendors")}</strong><p>{summary?.totalVendors ?? 0}</p></div>
            <div><strong>{t("purchase.orders")}</strong><p>{summary?.totalOrders ?? 0}</p></div>
            <div><strong>{t("purchase.open")}</strong><p>{summary?.openOrders ?? 0}</p></div>
            <div><strong>RFQs</strong><p>{summary?.totalRfqs ?? 0}</p></div>
            <div><strong>Quoted</strong><p>{summary?.quotedRfqs ?? 0}</p></div>
            <div><strong>{t("purchase.committed")}</strong><p>{summary?.committedSpend ?? 0}</p></div>
            <div><strong>3-way matched</strong><p>{summary?.matchedOrders ?? 0}</p></div>
            <div><strong>Exceptions</strong><p>{summary?.exceptionOrders ?? 0}</p></div>
          </div>
          <div className="workspace-list">
            <div className="workspace-list-item">
              <div>
                <strong>Ops queue</strong>
                <p>Purchase orders with readiness blockers, three-way exceptions, or receiving gaps.</p>
              </div>
              <span>{opsQueue?.critical ?? 0} / {opsQueue?.high ?? 0}</span>
            </div>
          </div>
        </article>

        <article className="panel auth-card">
          <div className="eyebrow">{t("purchase.vendor_master")}</div>
          <h2>{t("purchase.create_vendor")}</h2>
          <form className="auth-form workspace-form" action={(fd) => void handleCreateVendor(fd)}>
            <label className="field"><span>{t("books.name")}</span><input name="name" placeholder="Shiv Metals Pvt Ltd" required /></label>
            <label className="field"><span>{t("purchase.email")}</span><input name="email" placeholder="ops@shivmetals.in" /></label>
            <label className="field"><span>{t("purchase.phone")}</span><input name="phone" placeholder="+91 9876543210" /></label>
            <label className="field"><span>{t("purchase.gstin")}</span><input name="gstin" placeholder="08ABCDE1234F1Z5" /></label>
            <label className="field"><span>{t("purchase.city")}</span><input name="city" placeholder="Jaipur" /></label>
            {message ? <p className="muted">{message}</p> : null}
            <button className="button button-secondary" type="submit">{t("purchase.create_vendor_action")}</button>
          </form>
        </article>

        <article className="panel auth-card">
          <div className="eyebrow">{t("purchase.purchase_order")}</div>
          <h2>{t("purchase.raise_po")}</h2>
          <form className="auth-form workspace-form" action={(fd) => void handleCreateOrder(fd)}>
            <label className="field"><span>{t("purchase.po_number")}</span><input name="poNumber" placeholder="PO-2026-001" required /></label>
            <label className="field">
              <span>{t("purchase.vendor")}</span>
              <select name="vendorId" defaultValue="">
                {vendors.length ? vendors.map((vendor) => <option key={vendor.id} value={vendor.id}>{vendor.name}</option>) : <option value="">{t("purchase.create_vendor_first")}</option>}
              </select>
            </label>
            <label className="field"><span>{t("purchase.expected_date")}</span><input name="expectedDate" placeholder="2026-03-31T00:00:00.000Z" /></label>
            <label className="field"><span>{t("purchase.item_description")}</span><input name="description" placeholder="Steel fittings batch" required /></label>
            <label className="field"><span>{t("purchase.quantity")}</span><input name="quantity" type="number" defaultValue={1} /></label>
            <label className="field"><span>{t("purchase.unit_price")}</span><input name="unitPrice" type="number" defaultValue={0} /></label>
            <label className="field"><span>{t("purchase.tax_rate")}</span><input name="taxRate" type="number" defaultValue={18} /></label>
            <label className="field" style={{ display: "flex", gap: "0.5rem", alignItems: "center" }}>
              <input name="approvalRequired" type="checkbox" value="true" />
              <span>Require approval before ordering</span>
            </label>
            <label className="field"><span>{t("purchase.notes")}</span><textarea name="notes" rows={2} placeholder="Required for April production lot." /></label>
            <button className="button button-primary" type="submit">{t("purchase.create_order_action")}</button>
          </form>
        </article>

        <article className="panel auth-card">
          <div className="eyebrow">RFQ</div>
          <h2>Create request for quote</h2>
          <form className="auth-form workspace-form" action={(fd) => void handleCreateRfq(fd)}>
            <label className="field"><span>RFQ number</span><input name="rfqNumber" placeholder="RFQ-2026-001" required /></label>
            <label className="field">
              <span>{t("purchase.vendor")}</span>
              <select name="vendorId" defaultValue="">
                {vendors.length ? vendors.map((vendor) => <option key={vendor.id} value={vendor.id}>{vendor.name}</option>) : <option value="">Create vendor first</option>}
              </select>
            </label>
            <label className="field"><span>Title</span><input name="title" placeholder="Aluminium housing batch" required /></label>
            <label className="field"><span>Quoted amount</span><input name="quotedAmount" type="number" defaultValue={0} /></label>
            <label className="field"><span>Expected date</span><input name="expectedDate" placeholder="2026-04-10T00:00:00.000Z" /></label>
            <label className="field"><span>{t("purchase.notes")}</span><textarea name="notes" rows={2} placeholder="Need vendor quote before PO approval." /></label>
            <button className="button button-secondary" type="submit">Create RFQ</button>
          </form>
        </article>

        <article className="panel auth-card workspace-wide">
          <div className="eyebrow">{t("purchase.orders")}</div>
          <h2>{activeOrder?.poNumber ?? t("purchase.choose_order")}</h2>
          {activeOrder ? (
              <div className="workspace-metrics">
                <div><strong>{t("purchase.status")}</strong><p>{activeOrder.status}</p></div>
                <div><strong>{t("purchase.ordered")}</strong><p>{activeOrder.orderedQuantity}</p></div>
                <div><strong>{t("purchase.received")}</strong><p>{activeOrder.receivedQuantity}</p></div>
                <div><strong>{t("purchase.remaining")}</strong><p>{activeOrder.remainingQuantity}</p></div>
                <div><strong>Approval</strong><p>{activeOrder.approvalStatus ?? "NOT_REQUIRED"}</p></div>
                <div><strong>Linked lines</strong><p>{matchingSummary.linkedLines}</p></div>
                <div><strong>Matched lines</strong><p>{matchingSummary.matchedLines}</p></div>
                <div><strong>3-way status</strong><p>{activeOrder.threeWayMatch?.status ?? "PENDING"}</p></div>
                <div><strong>Bill total</strong><p>{activeOrder.threeWayMatch?.billTotal ?? 0}</p></div>
              </div>
          ) : null}
          <div className="workspace-list">
            {orders.length ? orders.map((order) => (
              <button
                key={order.id}
                type="button"
                className={`workspace-list-item workspace-list-button${activeOrder?.id === order.id ? " is-active" : ""}`}
                onClick={() => setActiveOrderId(order.id)}
              >
                <div>
                  <strong>{order.poNumber} - {order.vendor.name}</strong>
                  <p>{order.totalAmount} | Due {order.expectedDate ? new Date(order.expectedDate).toLocaleDateString() : "--"}</p>
                  <p>{t("purchase.received")} {order.receivedQuantity} / {order.orderedQuantity}</p>
                </div>
                <span>{order.status}</span>
              </button>
            )) : <p className="muted">{loading ? t("purchase.loading_orders") : t("purchase.no_orders")}</p>}
          </div>
          {ordersMeta ? (
            <div className="hero-actions">
              <button
                className="button button-secondary"
                type="button"
                disabled={ordersMeta.page <= 1}
                onClick={() => setOrderPage((current) => Math.max(1, current - 1))}
              >
                Previous orders
              </button>
              <span className="muted">
                Page {ordersMeta.page} of {Math.max(1, Math.ceil(ordersMeta.total / ordersMeta.pageSize))}
              </span>
              <button
                className="button button-secondary"
                type="button"
                disabled={!ordersMeta.hasNextPage}
                onClick={() => setOrderPage((current) => current + 1)}
              >
                Next orders
              </button>
            </div>
          ) : null}
          {activeOrder ? (
            <>
              <div className="hero-actions">
                <button className="button button-primary" type="button" onClick={() => void handleStatusUpdate("APPROVED")}>{t("purchase.approve")}</button>
                <button className="button button-secondary" type="button" onClick={() => void handleStatusUpdate("ORDERED")}>{t("purchase.mark_ordered")}</button>
                <button className="button button-secondary" type="button" onClick={() => void handleStatusUpdate("CLOSED")}>{t("purchase.close_order")}</button>
              </div>
              <div className="workspace-list">
                <div className="workspace-list-item">
                  <div>
                    <strong>PO readiness</strong>
                    <p>{readiness?.blockers.length ? readiness.blockers.join(" ") : "No hard blockers."}</p>
                    <p>{readiness?.warnings.length ? readiness.warnings.join(" ") : "No warnings."}</p>
                    <p>
                      {readiness?.recommendedActions.length
                        ? readiness.recommendedActions.join(" ")
                        : "No additional action suggested."}
                    </p>
                  </div>
                  <span>{readiness?.canOrder ? "Order OK" : "Hold"} / {readiness?.canClose ? "Close OK" : "Hold"}</span>
                </div>
                <div className="workspace-list-item">
                  <div>
                    <strong>Approval posture</strong>
                    <p>
                      {activeOrder.approvalRequired
                        ? activeOrder.approvalStatus === "APPROVED"
                          ? `Approved${activeOrder.approvedAt ? ` on ${new Date(activeOrder.approvedAt).toLocaleString()}` : ""}.`
                          : "This PO requires procurement approval before ordering."
                        : "This PO does not require additional approval."}
                    </p>
                    <p>{activeOrder.approvalNotes ?? "No approval notes recorded."}</p>
                  </div>
                  <span>{activeOrder.approvalStatus ?? "NOT_REQUIRED"}</span>
                </div>
              </div>
              <div className="workspace-list">
                {activeOrder.lines.map((line) => (
                  <div className="workspace-list-item" key={line.id}>
                    <div className="workspace-stack">
                      <div>
                        <strong>{line.description}</strong>
                        <p>{line.quantity} x {line.unitPrice} | Tax {line.taxRate}%</p>
                        <p>
                          {t("purchase.received")} {line.receivedQuantity} / {line.quantity}
                          {line.inventoryItem ? ` | Linked to ${line.inventoryItem.sku}` : ` | ${t("purchase.not_linked_inventory")}`}
                        </p>
                        <p>
                          3-way match: {line.inventoryItemId || line.inventoryItem ? "Linked" : "Pending"} | {line.receivedQuantity >= line.quantity ? "Received" : "Partial"}
                        </p>
                      </div>
                      {line.remainingQuantity > 0 ? (
                        <form
                          className="auth-form workspace-form"
                          action={(fd) => void handleReceiveLine(line.id, fd)}
                        >
                          <label className="field">
                            <span>{t("purchase.receipt_quantity")}</span>
                            <input
                              name="quantity"
                              type="number"
                              min={0.01}
                              step="0.01"
                              defaultValue={line.remainingQuantity}
                            />
                          </label>
                          <label className="field">
                            <span>{t("purchase.inventory_item")}</span>
                            <select
                              name="inventoryItemId"
                              defaultValue={line.inventoryItemId ?? "__new"}
                            >
                              <option value="__new">{t("purchase.create_new_inventory_item")}</option>
                              {inventoryItems.map((item) => (
                                <option key={item.id} value={item.id}>
                                  {item.sku} - {item.name}
                                </option>
                              ))}
                            </select>
                          </label>
                          <label className="field"><span>{t("purchase.new_sku")}</span><input name="sku" placeholder="RM-1001" defaultValue={line.inventoryItem?.sku ?? ""} /></label>
                          <label className="field"><span>{t("purchase.new_item_name")}</span><input name="name" placeholder={line.description} defaultValue={line.inventoryItem?.name ?? line.description} /></label>
                          <label className="field"><span>{t("purchase.barcode")}</span><input name="barcode" placeholder="8901234567890" /></label>
                          <label className="field"><span>{t("purchase.category")}</span><input name="category" placeholder="Raw Material" /></label>
                          <label className="field"><span>{t("purchase.unit")}</span><input name="unit" placeholder="PCS" /></label>
                          <label className="field"><span>{t("purchase.warehouse")}</span><input name="warehouse" placeholder="Main Warehouse" /></label>
                          <label className="field"><span>{t("purchase.location")}</span><input name="location" placeholder="GRN-01" /></label>
                          <label className="field"><span>{t("purchase.reorder_level")}</span><input name="reorderLevel" type="number" defaultValue={0} /></label>
                          <label className="field"><span>{t("purchase.unit_cost")}</span><input name="unitCost" type="number" defaultValue={line.unitPrice} /></label>
                          <label className="field"><span>{t("purchase.sale_price")}</span><input name="salePrice" type="number" defaultValue={0} /></label>
                          <label className="field"><span>{t("purchase.notes")}</span><textarea name="notes" rows={2} placeholder={`Receive against ${activeOrder.poNumber}`} /></label>
                          <button className="button button-primary" type="submit">{t("purchase.receive_into_inventory")}</button>
                        </form>
                      ) : (
                        <p className="muted">{t("purchase.line_fully_received")}</p>
                      )}
                    </div>
                    <span>{line.lineTotal}</span>
                  </div>
                ))}
              </div>
              <div className="workspace-list">
                <div className="workspace-list-item">
                  <div>
                    <strong>Purchase ops queue</strong>
                    <p>Orders that need vendor, receiving, or three-way-match attention.</p>
                  </div>
                  <span>{opsQueue?.total ?? 0}</span>
                </div>
                {opsQueue?.items.length ? opsQueue.items.map((item) => (
                  <div className="workspace-list-item" key={`ops-${item.id}`}>
                    <div>
                      <strong>{item.poNumber} - {item.vendorName}</strong>
                      <p>{item.status} | Amount {item.totalAmount}</p>
                      <p>{item.reasons.join(" ")}</p>
                    </div>
                    <div className="hero-actions">
                      <span>{item.priority}</span>
                      <button
                        className="button button-secondary"
                        type="button"
                        onClick={() => setActiveOrderId(item.id)}
                      >
                        Focus
                      </button>
                    </div>
                  </div>
                )) : <p className="muted">No purchase ops issues right now.</p>}
              </div>
              <div className="workspace-list">
                <div className="workspace-list-item">
                  <div>
                    <strong>3-way match health</strong>
                    <p>
                      {activeOrder.threeWayMatch?.issues.length
                        ? activeOrder.threeWayMatch.issues.join(" ")
                        : "PO, GRN, and vendor bill are aligned."}
                    </p>
                  </div>
                  <span>{activeOrder.threeWayMatch?.status ?? "PENDING"}</span>
                </div>
                <div className="workspace-list-item">
                  <div>
                    <strong>Receipt history</strong>
                    <p>Every posted GRN stays visible against the order for warehouse and finance traceability.</p>
                  </div>
                  <span>{receipts.length} receipts</span>
                </div>
                {receipts.length ? receipts.map((receipt) => (
                  <div className="workspace-list-item" key={receipt.id}>
                    <div className="workspace-stack">
                      <div>
                        <strong>{receipt.receiptNumber}</strong>
                        <p>
                          Received {receipt.receivedQuantity} on {new Date(receipt.createdAt).toLocaleString()}
                        </p>
                        <p>{receipt.notes ?? "Goods received note posted from Purchase."}</p>
                      </div>
                      {Array.isArray(receipt.lineSummaryJson) && receipt.lineSummaryJson.length ? (
                        <div className="workspace-stack">
                          {receipt.lineSummaryJson.map((line) => (
                            <p key={line.lineId} className="muted">
                              {line.description}: {line.receivedQuantity} into {line.inventorySku}
                            </p>
                          ))}
                        </div>
                      ) : null}
                    </div>
                    <span>{receipt.receivedQuantity}</span>
                  </div>
                )) : <p className="muted">No receipts posted for this order yet.</p>}
              </div>
              <div className="workspace-feature">
                <div className="workspace-feature-copy">
                  <div className="eyebrow">Vendor bill</div>
                  <h2>Capture bill for 3-way match</h2>
                  <p>
                    Add the vendor invoice against this PO so finance can compare bill total,
                    goods receipt completion, and inventory linkage in one view.
                  </p>
                  <form className="auth-form workspace-form" action={(fd) => void handleCreateBill(fd)}>
                    <label className="field"><span>Invoice number</span><input name="invoiceNumber" placeholder="INV-2026-001" required /></label>
                    <label className="field"><span>Invoice date</span><input name="invoiceDate" placeholder="2026-03-31T00:00:00.000Z" /></label>
                    <label className="field"><span>Subtotal</span><input name="subtotal" type="number" defaultValue={activeOrder.subtotal ?? 0} /></label>
                    <label className="field"><span>Tax amount</span><input name="taxAmount" type="number" defaultValue={activeOrder.taxAmount ?? 0} /></label>
                    <label className="field"><span>Total amount</span><input name="totalAmount" type="number" defaultValue={activeOrder.totalAmount} /></label>
                    <label className="field"><span>Payment due date</span><input name="paymentDueDate" placeholder="2026-04-15T00:00:00.000Z" /></label>
                    <label className="field"><span>Notes</span><textarea name="notes" rows={2} placeholder={`Vendor bill for ${activeOrder.poNumber}`} /></label>
                    <button className="button button-secondary" type="submit">Capture vendor bill</button>
                  </form>
                </div>
                <div className="workspace-feature-copy">
                  <div className="eyebrow">Bill history</div>
                  <h2>Matched bills</h2>
                  <div className="workspace-list">
                    {bills.length ? bills.map((bill) => (
                      <div className="workspace-list-item" key={bill.id}>
                        <div>
                          <strong>{bill.invoiceNumber}</strong>
                          <p>
                            {bill.invoiceDate ? new Date(bill.invoiceDate).toLocaleDateString() : "No invoice date"} | Total {bill.totalAmount}
                          </p>
                          <p>{bill.notes ?? "Vendor bill captured for 3-way matching."}</p>
                          {Array.isArray(bill.matchingIssues) && bill.matchingIssues.length ? (
                            <p>{bill.matchingIssues.join(" ")}</p>
                          ) : null}
                          {bill.resolutionNote ? <p>Resolution: {bill.resolutionNote}</p> : null}
                          {bill.booksReference ? <p>Books ref: {bill.booksReference}</p> : null}
                          {bill.postedAt ? <p>Posted to Books {new Date(bill.postedAt).toLocaleString()}</p> : null}
                          {bill.voidedAt ? <p>Voided {new Date(bill.voidedAt).toLocaleString()}</p> : null}
                          {bill.settledAt ? <p>Settled via bank {new Date(bill.settledAt).toLocaleString()}</p> : null}
                          {bill.paymentDueDate ? <p>Payment due {new Date(bill.paymentDueDate).toLocaleDateString()}</p> : null}
                          {bill.paymentStatus ? <p>Payment status {bill.paymentStatus}</p> : null}
                          {bill.paymentReference ? <p>Payment ref {bill.paymentReference}</p> : null}
                          {bill.paidOutAt ? <p>Paid out {new Date(bill.paidOutAt).toLocaleString()}</p> : null}
                          {bill.varianceAccepted ? <p>Variance accepted by finance reviewer.</p> : null}
                          {bill.reviewedAt ? (
                            <p>Reviewed {new Date(bill.reviewedAt).toLocaleString()}</p>
                          ) : null}
                        </div>
                        <div className="workspace-stack">
                          <span>{bill.matchingStatus}</span>
                          <button
                            className="button button-secondary"
                            type="button"
                            onClick={() => setSelectedBillId(bill.id)}
                          >
                            {selectedBillId === bill.id ? "Inspecting" : "Inspect settlement"}
                          </button>
                          <input
                            value={billActionState[bill.id] ?? ""}
                            onChange={(event) =>
                              setBillActionState((current) => ({
                                ...current,
                                [bill.id]: event.target.value
                              }))
                            }
                            placeholder="Resolution note or variance rationale"
                          />
                          <div className="hero-actions">
                            <button
                              className="button button-secondary"
                              type="button"
                              onClick={() => void handleBillStatusUpdate(bill, "REVIEW")}
                            >
                              Flag review
                            </button>
                            <button
                              className="button button-secondary"
                              type="button"
                              onClick={() => void handleBillStatusUpdate(bill, "VERIFIED")}
                            >
                              Mark matched
                            </button>
                            <button
                              className="button button-secondary"
                              type="button"
                              onClick={() => void handleBillStatusUpdate(bill, "VOIDED")}
                            >
                              Void bill
                            </button>
                          </div>
                        </div>
                      </div>
                    )) : <p className="muted">No vendor bills captured for this order yet.</p>}
                  </div>
                  {billSettlementSummary ? (
                    <div className="workspace-list">
                      <div className="workspace-list-item">
                        <div>
                          <strong>Bill settlement summary</strong>
                          <p>
                            {billSettlementSummary.matchedStatementLine
                              ? `Matched to ${billSettlementSummary.matchedStatementLine.bankAccountName} statement line in ${billSettlementSummary.matchedStatementLine.importPeriodLabel}.`
                              : "No matched bank statement line yet for this bill."}
                          </p>
                          <p>Debits {billSettlementSummary.totalDebit} | Credits {billSettlementSummary.totalCredit}</p>
                          <p>
                            Payment {billSettlementSummary.paymentStatus}
                            {billSettlementSummary.paymentDueDate ? ` | Due ${new Date(billSettlementSummary.paymentDueDate).toLocaleDateString()}` : ""}
                            {billSettlementSummary.paymentReference ? ` | Ref ${billSettlementSummary.paymentReference}` : ""}
                          </p>
                        </div>
                        <div className="hero-actions">
                          <Link className="button button-secondary" href="/workspace/bank-recon">Open Bank Recon</Link>
                          <Link className="button button-secondary" href="/workspace/books">Open Books</Link>
                        </div>
                      </div>
                      <div className="workspace-list-item" style={{ alignItems: "stretch", flexDirection: "column" }}>
                        <div>
                          <strong>Vendor payment control</strong>
                          <p>Record the outgoing AP payment after the bill is verified and matched so Purchase closes the payable loop instead of stopping at verification.</p>
                        </div>
                        <div className="workspace-grid" style={{ gridTemplateColumns: "1fr 1fr 1.2fr", gap: "0.75rem", marginTop: "0.75rem" }}>
                          <label className="field">
                            <span>Method</span>
                            <select value={paymentMethod} onChange={(event) => setPaymentMethod(event.target.value)}>
                              <option value="BANK_TRANSFER">Bank transfer</option>
                              <option value="NEFT">NEFT</option>
                              <option value="UPI">UPI</option>
                              <option value="CHEQUE">Cheque</option>
                              <option value="CASH">Cash</option>
                              <option value="OTHER">Other</option>
                            </select>
                          </label>
                          <label className="field">
                            <span>Reference</span>
                            <input value={paymentReference} onChange={(event) => setPaymentReference(event.target.value)} placeholder="UTR / cheque / bank batch" />
                          </label>
                          <label className="field">
                            <span>Paid out at</span>
                            <input type="datetime-local" value={paymentPaidOutAt} onChange={(event) => setPaymentPaidOutAt(event.target.value)} />
                          </label>
                        </div>
                        <label className="field" style={{ marginTop: "0.75rem" }}>
                          <span>Notes</span>
                          <input value={paymentNotes} onChange={(event) => setPaymentNotes(event.target.value)} placeholder="Vendor payment cleared from AP batch." />
                        </label>
                        <div className="hero-actions" style={{ marginTop: "0.75rem" }}>
                          <button
                            className="button button-secondary"
                            type="button"
                            onClick={() => void handleRecordBillPayment()}
                            disabled={!selectedBill || selectedBill.status !== "VERIFIED" || selectedBill.paymentStatus === "PAID"}
                          >
                            Record vendor payment
                          </button>
                        </div>
                      </div>
                      {billSettlementSummary.matchedStatementLine ? (
                        <div className="workspace-list-item">
                          <div>
                            <strong>Matched statement line</strong>
                            <p>
                              {new Date(billSettlementSummary.matchedStatementLine.txnDate).toLocaleDateString()} | {billSettlementSummary.matchedStatementLine.bankAccountName}
                            </p>
                            <p>{billSettlementSummary.matchedStatementLine.narration}</p>
                            <p>
                              {billSettlementSummary.matchedStatementLine.direction} {billSettlementSummary.matchedStatementLine.amount}
                              {billSettlementSummary.matchedStatementLine.reference
                                ? ` | Ref ${billSettlementSummary.matchedStatementLine.reference}`
                                : ""}
                            </p>
                          </div>
                          <span>{billSettlementSummary.matchedStatementLine.status}</span>
                        </div>
                      ) : null}
                      {billSettlementSummary.journals.map((journal, index) => (
                        <div className="workspace-list-item" key={`${journal.reference}-${journal.entryDate}-${index}`}>
                          <div>
                            <strong>{journal.reference}</strong>
                            <p>{journal.description}</p>
                            <p>{new Date(journal.entryDate).toLocaleString()}</p>
                            <p>
                              {journal.lines
                                .map((line) => `${line.code} ${line.debit > 0 ? `Dr ${line.debit}` : `Cr ${line.credit}`}`)
                                .join(" | ")}
                            </p>
                          </div>
                          <span>Dr {journal.debit} / Cr {journal.credit}</span>
                        </div>
                      ))}
                    </div>
                  ) : null}
                </div>
              </div>
            </>
          ) : null}
        </article>

        <article className="panel auth-card workspace-wide">
          <div className="eyebrow">Vendor scorecards</div>
          <h2>Supplier performance</h2>
          <div className="workspace-list">
            {scorecards.length ? scorecards.map((scorecard) => (
              <div className="workspace-list-item" key={scorecard.id}>
                <div>
                  <strong>{scorecard.name}</strong>
                  <p>{scorecard.orderCount} orders | {scorecard.rfqCount} RFQs | Spend {scorecard.totalSpend}</p>
                </div>
                <div className="hero-actions">
                  <span>On-time {scorecard.onTimeRate}%</span>
                  <span>Fill {scorecard.fillRate}%</span>
                </div>
              </div>
            )) : <p className="muted">No vendor scorecards yet.</p>}
          </div>
          <div className="workspace-list">
            {rfqs.length ? rfqs.map((rfq) => (
              <div className="workspace-list-item" key={rfq.id}>
                <div>
                  <strong>{rfq.rfqNumber} - {rfq.title}</strong>
                  <p>{rfq.vendor.name} | Quote {rfq.quotedAmount ?? "--"} | Due {rfq.expectedDate ? new Date(rfq.expectedDate).toLocaleDateString() : "--"}</p>
                </div>
                <div className="hero-actions">
                  <span>{rfq.status}</span>
                  <button className="button button-secondary" type="button" onClick={() => void handleRfqStatus(rfq.id, "SENT")}>Send</button>
                  <button className="button button-secondary" type="button" onClick={() => void handleRfqStatus(rfq.id, "QUOTED")}>Quoted</button>
                  <button className="button button-secondary" type="button" onClick={() => void handleRfqStatus(rfq.id, "SELECTED")}>Select</button>
                </div>
              </div>
            )) : <p className="muted">No RFQs yet.</p>}
          </div>
        </article>
      </section>
    </SiteFrame>
  );
}
