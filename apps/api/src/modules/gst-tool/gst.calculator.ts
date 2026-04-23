const supportedGstRates = new Set([0, 5, 12, 18, 28]);

export type GstBreakdown = {
  rate: number;
  taxableAmount: number;
  cgstRate: number;
  cgstAmount: number;
  sgstRate: number;
  sgstAmount: number;
  igstRate: number;
  igstAmount: number;
  totalTax: number;
  isInterstate: boolean;
};

export type GstLineItemInput = {
  description: string;
  hsnCode?: string;
  qty: number;
  price: number;
  discount?: number;
  gstRate: number;
};

export type GstLineItemResult = GstLineItemInput &
  GstBreakdown & {
    lineSubTotal: number;
    lineTotal: number;
  };

function assertSupportedRate(rate: number) {
  if (!supportedGstRates.has(rate)) {
    throw new Error(`Unsupported GST rate "${rate}". Supported rates: 0, 5, 12, 18, 28.`);
  }
}

export function roundOff(amount: number) {
  return Math.round((amount + Number.EPSILON) * 100) / 100;
}

export function calculateGST(amount: number, rate: number, isInterstate: boolean): GstBreakdown {
  assertSupportedRate(rate);

  const taxableAmount = roundOff(amount);
  const totalTax = roundOff(taxableAmount * (rate / 100));

  if (isInterstate) {
    return {
      rate,
      taxableAmount,
      cgstRate: 0,
      cgstAmount: 0,
      sgstRate: 0,
      sgstAmount: 0,
      igstRate: rate,
      igstAmount: totalTax,
      totalTax,
      isInterstate: true
    };
  }

  const splitRate = rate / 2;
  const halfTax = roundOff(totalTax / 2);
  const sgstAmount = roundOff(totalTax - halfTax);

  return {
    rate,
    taxableAmount,
    cgstRate: splitRate,
    cgstAmount: halfTax,
    sgstRate: splitRate,
    sgstAmount,
    igstRate: 0,
    igstAmount: 0,
    totalTax,
    isInterstate: false
  };
}

export function calculateLineItem(
  qty: number,
  price: number,
  discount: number,
  gstRate: number
): GstLineItemResult {
  if (qty <= 0) {
    throw new Error("Quantity must be greater than zero.");
  }

  if (price < 0 || discount < 0) {
    throw new Error("Price and discount cannot be negative.");
  }

  const grossAmount = qty * price;
  const taxableAmount = Math.max(0, grossAmount - discount);
  const gst = calculateGST(taxableAmount, gstRate, false);

  return {
    description: "",
    qty,
    price,
    discount,
    gstRate,
    lineSubTotal: roundOff(taxableAmount),
    lineTotal: roundOff(taxableAmount + gst.totalTax),
    ...gst
  };
}

export function calculateInvoiceTotal(lineItems: GstLineItemResult[]) {
  const subtotal = roundOff(lineItems.reduce((sum, item) => sum + item.lineSubTotal, 0));
  const totalTax = roundOff(lineItems.reduce((sum, item) => sum + item.totalTax, 0));
  const grossTotal = roundOff(subtotal + totalTax);
  const roundedGrandTotal = Math.round(grossTotal);
  const roundOffValue = roundOff(roundedGrandTotal - grossTotal);

  return {
    subtotal,
    totalTax,
    grossTotal,
    roundOffValue,
    grandTotal: roundedGrandTotal
  };
}
