import { describe, expect, it } from "vitest";
import { getThreeWayMatch } from "./purchase.matching";

describe("purchase three-way matching", () => {
  it("returns matched when PO, GRN, and bill are aligned", () => {
    const result = getThreeWayMatch({
      totalAmount: 1180,
      lines: [
        { quantity: 5, receivedQuantity: 5, inventoryItemId: "item-1" },
        { quantity: 10, receivedQuantity: 10, inventoryItem: { id: "item-2" } }
      ],
      bills: [{ status: "POSTED", totalAmount: 1180 }]
    });

    expect(result.status).toBe("MATCHED");
    expect(result.issues).toHaveLength(0);
    expect(result.receiptComplete).toBe(true);
    expect(result.allLinesLinked).toBe(true);
    expect(result.amountDelta).toBe(0);
  });

  it("returns pending when bills are missing", () => {
    const result = getThreeWayMatch({
      totalAmount: 500,
      lines: [{ quantity: 5, receivedQuantity: 2 }]
    });

    expect(result.status).toBe("PENDING");
    expect(result.issues).toContain("Vendor bill missing.");
    expect(result.issues).toContain("Goods receipt not complete.");
    expect(result.issues).toContain("Inventory mapping incomplete.");
  });

  it("returns exception when bill total does not match the PO", () => {
    const result = getThreeWayMatch({
      totalAmount: 1000,
      lines: [{ quantity: 1, receivedQuantity: 1, inventoryItemId: "item-1" }],
      bills: [{ status: "POSTED", totalAmount: 750 }]
    });

    expect(result.status).toBe("EXCEPTION");
    expect(result.issues).toContain("Bill total differs from PO by INR 250.00.");
    expect(result.amountDelta).toBe(250);
  });

  it("ignores voided bills when calculating the live bill total", () => {
    const result = getThreeWayMatch({
      totalAmount: 1000,
      lines: [{ quantity: 1, receivedQuantity: 1, inventoryItemId: "item-1" }],
      bills: [
        { status: "VOIDED", totalAmount: 1000 },
        { status: "POSTED", totalAmount: 1000 }
      ]
    });

    expect(result.status).toBe("MATCHED");
    expect(result.issues).toHaveLength(0);
    expect(result.billTotal).toBe(1000);
  });

  it("keeps the order pending when the only bill is voided", () => {
    const result = getThreeWayMatch({
      totalAmount: 1000,
      lines: [{ quantity: 1, receivedQuantity: 1, inventoryItemId: "item-1" }],
      bills: [{ status: "VOIDED", totalAmount: 1000 }]
    });

    expect(result.status).toBe("PENDING");
    expect(result.issues).toContain("Vendor bill missing.");
    expect(result.billTotal).toBe(0);
  });
});
