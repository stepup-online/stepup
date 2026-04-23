import { prisma } from "../../lib/prisma";
import type { RequestSession } from "../../types/fastify";
import { atmaIngestService } from "../atma/atma-ingest.service";
import { inventoryService } from "../inventory/inventory.service";
import { getThreeWayMatch } from "./purchase.matching";
import type {
  CreatePurchaseBillInput,
  CreatePurchaseOrderInput,
  CreatePurchaseRfqInput,
  CreateVendorInput,
  ListPurchaseOrdersQueryInput,
  PurchaseOpsQueryInput,
  RecordPurchaseBillPaymentInput,
  ReceivePurchaseOrderInput,
  UpdatePurchaseBillInput,
  UpdatePurchaseRfqStatusInput,
  UpdatePurchaseOrderStatusInput
} from "./purchase.schema";

const DEFAULT_PURCHASE_EXPENSE_ACCOUNT = {
  code: "5000",
  name: "Purchases Expense",
  type: "OPERATING_EXPENSE",
  category: "EXPENSE"
};
const DEFAULT_INPUT_GST_ACCOUNT = {
  code: "1400",
  name: "Input GST Receivable",
  type: "CURRENT_ASSET",
  category: "ASSET"
};
const DEFAULT_AP_ACCOUNT = {
  code: "2000",
  name: "Accounts Payable",
  type: "CURRENT_LIABILITY",
  category: "LIABILITY"
};

async function ensureBookAccount(
  session: RequestSession,
  input: { code: string; name: string; type: string; category: string }
) {
  const db = prisma as any;
  const existing = await db.bookAccount.findFirst({
    where: {
      tenantId: session.tenant.id,
      code: input.code
    }
  });

  if (existing) {
    return existing;
  }

  return db.bookAccount.create({
    data: {
      tenantId: session.tenant.id,
      code: input.code,
      name: input.name,
      type: input.type,
      category: input.category
    }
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
    data: {
      tenantId,
      accountId,
      description,
      reference,
      debit,
      credit
    }
  });

  await tx.bookAccount.update({
    where: { id: accountId },
    data: {
      balance: {
        increment: debit - credit
      }
    }
  });
}

async function postPurchaseBillVerification(tx: any, session: RequestSession, bill: any) {
  const reference = `PURCHASE-BILL-${bill.id}`;
  const postingTimestamp = bill.postedAt ?? new Date();
  const claimed = await (tx as any).purchaseBill.updateMany({
    where: {
      id: bill.id,
      tenantId: session.tenant.id,
      postedAt: null,
      status: "VERIFIED",
      matchingStatus: "MATCHED"
    },
    data: {
      booksReference: reference,
      postedAt: postingTimestamp
    }
  });

  if (claimed.count === 0) {
    return;
  }

  const [expenseAccount, inputGstAccount, payableAccount] = await Promise.all([
    ensureBookAccount(session, DEFAULT_PURCHASE_EXPENSE_ACCOUNT),
    ensureBookAccount(session, DEFAULT_INPUT_GST_ACCOUNT),
    ensureBookAccount(session, DEFAULT_AP_ACCOUNT)
  ]);

  const description = `Purchase bill verified: ${bill.invoiceNumber}`;
  if (bill.subtotal > 0) {
    await postLedgerEntry(
      tx,
      session.tenant.id,
      expenseAccount.id,
      description,
      reference,
      bill.subtotal,
      0
    );
  }

  if (bill.taxAmount > 0) {
    await postLedgerEntry(
      tx,
      session.tenant.id,
      inputGstAccount.id,
      description,
      reference,
      bill.taxAmount,
      0
    );
  }

  await postLedgerEntry(
    tx,
    session.tenant.id,
    payableAccount.id,
    description,
    reference,
    0,
    bill.totalAmount
  );
}

async function reversePurchaseBillVerification(tx: any, session: RequestSession, bill: any) {
  const originalReference = `PURCHASE-BILL-${bill.id}`;
  const reversalReference = `PURCHASE-BILL-VOID-${bill.id}`;
  const reversalTimestamp = bill.voidedAt ?? new Date();
  const claimed = await (tx as any).purchaseBill.updateMany({
    where: {
      id: bill.id,
      tenantId: session.tenant.id,
      postedAt: { not: null },
      booksReference: originalReference
    },
    data: {
      postedAt: null,
      voidedAt: bill.status === "VOIDED" ? reversalTimestamp : bill.voidedAt
    }
  });

  if (claimed.count === 0) {
    return;
  }

  const [expenseAccount, inputGstAccount, payableAccount] = await Promise.all([
    ensureBookAccount(session, DEFAULT_PURCHASE_EXPENSE_ACCOUNT),
    ensureBookAccount(session, DEFAULT_INPUT_GST_ACCOUNT),
    ensureBookAccount(session, DEFAULT_AP_ACCOUNT)
  ]);

  const description = `Purchase bill voided: ${bill.invoiceNumber}`;
  if (bill.subtotal > 0) {
    await postLedgerEntry(
      tx,
      session.tenant.id,
      expenseAccount.id,
      description,
      reversalReference,
      0,
      bill.subtotal
    );
  }

  if (bill.taxAmount > 0) {
    await postLedgerEntry(
      tx,
      session.tenant.id,
      inputGstAccount.id,
      description,
      reversalReference,
      0,
      bill.taxAmount
    );
  }

  await postLedgerEntry(
    tx,
    session.tenant.id,
    payableAccount.id,
    description,
    reversalReference,
    bill.totalAmount,
    0
  );
}

function mapOrder(order: any) {
  const orderedQuantity = (order.lines ?? []).reduce(
    (sum: number, line: any) => sum + (line.quantity ?? 0),
    0
  );
  const receivedQuantity = (order.lines ?? []).reduce(
    (sum: number, line: any) => sum + (line.receivedQuantity ?? 0),
    0
  );

  return {
    ...order,
    orderedQuantity,
    receivedQuantity,
    remainingQuantity: Math.max(0, orderedQuantity - receivedQuantity),
    receiptProgress: orderedQuantity > 0 ? receivedQuantity / orderedQuantity : 0,
    threeWayMatch: getThreeWayMatch(order),
    lines: (order.lines ?? []).map((line: any) => ({
      ...line,
      remainingQuantity: Math.max(0, line.quantity - (line.receivedQuantity ?? 0))
    }))
  };
}

export function buildPurchasePaymentControl(bills: any[]) {
  const liveBills = (bills ?? []).filter((bill: any) => bill.status !== "VOIDED");
  const payableBills = liveBills.filter((bill: any) => bill.status === "VERIFIED" && bill.matchingStatus === "MATCHED");
  const unpaidBills = payableBills.filter((bill: any) => bill.paymentStatus !== "PAID");
  const overdueBills = unpaidBills.filter(
    (bill: any) => bill.paymentDueDate && new Date(bill.paymentDueDate).getTime() < Date.now()
  );

  return {
    liveBills: liveBills.length,
    payableBills: payableBills.length,
    unpaidBills: unpaidBills.length,
    overdueBills: overdueBills.length,
    readyToPay: unpaidBills.length > 0
  };
}

export function normalizePurchaseApprovalRequired(input?: boolean | null) {
  return Boolean(input);
}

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

function buildPurchaseReadiness(order: any): PurchaseReadiness {
  const blockers: string[] = [];
  const warnings: string[] = [];
  const recommendedActions: string[] = [];
  const threeWay = order.threeWayMatch;

  if (!order.lines?.length) {
    blockers.push("Purchase order has no lines.");
  }

  if (order.status === "ORDERED" && !order.expectedDate) {
    warnings.push("Ordered PO has no expected delivery date.");
  }

  if (["APPROVED", "ORDERED", "PARTIALLY_RECEIVED", "RECEIVED"].includes(order.status) && !order.vendor?.email) {
    warnings.push("Vendor email is missing for this PO.");
  }

  if (order.approvalRequired && order.approvalStatus !== "APPROVED") {
    blockers.push("Purchase order requires approval before it can move forward.");
    recommendedActions.push("Record procurement approval before placing the order.");
  }

  if (order.status === "RECEIVED" && order.remainingQuantity > 0) {
    blockers.push("PO is marked received but still has remaining quantity.");
  }

  if (order.status === "CLOSED" && order.remainingQuantity > 0) {
    blockers.push("PO cannot close while quantity is still outstanding.");
  }

  if (order.status === "CLOSED" && threeWay?.status !== "MATCHED") {
    blockers.push("PO cannot close until the three-way match is complete.");
  }

  if (threeWay?.status === "EXCEPTION") {
    warnings.push("Three-way matching has unresolved exceptions.");
    recommendedActions.push("Resolve bill or receipt variance before closing.");
  }

  if (order.status === "PARTIALLY_RECEIVED") {
    warnings.push("PO is only partially received.");
    recommendedActions.push("Receive remaining stock or close with accepted variance.");
  }

  const paymentControl = buildPurchasePaymentControl(order.bills ?? []);
  if (paymentControl.unpaidBills > 0) {
    warnings.push(`${paymentControl.unpaidBills} verified vendor bills are still unpaid.`);
    recommendedActions.push("Record vendor payment after AP disbursement clears.");
  }
  if (paymentControl.overdueBills > 0) {
    warnings.push(`${paymentControl.overdueBills} vendor bills are overdue for payment.`);
    recommendedActions.push("Prioritize overdue AP payments to keep supplier obligations current.");
  }

  return {
    orderId: order.id,
    blockers,
    warnings,
    recommendedActions: Array.from(new Set(recommendedActions)),
    canOrder: blockers.length === 0 && ["DRAFT", "APPROVED"].includes(order.status),
    canClose: blockers.length === 0 && ["RECEIVED", "PARTIALLY_RECEIVED"].includes(order.status)
  };
}

export const purchaseService = {
  async listVendors(session: RequestSession) {
    const db = prisma as any;
    return db.vendor.findMany({
      where: { tenantId: session.tenant.id },
      orderBy: { updatedAt: "desc" }
    });
  },
  async listRfqs(session: RequestSession) {
    const db = prisma as any;
    return db.purchaseRfq.findMany({
      where: { tenantId: session.tenant.id },
      include: { vendor: true },
      orderBy: { updatedAt: "desc" }
    });
  },
  async listOrders(session: RequestSession, query?: ListPurchaseOrdersQueryInput) {
    const db = prisma as any;
    const orders = await db.purchaseOrder.findMany({
      where: {
        tenantId: session.tenant.id,
        ...(query?.status ? { status: query.status } : {}),
        ...(query?.q
          ? {
              OR: [
                { poNumber: { contains: query.q } },
                { notes: { contains: query.q } },
                { vendor: { name: { contains: query.q } } }
              ]
            }
          : {})
      },
      include: {
        vendor: true,
        lines: {
          include: {
            inventoryItem: true
          }
        },
        bills: {
          orderBy: { createdAt: "desc" }
        },
        receipts: {
          orderBy: { createdAt: "desc" }
        }
      },
      orderBy: { createdAt: "desc" }
    });

    const page = query?.page ?? 1;
    const pageSize = query?.pageSize ?? 12;
    const mapped = orders.map(mapOrder);
    return {
      items: mapped.slice((page - 1) * pageSize, page * pageSize),
      meta: {
        page,
        pageSize,
        total: mapped.length,
        hasNextPage: page * pageSize < mapped.length
      }
    };
  },
  async listReceipts(session: RequestSession, orderId: string) {
    const db = prisma as any;
    const order = await db.purchaseOrder.findFirst({
      where: {
        id: orderId,
        tenantId: session.tenant.id
      }
    });

    if (!order) {
      throw new Error("Purchase order not found.");
    }

    return db.purchaseReceipt.findMany({
      where: {
        tenantId: session.tenant.id,
        purchaseOrderId: orderId
      },
      orderBy: { createdAt: "desc" }
    });
  },
  async listBills(session: RequestSession, orderId: string) {
    const db = prisma as any;
    const order = await db.purchaseOrder.findFirst({
      where: {
        id: orderId,
        tenantId: session.tenant.id
      }
    });

    if (!order) {
      throw new Error("Purchase order not found.");
    }

    return db.purchaseBill.findMany({
      where: {
        tenantId: session.tenant.id,
        purchaseOrderId: orderId
      },
      orderBy: { createdAt: "desc" }
    });
  },
  async getBillSettlementSummary(session: RequestSession, billId: string) {
    const db = prisma as any;
    const bill = await db.purchaseBill.findFirst({
      where: {
        id: billId,
        tenantId: session.tenant.id
      }
    });

    if (!bill) {
      throw new Error("Purchase bill not found.");
    }

    const matchedLine = await db.bankStatementLine.findFirst({
      where: {
        tenantId: session.tenant.id,
        matchedEntityType: "PURCHASE_BILL",
        matchedEntityId: bill.id
      },
      include: {
        bankAccount: true,
        statementImport: true
      },
      orderBy: { txnDate: "desc" }
    });

    const ledgerReferences = Array.from(
      new Set(
        [bill.booksReference, matchedLine ? `BANK-RECON-${matchedLine.id}` : null].filter(
          (value): value is string => Boolean(value)
        )
      )
    );

    const ledgerEntries = ledgerReferences.length
      ? await db.ledgerEntry.findMany({
          where: {
            tenantId: session.tenant.id,
            reference: { in: ledgerReferences }
          },
          include: {
            account: true
          },
          orderBy: [{ entryDate: "desc" }, { createdAt: "desc" }]
        })
      : [];

    const journalGroups = new Map<string, PurchaseBillSettlementSummary["journals"][number]>();

    for (const entry of ledgerEntries as any[]) {
      const journalKey = [entry.reference ?? bill.booksReference ?? bill.invoiceNumber, entry.description, new Date(entry.entryDate).toISOString()].join("|");
      const journal = journalGroups.get(journalKey) ?? {
        reference: entry.reference ?? bill.booksReference ?? bill.invoiceNumber,
        description: entry.description,
        entryDate: new Date(entry.entryDate).toISOString(),
        debit: 0,
        credit: 0,
        lines: [] as PurchaseBillSettlementSummary["journals"][number]["lines"]
      };

      journal.debit += entry.debit;
      journal.credit += entry.credit;
      journal.lines.push({
        accountId: entry.account.id,
        code: entry.account.code,
        name: entry.account.name,
        category: entry.account.category,
        debit: entry.debit,
        credit: entry.credit,
        balance: entry.account.balance
      });
      journalGroups.set(journalKey, journal);
    }

    return {
      billId: bill.id,
      invoiceNumber: bill.invoiceNumber,
      status: bill.status,
      matchingStatus: bill.matchingStatus,
      booksReference: bill.booksReference ?? null,
      settledAt: bill.settledAt ? new Date(bill.settledAt).toISOString() : null,
      paymentStatus: bill.paymentStatus ?? "UNPAID",
      paymentDueDate: bill.paymentDueDate ? new Date(bill.paymentDueDate).toISOString() : null,
      paymentMethod: bill.paymentMethod ?? null,
      paymentReference: bill.paymentReference ?? null,
      paidOutAt: bill.paidOutAt ? new Date(bill.paidOutAt).toISOString() : null,
      matchedStatementLine: matchedLine
        ? {
            id: matchedLine.id,
            txnDate: new Date(matchedLine.txnDate).toISOString(),
            amount: matchedLine.amount,
            direction: matchedLine.direction,
            reference: matchedLine.reference ?? null,
            narration: matchedLine.narration,
            status: matchedLine.status,
            statementImportId: matchedLine.statementImportId,
            importPeriodLabel: matchedLine.statementImport.periodLabel,
            bankAccountName: matchedLine.bankAccount.name
          }
        : null,
      journals: Array.from(journalGroups.values()),
      totalDebit: ledgerEntries.reduce((sum: number, entry: any) => sum + entry.debit, 0),
      totalCredit: ledgerEntries.reduce((sum: number, entry: any) => sum + entry.credit, 0)
    } satisfies PurchaseBillSettlementSummary;
  },
  async getSummary(session: RequestSession) {
    const db = prisma as any;
    const [orders, rfqs] = await Promise.all([
      db.purchaseOrder.findMany({
        where: { tenantId: session.tenant.id },
        include: {
          lines: true,
          bills: true
        }
      }),
      db.purchaseRfq.findMany({ where: { tenantId: session.tenant.id } })
    ]);
    const vendors = await db.vendor.count({ where: { tenantId: session.tenant.id } });
    const mappedOrders = orders.map(mapOrder);
    return {
      totalVendors: vendors,
      totalOrders: mappedOrders.length,
      openOrders: mappedOrders.filter((order: any) => !["CLOSED", "CANCELLED"].includes(order.status)).length,
      totalRfqs: rfqs.length,
      quotedRfqs: rfqs.filter((rfq: any) => ["QUOTED", "SELECTED"].includes(rfq.status)).length,
      committedSpend: mappedOrders
        .filter((order: any) => order.status !== "CANCELLED")
        .reduce((sum: number, order: any) => sum + order.totalAmount, 0),
      matchedOrders: mappedOrders.filter((order: any) => order.threeWayMatch.status === "MATCHED").length,
      exceptionOrders: mappedOrders.filter((order: any) => order.threeWayMatch.status === "EXCEPTION").length
    };
  },
  async getOpsQueue(session: RequestSession, query?: PurchaseOpsQueryInput) {
    const db = prisma as any;
    const orders = await db.purchaseOrder.findMany({
      where: {
        tenantId: session.tenant.id,
        ...(query?.status ? { status: query.status } : {})
      },
      include: {
        vendor: true,
        lines: {
          include: {
            inventoryItem: true
          }
        },
        bills: {
          orderBy: { createdAt: "desc" }
        },
        receipts: {
          orderBy: { createdAt: "desc" }
        }
      },
      orderBy: { updatedAt: "desc" },
      take: 100
    });

    const items = orders
      .map((order: any) => {
        const mapped = mapOrder(order);
        const readiness = buildPurchaseReadiness(mapped);
        const reasons = [...readiness.blockers, ...readiness.warnings];

        if (!reasons.length) {
          return null;
        }

        return {
          id: mapped.id,
          poNumber: mapped.poNumber,
          vendorName: mapped.vendor?.name ?? "Unknown vendor",
          status: mapped.status,
          priority: readiness.blockers.length
            ? "CRITICAL"
            : mapped.threeWayMatch?.status === "EXCEPTION" || mapped.status === "PARTIALLY_RECEIVED"
              ? "HIGH"
              : "MEDIUM",
          reasons,
          totalAmount: mapped.totalAmount
        } satisfies PurchaseOpsItem;
      })
      .filter((item: PurchaseOpsItem | null): item is PurchaseOpsItem => Boolean(item))
      .sort((left: PurchaseOpsItem, right: PurchaseOpsItem) => {
        const rank = { CRITICAL: 0, HIGH: 1, MEDIUM: 2 };
        return rank[left.priority] - rank[right.priority];
      });

    return {
      items,
      total: items.length,
      critical: items.filter((item: PurchaseOpsItem) => item.priority === "CRITICAL").length,
      high: items.filter((item: PurchaseOpsItem) => item.priority === "HIGH").length,
      medium: items.filter((item: PurchaseOpsItem) => item.priority === "MEDIUM").length
    };
  },
  async getOrderReadiness(session: RequestSession, orderId: string) {
    const db = prisma as any;
    const order = await db.purchaseOrder.findFirst({
      where: {
        id: orderId,
        tenantId: session.tenant.id
      },
      include: {
        vendor: true,
        lines: {
          include: {
            inventoryItem: true
          }
        },
        bills: {
          orderBy: { createdAt: "desc" }
        },
        receipts: {
          orderBy: { createdAt: "desc" }
        }
      }
    });

    if (!order) {
      throw new Error("Purchase order not found.");
    }

    return buildPurchaseReadiness(mapOrder(order));
  },
  async listVendorScorecards(session: RequestSession) {
    const db = prisma as any;
    const vendors = await db.vendor.findMany({
      where: { tenantId: session.tenant.id },
      include: {
        purchaseOrders: {
          include: { lines: true }
        },
        rfqs: true
      },
      orderBy: { updatedAt: "desc" }
    });

    return vendors.map((vendor: any) => {
      const orders = vendor.purchaseOrders ?? [];
      const onTimeOrders = orders.filter((order: any) => {
        if (!order.expectedDate || !order.receivedAt) return false;
        return new Date(order.receivedAt) <= new Date(order.expectedDate);
      }).length;
      const fillRateBase = orders.reduce((sum: number, order: any) => sum + (order.lines ?? []).reduce((lineSum: number, line: any) => lineSum + (line.quantity ?? 0), 0), 0);
      const fillRateReceived = orders.reduce((sum: number, order: any) => sum + (order.lines ?? []).reduce((lineSum: number, line: any) => lineSum + (line.receivedQuantity ?? 0), 0), 0);

      return {
        id: vendor.id,
        name: vendor.name,
        status: vendor.status,
        orderCount: orders.length,
        rfqCount: (vendor.rfqs ?? []).length,
        totalSpend: orders.reduce((sum: number, order: any) => sum + order.totalAmount, 0),
        onTimeRate: orders.length ? Math.round((onTimeOrders / orders.length) * 100) : 0,
        fillRate: fillRateBase > 0 ? Math.round((fillRateReceived / fillRateBase) * 100) : 0
      };
    });
  },
  async createVendor(session: RequestSession, input: CreateVendorInput) {
    const db = prisma as any;
    const created = await db.vendor.create({
      data: {
        tenantId: session.tenant.id,
        createdBy: session.user.id,
        ...input
      }
    });
    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "purchase.vendor.create",
        entityType: "vendor",
        entityId: created.id
      }
    });
    return created;
  },
  async createRfq(session: RequestSession, input: CreatePurchaseRfqInput) {
    const db = prisma as any;
    const vendor = await db.vendor.findFirst({
      where: { id: input.vendorId, tenantId: session.tenant.id }
    });

    if (!vendor) {
      throw new Error("Vendor not found.");
    }

    return db.purchaseRfq.create({
      data: {
        tenantId: session.tenant.id,
        rfqNumber: input.rfqNumber,
        vendorId: input.vendorId,
        title: input.title,
        quotedAmount: input.quotedAmount,
        expectedDate: input.expectedDate ? new Date(input.expectedDate) : undefined,
        notes: input.notes,
        createdBy: session.user.id
      },
      include: { vendor: true }
    });
  },
  async createOrder(session: RequestSession, input: CreatePurchaseOrderInput) {
    const db = prisma as any;
    const vendor = await db.vendor.findFirst({
      where: { id: input.vendorId, tenantId: session.tenant.id }
    });

    if (!vendor) {
      throw new Error("Vendor not found.");
    }

    const subtotal = input.items.reduce((sum, item) => sum + item.quantity * item.unitPrice, 0);
    const taxAmount = input.items.reduce(
      (sum, item) => sum + item.quantity * item.unitPrice * (item.taxRate / 100),
      0
    );
    const totalAmount = subtotal + taxAmount;

    const created = await db.purchaseOrder.create({
      data: {
        tenantId: session.tenant.id,
        poNumber: input.poNumber,
        vendorId: input.vendorId,
        approvalRequired: normalizePurchaseApprovalRequired(input.approvalRequired),
        approvalStatus: normalizePurchaseApprovalRequired(input.approvalRequired) ? "PENDING" : "NOT_REQUIRED",
        expectedDate: input.expectedDate ? new Date(input.expectedDate) : undefined,
        notes: input.notes,
        subtotal,
        taxAmount,
        totalAmount,
        createdBy: session.user.id,
        lines: {
          create: input.items.map((item) => ({
            tenantId: session.tenant.id,
            description: item.description,
            inventoryItemId: item.inventoryItemId,
            quantity: item.quantity,
            unitPrice: item.unitPrice,
            taxRate: item.taxRate,
            lineTotal: item.quantity * item.unitPrice * (1 + item.taxRate / 100)
          }))
        }
      },
      include: { vendor: true, lines: true }
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "purchase.order.create",
        entityType: "purchase_order",
        entityId: created.id
      }
    });
    await atmaIngestService.addCompanyKnowledge(session, {
      sourceModule: "purchase",
      sourceRef: created.id,
      title: `Purchase order raised: ${created.poNumber}`,
      content: `Purchase order ${created.poNumber} was raised for ${created.vendor.name} with total value ${created.totalAmount}.${created.approvalRequired ? " Approval is required before ordering." : ""}`,
      tags: ["purchase", "vendor", "procurement"]
    });
    return created;
  },
  async createBill(session: RequestSession, orderId: string, input: CreatePurchaseBillInput) {
    const db = prisma as any;
    const order = await db.purchaseOrder.findFirst({
      where: { id: orderId, tenantId: session.tenant.id },
      include: {
        vendor: true,
        lines: {
          include: {
            inventoryItem: true
          }
        },
        bills: {
          orderBy: { createdAt: "desc" }
        }
      }
    });

    if (!order) {
      throw new Error("Purchase order not found.");
    }

    const projectedOrder = mapOrder({
      ...order,
      bills: [
        ...(order.bills ?? []),
        {
          invoiceNumber: input.invoiceNumber,
          totalAmount: input.totalAmount,
          status: "POSTED"
        }
      ]
    });

    const autoVerified = projectedOrder.threeWayMatch.status === "MATCHED";
    const created = await prisma.$transaction(async (tx) => {
      const bill = await (tx as any).purchaseBill.create({
        data: {
          tenantId: session.tenant.id,
          purchaseOrderId: order.id,
          invoiceNumber: input.invoiceNumber,
          invoiceDate: input.invoiceDate ? new Date(input.invoiceDate) : undefined,
          subtotal: input.subtotal,
          taxAmount: input.taxAmount,
          totalAmount: input.totalAmount,
          status: autoVerified ? "VERIFIED" : "REVIEW",
          matchingStatus: projectedOrder.threeWayMatch.status,
          matchingIssues: projectedOrder.threeWayMatch.issues,
          notes: input.notes,
          paymentDueDate: input.paymentDueDate ? new Date(input.paymentDueDate) : undefined,
          reviewedAt: autoVerified ? new Date() : undefined,
          reviewedBy: autoVerified ? session.user.id : undefined,
          createdBy: session.user.id
        }
      });

      if (bill.status === "VERIFIED" && bill.matchingStatus === "MATCHED") {
        await postPurchaseBillVerification(tx, session, bill);
      }

      return (tx as any).purchaseBill.findFirst({
        where: { id: bill.id }
      });
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "purchase.bill.create",
        entityType: "purchase_order",
        entityId: order.id,
        payload: JSON.stringify({
          invoiceNumber: created.invoiceNumber,
          totalAmount: created.totalAmount,
          matchingStatus: created.matchingStatus
        })
      }
    });

    return created;
  },
  async updateBill(session: RequestSession, billId: string, input: UpdatePurchaseBillInput) {
    const db = prisma as any;
    const existing = await db.purchaseBill.findFirst({
      where: { id: billId, tenantId: session.tenant.id },
      include: {
        purchaseOrder: {
          include: {
            lines: {
              include: {
                inventoryItem: true
              }
            },
            bills: {
              orderBy: { createdAt: "desc" }
            }
          }
        }
      }
    });

    if (!existing) {
      throw new Error("Purchase bill not found.");
    }

    if (existing.status === "VOIDED" && input.status !== "VOIDED") {
      throw new Error("Voided purchase bills cannot be reopened.");
    }

    const projectedOrder = mapOrder({
      ...existing.purchaseOrder,
      bills: (existing.purchaseOrder.bills ?? []).map((bill: any) =>
        bill.id === existing.id
          ? {
              ...bill,
              status: input.status
            }
          : bill
      )
    });

    const onlyVarianceIssue =
      projectedOrder.threeWayMatch.issues.length > 0 &&
      projectedOrder.threeWayMatch.issues.every((issue: string) =>
        issue.startsWith("Bill total differs from PO")
      ) &&
      projectedOrder.threeWayMatch.receiptComplete &&
      projectedOrder.threeWayMatch.allLinesLinked;

    let matchingStatus = existing.matchingStatus;
    let matchingIssues: string[] = Array.isArray(existing.matchingIssues)
      ? (existing.matchingIssues as string[])
      : [];

    if (input.status === "VOIDED") {
      matchingStatus = "VOIDED";
      matchingIssues = input.notes ? [input.notes] : ["Bill voided by finance reviewer."];
    } else if (input.status === "REVIEW") {
      matchingStatus = "EXCEPTION";
      matchingIssues = input.notes
        ? [input.notes, ...projectedOrder.threeWayMatch.issues]
        : projectedOrder.threeWayMatch.issues;
    } else if (input.status === "VERIFIED") {
      if (projectedOrder.threeWayMatch.status === "MATCHED") {
        matchingStatus = "MATCHED";
        matchingIssues = input.notes ? [input.notes] : [];
      } else if (input.varianceAccepted && onlyVarianceIssue) {
        matchingStatus = "MATCHED";
        matchingIssues = input.notes
          ? [input.notes, "Variance accepted by finance reviewer."]
          : ["Variance accepted by finance reviewer."];
      } else {
        matchingStatus = "EXCEPTION";
        matchingIssues = input.notes
          ? [input.notes, ...projectedOrder.threeWayMatch.issues]
          : projectedOrder.threeWayMatch.issues;
      }
    }

    if (input.status === "VERIFIED" && matchingStatus !== "MATCHED") {
      throw new Error("Purchase bills can only be verified when three-way matching succeeds.");
    }

    const nextVarianceAccepted = input.varianceAccepted ?? existing.varianceAccepted ?? false;
    const shouldPost = input.status === "VERIFIED" && matchingStatus === "MATCHED";
    const shouldReverse = Boolean(existing.postedAt) && !shouldPost;

    const updated = await prisma.$transaction(async (tx) => {
      const bill = await (tx as any).purchaseBill.update({
        where: { id: existing.id },
        data: {
          status: input.status,
          matchingStatus,
          matchingIssues,
          reviewedAt: new Date(),
          reviewedBy: session.user.id,
          resolutionNote: input.notes ?? existing.resolutionNote,
          varianceAccepted: nextVarianceAccepted,
          booksReference: existing.booksReference ?? `PURCHASE-BILL-${existing.id}`,
          voidedAt: input.status === "VOIDED" ? existing.voidedAt ?? new Date() : existing.voidedAt
        }
      });

      if (shouldReverse) {
        await reversePurchaseBillVerification(tx, session, {
          ...bill,
          postedAt: existing.postedAt,
          booksReference: existing.booksReference ?? `PURCHASE-BILL-${existing.id}`,
          voidedAt: input.status === "VOIDED" ? bill.voidedAt : existing.voidedAt
        });
      }

      if (shouldPost) {
        await postPurchaseBillVerification(tx, session, {
          ...bill,
          postedAt: existing.postedAt
        });
      }

      return (tx as any).purchaseBill.findFirst({
        where: { id: existing.id }
      });
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "purchase.bill.update",
        entityType: "purchase_bill",
        entityId: updated.id,
        payload: JSON.stringify({
          status: updated.status,
          matchingStatus: updated.matchingStatus,
          varianceAccepted: updated.varianceAccepted
        })
      }
    });

    return updated;
  },
  async recordBillPayment(session: RequestSession, billId: string, input: RecordPurchaseBillPaymentInput) {
    const db = prisma as any;
    const existing = await db.purchaseBill.findFirst({
      where: { id: billId, tenantId: session.tenant.id }
    });

    if (!existing) {
      throw new Error("Purchase bill not found.");
    }

    if (existing.status !== "VERIFIED" || existing.matchingStatus !== "MATCHED") {
      throw new Error("Only verified matched purchase bills can be marked paid.");
    }

    if (existing.paymentStatus === "PAID") {
      throw new Error("Purchase bill payment is already recorded.");
    }

    const paidOutAt = input.paidOutAt ? new Date(input.paidOutAt) : new Date();
    const updated = await db.purchaseBill.update({
      where: { id: existing.id },
      data: {
        paymentStatus: "PAID",
        paymentMethod: input.method,
        paymentReference: input.reference?.trim() || null,
        paymentNotes: input.notes?.trim() || null,
        paidOutAt,
        settledAt: existing.settledAt ?? paidOutAt
      }
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "purchase.bill.payment.recorded",
        entityType: "purchase_bill",
        entityId: updated.id,
        payload: JSON.stringify({
          paymentMethod: updated.paymentMethod,
          paymentReference: updated.paymentReference,
          paidOutAt: paidOutAt.toISOString()
        })
      }
    });

    return updated;
  },
  async updateOrderStatus(
    session: RequestSession,
    orderId: string,
    input: UpdatePurchaseOrderStatusInput
  ) {
    const db = prisma as any;
    const existing: any = await db.purchaseOrder.findFirst({
      where: { id: orderId, tenantId: session.tenant.id },
      include: {
        vendor: true,
        lines: {
          include: {
            inventoryItem: true
          }
        },
        bills: {
          orderBy: { createdAt: "desc" }
        },
        receipts: {
          orderBy: { createdAt: "desc" }
        }
      }
    });
    if (!existing) {
      throw new Error("Purchase order not found.");
    }

    const mapped = mapOrder(existing);
    const readiness = buildPurchaseReadiness(mapped);

    if (input.status === "ORDERED" && !readiness.canOrder) {
      throw new Error(readiness.blockers[0] ?? "Purchase order is not ready to order.");
    }

    if (input.status === "CLOSED" && !readiness.canClose) {
      throw new Error(readiness.blockers[0] ?? "Purchase order is not ready to close.");
    }

    if (input.status === "RECEIVED" && mapped.remainingQuantity > 0) {
      throw new Error("Purchase order cannot be marked received while quantity is still outstanding.");
    }

    if (input.status === "APPROVED" && existing.approvalRequired && existing.approvalStatus === "APPROVED") {
      throw new Error("Purchase order is already approved.");
    }

    const updated = await db.purchaseOrder.update({
      where: { id: orderId },
      data: {
        status: input.status,
        approvalStatus:
          input.status === "APPROVED"
            ? "APPROVED"
            : input.status === "DRAFT" && existing.approvalRequired
              ? "PENDING"
              : existing.approvalStatus,
        approvedAt: input.status === "APPROVED" ? new Date() : existing.approvedAt,
        approvedBy: input.status === "APPROVED" ? session.user.id : existing.approvedBy,
        approvalNotes: input.notes ?? existing.approvalNotes
      }
    });
    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "purchase.order.update",
        entityType: "purchase_order",
        entityId: updated.id,
        payload: JSON.stringify({
          status: updated.status,
          approvalStatus: updated.approvalStatus,
          notes: input.notes ?? null
        })
      }
    });
    return updated;
  },
  async receiveOrder(session: RequestSession, orderId: string, input: ReceivePurchaseOrderInput) {
    const db = prisma as any;
    const existing = await db.purchaseOrder.findFirst({
      where: { id: orderId, tenantId: session.tenant.id },
      include: {
        vendor: true,
        lines: {
          include: {
            inventoryItem: true
          }
        },
        bills: {
          orderBy: { createdAt: "desc" }
        }
      }
    });

    if (!existing) {
      throw new Error("Purchase order not found.");
    }

    if (["DRAFT", "CANCELLED", "CLOSED"].includes(existing.status)) {
      throw new Error("This purchase order is not ready for receiving.");
    }

    const lineMap = new Map<string, any>(
      existing.lines.map((line: any) => [line.id, line] as const)
    );

    const result = await prisma.$transaction(async (tx) => {
      const receivedLines: Array<{
        lineId: string;
        description: string;
        receivedQuantity: number;
        inventoryItemId: string;
        inventorySku: string;
      }> = [];

      for (const receipt of input.receipts) {
        const line = lineMap.get(receipt.lineId) as any | undefined;

        if (!line) {
          throw new Error("Receipt line does not belong to this purchase order.");
        }

        const remainingQuantity = Math.max(0, line.quantity - (line.receivedQuantity ?? 0));

        if (receipt.quantity > remainingQuantity) {
          throw new Error(`Receipt quantity exceeds remaining quantity for ${line.description}.`);
        }

        const inventoryItem = await inventoryService.ensureReceiptItem(
          session,
          {
            inventoryItemId: receipt.inventoryItemId ?? line.inventoryItemId ?? undefined,
            inventoryItem: receipt.inventoryItem
          },
          tx as never
        );

        await inventoryService.createMovementRecord(
          session,
          {
            inventoryItemId: inventoryItem.id,
            movementType: "IN",
            quantity: receipt.quantity,
            reference: existing.poNumber,
            notes: receipt.notes ?? `Received from PO ${existing.poNumber}`
          },
          tx as never
        );

        const updatedLine = await (tx as any).purchaseOrderLine.update({
          where: { id: line.id },
          data: {
            inventoryItemId: inventoryItem.id,
            receivedQuantity: {
              increment: receipt.quantity
            },
            lastReceivedAt: new Date()
          },
          include: {
            inventoryItem: true
          }
        });

        receivedLines.push({
          lineId: updatedLine.id,
          description: updatedLine.description,
          receivedQuantity: receipt.quantity,
          inventoryItemId: inventoryItem.id,
          inventorySku: inventoryItem.sku
        });
      }

      const refreshedLines = await (tx as any).purchaseOrderLine.findMany({
        where: {
          purchaseOrderId: existing.id
        }
      });

      const fullyReceived = refreshedLines.every(
        (line: any) => (line.receivedQuantity ?? 0) >= line.quantity
      );
      const anyReceived = refreshedLines.some((line: any) => (line.receivedQuantity ?? 0) > 0);
      const nextStatus = fullyReceived
        ? "RECEIVED"
        : anyReceived
          ? "PARTIALLY_RECEIVED"
          : existing.status;

      const receiptNumber = `GRN-${existing.poNumber}-${Date.now().toString().slice(-6)}`;

      const updatedOrder = await (tx as any).purchaseOrder.update({
        where: { id: existing.id },
        data: {
          status: nextStatus,
          receivedAt: fullyReceived ? new Date() : existing.receivedAt
        },
        include: {
          vendor: true,
          lines: {
            include: {
              inventoryItem: true
            }
          },
          bills: {
            orderBy: { createdAt: "desc" }
          }
        }
      });

      await (tx as any).purchaseReceipt.create({
        data: {
          tenantId: session.tenant.id,
          purchaseOrderId: updatedOrder.id,
          receiptNumber,
          receivedQuantity: receivedLines.reduce((sum: number, line) => sum + line.receivedQuantity, 0),
          lineSummaryJson: receivedLines,
          notes: `Receipt posted for ${existing.poNumber}`,
          createdBy: session.user.id
        }
      });

      await tx.auditLog.create({
        data: {
          tenantId: session.tenant.id,
          actorId: session.user.id,
          action: "purchase.order.receive",
          entityType: "purchase_order",
          entityId: updatedOrder.id,
          payload: JSON.stringify({
            poNumber: existing.poNumber,
            receipts: receivedLines
          })
        }
      });

      return updatedOrder;
    });

    await atmaIngestService.addCompanyKnowledge(session, {
      sourceModule: "purchase",
      sourceRef: result.id,
      title: `Purchase receipt processed: ${result.poNumber}`,
      content: `Purchase order ${result.poNumber} received into inventory with status ${result.status}.`,
      tags: ["purchase", "inventory", "receipt"]
    });

    return mapOrder(result);
  },
  async updateRfqStatus(session: RequestSession, rfqId: string, input: UpdatePurchaseRfqStatusInput) {
    const db = prisma as any;
    const existing = await db.purchaseRfq.findFirst({
      where: { id: rfqId, tenantId: session.tenant.id }
    });

    if (!existing) {
      throw new Error("Purchase RFQ not found.");
    }

    return db.purchaseRfq.update({
      where: { id: existing.id },
      data: { status: input.status }
    });
  }
};
