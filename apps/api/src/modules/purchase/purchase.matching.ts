type PurchaseOrderLike = {
  lines?: Array<{
    quantity?: number | null;
    receivedQuantity?: number | null;
    inventoryItemId?: string | null;
    inventoryItem?: unknown;
  }>;
  bills?: Array<{
    status?: string | null;
    totalAmount?: number | null;
  }>;
  totalAmount?: number | null;
};

export function getThreeWayMatch(order: PurchaseOrderLike) {
  const orderedQuantity = (order.lines ?? []).reduce(
    (sum: number, line: any) => sum + (line.quantity ?? 0),
    0
  );
  const receivedQuantity = (order.lines ?? []).reduce(
    (sum: number, line: any) => sum + (line.receivedQuantity ?? 0),
    0
  );
  const receiptComplete = orderedQuantity > 0 && receivedQuantity >= orderedQuantity;
  const linkedLines = (order.lines ?? []).filter(
    (line: any) => Boolean(line.inventoryItemId || line.inventoryItem)
  ).length;
  const allLinesLinked = linkedLines === (order.lines ?? []).length && (order.lines ?? []).length > 0;
  const billTotal = (order.bills ?? [])
    .filter((bill: any) => !["CANCELLED", "VOIDED"].includes(bill.status ?? ""))
    .reduce((sum: number, bill: any) => sum + (bill.totalAmount ?? 0), 0);
  const amountDelta = Math.abs((order.totalAmount ?? 0) - billTotal);
  const hasBill = (order.bills ?? []).some(
    (bill: any) => !["CANCELLED", "VOIDED"].includes(bill.status ?? "")
  );
  const issues: string[] = [];

  if (!hasBill) {
    issues.push("Vendor bill missing.");
  }

  if (!receiptComplete) {
    issues.push("Goods receipt not complete.");
  }

  if (!allLinesLinked) {
    issues.push("Inventory mapping incomplete.");
  }

  if (hasBill && amountDelta > 1) {
    issues.push(`Bill total differs from PO by INR ${amountDelta.toFixed(2)}.`);
  }

  return {
    status: issues.length ? (hasBill ? "EXCEPTION" : "PENDING") : "MATCHED",
    issues,
    billTotal,
    amountDelta,
    receiptComplete,
    allLinesLinked
  };
}
