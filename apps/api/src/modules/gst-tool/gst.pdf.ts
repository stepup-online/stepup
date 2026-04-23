import { existsSync } from "node:fs";
import puppeteer from "puppeteer";
import type { GstLineItemResult } from "./gst.calculator";

export type GstInvoicePdfData = {
  invoiceNumber: string;
  invoiceDate: string;
  dueDate?: string | null;
  seller: {
    gstin: string;
    name: string;
    address: string;
    state: string;
  };
  buyer: {
    gstin?: string | null;
    name: string;
    address: string;
    state: string;
  };
  lineItems: Array<GstLineItemResult & { description: string; hsnCode?: string }>;
  subtotal: number;
  totalTax: number;
  roundOffValue: number;
  grandTotal: number;
  isInterstate: boolean;
};

const ones = [
  "",
  "One",
  "Two",
  "Three",
  "Four",
  "Five",
  "Six",
  "Seven",
  "Eight",
  "Nine",
  "Ten",
  "Eleven",
  "Twelve",
  "Thirteen",
  "Fourteen",
  "Fifteen",
  "Sixteen",
  "Seventeen",
  "Eighteen",
  "Nineteen"
];

const tens = ["", "", "Twenty", "Thirty", "Forty", "Fifty", "Sixty", "Seventy", "Eighty", "Ninety"];

function numberToWordsUnderThousand(value: number): string {
  if (value === 0) {
    return "";
  }

  if (value < 20) {
    return ones[value];
  }

  if (value < 100) {
    return `${tens[Math.floor(value / 10)]}${value % 10 ? ` ${ones[value % 10]}` : ""}`.trim();
  }

  return `${ones[Math.floor(value / 100)]} Hundred${value % 100 ? ` ${numberToWordsUnderThousand(value % 100)}` : ""}`.trim();
}

function amountToWords(amount: number) {
  const value = Math.round(amount);

  if (value === 0) {
    return "Rupees Zero Only";
  }

  const crore = Math.floor(value / 10000000);
  const lakh = Math.floor((value % 10000000) / 100000);
  const thousand = Math.floor((value % 100000) / 1000);
  const hundreds = value % 1000;

  const parts = [
    crore ? `${numberToWordsUnderThousand(crore)} Crore` : "",
    lakh ? `${numberToWordsUnderThousand(lakh)} Lakh` : "",
    thousand ? `${numberToWordsUnderThousand(thousand)} Thousand` : "",
    hundreds ? numberToWordsUnderThousand(hundreds) : ""
  ].filter(Boolean);

  return `Rupees ${parts.join(" ")} Only`;
}

function currency(value: number) {
  return value.toFixed(2);
}

function resolveBrowserExecutablePath() {
  const explicitPath = process.env.PUPPETEER_EXECUTABLE_PATH?.trim();
  if (explicitPath && existsSync(explicitPath)) {
    return explicitPath;
  }

  const candidates = [
    "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
    "C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe",
    "C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe",
    "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
    "/usr/bin/google-chrome",
    "/usr/bin/chromium-browser",
    "/usr/bin/chromium"
  ];

  return candidates.find((candidate) => existsSync(candidate));
}

export async function generateInvoicePDF(invoiceData: GstInvoicePdfData): Promise<Buffer> {
  const executablePath = resolveBrowserExecutablePath();
  const browser = await puppeteer.launch({
    headless: true,
    ...(executablePath ? { executablePath } : {})
  });

  try {
    const page = await browser.newPage();
    const interstateColumnLabel = invoiceData.isInterstate ? "IGST" : "SGST";
    const rowMarkup = invoiceData.lineItems
      .map((item, index) => {
        const interstateTax = invoiceData.isInterstate ? item.igstAmount : item.sgstAmount;
        return `
          <tr>
            <td>${index + 1}</td>
            <td>${item.description}</td>
            <td>${item.hsnCode ?? "-"}</td>
            <td>${item.qty}</td>
            <td>${currency(item.price)}</td>
            <td>${currency(item.discount ?? 0)}</td>
            <td>${item.gstRate}%</td>
            <td>${currency(item.cgstAmount)}</td>
            <td>${currency(interstateTax)}</td>
            <td>${currency(item.lineTotal)}</td>
          </tr>
        `;
      })
      .join("");

    await page.setContent(
      `<!doctype html>
      <html>
        <head>
          <style>
            body { font-family: Arial, sans-serif; color: #16110a; padding: 24px; font-size: 12px; }
            .header { display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 16px; }
            .label { font-size: 11px; letter-spacing: 0.08em; font-weight: 700; }
            .title { font-size: 24px; font-weight: 700; margin: 4px 0; }
            .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; margin-bottom: 16px; }
            .card { border: 1px solid #c5b59b; border-radius: 10px; padding: 12px; }
            .card h3 { margin: 0 0 8px; font-size: 13px; }
            table { width: 100%; border-collapse: collapse; margin-top: 12px; }
            th, td { border: 1px solid #c5b59b; padding: 6px; text-align: left; vertical-align: top; }
            th { background: #f3e7d1; font-size: 11px; }
            .summary { margin-top: 16px; display: grid; grid-template-columns: 1fr 280px; gap: 16px; }
            .totals td:first-child { font-weight: 700; width: 60%; }
            .signature { height: 72px; border: 1px dashed #8e7f69; border-radius: 10px; margin-top: 12px; padding: 8px; }
            .footer { margin-top: 18px; font-size: 10px; color: #544636; line-height: 1.5; }
          </style>
        </head>
        <body>
          <div class="header">
            <div>
              <div class="label">ORIGINAL FOR RECIPIENT</div>
              <div class="title">Tax Invoice</div>
              <div>Invoice No: <strong>${invoiceData.invoiceNumber}</strong></div>
              <div>Invoice Date: <strong>${invoiceData.invoiceDate}</strong></div>
              <div>Due Date: <strong>${invoiceData.dueDate ?? "-"}</strong></div>
            </div>
            <div style="text-align:right;">
              <div><strong>StepUp GST Tool</strong></div>
              <div>Digital invoice rendering</div>
            </div>
          </div>

          <div class="grid">
            <div class="card">
              <h3>Seller</h3>
              <div><strong>${invoiceData.seller.name}</strong></div>
              <div>GSTIN: ${invoiceData.seller.gstin}</div>
              <div>${invoiceData.seller.address}</div>
              <div>State: ${invoiceData.seller.state}</div>
            </div>
            <div class="card">
              <h3>Buyer</h3>
              <div><strong>${invoiceData.buyer.name}</strong></div>
              <div>GSTIN: ${invoiceData.buyer.gstin ?? "-"}</div>
              <div>${invoiceData.buyer.address}</div>
              <div>State: ${invoiceData.buyer.state}</div>
            </div>
          </div>

          <table>
            <thead>
              <tr>
                <th>Sr</th>
                <th>Description</th>
                <th>HSN</th>
                <th>Qty</th>
                <th>Rate</th>
                <th>Discount</th>
                <th>GST%</th>
                <th>CGST</th>
                <th>${interstateColumnLabel}</th>
                <th>Total</th>
              </tr>
            </thead>
            <tbody>${rowMarkup}</tbody>
          </table>

          <div class="summary">
            <div class="card">
              <h3>Amount in Words</h3>
              <div>${amountToWords(invoiceData.grandTotal)}</div>
              <div class="signature">
                <div><strong>Digital Signature</strong></div>
                <div style="margin-top: 32px;">Authorised Signatory</div>
              </div>
            </div>
            <table class="totals">
              <tbody>
                <tr><td>Subtotal</td><td>${currency(invoiceData.subtotal)}</td></tr>
                <tr><td>Total Tax</td><td>${currency(invoiceData.totalTax)}</td></tr>
                <tr><td>Round Off</td><td>${currency(invoiceData.roundOffValue)}</td></tr>
                <tr><td>Grand Total</td><td>${currency(invoiceData.grandTotal)}</td></tr>
              </tbody>
            </table>
          </div>

          <div class="footer">
            This invoice is generated electronically and is valid without physical signature when digitally authenticated.
            Supply and tax details are prepared in line with applicable GST invoicing norms. Please verify GSTIN, HSN/SAC,
            taxable value, and tax split before filing returns or claiming input tax credit.
          </div>
        </body>
      </html>`,
      { waitUntil: "networkidle0" }
    );

    return Buffer.from(await page.pdf({ format: "A4", printBackground: true, margin: { top: "16px", right: "16px", bottom: "16px", left: "16px" } }));
  } finally {
    await browser.close();
  }
}
