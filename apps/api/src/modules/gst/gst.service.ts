import { prisma } from "../../lib/prisma";
import type { RequestSession } from "../../types/fastify";
import type { CreateGstReturnInput, ExportGstQueryInput, UpdateGstReturnInput } from "./gst.schema";

type GstAccountingLine = {
  accountId: string;
  code: string;
  name: string;
  category: string;
  debit: number;
  credit: number;
  balance: number;
};

type GstAccountingJournal = {
  reference: string;
  description: string;
  entryDate: string;
  debit: number;
  credit: number;
  lines: GstAccountingLine[];
};

type GstReturnAccountingSummary = {
  returnId: string;
  returnType: string;
  period: string;
  status: string;
  outwardTax: number;
  inwardTax: number;
  netLiability: number;
  references: string[];
  sourceCounts: {
    invoices: number;
    purchaseBills: number;
  };
  journalCount: number;
  totalDebit: number;
  totalCredit: number;
  netTaxPosted: number;
  liabilityVariance: number;
  accountLines: GstAccountingLine[];
  journals: GstAccountingJournal[];
};

function stringifyExportValue(value: unknown) {
  if (value === null || value === undefined) return "";
  if (typeof value === "string") return value;
  if (typeof value === "number" || typeof value === "boolean") return String(value);
  return JSON.stringify(value);
}

function toCsv(rows: Array<Record<string, unknown>>) {
  if (!rows.length) return "";
  const headers = Array.from(
    rows.reduce((set, row) => {
      Object.keys(row).forEach((key) => set.add(key));
      return set;
    }, new Set<string>())
  );
  const escape = (value: unknown) => `"${stringifyExportValue(value).replace(/"/g, "\"\"")}"`;
  return [headers.join(","), ...rows.map((row) => headers.map((header) => escape(row[header])).join(","))].join("\n");
}

export const gstService = {
  async listReturns(session: RequestSession) {
    const db = prisma;
    return db.gstReturn.findMany({ where: { tenantId: session.tenant.id }, orderBy: { period: "desc" } });
  },
  async getSummary(session: RequestSession) {
    const db = prisma;

    const [statusCounts, totals, latestReturn] = await Promise.all([
      db.gstReturn.groupBy({
        by: ['status'],
        where: { tenantId: session.tenant.id },
        _count: { _all: true },
      }),
      db.gstReturn.aggregate({
        where: { tenantId: session.tenant.id },
        _sum: {
          outwardTax: true,
          inwardTax: true,
          netLiability: true,
        },
        _count: { _all: true },
      }),
      db.gstReturn.findFirst({
        where: { tenantId: session.tenant.id },
        orderBy: { period: "desc" },
        select: { period: true }
      })
    ]);

    const draftReturns = statusCounts.find(c => c.status === "DRAFT")?._count._all || 0;
    const filedReturns = statusCounts.find(c => c.status === "FILED")?._count._all || 0;
    const pendingReturns = totals._count._all - filedReturns;

    return {
      totalReturns: totals._count._all,
      draftReturns,
      filedReturns,
      pendingReturns,
      totalOutwardTax: totals._sum.outwardTax || 0,
      totalInputCredit: totals._sum.inwardTax || 0,
      totalNetLiability: totals._sum.netLiability || 0,
      latestPeriod: latestReturn?.period ?? null
    };
  },
  async calculateGstr3b(session: RequestSession, period: string) {
    const db = prisma;
    const periodStart = new Date(`${period}-01T00:00:00.000Z`);
    const periodEnd = new Date(periodStart);
    periodEnd.setUTCMonth(periodEnd.getUTCMonth() + 1);

    const [invoices, purchaseOrders] = await Promise.all([
      db.invoice.findMany({
        where: {
          tenantId: session.tenant.id,
          issuedAt: { gte: periodStart, lt: periodEnd },
          status: { not: "VOID" }
        },
        include: { items: true }
      }),
      db.purchaseOrder.findMany({
        where: {
          tenantId: session.tenant.id,
          orderDate: { gte: periodStart, lt: periodEnd },
          status: { not: "CLOSED" }
        },
        include: { lines: true }
      })
    ]);

    const outwardTaxableValue = invoices.reduce((sum: number, invoice: any) => sum + invoice.subtotal, 0);
    const outwardTax = invoices.reduce((sum: number, invoice: any) => sum + invoice.taxAmount, 0);
    const inwardTaxableValue = purchaseOrders.reduce(
      (sum: number, order: any) => sum + (order.subtotal ?? (order.lines?.reduce((lineSum: number, line: any) => lineSum + (line.quantity * line.unitPrice), 0) ?? 0)),
      0
    );
    const inwardTax = purchaseOrders.reduce(
      (sum: number, order: any) => sum + (order.taxAmount ?? (order.lines?.reduce((lineSum: number, line: any) => lineSum + ((line.quantity * line.unitPrice) * (line.taxRate / 100)), 0) ?? 0)),
      0
    );

    return {
      returnType: "GSTR-3B",
      period,
      outwardSupplies: {
        taxableValue: outwardTaxableValue,
        taxAmount: outwardTax,
        invoiceCount: invoices.length
      },
      inputTaxCredit: {
        taxableValue: inwardTaxableValue,
        taxAmount: inwardTax,
        purchaseOrderCount: purchaseOrders.length
      },
      netLiability: Math.max(0, outwardTax - inwardTax)
    };
  },
  async getComplianceDrafts(session: RequestSession, period: string) {
    const db = prisma;
    const periodStart = new Date(`${period}-01T00:00:00.000Z`);
    const periodEnd = new Date(periodStart);
    periodEnd.setUTCMonth(periodEnd.getUTCMonth() + 1);

    const invoices = await db.invoice.findMany({
      where: {
        tenantId: session.tenant.id,
        issuedAt: { gte: periodStart, lt: periodEnd },
        status: { not: "VOID" }
      },
      select: {
        id: true,
        invoiceNumber: true,
        customerName: true,
        customerEmail: true,
        totalAmount: true,
        taxAmount: true,
        issuedAt: true
      },
      orderBy: { issuedAt: "desc" }
    });

    const eligibleEInvoice = invoices.filter((invoice: any) => invoice.totalAmount >= 50000);
    const eligibleEWayBill = invoices.filter((invoice: any) => invoice.totalAmount >= 50000);

    return {
      period,
      eInvoice: {
        eligibleCount: eligibleEInvoice.length,
        taxableValue: eligibleEInvoice.reduce((sum: number, invoice: any) => sum + invoice.totalAmount, 0),
        sampleRefs: eligibleEInvoice.slice(0, 5).map((invoice: any) => ({
          invoiceId: invoice.id,
          invoiceNumber: invoice.invoiceNumber,
          customerName: invoice.customerName,
          totalAmount: invoice.totalAmount,
          irnStatus: "DRAFT_READY"
        }))
      },
      eWayBill: {
        eligibleCount: eligibleEWayBill.length,
        taxableValue: eligibleEWayBill.reduce((sum: number, invoice: any) => sum + invoice.totalAmount, 0),
        sampleRefs: eligibleEWayBill.slice(0, 5).map((invoice: any) => ({
          invoiceId: invoice.id,
          invoiceNumber: invoice.invoiceNumber,
          customerName: invoice.customerName,
          totalAmount: invoice.totalAmount,
          ewbStatus: "DRAFT_READY"
        }))
      }
    };
  },
  async getReturnAccountingSummary(session: RequestSession, returnId: string) {
    const db = prisma;
    const gstReturn = await db.gstReturn.findFirst({
      where: {
        id: returnId,
        tenantId: session.tenant.id
      }
    });

    if (!gstReturn) {
      throw new Error("GST return not found.");
    }

    const periodStart = new Date(`${gstReturn.period}-01T00:00:00.000Z`);
    const periodEnd = new Date(periodStart);
    periodEnd.setUTCMonth(periodEnd.getUTCMonth() + 1);

    const [invoices, purchaseBills] = await Promise.all([
      db.invoice.findMany({
        where: {
          tenantId: session.tenant.id,
          issuedAt: { gte: periodStart, lt: periodEnd },
          taxAmount: { gt: 0 },
          status: { not: "VOID" }
        },
        select: {
          invoiceNumber: true
        }
      }),
      db.purchaseBill.findMany({
        where: {
          tenantId: session.tenant.id,
          postedAt: { gte: periodStart, lt: periodEnd },
          taxAmount: { gt: 0 },
          status: { not: "VOIDED" },
          booksReference: { not: null }
        },
        select: {
          booksReference: true
        }
      })
    ]);

    const references = Array.from(
      new Set(
        [
          ...invoices.map((invoice: any) => String(invoice.invoiceNumber ?? "").trim()),
          ...purchaseBills.map((bill: any) => String(bill.booksReference ?? "").trim())
        ].filter((value): value is string => value.length > 0)
      )
    );

    const entries = references.length
      ? await db.ledgerEntry.findMany({
          where: {
            tenantId: session.tenant.id,
            reference: { in: references }
          },
          include: {
            account: true
          },
          orderBy: [{ entryDate: "desc" }, { createdAt: "desc" }]
        })
      : [];

    const journalGroups = new Map<string, GstAccountingJournal>();
    const accountGroups = new Map<string, GstAccountingLine>();

    for (const entry of entries as any[]) {
      const journalKey = [entry.reference ?? gstReturn.period, entry.description, new Date(entry.entryDate).toISOString()].join("|");
      const journal = journalGroups.get(journalKey) ?? {
        reference: entry.reference ?? gstReturn.period,
        description: entry.description,
        entryDate: new Date(entry.entryDate).toISOString(),
        debit: 0,
        credit: 0,
        lines: [] as GstAccountingLine[]
      };

      const line: GstAccountingLine = {
        accountId: entry.account.id,
        code: entry.account.code,
        name: entry.account.name,
        category: entry.account.category,
        debit: entry.debit,
        credit: entry.credit,
        balance: entry.account.balance
      };

      journal.debit += entry.debit;
      journal.credit += entry.credit;
      journal.lines.push(line);
      journalGroups.set(journalKey, journal);

      const account = accountGroups.get(entry.account.id) ?? {
        accountId: entry.account.id,
        code: entry.account.code,
        name: entry.account.name,
        category: entry.account.category,
        debit: 0,
        credit: 0,
        balance: entry.account.balance
      };
      account.debit += entry.debit;
      account.credit += entry.credit;
      account.balance = entry.account.balance;
      accountGroups.set(entry.account.id, account);
    }

    const gstAccountLines = Array.from(accountGroups.values()).filter((line) => /gst/i.test(`${line.code} ${line.name}`));
    const netTaxPosted = gstAccountLines.reduce((sum, line) => sum + line.credit - line.debit, 0);

    return {
      returnId: gstReturn.id,
      returnType: gstReturn.returnType,
      period: gstReturn.period,
      status: gstReturn.status,
      outwardTax: gstReturn.outwardTax,
      inwardTax: gstReturn.inwardTax,
      netLiability: gstReturn.netLiability,
      references,
      sourceCounts: {
        invoices: invoices.length,
        purchaseBills: purchaseBills.length
      },
      journalCount: journalGroups.size,
      totalDebit: entries.reduce((sum: number, entry: any) => sum + entry.debit, 0),
      totalCredit: entries.reduce((sum: number, entry: any) => sum + entry.credit, 0),
      netTaxPosted,
      liabilityVariance: gstReturn.netLiability - netTaxPosted,
      accountLines: Array.from(accountGroups.values()).sort((left, right) => left.code.localeCompare(right.code)),
      journals: Array.from(journalGroups.values())
    } satisfies GstReturnAccountingSummary;
  },
  async exportData(session: RequestSession, query: ExportGstQueryInput) {
    const returns = await this.listReturns(session);
    const summary = await this.getSummary(session);
    const period = query.period ?? returns[0]?.period ?? new Date().toISOString().slice(0, 7);
    const [preview, drafts] = await Promise.all([
      this.calculateGstr3b(session, period),
      this.getComplianceDrafts(session, period)
    ]);

    if (query.format === "json") {
      return {
        format: "json",
        generatedAt: new Date().toISOString(),
        data: {
          summary,
          period,
          preview,
          drafts,
          returns
        }
      };
    }

    const rows = [
      ...returns.map((item: any) => ({
        section: "RETURN",
        period: item.period,
        returnType: item.returnType,
        status: item.status,
        outwardTax: item.outwardTax,
        inwardTax: item.inwardTax,
        netLiability: item.netLiability
      })),
      ...drafts.eInvoice.sampleRefs.map((item: any) => ({
        section: "E_INVOICE_DRAFT",
        period,
        invoiceNumber: item.invoiceNumber,
        customerName: item.customerName,
        totalAmount: item.totalAmount,
        status: item.irnStatus
      })),
      ...drafts.eWayBill.sampleRefs.map((item: any) => ({
        section: "E_WAY_DRAFT",
        period,
        invoiceNumber: item.invoiceNumber,
        customerName: item.customerName,
        totalAmount: item.totalAmount,
        status: item.ewbStatus
      }))
    ];

    return {
      format: "csv",
      generatedAt: new Date().toISOString(),
      summary,
      data: toCsv(rows)
    };
  },
  async createReturn(session: RequestSession, input: CreateGstReturnInput) {
    const db = prisma;
    const autoCalculated =
      String(input.returnType).toUpperCase() === "GSTR-3B" &&
      input.outwardTax === 0 &&
      input.inwardTax === 0
        ? await this.calculateGstr3b(session, input.period)
        : null;
    const created = await db.gstReturn.create({
      data: {
        tenantId: session.tenant.id,
        returnType: input.returnType,
        period: input.period,
        outwardTax: autoCalculated?.outwardSupplies.taxAmount ?? input.outwardTax,
        inwardTax: autoCalculated?.inputTaxCredit.taxAmount ?? input.inwardTax,
        netLiability: autoCalculated?.netLiability ?? input.outwardTax - input.inwardTax
      }
    });
    await prisma.auditLog.create({ data: { tenantId: session.tenant.id, actorId: session.user.id, action: "gst.return.create", entityType: "gst_return", entityId: created.id } });
    return created;
  },
  async updateReturn(session: RequestSession, returnId: string, input: UpdateGstReturnInput) {
    const db = prisma;
    const updated = await db.gstReturn.update({ where: { id: returnId }, data: { status: input.status, filedAt: input.filedAt ? new Date(input.filedAt) : undefined } });
    await prisma.auditLog.create({ data: { tenantId: session.tenant.id, actorId: session.user.id, action: "gst.return.update", entityType: "gst_return", entityId: updated.id } });
    return updated;
  },
  async listPortalAdapters(session: RequestSession) {
    const integrations = await prisma.tenantIntegration.findMany({
      where: {
        tenantId: session.tenant.id,
        provider: { in: ["NIC", "CLEAR_TAX", "RAZORPAYX"] },
        integrationType: "TAX"
      },
      orderBy: { updatedAt: "desc" }
    });
    return {
      items: integrations.map((item: any) => ({
        id: item.id,
        provider: item.provider,
        name: item.name,
        status: item.status,
        gstin: (item.credentialsJson as Record<string, unknown> | undefined)?.gstin ?? null,
        lastVerifiedAt: item.lastVerifiedAt
      })),
      total: integrations.length
    };
  },
  async createPortalAdapter(session: RequestSession, input: import("./gst.schema").CreateGstPortalAdapterInput) {
    const existing = await prisma.tenantIntegration.findFirst({
      where: {
        tenantId: session.tenant.id,
        provider: input.provider,
        integrationType: "TAX"
      }
    });
    if (existing) {
      throw new Error("GST portal adapter for this provider already exists.");
    }
    const created = await prisma.tenantIntegration.create({
      data: {
        tenantId: session.tenant.id,
        provider: input.provider,
        integrationType: "TAX",
        name: `${input.provider} GST Portal`,
        credentialsJson: { ...(input.credentialsJson ?? {}), gstin: input.gstin },
        createdBy: session.user.id
      }
    });
    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "gst.portal_adapter.create",
        entityType: "tenant_integration",
        entityId: created.id
      }
    });
    return created;
  },
  async syncPortalAdapter(session: RequestSession, adapterId: string, input: import("./gst.schema").GstPortalSyncInput) {
    const adapter = await prisma.tenantIntegration.findFirst({
      where: { id: adapterId, tenantId: session.tenant.id }
    });
    if (!adapter) {
      throw new Error("GST portal adapter not found.");
    }
    const returns = await prisma.gstReturn.findMany({
      where: { tenantId: session.tenant.id, period: input.period }
    });
    await prisma.tenantIntegration.update({
      where: { id: adapter.id },
      data: { lastVerifiedAt: new Date() }
    });
    return {
      adapterId: adapter.id,
      provider: adapter.provider,
      period: input.period,
      syncedReturns: returns.length,
      returnTypes: input.returnTypes
    };
  },
  async reconcile(session: RequestSession, input: import("./gst.schema").GstReconcileInput) {
    const db = prisma;
    const periodStart = new Date(`${input.period}-01T00:00:00.000Z`);
    const periodEnd = new Date(periodStart);
    periodEnd.setUTCMonth(periodEnd.getUTCMonth() + 1);

    const [gstReturns, invoices, purchaseOrders, ledgerEntries] = await Promise.all([
      db.gstReturn.findMany({ where: { tenantId: session.tenant.id, period: input.period } }),
      db.invoice.findMany({
        where: {
          tenantId: session.tenant.id,
          issuedAt: { gte: periodStart, lt: periodEnd },
          status: { not: "VOID" }
        },
        include: { items: true }
      }),
      db.purchaseOrder.findMany({
        where: {
          tenantId: session.tenant.id,
          orderDate: { gte: periodStart, lt: periodEnd },
          status: { not: "CLOSED" }
        },
        include: { lines: true }
      }),
      db.ledgerEntry.findMany({
        where: {
          tenantId: session.tenant.id,
          entryDate: { gte: periodStart, lt: periodEnd },
          reference: { startsWith: "GST" }
        }
      })
    ]);

    const booksOutwardTax = invoices.reduce((sum: number, inv: any) => sum + inv.taxAmount, 0);
    const booksInwardTax = purchaseOrders.reduce(
      (sum: number, order: any) => sum + (order.taxAmount ?? 0),
      0
    );

    const reconciledReturns = gstReturns.map((ret: any) => {
      const outwardDiff = Math.abs(ret.outwardTax - booksOutwardTax);
      const inwardDiff = Math.abs(ret.inwardTax - booksInwardTax);
      return {
        returnId: ret.id,
        returnType: ret.returnType,
        period: ret.period,
        outwardTax: ret.outwardTax,
        booksOutwardTax,
        outwardDiff,
        outwardReconciled: outwardDiff <= input.tolerance,
        inwardTax: ret.inwardTax,
        booksInwardTax,
        inwardDiff,
        inwardReconciled: inwardDiff <= input.tolerance
      };
    });

    return {
      period: input.period,
      tolerance: input.tolerance,
      booksOutwardTax,
      booksInwardTax,
      returns: reconciledReturns,
      overallReconciled: reconciledReturns.every((r: any) => r.outwardReconciled && r.inwardReconciled)
    };
  },
  async fileReturn(session: RequestSession, returnId: string, input: import("./gst.schema").GstFilingFlowInput) {
    const db = prisma;
    const gstReturn = await db.gstReturn.findFirst({
      where: { id: returnId, tenantId: session.tenant.id }
    });
    if (!gstReturn) {
      throw new Error("GST return not found.");
    }
    if (input.action === "INITIATE") {
      const updated = await db.gstReturn.update({
        where: { id: gstReturn.id },
        data: { status: "FILING_INITIATED" }
      });
      await prisma.auditLog.create({
        data: {
          tenantId: session.tenant.id,
          actorId: session.user.id,
          action: "gst.return.file.initiate",
          entityType: "gst_return",
          entityId: updated.id
        }
      });
      return updated;
    }
    if (input.action === "SUBMIT") {
      const updated = await db.gstReturn.update({
        where: { id: gstReturn.id },
        data: { status: "SUBMITTED" }
      });
      await prisma.auditLog.create({
        data: {
          tenantId: session.tenant.id,
          actorId: session.user.id,
          action: "gst.return.file.submit",
          entityType: "gst_return",
          entityId: updated.id
        }
      });
      return updated;
    }
    if (input.action === "ACKNOWLEDGE") {
      const updated = await db.gstReturn.update({
        where: { id: gstReturn.id },
        data: { status: "FILED", filedAt: new Date() }
      });
      await prisma.auditLog.create({
        data: {
          tenantId: session.tenant.id,
          actorId: session.user.id,
          action: "gst.return.file.acknowledge",
          entityType: "gst_return",
          entityId: updated.id,
          payload: JSON.stringify({ ackNumber: input.ackNumber, filedVia: input.filedVia })
        }
      });
      return updated;
    }
    return gstReturn;
  },
  async listEInvoices(session: RequestSession) {
    const db = prisma;
    const invoices = await db.invoice.findMany({
      where: { tenantId: session.tenant.id, status: { not: "VOID" } },
      orderBy: { issuedAt: "desc" },
      take: 100
    });
    return {
      items: invoices
        .filter((inv: any) => inv.totalAmount >= 50000)
        .map((inv: any) => ({
          invoiceId: inv.id,
          invoiceNumber: inv.invoiceNumber,
          customerName: inv.customerName,
          totalAmount: inv.totalAmount,
          irnStatus: (inv as any).irnStatus ?? "DRAFT",
          irn: (inv as any).irn ?? null,
          eligible: true
        })),
      total: invoices.filter((inv: any) => inv.totalAmount >= 50000).length
    };
  },
  async createEInvoice(session: RequestSession, input: import("./gst.schema").GstEInvoiceInput) {
    const db = prisma;
    const invoice = await db.invoice.findFirst({
      where: { id: input.invoiceId, tenantId: session.tenant.id }
    });
    if (!invoice) {
      throw new Error("Invoice not found.");
    }
    await db.invoice.update({
      where: { id: invoice.id },
      data: { notes: `E-INVOICE|${input.status}|${input.irn ?? ""}|${input.cancelReason ?? ""}` }
    });
    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "gst.e_invoice.create",
        entityType: "invoice",
        entityId: invoice.id,
        payload: JSON.stringify(input)
      }
    });
    return {
      invoiceId: invoice.id,
      invoiceNumber: invoice.invoiceNumber,
      status: input.status,
      irn: input.irn ?? null
    };
  },
  async listEWayBills(session: RequestSession) {
    const db = prisma;
    const invoices = await db.invoice.findMany({
      where: { tenantId: session.tenant.id, status: { not: "VOID" } },
      orderBy: { issuedAt: "desc" },
      take: 100
    });
    return {
      items: invoices
        .filter((inv: any) => inv.totalAmount >= 50000)
        .map((inv: any) => ({
          invoiceId: inv.id,
          invoiceNumber: inv.invoiceNumber,
          customerName: inv.customerName,
          totalAmount: inv.totalAmount,
          ewbStatus: (inv as any).ewbStatus ?? "DRAFT",
          ewbNumber: (inv as any).ewbNumber ?? null,
          eligible: true
        })),
      total: invoices.filter((inv: any) => inv.totalAmount >= 50000).length
    };
  },
  async createEWayBill(session: RequestSession, input: import("./gst.schema").GstEWayBillInput) {
    const db = prisma;
    const invoice = await db.invoice.findFirst({
      where: { id: input.invoiceId, tenantId: session.tenant.id }
    });
    if (!invoice) {
      throw new Error("Invoice not found.");
    }
    await db.invoice.update({
      where: { id: invoice.id },
      data: { notes: `E-WAY|${input.status}|${input.ewbNumber ?? ""}|${input.transportMode ?? ""}|${input.distanceKm ?? ""}` }
    });
    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "gst.e_way_bill.create",
        entityType: "invoice",
        entityId: invoice.id,
        payload: JSON.stringify(input)
      }
    });
    return {
      invoiceId: invoice.id,
      invoiceNumber: invoice.invoiceNumber,
      status: input.status,
      ewbNumber: input.ewbNumber ?? null
    };
  }
};
