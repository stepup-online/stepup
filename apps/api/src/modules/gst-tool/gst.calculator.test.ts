import { describe, expect, it } from "vitest";
import {
  calculateGST,
  calculateInvoiceTotal,
  calculateLineItem,
  roundOff
} from "./gst.calculator";

describe("gst.calculator", () => {
  it("splits intra-state GST into CGST and SGST", () => {
    const result = calculateGST(1000, 18, false);

    expect(result.cgstRate).toBe(9);
    expect(result.sgstRate).toBe(9);
    expect(result.igstRate).toBe(0);
    expect(result.totalTax).toBe(180);
  });

  it("uses IGST for interstate GST", () => {
    const result = calculateGST(1000, 18, true);

    expect(result.cgstAmount).toBe(0);
    expect(result.sgstAmount).toBe(0);
    expect(result.igstAmount).toBe(180);
    expect(result.totalTax).toBe(180);
  });

  it("calculates line totals after discount", () => {
    const result = calculateLineItem(2, 500, 50, 12);

    expect(result.lineSubTotal).toBe(950);
    expect(result.totalTax).toBe(114);
    expect(result.lineTotal).toBe(1064);
  });

  it("rounds invoice total to the nearest rupee", () => {
    const total = calculateInvoiceTotal([
      {
        ...calculateLineItem(1, 999.5, 0, 5),
        description: "Line 1"
      }
    ]);

    expect(roundOff(123.456)).toBe(123.46);
    expect(total.grossTotal).toBeGreaterThan(0);
    expect(total.grandTotal).toBe(Math.round(total.grossTotal));
  });
});
