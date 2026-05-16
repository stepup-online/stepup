"use client";

import { jsPDF } from "jspdf";
import { useEffect, useMemo, useState } from "react";
import { findHsnEntry, hsnOptions } from "../lib/hsn-data";
import { AdBanner } from "./ad-banner";
import { SponsorBanner } from "./sponsor-banner";

type Party = {
  name: string;
  gstin: string;
  address: string;
  state: string;
};

type InvoiceMeta = {
  invoiceNumber: string;
  invoiceDate: string;
  dueDate: string;
};

type LineItem = {
  id: string;
  description: string;
  hsn: string;
  quantity: number;
  rate: number;
  discount: number;
  gstRate: number;
};

type SavedInvoice = {
  id: string;
  savedAt: string;
  seller: Party;
  buyer: Party;
  invoice: InvoiceMeta;
  items: LineItem[];
};

const storageKey = "stepup-gst-invoices";

const initialSeller: Party = {
  name: "StepUp Business Services Pvt. Ltd.",
  gstin: "29ABCDE1234F1Z5",
  address: "402 Orbit Tower, MG Road, Bengaluru",
  state: "Karnataka",
};

const initialBuyer: Party = {
  name: "",
  gstin: "",
  address: "",
  state: "",
};

const initialInvoice: InvoiceMeta = {
  invoiceNumber: "GST-2026-001",
  invoiceDate: new Date().toISOString().slice(0, 10),
  dueDate: "",
};

function createLineItem(): LineItem {
  return {
    id: crypto.randomUUID(),
    description: "",
    hsn: "",
    quantity: 1,
    rate: 0,
    discount: 0,
    gstRate: 18,
  };
}

function currency(value: number) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(value);
}

export function GstInvoiceStudio() {
  const [seller, setSeller] = useState<Party>(initialSeller);
  const [buyer, setBuyer] = useState<Party>(initialBuyer);
  const [invoice, setInvoice] = useState<InvoiceMeta>(initialInvoice);
  const [items, setItems] = useState<LineItem[]>([createLineItem()]);
  const [savedInvoices, setSavedInvoices] = useState<SavedInvoice[]>([]);
  const [message, setMessage] = useState("");

  useEffect(() => {
    try {
      const existing = localStorage.getItem(storageKey);
      if (existing) {
        setSavedInvoices(JSON.parse(existing) as SavedInvoice[]);
      }
    } catch {
      // Ignore draft restoration errors.
    }
  }, []);

  const sameState =
    seller.state.trim().length > 0 &&
    buyer.state.trim().length > 0 &&
    seller.state.trim().toLowerCase() === buyer.state.trim().toLowerCase();

  const computed = useMemo(() => {
    const lineTotals = items.map((item) => {
      const gross = item.quantity * item.rate;
      const discountValue = gross * (item.discount / 100);
      const taxable = Math.max(gross - discountValue, 0);
      const tax = taxable * (item.gstRate / 100);
      return {
        ...item,
        gross,
        discountValue,
        taxable,
        tax,
        total: taxable + tax,
      };
    });

    const taxableAmount = lineTotals.reduce(
      (sum, item) => sum + item.taxable,
      0,
    );
    const taxAmount = lineTotals.reduce((sum, item) => sum + item.tax, 0);

    return {
      lineTotals,
      taxableAmount,
      cgst: sameState ? taxAmount / 2 : 0,
      sgst: sameState ? taxAmount / 2 : 0,
      igst: sameState ? 0 : taxAmount,
      grandTotal: taxableAmount + taxAmount,
    };
  }, [items, sameState]);

  function updateItem(id: string, patch: Partial<LineItem>) {
    setItems((current) =>
      current.map((item) => {
        if (item.id !== id) return item;
        const next = { ...item, ...patch };
        if (patch.hsn) {
          const entry = findHsnEntry(patch.hsn);
          if (entry) {
            next.hsn = `${entry.code} — ${entry.title}`;
            next.gstRate = entry.gstRate;
          }
        }
        return next;
      }),
    );
  }

  function addItem() {
    setItems((current) => [...current, createLineItem()]);
  }

  function removeItem(id: string) {
    setItems((current) =>
      current.length > 1 ? current.filter((item) => item.id !== id) : current,
    );
  }

  function saveInvoice() {
    const entry: SavedInvoice = {
      id: crypto.randomUUID(),
      savedAt: new Date().toISOString(),
      seller,
      buyer,
      invoice,
      items,
    };

    const nextSaved = [entry, ...savedInvoices].slice(0, 10);
    setSavedInvoices(nextSaved);
    localStorage.setItem(storageKey, JSON.stringify(nextSaved));
    setMessage("Invoice saved locally in this browser.");
  }

  function downloadPdf() {
    const pdf = new jsPDF({ unit: "pt", format: "a4" });
    let y = 48;

    pdf.setFontSize(20);
    pdf.text("GST TAX INVOICE", 40, y);
    y += 24;

    pdf.setFontSize(11);
    pdf.text(`Invoice No: ${invoice.invoiceNumber || "-"}`, 40, y);
    pdf.text(`Date: ${invoice.invoiceDate || "-"}`, 320, y);
    y += 16;
    pdf.text(`Due Date: ${invoice.dueDate || "-"}`, 40, y);
    y += 26;

    pdf.setFontSize(12);
    pdf.text("Seller", 40, y);
    pdf.text("Buyer", 320, y);
    y += 18;

    pdf.setFontSize(10);
    [
      seller.name || "-",
      `GSTIN: ${seller.gstin || "-"}`,
      seller.address || "-",
      seller.state || "-",
    ].forEach((line, index) => pdf.text(line, 40, y + index * 14));
    [
      buyer.name || "-",
      `GSTIN: ${buyer.gstin || "-"}`,
      buyer.address || "-",
      buyer.state || "-",
    ].forEach((line, index) => pdf.text(line, 320, y + index * 14));
    y += 74;

    pdf.setFillColor(244, 232, 220);
    pdf.rect(40, y, 515, 22, "F");
    pdf.text("Description", 48, y + 15);
    pdf.text("HSN", 220, y + 15);
    pdf.text("Qty", 300, y + 15);
    pdf.text("Rate", 350, y + 15);
    pdf.text("GST", 420, y + 15);
    pdf.text("Total", 490, y + 15);
    y += 34;

    computed.lineTotals.forEach((item) => {
      pdf.text(item.description || "-", 48, y);
      pdf.text((item.hsn || "-").slice(0, 18), 220, y);
      pdf.text(String(item.quantity), 300, y);
      pdf.text(currency(item.rate), 350, y);
      pdf.text(`${item.gstRate}%`, 420, y);
      pdf.text(currency(item.total), 490, y);
      y += 18;
    });

    y += 18;
    pdf.text(`Taxable value: ${currency(computed.taxableAmount)}`, 340, y);
    y += 16;
    if (sameState) {
      pdf.text(`CGST: ${currency(computed.cgst)}`, 340, y);
      y += 16;
      pdf.text(`SGST: ${currency(computed.sgst)}`, 340, y);
    } else {
      pdf.text(`IGST: ${currency(computed.igst)}`, 340, y);
    }
    y += 22;
    pdf.setFontSize(14);
    pdf.text(`Grand Total: ${currency(computed.grandTotal)}`, 340, y);

    pdf.save(`${invoice.invoiceNumber || "gst-invoice"}.pdf`);
    setMessage("PDF downloaded.");
  }

  return (
    <div className="invoice-page">
      <AdBanner slot="1000000001" />
      <SponsorBanner />

      <section className="invoice-grid">
        <div className="panel invoice-form-panel">
          <div className="section-copy">
            <div className="eyebrow">GST Invoice Generator</div>
            <h1>Build a GST invoice and watch the PDF preview update live.</h1>
            <p>
              Create India-ready invoices, split CGST or IGST automatically, and
              export clean PDFs instantly.
            </p>
          </div>

          <div className="invoice-form-section">
            <h2>Seller details</h2>
            <div className="invoice-fields two-col">
              <label className="field">
                <span>Business name</span>
                <input
                  value={seller.name}
                  onChange={(event) =>
                    setSeller({ ...seller, name: event.target.value })
                  }
                />
              </label>
              <label className="field">
                <span>GSTIN</span>
                <input
                  value={seller.gstin}
                  onChange={(event) =>
                    setSeller({
                      ...seller,
                      gstin: event.target.value.toUpperCase(),
                    })
                  }
                />
              </label>
              <label className="field field-full">
                <span>Address</span>
                <textarea
                  rows={3}
                  value={seller.address}
                  onChange={(event) =>
                    setSeller({ ...seller, address: event.target.value })
                  }
                />
              </label>
              <label className="field">
                <span>State</span>
                <input
                  value={seller.state}
                  onChange={(event) =>
                    setSeller({ ...seller, state: event.target.value })
                  }
                />
              </label>
            </div>
          </div>

          <div className="invoice-form-section">
            <h2>Buyer details</h2>
            <div className="invoice-fields two-col">
              <label className="field">
                <span>Name</span>
                <input
                  value={buyer.name}
                  onChange={(event) =>
                    setBuyer({ ...buyer, name: event.target.value })
                  }
                />
              </label>
              <label className="field">
                <span>GSTIN (optional)</span>
                <input
                  value={buyer.gstin}
                  onChange={(event) =>
                    setBuyer({
                      ...buyer,
                      gstin: event.target.value.toUpperCase(),
                    })
                  }
                />
              </label>
              <label className="field field-full">
                <span>Address</span>
                <textarea
                  rows={3}
                  value={buyer.address}
                  onChange={(event) =>
                    setBuyer({ ...buyer, address: event.target.value })
                  }
                />
              </label>
              <label className="field">
                <span>State</span>
                <input
                  value={buyer.state}
                  onChange={(event) =>
                    setBuyer({ ...buyer, state: event.target.value })
                  }
                />
              </label>
            </div>
          </div>

          <div className="invoice-form-section">
            <h2>Invoice details</h2>
            <div className="invoice-fields three-col">
              <label className="field">
                <span>Invoice no</span>
                <input
                  value={invoice.invoiceNumber}
                  onChange={(event) =>
                    setInvoice({
                      ...invoice,
                      invoiceNumber: event.target.value,
                    })
                  }
                />
              </label>
              <label className="field">
                <span>Date</span>
                <input
                  type="date"
                  value={invoice.invoiceDate}
                  onChange={(event) =>
                    setInvoice({ ...invoice, invoiceDate: event.target.value })
                  }
                />
              </label>
              <label className="field">
                <span>Due date</span>
                <input
                  type="date"
                  value={invoice.dueDate}
                  onChange={(event) =>
                    setInvoice({ ...invoice, dueDate: event.target.value })
                  }
                />
              </label>
            </div>
          </div>

          <div className="invoice-form-section">
            <div className="invoice-section-head">
              <h2>Line items</h2>
              <button
                className="button button-secondary"
                type="button"
                onClick={addItem}
              >
                + Add item
              </button>
            </div>
            <div className="invoice-items">
              {items.map((item) => {
                const currentTotal =
                  computed.lineTotals.find((entry) => entry.id === item.id)
                    ?.total ?? 0;
                return (
                  <div className="invoice-item-row" key={item.id}>
                    <input
                      aria-label="Description"
                      placeholder="Description"
                      value={item.description}
                      onChange={(event) =>
                        updateItem(item.id, { description: event.target.value })
                      }
                    />
                    <input
                      aria-label="HSN search"
                      list="hsn-code-list"
                      placeholder="HSN search"
                      value={item.hsn}
                      onChange={(event) =>
                        updateItem(item.id, { hsn: event.target.value })
                      }
                    />
                    <input
                      aria-label="Quantity"
                      min={1}
                      type="number"
                      value={item.quantity}
                      onChange={(event) =>
                        updateItem(item.id, {
                          quantity: Number(event.target.value || 0),
                        })
                      }
                    />
                    <input
                      aria-label="Rate"
                      min={0}
                      type="number"
                      value={item.rate}
                      onChange={(event) =>
                        updateItem(item.id, {
                          rate: Number(event.target.value || 0),
                        })
                      }
                    />
                    <input
                      aria-label="Discount"
                      min={0}
                      type="number"
                      value={item.discount}
                      onChange={(event) =>
                        updateItem(item.id, {
                          discount: Number(event.target.value || 0),
                        })
                      }
                    />
                    <select
                      aria-label="GST rate"
                      value={item.gstRate}
                      onChange={(event) =>
                        updateItem(item.id, {
                          gstRate: Number(event.target.value),
                        })
                      }
                    >
                      {[0, 5, 12, 18, 28].map((rate) => (
                        <option key={rate} value={rate}>
                          {rate}% GST
                        </option>
                      ))}
                    </select>
                    <output>{currency(currentTotal)}</output>
                    <button
                      className="invoice-delete"
                      type="button"
                      onClick={() => removeItem(item.id)}
                      aria-label={`Remove line item: ${item.description || "Untitled item"}`}
                    >
                      Remove
                    </button>
                  </div>
                );
              })}
            </div>
            <datalist id="hsn-code-list">
              {hsnOptions.map((entry) => (
                <option key={entry.value} value={entry.value} />
              ))}
            </datalist>
          </div>

          {message ? <p className="muted">{message}</p> : null}

          <div className="invoice-actions">
            <button
              className="button button-primary"
              type="button"
              onClick={downloadPdf}
            >
              Generate PDF
            </button>
            <button
              className="button button-secondary"
              type="button"
              onClick={saveInvoice}
            >
              Save Invoice
            </button>
          </div>
        </div>

        <div className="invoice-mobile-ad">
          <AdBanner slot="1000000002" />
        </div>

        <aside className="panel invoice-preview-panel">
          <div className="invoice-preview-actions">
            <div>
              <div className="eyebrow">Live preview</div>
              <h2>Invoice PDF preview</h2>
            </div>
            <div className="preview-button-row">
              <button
                className="button button-primary"
                type="button"
                onClick={downloadPdf}
              >
                Download PDF
              </button>
              <button
                className="button button-secondary"
                type="button"
                onClick={saveInvoice}
              >
                Save Invoice
              </button>
            </div>
          </div>

          <div className="invoice-paper">
            <div className="invoice-paper-head">
              <div>
                <span className="eyebrow">Tax invoice</span>
                <h3>{invoice.invoiceNumber || "Draft invoice"}</h3>
              </div>
              <div className="invoice-meta">
                <span>Date: {invoice.invoiceDate || "--"}</span>
                <span>Due: {invoice.dueDate || "--"}</span>
              </div>
            </div>

            <div className="invoice-parties">
              <article>
                <strong>Seller</strong>
                <p>{seller.name || "-"}</p>
                <p>{seller.address || "-"}</p>
                <p>{seller.state || "-"}</p>
                <p>GSTIN: {seller.gstin || "-"}</p>
              </article>
              <article>
                <strong>Buyer</strong>
                <p>{buyer.name || "-"}</p>
                <p>{buyer.address || "-"}</p>
                <p>{buyer.state || "-"}</p>
                <p>GSTIN: {buyer.gstin || "Not provided"}</p>
              </article>
            </div>

            <div className="invoice-tax-note">
              {sameState
                ? "CGST + SGST applied because seller and buyer are in the same state."
                : "IGST applied because this is an interstate sale."}
            </div>

            <table className="invoice-preview-table">
              <thead>
                <tr>
                  <th>Description</th>
                  <th>HSN</th>
                  <th>Qty</th>
                  <th>Rate</th>
                  <th>GST</th>
                  <th>Total</th>
                </tr>
              </thead>
              <tbody>
                {computed.lineTotals.map((item) => (
                  <tr key={item.id}>
                    <td>{item.description || "Untitled item"}</td>
                    <td>{item.hsn || "--"}</td>
                    <td>{item.quantity}</td>
                    <td>{currency(item.rate)}</td>
                    <td>{item.gstRate}%</td>
                    <td>{currency(item.total)}</td>
                  </tr>
                ))}
              </tbody>
            </table>

            <div className="invoice-summary-grid">
              <div>
                <span>Taxable value</span>
                <strong>{currency(computed.taxableAmount)}</strong>
              </div>
              {sameState ? (
                <>
                  <div>
                    <span>CGST</span>
                    <strong>{currency(computed.cgst)}</strong>
                  </div>
                  <div>
                    <span>SGST</span>
                    <strong>{currency(computed.sgst)}</strong>
                  </div>
                </>
              ) : (
                <div>
                  <span>IGST</span>
                  <strong>{currency(computed.igst)}</strong>
                </div>
              )}
              <div className="invoice-grand-total">
                <span>Grand total</span>
                <strong>{currency(computed.grandTotal)}</strong>
              </div>
            </div>
          </div>

          {savedInvoices.length ? (
            <div className="saved-invoices">
              <div className="eyebrow">Saved drafts</div>
              <ul>
                {savedInvoices.map((entry) => (
                  <li key={entry.id}>
                    <strong>{entry.invoice.invoiceNumber}</strong>
                    <span>
                      {new Date(entry.savedAt).toLocaleString("en-IN")}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}

          <AdBanner slot="1000000003" className="invoice-sidebar-ad" />
        </aside>
      </section>

      <AdBanner slot="1000000004" />
    </div>
  );
}
