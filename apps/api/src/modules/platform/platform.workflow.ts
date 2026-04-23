import { DeskChannel, DeskPriority } from "@prisma/client";
import { prisma } from "../../lib/prisma";
import { emitTenantSocketEvent } from "../../lib/socket";
import { deskService } from "../desk/desk.service";

const db = prisma as any;

/* ──────────────────────────────────────────────────────────────
   Helpers
   ────────────────────────────────────────────────────────────── */

function roundCurrency(value: number) {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

async function ensureBookAccount(
  tx: any,
  tenantId: string,
  createdBy: string,
  input: { code: string; name: string; type: string; category: string }
) {
  const existing = await tx.bookAccount.findFirst({
    where: { tenantId, code: input.code }
  });
  if (existing) return existing;
  return tx.bookAccount.create({
    data: { tenantId, code: input.code, name: input.name, type: input.type, category: input.category, createdBy }
  });
}

async function postLedgerEntry(
  tx: any,
  tenantId: string,
  accountId: string,
  description: string,
  reference: string,
  debit: number,
  credit: number
) {
  await tx.ledgerEntry.create({
    data: { tenantId, accountId, description, reference, debit, credit }
  });
  await tx.bookAccount.update({
    where: { id: accountId },
    data: { balance: { increment: debit - credit } }
  });
}

async function writeAuditLog(params: {
  tenantId: string;
  actorId?: string | null;
  action: string;
  entityType: string;
  entityId: string;
  payload?: Record<string, unknown>;
}) {
  await prisma.auditLog.create({
    data: {
      tenantId: params.tenantId,
      actorId: params.actorId ?? null,
      action: params.action,
      entityType: params.entityType,
      entityId: params.entityId,
      payload: params.payload ? JSON.stringify(params.payload) : null
    }
  });
}

/* ──────────────────────────────────────────────────────────────
   1. Mail → Desk escalation with origin-thread preservation
   ────────────────────────────────────────────────────────────── */

export async function runMailToDeskEscalation(input: {
  tenantId: string;
  threadId: string;
  messageId?: string | null;
  actorId?: string | null;
}) {
  const tenant = await db.tenant.findFirst({ where: { id: input.tenantId } });
  if (!tenant) throw new Error("Tenant not found.");

  const messages = await db.mailMessage.findMany({
    where: {
      tenantId: input.tenantId,
      threadId: input.threadId
    },
    orderBy: { receivedAt: "desc" },
    take: 5
  });

  if (!messages.length) {
    throw new Error("No messages found for thread.");
  }

  const latest = messages[0];
  const title = latest.subject?.trim() || "Escalated mail thread";
  const description = `Escalated from mail thread ${input.threadId}\n\nLatest message:\n${latest.bodyText ?? ""}`.slice(0, 4000);

  const ticket = await deskService.createSystemTicket({
    tenantId: input.tenantId,
    tenantName: tenant.name,
    title,
    description,
    channel: DeskChannel.EMAIL,
    priority: DeskPriority.MEDIUM,
    requesterEmail: latest.fromEmail,
    requesterName: latest.fromName,
    inbox: "Support",
    sourceLabel: `mail-thread:${input.threadId}`,
    tags: ["mail-escalation", "auto-triage"],
    automationState: { originThreadId: input.threadId, originMessageId: latest.id }
  });

  await writeAuditLog({
    tenantId: input.tenantId,
    actorId: input.actorId,
    action: "workflow.mail_to_desk.escalated",
    entityType: "desk_ticket",
    entityId: ticket.id,
    payload: { threadId: input.threadId, messageId: latest.id, priority: ticket.priority }
  });

  emitTenantSocketEvent(input.tenantId, "desk:update", {
    tenantId: input.tenantId,
    action: "ticket.created",
    ticketId: ticket.id,
    ticket,
    source: "workflow:mail_to_desk"
  });

  return { ticketId: ticket.id, threadId: input.threadId };
}

/* ──────────────────────────────────────────────────────────────
   2. Invoice creation → Books automatic posting
   ────────────────────────────────────────────────────────────── */

export async function runInvoiceToBooksPosting(input: {
  tenantId: string;
  invoiceId: string;
  actorId?: string | null;
}) {
  const invoice = await db.invoice.findFirst({
    where: { id: input.invoiceId, tenantId: input.tenantId },
    include: { items: true }
  });

  if (!invoice) throw new Error("Invoice not found.");
  if (invoice.status === "VOID") throw new Error("Cannot post a void invoice to books.");

  const reference = `INV-POST-${invoice.id}`;
  const existing = await db.ledgerEntry.findFirst({ where: { tenantId: input.tenantId, reference } });
  if (existing) {
    return { posted: false, reason: "Already posted.", invoiceId: invoice.id };
  }

  await prisma.$transaction(async (tx) => {
    const receivableAccount = await ensureBookAccount(tx, input.tenantId, input.actorId ?? "system", {
      code: "1200",
      name: "Accounts Receivable",
      type: "CURRENT_ASSET",
      category: "ASSET"
    });
    const revenueAccount = await ensureBookAccount(tx, input.tenantId, input.actorId ?? "system", {
      code: "4000",
      name: "Sales Revenue",
      type: "OPERATING_REVENUE",
      category: "REVENUE"
    });
    const taxAccount = await ensureBookAccount(tx, input.tenantId, input.actorId ?? "system", {
      code: "2200",
      name: "Output GST Payable",
      type: "CURRENT_LIABILITY",
      category: "LIABILITY"
    });

    const total = roundCurrency(invoice.totalAmount);
    const subtotal = roundCurrency(invoice.subtotal);
    const tax = roundCurrency(invoice.taxAmount);

    await postLedgerEntry(tx, input.tenantId, receivableAccount.id, `Invoice ${invoice.invoiceNumber}`, reference, total, 0);
    await postLedgerEntry(tx, input.tenantId, revenueAccount.id, `Invoice ${invoice.invoiceNumber}`, reference, 0, subtotal);
    if (tax > 0) {
      await postLedgerEntry(tx, input.tenantId, taxAccount.id, `Invoice ${invoice.invoiceNumber} tax`, reference, 0, tax);
    }
  });

  await writeAuditLog({
    tenantId: input.tenantId,
    actorId: input.actorId,
    action: "workflow.invoice_to_books.posted",
    entityType: "invoice",
    entityId: invoice.id,
    payload: { invoiceNumber: invoice.invoiceNumber, totalAmount: invoice.totalAmount }
  });

  emitTenantSocketEvent(input.tenantId, "books:update", {
    tenantId: input.tenantId,
    action: "invoice.posted",
    invoiceId: invoice.id,
    source: "workflow:invoice_to_books"
  });

  return { posted: true, invoiceId: invoice.id, totalAmount: invoice.totalAmount };
}

/* ──────────────────────────────────────────────────────────────
   3. Payroll run → Books accrual + payout entries
   ────────────────────────────────────────────────────────────── */

const PAYROLL_EXPENSE_ACCOUNT_CODE = "EXP-PAYROLL";
const PAYROLL_BANK_ACCOUNT_CODE = "1000";
const PAYROLL_PAYABLE_ACCOUNT_CODE = "LIAB-PAYROLL";
const PAYROLL_TDS_ACCOUNT_CODE = "LIAB-TDS";
const PAYROLL_PF_ACCOUNT_CODE = "LIAB-PF";
const PAYROLL_ESI_ACCOUNT_CODE = "LIAB-ESI";
const PAYROLL_PT_ACCOUNT_CODE = "LIAB-PT";
const PAYROLL_OTHER_DEDUCTIONS_ACCOUNT_CODE = "LIAB-OTHER-DEDUCTIONS";

function summarizePayrollLiabilities(items: any[]) {
  return items.reduce(
    (summary, item) => {
      summary.pf += Number(item.pfEmployee ?? 0) + Number(item.pfEmployer ?? 0);
      summary.esi += Number(item.esiEmployee ?? 0) + Number(item.esiEmployer ?? 0);
      summary.professionalTax += Number(item.professionalTax ?? 0);
      summary.tds += Number(item.tds ?? 0);
      summary.other += Math.max(
        0,
        Number(item.deductions ?? 0) -
          Number(item.pfEmployee ?? 0) -
          Number(item.esiEmployee ?? 0) -
          Number(item.professionalTax ?? 0) -
          Number(item.tds ?? 0)
      );
      summary.employerContributions += Number(item.pfEmployer ?? 0) + Number(item.esiEmployer ?? 0);
      return summary;
    },
    { pf: 0, esi: 0, professionalTax: 0, tds: 0, other: 0, employerContributions: 0 }
  );
}

export async function runPayrollToBooksPosting(input: {
  tenantId: string;
  payrollRunId: string;
  actorId?: string | null;
}) {
  const run = await db.payrollRun.findFirst({
    where: { id: input.payrollRunId, tenantId: input.tenantId },
    include: { items: true }
  });

  if (!run) throw new Error("Payroll run not found.");
  if (run.status === "DRAFT") throw new Error("Payroll run must be processed before posting to books.");

  const accrualRef = `PAYROLL-ACCRUAL-${run.id}`;
  const payoutRef = `PAYROLL-PAYOUT-${run.id}`;

  const existingAccrual = await db.ledgerEntry.findFirst({ where: { tenantId: input.tenantId, reference: accrualRef } });
  const existingPayout = await db.ledgerEntry.findFirst({ where: { tenantId: input.tenantId, reference: payoutRef } });

  if (existingAccrual) {
    return { posted: false, reason: "Already posted.", payrollRunId: run.id };
  }

  const liabilities = summarizePayrollLiabilities(run.items);
  const payrollExpense = roundCurrency(run.grossTotal + liabilities.employerContributions);

  await prisma.$transaction(async (tx) => {
    const accounts = await Promise.all([
      ensureBookAccount(tx, input.tenantId, input.actorId ?? "system", { code: PAYROLL_EXPENSE_ACCOUNT_CODE, name: "Payroll Expense", type: "OPERATING_EXPENSE", category: "EXPENSE" }),
      ensureBookAccount(tx, input.tenantId, input.actorId ?? "system", { code: PAYROLL_PAYABLE_ACCOUNT_CODE, name: "Payroll Payable", type: "CURRENT_LIABILITY", category: "LIABILITY" }),
      ensureBookAccount(tx, input.tenantId, input.actorId ?? "system", { code: PAYROLL_TDS_ACCOUNT_CODE, name: "TDS Payable", type: "CURRENT_LIABILITY", category: "LIABILITY" }),
      ensureBookAccount(tx, input.tenantId, input.actorId ?? "system", { code: PAYROLL_PF_ACCOUNT_CODE, name: "PF Payable", type: "CURRENT_LIABILITY", category: "LIABILITY" }),
      ensureBookAccount(tx, input.tenantId, input.actorId ?? "system", { code: PAYROLL_ESI_ACCOUNT_CODE, name: "ESI Payable", type: "CURRENT_LIABILITY", category: "LIABILITY" }),
      ensureBookAccount(tx, input.tenantId, input.actorId ?? "system", { code: PAYROLL_PT_ACCOUNT_CODE, name: "Professional Tax Payable", type: "CURRENT_LIABILITY", category: "LIABILITY" }),
      ensureBookAccount(tx, input.tenantId, input.actorId ?? "system", { code: PAYROLL_OTHER_DEDUCTIONS_ACCOUNT_CODE, name: "Other Payroll Deductions Payable", type: "CURRENT_LIABILITY", category: "LIABILITY" })
    ]);

    const [expenseAccount, payrollPayableAccount, tdsAccount, pfAccount, esiAccount, ptAccount, otherDeductionsAccount] = accounts;

    const description = `Payroll accrual for ${run.period}`;
    await postLedgerEntry(tx, input.tenantId, expenseAccount.id, description, accrualRef, payrollExpense, 0);
    await postLedgerEntry(tx, input.tenantId, payrollPayableAccount.id, description, accrualRef, 0, run.netTotal);
    if (liabilities.tds > 0) await postLedgerEntry(tx, input.tenantId, tdsAccount.id, description, accrualRef, 0, liabilities.tds);
    if (liabilities.pf > 0) await postLedgerEntry(tx, input.tenantId, pfAccount.id, description, accrualRef, 0, liabilities.pf);
    if (liabilities.esi > 0) await postLedgerEntry(tx, input.tenantId, esiAccount.id, description, accrualRef, 0, liabilities.esi);
    if (liabilities.professionalTax > 0) await postLedgerEntry(tx, input.tenantId, ptAccount.id, description, accrualRef, 0, liabilities.professionalTax);
    if (liabilities.other > 0) await postLedgerEntry(tx, input.tenantId, otherDeductionsAccount.id, description, accrualRef, 0, liabilities.other);
  });

  if (!existingPayout && run.netTotal > 0 && run.disbursementStatus === "CONFIRMED") {
    await prisma.$transaction(async (tx) => {
      const [bankAccount, payrollPayableAccount] = await Promise.all([
        ensureBookAccount(tx, input.tenantId, input.actorId ?? "system", { code: PAYROLL_BANK_ACCOUNT_CODE, name: "Bank Account", type: "CURRENT_ASSET", category: "ASSET" }),
        ensureBookAccount(tx, input.tenantId, input.actorId ?? "system", { code: PAYROLL_PAYABLE_ACCOUNT_CODE, name: "Payroll Payable", type: "CURRENT_LIABILITY", category: "LIABILITY" })
      ]);
      const description = `Payroll payout for ${run.period}`;
      await postLedgerEntry(tx, input.tenantId, payrollPayableAccount.id, description, payoutRef, run.netTotal, 0);
      await postLedgerEntry(tx, input.tenantId, bankAccount.id, description, payoutRef, 0, run.netTotal);
    });
  }

  await writeAuditLog({
    tenantId: input.tenantId,
    actorId: input.actorId,
    action: "workflow.payroll_to_books.posted",
    entityType: "payroll_run",
    entityId: run.id,
    payload: { period: run.period, grossTotal: run.grossTotal, netTotal: run.netTotal, payoutPosted: !existingPayout && run.disbursementStatus === "CONFIRMED" }
  });

  emitTenantSocketEvent(input.tenantId, "books:update", {
    tenantId: input.tenantId,
    action: "payroll.posted",
    payrollRunId: run.id,
    source: "workflow:payroll_to_books"
  });

  return { posted: true, payrollRunId: run.id, accrualPosted: true, payoutPosted: !existingPayout && run.disbursementStatus === "CONFIRMED" };
}

/* ──────────────────────────────────────────────────────────────
   4. Booking → Payment → Calendar event creation
   ────────────────────────────────────────────────────────────── */

export async function runBookingPaymentToCalendar(input: {
  tenantId: string;
  checkoutReceiptId: string;
  actorId?: string | null;
}) {
  const receipt = await db.checkoutReceipt.findFirst({
    where: { id: input.checkoutReceiptId, tenantId: input.tenantId },
    include: { checkoutPage: true }
  });

  if (!receipt) throw new Error("Checkout receipt not found.");
  if (receipt.status !== "PAID" && receipt.status !== "SETTLED") {
    return { created: false, reason: "Receipt not yet paid.", receiptId: receipt.id };
  }

  const page = receipt.checkoutPage;
  const isBookingRelated = /(booking|appointment|reservation|event|schedule)/i.test(String(page?.purpose ?? page?.name ?? ""));
  if (!isBookingRelated) {
    return { created: false, reason: "Not a booking-related checkout.", receiptId: receipt.id };
  }

  const existingEvent = await db.calendarEvent.findFirst({
    where: {
      tenantId: input.tenantId,
      resourceRefs: { has: `checkout-receipt:${receipt.id}` }
    }
  });

  if (existingEvent) {
    return { created: false, reason: "Calendar event already exists.", eventId: existingEvent.id };
  }

  const startAt = new Date();
  startAt.setUTCDate(startAt.getUTCDate() + 1);
  startAt.setUTCHours(10, 0, 0, 0);
  const endAt = new Date(startAt);
  endAt.setUTCHours(11, 0, 0, 0);

  const event = await db.calendarEvent.create({
    data: {
      tenantId: input.tenantId,
      createdBy: input.actorId ?? "system",
      calendarName: "Work",
      title: `Booking: ${page?.name ?? "Paid booking"}`,
      description: `Auto-created from checkout receipt ${receipt.reference ?? receipt.id} for ${receipt.payerName}. Amount: ${receipt.amount}.`,
      startAt,
      endAt,
      status: "CONFIRMED",
      attendees: receipt.payerEmail ? [receipt.payerEmail] : [],
      attendeeStatuses: receipt.payerEmail ? [{ email: receipt.payerEmail, status: "ACCEPTED", respondedAt: new Date().toISOString() }] : [],
      resourceRefs: [`checkout-receipt:${receipt.id}`, `checkout-page:${page.id}`],
      reminderAutomationState: "PENDING"
    }
  });

  await writeAuditLog({
    tenantId: input.tenantId,
    actorId: input.actorId,
    action: "workflow.booking_payment_to_calendar.created",
    entityType: "calendar_event",
    entityId: event.id,
    payload: { receiptId: receipt.id, pageId: page.id, startAt: startAt.toISOString() }
  });

  emitTenantSocketEvent(input.tenantId, "calendar:update", {
    tenantId: input.tenantId,
    action: "event.created",
    eventId: event.id,
    source: "workflow:booking_payment_to_calendar"
  });

  return { created: true, eventId: event.id, receiptId: receipt.id };
}

/* ──────────────────────────────────────────────────────────────
   5. Inventory low stock → Purchase order suggestion
   ────────────────────────────────────────────────────────────── */

export async function runInventoryLowStockToPurchaseSuggestion(input: {
  tenantId: string;
  inventoryItemId: string;
  actorId?: string | null;
}) {
  const item = await db.inventoryItem.findFirst({
    where: { id: input.inventoryItemId, tenantId: input.tenantId }
  });

  if (!item) throw new Error("Inventory item not found.");
  if (item.currentStock > item.reorderLevel) {
    return { created: false, reason: "Stock level above reorder point.", inventoryItemId: item.id };
  }

  const existingRfq = await db.purchaseRfq.findFirst({
    where: {
      tenantId: input.tenantId,
      title: { contains: item.sku }
    },
    orderBy: { createdAt: "desc" }
  });

  if (existingRfq && existingRfq.status === "DRAFT") {
    return { created: false, reason: "Draft RFQ already exists.", rfqId: existingRfq.id };
  }

  const quantityToOrder = Math.max(
    Math.ceil(item.reorderLevel + item.safetyStock - item.currentStock),
    Math.ceil(item.forecastDailyDemand * item.leadTimeDays)
  );

  const vendors = await db.vendor.findMany({
    where: { tenantId: input.tenantId, status: "ACTIVE" },
    take: 1,
    orderBy: { updatedAt: "desc" }
  });

  const vendor = vendors[0];
  if (!vendor) {
    return { created: false, reason: "No active vendor found.", inventoryItemId: item.id };
  }

  const rfqNumber = `RFQ-${item.sku}-${Date.now()}`;
  const rfq = await db.purchaseRfq.create({
    data: {
      tenantId: input.tenantId,
      rfqNumber,
      vendorId: vendor.id,
      title: `Restock ${item.name} (${item.sku})`,
      status: "DRAFT",
      notes: `Auto-suggested RFQ because current stock (${item.currentStock}) is at or below reorder level (${item.reorderLevel}). Suggested quantity: ${quantityToOrder}.`
    }
  });

  await writeAuditLog({
    tenantId: input.tenantId,
    actorId: input.actorId,
    action: "workflow.inventory_low_stock.suggested",
    entityType: "purchase_rfq",
    entityId: rfq.id,
    payload: { inventoryItemId: item.id, sku: item.sku, currentStock: item.currentStock, reorderLevel: item.reorderLevel, suggestedQuantity: quantityToOrder }
  });

  emitTenantSocketEvent(input.tenantId, "purchase:update", {
    tenantId: input.tenantId,
    action: "rfq.created",
    rfqId: rfq.id,
    source: "workflow:inventory_low_stock"
  });

  return { created: true, rfqId: rfq.id, inventoryItemId: item.id, suggestedQuantity: quantityToOrder };
}

/* ──────────────────────────────────────────────────────────────
   6. Live Chat → Desk ticket with customer update loop
   ────────────────────────────────────────────────────────────── */

export async function runLiveChatToDeskEscalation(input: {
  tenantId: string;
  conversationId: string;
  actorId?: string | null;
}) {
  const conversation = await db.liveChatConversation.findFirst({
    where: { id: input.conversationId, tenantId: input.tenantId },
    include: { inbox: true, messages: { orderBy: { createdAt: "desc" }, take: 5 } }
  });

  if (!conversation) throw new Error("Live chat conversation not found.");

  const existingTicket = await db.deskTicket.findFirst({
    where: { tenantId: input.tenantId, linkedConversationId: input.conversationId }
  });

  if (existingTicket) {
    return { created: false, reason: "Desk ticket already linked.", ticketId: existingTicket.id };
  }

  const tenant = await db.tenant.findFirst({ where: { id: input.tenantId } });
  if (!tenant) throw new Error("Tenant not found.");

  const latestMessage = conversation.messages[0];
  const title = `Chat escalation: ${conversation.visitorName ?? "Visitor"}`;
  const description = `Escalated from Live Chat conversation ${input.conversationId}.\nVisitor: ${conversation.visitorName ?? "Unknown"} <${conversation.visitorEmail ?? "no-email"}>\nLatest message: ${latestMessage?.body ?? ""}`.slice(0, 4000);

  const ticket = await deskService.createSystemTicket({
    tenantId: input.tenantId,
    tenantName: tenant.name,
    title,
    description,
    channel: DeskChannel.CHAT,
    priority: DeskPriority.HIGH,
    requesterEmail: conversation.visitorEmail ?? "visitor@unknown.local",
    requesterName: conversation.visitorName,
    inbox: conversation.inbox?.name ?? "Support",
    sourceLabel: `live-chat:${input.conversationId}`,
    tags: ["live-chat-escalation", "customer-update-loop"],
    automationState: { originConversationId: input.conversationId, visitorPhone: conversation.visitorPhone }
  });

  await db.deskTicket.update({
    where: { id: ticket.id },
    data: { linkedConversationId: input.conversationId }
  });

  await db.liveChatConversation.update({
    where: { id: input.conversationId },
    data: { linkedTicketId: ticket.id }
  });

  await writeAuditLog({
    tenantId: input.tenantId,
    actorId: input.actorId,
    action: "workflow.live_chat_to_desk.escalated",
    entityType: "desk_ticket",
    entityId: ticket.id,
    payload: { conversationId: input.conversationId, visitorEmail: conversation.visitorEmail }
  });

  emitTenantSocketEvent(input.tenantId, "desk:update", {
    tenantId: input.tenantId,
    action: "ticket.created",
    ticketId: ticket.id,
    ticket: { ...ticket, linkedConversationId: input.conversationId },
    source: "workflow:live_chat_to_desk"
  });

  emitTenantSocketEvent(input.tenantId, "live-chat:update", {
    tenantId: input.tenantId,
    action: "conversation.linked_to_ticket",
    conversationId: input.conversationId,
    ticketId: ticket.id,
    source: "workflow:live_chat_to_desk"
  });

  return { ticketId: ticket.id, conversationId: input.conversationId };
}

/* ──────────────────────────────────────────────────────────────
   7. GST filing → Compliance draft from invoice/purchase data
   ────────────────────────────────────────────────────────────── */

export async function runGstFilingToComplianceDraft(input: {
  tenantId: string;
  returnId: string;
  actorId?: string | null;
}) {
  const gstReturn = await db.gstReturn.findFirst({
    where: { id: input.returnId, tenantId: input.tenantId }
  });

  if (!gstReturn) throw new Error("GST return not found.");

  const periodStart = new Date(`${gstReturn.period}-01T00:00:00.000Z`);
  const periodEnd = new Date(periodStart);
  periodEnd.setUTCMonth(periodEnd.getUTCMonth() + 1);

  const [invoices, purchaseBills] = await Promise.all([
    db.invoice.findMany({
      where: {
        tenantId: input.tenantId,
        issuedAt: { gte: periodStart, lt: periodEnd },
        status: { not: "VOID" }
      },
      select: { id: true, invoiceNumber: true, customerName: true, totalAmount: true, taxAmount: true, issuedAt: true }
    }),
    db.purchaseBill.findMany({
      where: {
        tenantId: input.tenantId,
        createdAt: { gte: periodStart, lt: periodEnd },
        status: { not: "VOIDED" }
      },
      select: { id: true, invoiceNumber: true, totalAmount: true, taxAmount: true, createdAt: true }
    })
  ]);

  const outwardTaxableValue = invoices.reduce((sum: number, inv: any) => sum + (inv.totalAmount - inv.taxAmount), 0);
  const outwardTax = invoices.reduce((sum: number, inv: any) => sum + inv.taxAmount, 0);
  const inwardTaxableValue = purchaseBills.reduce((sum: number, bill: any) => sum + (bill.totalAmount - bill.taxAmount), 0);
  const inwardTax = purchaseBills.reduce((sum: number, bill: any) => sum + bill.taxAmount, 0);
  const netLiability = Math.max(0, outwardTax - inwardTax);

  const updatedReturn = await db.gstReturn.update({
    where: { id: input.returnId },
    data: {
      outwardTax,
      inwardTax,
      netLiability,
      status: gstReturn.status === "DRAFT" ? "DRAFT" : gstReturn.status
    }
  });

  const eligibleEInvoice = invoices.filter((invoice: any) => invoice.totalAmount >= 50000);
  const eligibleEWayBill = invoices.filter((invoice: any) => invoice.totalAmount >= 50000);

  await writeAuditLog({
    tenantId: input.tenantId,
    actorId: input.actorId,
    action: "workflow.gst_filing_to_compliance.drafted",
    entityType: "gst_return",
    entityId: gstReturn.id,
    payload: {
      period: gstReturn.period,
      returnType: gstReturn.returnType,
      outwardTax,
      inwardTax,
      netLiability,
      invoiceCount: invoices.length,
      purchaseBillCount: purchaseBills.length,
      eInvoiceEligible: eligibleEInvoice.length,
      eWayBillEligible: eligibleEWayBill.length
    }
  });

  emitTenantSocketEvent(input.tenantId, "gst:update", {
    tenantId: input.tenantId,
    action: "return.drafted",
    returnId: gstReturn.id,
    source: "workflow:gst_filing_to_compliance"
  });

  return {
    returnId: updatedReturn.id,
    period: updatedReturn.period,
    returnType: updatedReturn.returnType,
    outwardTax,
    inwardTax,
    netLiability,
    invoiceCount: invoices.length,
    purchaseBillCount: purchaseBills.length,
    eInvoiceEligible: eligibleEInvoice.length,
    eWayBillEligible: eligibleEWayBill.length
  };
}
