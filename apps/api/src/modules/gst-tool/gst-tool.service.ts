import hsnCodes from "../../data/hsn-codes.json";
import { prisma } from "../../lib/prisma";
import { storeStorageObject } from "../../lib/storage";
import type { RequestSession } from "../../types/fastify";
import {
  calculateGST,
  calculateInvoiceTotal,
  calculateLineItem,
  roundOff,
  type GstLineItemResult
} from "./gst.calculator";
import { generateInvoicePDF } from "./gst.pdf";
import type {
  CalculateGstInvoiceInput,
  GstInvoiceListQuery,
  SaveGstInvoiceInput
} from "./gst-tool.schema";

const db = prisma as any;

type HsnCodeEntry = {
  code: string;
  description: string;
  defaultGstRate: 0 | 5 | 12 | 18 | 28;
};

function toDisplayDate(value?: string | Date | null) {
  if (!value) {
    return null;
  }

  const date = value instanceof Date ? value : new Date(value);
  return date.toISOString().slice(0, 10);
}

function normalizeState(value: string) {
  return value.trim().toLowerCase().replace(/\s+/g, " ");
}

function buildComputedLineItems(input: CalculateGstInvoiceInput) {
  const isInterstate = normalizeState(input.seller.state) !== normalizeState(input.buyer.state);

  const lineItems = input.lineItems.map((item) => {
    const base = calculateLineItem(item.qty, item.price, item.discount ?? 0, item.gstRate);
    const gst = calculateGST(base.lineSubTotal, item.gstRate, isInterstate);

    return {
      ...base,
      ...gst,
      description: item.description,
      hsnCode: item.hsnCode
    } satisfies GstLineItemResult & { description: string; hsnCode?: string };
  });

  const totals = calculateInvoiceTotal(lineItems);

  return {
    isInterstate,
    lineItems,
    ...totals
  };
}

function getActorSessionId(inputSessionId: string | undefined, session: RequestSession | null) {
  return inputSessionId?.trim() || session?.sessionId || `anonymous-${Date.now()}`;
}

function getActorUserId(session: RequestSession | null) {
  return session?.user.id ?? null;
}

export const gstToolService = {
  searchHsnCodes(query: string) {
    const needle = query.trim().toLowerCase();
    const items = (hsnCodes as HsnCodeEntry[]).filter((entry) => {
      if (!needle) {
        return true;
      }

      return entry.code.includes(needle) || entry.description.toLowerCase().includes(needle);
    });

    return items.slice(0, 50);
  },

  calculateInvoice(input: CalculateGstInvoiceInput) {
    return buildComputedLineItems(input);
  },

  async generatePdfBuffer(input: CalculateGstInvoiceInput) {
    const computed = buildComputedLineItems(input);

    return generateInvoicePDF({
      invoiceNumber: input.invoiceNumber ?? `DRAFT-${Date.now()}`,
      invoiceDate: toDisplayDate(input.invoiceDate) ?? new Date().toISOString().slice(0, 10),
      dueDate: toDisplayDate(input.dueDate),
      seller: {
        gstin: input.seller.gstin ?? "",
        name: input.seller.name,
        address: input.seller.address,
        state: input.seller.state
      },
      buyer: {
        gstin: input.buyer.gstin,
        name: input.buyer.name,
        address: input.buyer.address,
        state: input.buyer.state
      },
      lineItems: computed.lineItems,
      subtotal: computed.subtotal,
      totalTax: computed.totalTax,
      roundOffValue: computed.roundOffValue,
      grandTotal: computed.grandTotal,
      isInterstate: computed.isInterstate
    });
  },

  async saveInvoice(input: SaveGstInvoiceInput, session: RequestSession | null) {
    const computed = buildComputedLineItems(input);
    const sessionId = getActorSessionId(input.sessionId, session);
    const userId = getActorUserId(session);
    let pdfUrl: string | null = null;

    if (input.generatePdf) {
      const pdfBuffer = await this.generatePdfBuffer(input);
      const stored = await storeStorageObject({
        storageKey: `gst-invoices/${sessionId}/${input.invoiceNumber}.pdf`,
        body: pdfBuffer,
        contentType: "application/pdf"
      });
      pdfUrl = stored.publicUrl;
    }

    const created = await db.gstInvoice.create({
      data: {
        sessionId,
        userId,
        invoiceNumber: input.invoiceNumber,
        sellerGstin: input.seller.gstin ?? "",
        sellerName: input.seller.name,
        sellerAddress: input.seller.address,
        sellerState: input.seller.state,
        buyerGstin: input.buyer.gstin,
        buyerName: input.buyer.name,
        buyerAddress: input.buyer.address,
        buyerState: input.buyer.state,
        invoiceDate: input.invoiceDate ? new Date(input.invoiceDate) : new Date(),
        dueDate: input.dueDate ? new Date(input.dueDate) : null,
        lineItems: computed.lineItems,
        subtotal: computed.subtotal,
        totalTax: computed.totalTax,
        grandTotal: computed.grandTotal,
        roundOffValue: computed.roundOffValue,
        pdfUrl
      }
    });

    return created;
  },

  async listInvoices(query: GstInvoiceListQuery, session: RequestSession | null) {
    const sessionId = query.sessionId?.trim();
    const userId = session?.user.id;

    if (!userId && !sessionId) {
      throw new Error("sessionId is required when not authenticated.");
    }

    return db.gstInvoice.findMany({
      where: {
        OR: [
          ...(userId ? [{ userId }] : []),
          ...(sessionId ? [{ sessionId }] : [])
        ]
      },
      orderBy: { createdAt: "desc" }
    });
  },

  async trackAdImpression(adId: string, sessionId: string, page: string) {
    return db.adImpression.create({
      data: {
        adId,
        sessionId,
        page
      }
    });
  }
};
