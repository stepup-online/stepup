import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { generateInvoicePDF } from "./gst.pdf";
import { calculateGST, calculateInvoiceTotal, calculateLineItem } from "./gst.calculator";

async function generateSamples() {
  const targetDir = path.resolve(process.cwd(), "tmp", "gst-samples");
  await mkdir(targetDir, { recursive: true });

  for (let index = 1; index <= 10; index += 1) {
    const isInterstate = index % 2 === 0;
    const itemA = calculateLineItem(2 + index, 499, 25, 12);
    const itemBBase = calculateLineItem(1, 1899 + index * 10, 50, 18);
    const itemB = {
      ...itemBBase,
      ...calculateGST(itemBBase.lineSubTotal, itemBBase.gstRate, isInterstate),
      description: `Sample service package ${index}`,
      hsnCode: "9983"
    };
    const itemAResolved = {
      ...itemA,
      ...calculateGST(itemA.lineSubTotal, itemA.gstRate, isInterstate),
      description: `Sample product ${index}`,
      hsnCode: "6109"
    };
    const totals = calculateInvoiceTotal([itemAResolved, itemB]);
    const buffer = await generateInvoicePDF({
      invoiceNumber: `GST-${index.toString().padStart(4, "0")}`,
      invoiceDate: "2026-03-20",
      dueDate: "2026-03-27",
      seller: {
        gstin: "29ABCDE1234F1Z5",
        name: "StepUp Ventures Pvt Ltd",
        address: "12 Residency Road, Bengaluru",
        state: "Karnataka"
      },
      buyer: {
        gstin: isInterstate ? "27ABCDE1234F1Z5" : "29AAACH7409R1ZZ",
        name: `Customer ${index}`,
        address: `${index} Market Street, Mumbai`,
        state: isInterstate ? "Maharashtra" : "Karnataka"
      },
      lineItems: [itemAResolved, itemB],
      subtotal: totals.subtotal,
      totalTax: totals.totalTax,
      roundOffValue: totals.roundOffValue,
      grandTotal: totals.grandTotal,
      isInterstate
    });

    await writeFile(path.join(targetDir, `invoice-${index}.pdf`), buffer);
  }
}

generateSamples().catch((error) => {
  console.error("Failed to generate GST sample invoices", error);
  process.exitCode = 1;
});
