import { prisma } from "../../lib/prisma";
import { atmaIngestService } from "../atma/atma-ingest.service";
import type { RequestSession } from "../../types/fastify";
import type {
  CreatePayrollRunInput,
  ExportPayrollQueryInput,
  PayrollOpsQueryInput,
  RecordPayrollDisbursementInput,
  UpdatePayrollRunStatusInput
} from "./payroll.schema";

const db = prisma;
const PAYROLL_EXPENSE_ACCOUNT_CODE = "EXP-PAYROLL";
const PAYROLL_BANK_ACCOUNT_CODE = "1000";
const PAYROLL_PAYABLE_ACCOUNT_CODE = "LIAB-PAYROLL";
const PAYROLL_TDS_ACCOUNT_CODE = "LIAB-TDS";
const PAYROLL_PF_ACCOUNT_CODE = "LIAB-PF";
const PAYROLL_ESI_ACCOUNT_CODE = "LIAB-ESI";
const PAYROLL_PT_ACCOUNT_CODE = "LIAB-PT";
const PAYROLL_OTHER_DEDUCTIONS_ACCOUNT_CODE = "LIAB-OTHER-DEDUCTIONS";

function roundCurrency(value: number) {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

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

async function ensureBookAccount(
  tx: any,
  tenantId: string,
  createdBy: string,
  input: { code: string; name: string; type: string; category: string }
) {
  const existing = await tx.bookAccount.findFirst({
    where: {
      tenantId,
      code: input.code
    }
  });

  if (existing) {
    return existing;
  }

  return tx.bookAccount.create({
    data: {
      tenantId,
      code: input.code,
      name: input.name,
      type: input.type,
      category: input.category,
      createdBy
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
    {
      pf: 0,
      esi: 0,
      professionalTax: 0,
      tds: 0,
      other: 0,
      employerContributions: 0
    }
  );
}

export function buildPayrollStatutorySummary(items: Array<Record<string, unknown>>) {
  const liabilities = summarizePayrollLiabilities(items);
  const employeeCount = items.length;

  return {
    employeeCount,
    grossPay: roundCurrency(items.reduce((sum, item) => sum + Number(item.grossPay ?? 0), 0)),
    netPay: roundCurrency(items.reduce((sum, item) => sum + Number(item.netPay ?? 0), 0)),
    totalDeductions: roundCurrency(items.reduce((sum, item) => sum + Number(item.deductions ?? 0), 0)),
    employeeLiabilities: {
      pf: roundCurrency(items.reduce((sum, item) => sum + Number(item.pfEmployee ?? 0), 0)),
      esi: roundCurrency(items.reduce((sum, item) => sum + Number(item.esiEmployee ?? 0), 0)),
      professionalTax: roundCurrency(items.reduce((sum, item) => sum + Number(item.professionalTax ?? 0), 0)),
      tds: roundCurrency(items.reduce((sum, item) => sum + Number(item.tds ?? 0), 0)),
      other: roundCurrency(liabilities.other)
    },
    employerContributions: {
      pf: roundCurrency(items.reduce((sum, item) => sum + Number(item.pfEmployer ?? 0), 0)),
      esi: roundCurrency(items.reduce((sum, item) => sum + Number(item.esiEmployer ?? 0), 0))
    },
    employeeCoverage: {
      pf: items.filter((item) => Number(item.pfEmployee ?? 0) > 0).length,
      esi: items.filter((item) => Number(item.esiEmployee ?? 0) > 0).length,
      professionalTax: items.filter((item) => Number(item.professionalTax ?? 0) > 0).length,
      tds: items.filter((item) => Number(item.tds ?? 0) > 0).length
    },
    totalStatutoryLiability: roundCurrency(
      liabilities.pf + liabilities.esi + liabilities.professionalTax + liabilities.tds + liabilities.other
    ),
    totalEmployerContribution: roundCurrency(liabilities.employerContributions)
  };
}

export function normalizePayrollDisbursementReference(reference?: string | null) {
  const cleaned = String(reference ?? "").trim();
  return cleaned.length ? cleaned.slice(0, 120) : null;
}

function getPayrollDisbursementReadiness(run: any) {
  const blockers: string[] = [];
  const warnings: string[] = [];
  const recommendedActions: string[] = [];

  if (run.status === "DRAFT") {
    blockers.push("Process the payroll run before recording payout.");
  }

  if (run.status === "PROCESSED" && run.disbursementStatus !== "CONFIRMED") {
    warnings.push("Payroll payout has not been confirmed yet.");
    recommendedActions.push("Record bank disbursement details after salary payout clears.");
  }

  if (run.status === "PAID" && !run.paidAt) {
    warnings.push("Payroll is marked paid without a recorded payout date.");
    recommendedActions.push("Backfill the actual payout timestamp for downstream audit use.");
  }

  if (run.status === "PAID" && !String(run.disbursementMethod ?? "").trim()) {
    warnings.push("Payroll is marked paid without a recorded payout method.");
    recommendedActions.push("Capture bank, UPI, or cheque payout details for the run.");
  }

  return {
    blockers,
    warnings,
    recommendedActions
  };
}

function buildPayrollStatutoryPosture(run: any, items: any[]) {
  const summary = run.statutorySummary ?? buildPayrollStatutorySummary(items);
  const remittanceStage =
    run.status === "DRAFT"
      ? "DRAFT"
      : run.status === "PROCESSED" && run.disbursementStatus !== "CONFIRMED"
        ? "READY_FOR_DISBURSEMENT"
        : run.status === "PAID"
          ? "READY_FOR_REMITTANCE"
          : "READY";

  const recommendedActions: string[] = [];
  if (run.status === "DRAFT") {
    recommendedActions.push("Process the payroll run so liability journals can post.");
  }
  if (run.status === "PROCESSED" && run.disbursementStatus !== "CONFIRMED") {
    recommendedActions.push("Confirm salary payout before remitting statutory liabilities.");
  }
  if (run.status === "PAID") {
    recommendedActions.push("Use the statutory totals to remit PF, ESI, PT, and TDS downstream.");
  }

  return {
    ...summary,
    remittanceStage,
    disbursementStatus: run.disbursementStatus ?? "PENDING",
    disbursementMethod: run.disbursementMethod ?? null,
    disbursementReference: run.disbursementReference ?? null,
    paidAt: run.paidAt ? new Date(run.paidAt).toISOString() : null,
    payableAccounts: {
      payroll: PAYROLL_PAYABLE_ACCOUNT_CODE,
      pf: PAYROLL_PF_ACCOUNT_CODE,
      esi: PAYROLL_ESI_ACCOUNT_CODE,
      professionalTax: PAYROLL_PT_ACCOUNT_CODE,
      tds: PAYROLL_TDS_ACCOUNT_CODE,
      other: PAYROLL_OTHER_DEDUCTIONS_ACCOUNT_CODE
    },
    recommendedActions
  };
}

async function postPayrollAccrual(session: RequestSession, run: any, items: any[]) {
  const reference = `PAYROLL-ACCRUAL-${run.id}`;
  const existing = await db.ledgerEntry.findFirst({
    where: {
      tenantId: session.tenant.id,
      reference
    }
  });

  if (existing) {
    return;
  }

  const liabilities = summarizePayrollLiabilities(items);
  const payrollExpense = roundCurrency(run.grossTotal + liabilities.employerContributions);

  await prisma.$transaction(async (tx) => {
    const accounts = await Promise.all([
      ensureBookAccount(tx, session.tenant.id, session.user.id, {
        code: PAYROLL_EXPENSE_ACCOUNT_CODE,
        name: "Payroll Expense",
        type: "OPERATING_EXPENSE",
        category: "EXPENSE"
      }),
      ensureBookAccount(tx, session.tenant.id, session.user.id, {
        code: PAYROLL_PAYABLE_ACCOUNT_CODE,
        name: "Payroll Payable",
        type: "CURRENT_LIABILITY",
        category: "LIABILITY"
      }),
      ensureBookAccount(tx, session.tenant.id, session.user.id, {
        code: PAYROLL_TDS_ACCOUNT_CODE,
        name: "TDS Payable",
        type: "CURRENT_LIABILITY",
        category: "LIABILITY"
      }),
      ensureBookAccount(tx, session.tenant.id, session.user.id, {
        code: PAYROLL_PF_ACCOUNT_CODE,
        name: "PF Payable",
        type: "CURRENT_LIABILITY",
        category: "LIABILITY"
      }),
      ensureBookAccount(tx, session.tenant.id, session.user.id, {
        code: PAYROLL_ESI_ACCOUNT_CODE,
        name: "ESI Payable",
        type: "CURRENT_LIABILITY",
        category: "LIABILITY"
      }),
      ensureBookAccount(tx, session.tenant.id, session.user.id, {
        code: PAYROLL_PT_ACCOUNT_CODE,
        name: "Professional Tax Payable",
        type: "CURRENT_LIABILITY",
        category: "LIABILITY"
      }),
      ensureBookAccount(tx, session.tenant.id, session.user.id, {
        code: PAYROLL_OTHER_DEDUCTIONS_ACCOUNT_CODE,
        name: "Other Payroll Deductions Payable",
        type: "CURRENT_LIABILITY",
        category: "LIABILITY"
      })
    ]);

    const [
      expenseAccount,
      payrollPayableAccount,
      tdsAccount,
      pfAccount,
      esiAccount,
      ptAccount,
      otherDeductionsAccount
    ] = accounts;

    const description = `Payroll accrual for ${run.period}`;
    await postLedgerEntry(tx, session.tenant.id, expenseAccount.id, description, reference, payrollExpense, 0);
    await postLedgerEntry(tx, session.tenant.id, payrollPayableAccount.id, description, reference, 0, run.netTotal);

    if (liabilities.tds > 0) {
      await postLedgerEntry(tx, session.tenant.id, tdsAccount.id, description, reference, 0, liabilities.tds);
    }
    if (liabilities.pf > 0) {
      await postLedgerEntry(tx, session.tenant.id, pfAccount.id, description, reference, 0, liabilities.pf);
    }
    if (liabilities.esi > 0) {
      await postLedgerEntry(tx, session.tenant.id, esiAccount.id, description, reference, 0, liabilities.esi);
    }
    if (liabilities.professionalTax > 0) {
      await postLedgerEntry(tx, session.tenant.id, ptAccount.id, description, reference, 0, liabilities.professionalTax);
    }
    if (liabilities.other > 0) {
      await postLedgerEntry(
        tx,
        session.tenant.id,
        otherDeductionsAccount.id,
        description,
        reference,
        0,
        liabilities.other
      );
    }
  });
}

async function postPayrollPayout(session: RequestSession, run: any) {
  const reference = `PAYROLL-PAYOUT-${run.id}`;
  const existing = await db.ledgerEntry.findFirst({
    where: {
      tenantId: session.tenant.id,
      reference
    }
  });

  if (existing || run.netTotal <= 0) {
    return;
  }

  await prisma.$transaction(async (tx) => {
    const [bankAccount, payrollPayableAccount] = await Promise.all([
      ensureBookAccount(tx, session.tenant.id, session.user.id, {
        code: PAYROLL_BANK_ACCOUNT_CODE,
        name: "Bank Account",
        type: "CURRENT_ASSET",
        category: "ASSET"
      }),
      ensureBookAccount(tx, session.tenant.id, session.user.id, {
        code: PAYROLL_PAYABLE_ACCOUNT_CODE,
        name: "Payroll Payable",
        type: "CURRENT_LIABILITY",
        category: "LIABILITY"
      })
    ]);

    const description = `Payroll payout for ${run.period}`;
    await postLedgerEntry(tx, session.tenant.id, payrollPayableAccount.id, description, reference, run.netTotal, 0);
    await postLedgerEntry(tx, session.tenant.id, bankAccount.id, description, reference, 0, run.netTotal);
  });
}

function computeAnnualTds(annualTaxableIncome: number) {
  const slabs = [
    { upto: 400000, rate: 0 },
    { upto: 800000, rate: 0.05 },
    { upto: 1200000, rate: 0.1 },
    { upto: 1600000, rate: 0.15 },
    { upto: 2000000, rate: 0.2 },
    { upto: 2400000, rate: 0.25 },
    { upto: Number.POSITIVE_INFINITY, rate: 0.3 }
  ];

  let previousLimit = 0;
  let tax = 0;

  for (const slab of slabs) {
    if (annualTaxableIncome <= previousLimit) {
      break;
    }

    const taxableAtSlab = Math.min(annualTaxableIncome, slab.upto) - previousLimit;
    tax += taxableAtSlab * slab.rate;
    previousLimit = slab.upto;
  }

  return roundCurrency(Math.max(0, tax));
}

function computeStatutoryBreakdown(item: CreatePayrollRunInput["items"][number]) {
  const grossPay = item.basicPay + item.hra + item.specialPay;
  const pfBase = Math.min(item.basicPay, 15000);
  const pfEmployee = roundCurrency(pfBase * 0.12);
  const pfEmployer = roundCurrency(pfBase * 0.12);
  const esiEligible = grossPay <= 21000;
  const esiEmployee = esiEligible ? roundCurrency(grossPay * 0.0075) : 0;
  const esiEmployer = esiEligible ? roundCurrency(grossPay * 0.0325) : 0;
  const professionalTax = grossPay >= 15000 ? 200 : 0;
  const annualGross = grossPay * 12;
  const annualTaxable = Math.max(0, annualGross - 50000);
  const tds = roundCurrency(computeAnnualTds(annualTaxable) / 12);
  const manualDeductions = item.deductions;
  const totalDeductions = roundCurrency(
    pfEmployee + esiEmployee + professionalTax + tds + manualDeductions
  );

  return {
    grossPay,
    pfEmployee,
    pfEmployer,
    esiEmployee,
    esiEmployer,
    professionalTax,
    tds,
    manualDeductions,
    totalDeductions,
    netPay: roundCurrency(grossPay - totalDeductions)
  };
}

type PayrollRunReadiness = {
  runId: string;
  blockers: string[];
  warnings: string[];
  recommendedActions: string[];
  canProcess: boolean;
  canMarkPaid: boolean;
};

type PayrollOpsItem = {
  id: string;
  period: string;
  status: string;
  priority: "CRITICAL" | "HIGH" | "MEDIUM";
  reasons: string[];
  employeeCount: number;
  netTotal: number;
};

type PayrollAccountingSummary = {
  runId: string;
  period: string;
  status: string;
  references: string[];
  journalCount: number;
  totalDebit: number;
  totalCredit: number;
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
};

type PayrollStatutorySummary = ReturnType<typeof buildPayrollStatutoryPosture> & {
  runId: string;
  period: string;
  status: string;
};

function buildRunReadiness(run: any): PayrollRunReadiness {
  const blockers: string[] = [];
  const warnings: string[] = [];
  const recommendedActions: string[] = [];
  const items = run.items ?? [];

  if (!items.length) {
    blockers.push("Payroll run has no employees.");
  }

  if (Number(run.grossTotal ?? 0) <= 0) {
    blockers.push("Payroll gross total must be greater than zero.");
  }

  if (run.status === "PAID" && Number(run.netTotal ?? 0) <= 0) {
    blockers.push("Paid payroll run cannot have zero net pay.");
  }

  const missingEmailCount = items.filter((item: any) => !String(item.employeeEmail ?? "").trim()).length;
  if (missingEmailCount > 0) {
    warnings.push(`${missingEmailCount} employees are missing payroll email contact.`);
    recommendedActions.push("Add employee emails before distributing payslips.");
  }

  const zeroNetCount = items.filter((item: any) => Number(item.netPay ?? 0) <= 0).length;
  if (zeroNetCount > 0) {
    warnings.push(`${zeroNetCount} employees have zero or negative net pay.`);
    recommendedActions.push("Review deduction-heavy payroll lines before processing.");
  }

  const disbursementReadiness = getPayrollDisbursementReadiness(run);
  blockers.push(...disbursementReadiness.blockers);
  warnings.push(...disbursementReadiness.warnings);
  recommendedActions.push(...disbursementReadiness.recommendedActions);

  return {
    runId: run.id,
    blockers,
    warnings,
    recommendedActions: Array.from(new Set(recommendedActions)),
    canProcess: blockers.length === 0 && run.status === "DRAFT",
    canMarkPaid: blockers.length === 0 && run.status === "PROCESSED" && Number(run.netTotal ?? 0) > 0
  };
}

export const payrollService = {
  async listPayrollRuns(session: RequestSession) {
    return db.payrollRun.findMany({
      where: { tenantId: session.tenant.id },
      include: {
        items: {
          orderBy: { createdAt: "asc" }
        }
      },
      orderBy: { period: "desc" }
    });
  },

  async getSummary(session: RequestSession) {
    const runs = await db.payrollRun.findMany({
      where: { tenantId: session.tenant.id }
    });

    return {
      totalRuns: runs.length,
      processedRuns: runs.filter((run: any) => run.status === "PROCESSED" || run.status === "PAID").length,
      draftRuns: runs.filter((run: any) => run.status === "DRAFT").length,
      paidRuns: runs.filter((run: any) => run.status === "PAID").length,
      totalNetPay: runs.reduce((sum: number, run: any) => sum + run.netTotal, 0),
      totalGrossPay: runs.reduce((sum: number, run: any) => sum + run.grossTotal, 0),
      totalDeductions: runs.reduce((sum: number, run: any) => sum + run.deductionTotal, 0),
      latestPeriod: runs[0]?.period ?? null
    };
  },
  async getOpsQueue(session: RequestSession, query?: PayrollOpsQueryInput) {
    const runs = await db.payrollRun.findMany({
      where: {
        tenantId: session.tenant.id,
        ...(query?.status ? { status: query.status } : {})
      },
      include: {
        items: {
          orderBy: { createdAt: "asc" }
        }
      },
      orderBy: { updatedAt: "desc" },
      take: 50
    });

    const items = runs
      .map((run: any) => {
        const readiness = buildRunReadiness(run);
        const reasons = [...readiness.blockers, ...readiness.warnings];
        if (!reasons.length) {
          return null;
        }

        return {
          id: run.id,
          period: run.period,
          status: run.status,
          priority: readiness.blockers.length ? "CRITICAL" : run.status === "PROCESSED" ? "HIGH" : "MEDIUM",
          reasons,
          employeeCount: run.employeeCount,
          netTotal: run.netTotal
        } satisfies PayrollOpsItem;
      })
      .filter((item: PayrollOpsItem | null): item is PayrollOpsItem => Boolean(item))
      .sort((left: PayrollOpsItem, right: PayrollOpsItem) => {
        const rank = { CRITICAL: 0, HIGH: 1, MEDIUM: 2 };
        return rank[left.priority] - rank[right.priority];
      });

    return {
      items,
      total: items.length,
      critical: items.filter((item: PayrollOpsItem) => item.priority === "CRITICAL").length,
      high: items.filter((item: PayrollOpsItem) => item.priority === "HIGH").length,
      medium: items.filter((item: PayrollOpsItem) => item.priority === "MEDIUM").length
    };
  },
  async getRunReadiness(session: RequestSession, payrollRunId: string) {
    const run = await db.payrollRun.findFirst({
      where: { id: payrollRunId, tenantId: session.tenant.id },
      include: {
        items: {
          orderBy: { createdAt: "asc" }
        }
      }
    });

    if (!run) {
      throw new Error("Payroll run not found.");
    }

    return buildRunReadiness(run);
  },
  async getRunAccountingSummary(session: RequestSession, payrollRunId: string) {
    const run = await db.payrollRun.findFirst({
      where: { id: payrollRunId, tenantId: session.tenant.id }
    });

    if (!run) {
      throw new Error("Payroll run not found.");
    }

    const references = [`PAYROLL-ACCRUAL-${run.id}`, `PAYROLL-PAYOUT-${run.id}`];
    const entries = await db.ledgerEntry.findMany({
      where: {
        tenantId: session.tenant.id,
        reference: { in: references }
      },
      include: {
        account: true
      },
      orderBy: [{ entryDate: "desc" }, { createdAt: "desc" }]
    });

    const journalGroups = new Map<string, PayrollAccountingSummary["journals"][number]>();

    for (const entry of entries as any[]) {
      const journalKey = [entry.reference, entry.description, new Date(entry.entryDate).toISOString()].join("|");
      const journal = journalGroups.get(journalKey) ?? {
        reference: entry.reference,
        description: entry.description,
        entryDate: new Date(entry.entryDate).toISOString(),
        debit: 0,
        credit: 0,
        lines: [] as PayrollAccountingSummary["journals"][number]["lines"]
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
      runId: run.id,
      period: run.period,
      status: run.status,
      references,
      journalCount: journalGroups.size,
      totalDebit: entries.reduce((sum: number, entry: any) => sum + entry.debit, 0),
      totalCredit: entries.reduce((sum: number, entry: any) => sum + entry.credit, 0),
      journals: Array.from(journalGroups.values())
    } satisfies PayrollAccountingSummary;
  },
  async getRunStatutorySummary(session: RequestSession, payrollRunId: string) {
    const run = await db.payrollRun.findFirst({
      where: { id: payrollRunId, tenantId: session.tenant.id },
      include: {
        items: {
          orderBy: { createdAt: "asc" }
        }
      }
    });

    if (!run) {
      throw new Error("Payroll run not found.");
    }

    return {
      runId: run.id,
      period: run.period,
      status: run.status,
      ...buildPayrollStatutoryPosture(run, run.items)
    } satisfies PayrollStatutorySummary;
  },
  async exportData(session: RequestSession, query: ExportPayrollQueryInput) {
    const runs = await this.listPayrollRuns(session);
    const summary = await this.getSummary(session);

    if (query.format === "json") {
      return {
        format: "json",
        generatedAt: new Date().toISOString(),
        data: {
          summary,
          runs
        }
      };
    }

    const rows = runs.flatMap((run: any) =>
      (run.items ?? []).map((item: any) => ({
        period: run.period,
        runStatus: run.status,
        employeeName: item.employeeName,
        employeeEmail: item.employeeEmail ?? "",
        grossPay: item.grossPay,
        netPay: item.netPay,
        deductions: item.deductions,
        pfEmployee: item.pfEmployee,
        pfEmployer: item.pfEmployer,
        esiEmployee: item.esiEmployee,
        esiEmployer: item.esiEmployer,
        professionalTax: item.professionalTax,
        tds: item.tds,
        disbursementStatus: run.disbursementStatus,
        disbursementMethod: run.disbursementMethod ?? "",
        disbursementReference: run.disbursementReference ?? "",
        paidAt: run.paidAt ? new Date(run.paidAt).toISOString() : ""
      }))
    );

    return {
      format: "csv",
      generatedAt: new Date().toISOString(),
      summary,
      data: toCsv(rows)
    };
  },

  async createPayrollRun(session: RequestSession, input: CreatePayrollRunInput) {
    const existing = await db.payrollRun.findFirst({
      where: {
        tenantId: session.tenant.id,
        period: input.period,
        status: { in: ["DRAFT", "PROCESSED", "PAID"] }
      }
    });

    if (existing) {
      throw new Error("Payroll run for this period already exists.");
    }

    const employeeCount = input.items.length;
    const computedItems = input.items.map((item) => ({
      ...item,
      statutory: computeStatutoryBreakdown(item)
    }));
    const grossTotal = computedItems.reduce((sum, item) => sum + item.statutory.grossPay, 0);
    const deductionTotal = computedItems.reduce((sum, item) => sum + item.statutory.totalDeductions, 0);
    const netTotal = computedItems.reduce((sum, item) => sum + item.statutory.netPay, 0);
    const statutorySummary = buildPayrollStatutorySummary(
      computedItems.map((item) => ({
        grossPay: item.statutory.grossPay,
        netPay: item.statutory.netPay,
        deductions: item.statutory.totalDeductions,
        pfEmployee: item.statutory.pfEmployee,
        pfEmployer: item.statutory.pfEmployer,
        esiEmployee: item.statutory.esiEmployee,
        esiEmployer: item.statutory.esiEmployer,
        professionalTax: item.statutory.professionalTax,
        tds: item.statutory.tds
      }))
    );

    const created = await prisma.$transaction(async (tx) => {
      const work = tx as any;
      const run = await work.payrollRun.create({
        data: {
          tenantId: session.tenant.id,
          period: input.period,
          employeeCount,
          grossTotal,
          deductionTotal,
          netTotal,
          statutorySummary,
          createdBy: session.user.id
        }
      });

      await Promise.all(
        computedItems.map((item) =>
          work.payrollItem.create({
            data: {
              tenantId: session.tenant.id,
              payrollRunId: run.id,
              employeeName: item.employeeName,
              employeeEmail: item.employeeEmail,
              basicPay: item.basicPay,
              hra: item.hra,
              specialPay: item.specialPay,
              deductions: item.statutory.totalDeductions,
              netPay: item.statutory.netPay,
              grossPay: item.statutory.grossPay,
              pfEmployee: item.statutory.pfEmployee,
              pfEmployer: item.statutory.pfEmployer,
              esiEmployee: item.statutory.esiEmployee,
              esiEmployer: item.statutory.esiEmployer,
              professionalTax: item.statutory.professionalTax,
              tds: item.statutory.tds,
              payslipData: {
                earnings: {
                  basicPay: item.basicPay,
                  hra: item.hra,
                  specialPay: item.specialPay,
                  grossPay: item.statutory.grossPay
                },
                deductions: {
                  pfEmployee: item.statutory.pfEmployee,
                  esiEmployee: item.statutory.esiEmployee,
                  professionalTax: item.statutory.professionalTax,
                  tds: item.statutory.tds,
                  manualDeductions: item.statutory.manualDeductions,
                  totalDeductions: item.statutory.totalDeductions
                },
                employerContributions: {
                  pfEmployer: item.statutory.pfEmployer,
                  esiEmployer: item.statutory.esiEmployer
                }
              }
            }
          })
        )
      );

      await work.auditLog.create({
        data: {
          tenantId: session.tenant.id,
          actorId: session.user.id,
          action: "payroll.run.create",
          entityType: "payroll_run",
          entityId: run.id,
          payload: JSON.stringify({ period: run.period, employeeCount: run.employeeCount })
        }
      });

      return run;
    });

    await atmaIngestService.addCompanyKnowledge(session, {
      sourceModule: "payroll",
      sourceRef: created.id,
      title: `Payroll run created: ${created.period}`,
      content: `Payroll run ${created.period} covers ${created.employeeCount} employees with net total ${created.netTotal}.`,
      tags: ["payroll", created.status.toLowerCase()]
    });

    return created;
  },

  async updatePayrollRunStatus(session: RequestSession, payrollRunId: string, input: UpdatePayrollRunStatusInput) {
    const existing = await db.payrollRun.findFirst({
      where: { id: payrollRunId, tenantId: session.tenant.id },
      include: {
        items: {
          orderBy: { createdAt: "asc" }
        }
      }
    });

    if (!existing) {
      throw new Error("Payroll run not found.");
    }

    const readiness = buildRunReadiness(existing);

    if (input.status === "PROCESSED" && !readiness.canProcess) {
      throw new Error(readiness.blockers[0] ?? "Payroll run is not ready to process.");
    }

    if (input.status === "PAID") {
      throw new Error("Use payroll disbursement controls to mark the run paid.");
    }

    const updated = await db.payrollRun.update({
      where: { id: existing.id },
      data: {
        status: input.status,
        processedAt: input.status === "PROCESSED" ? new Date() : null
      }
    });

    if (input.status === "PROCESSED") {
      const runWithItems = await db.payrollRun.findFirst({
        where: { id: updated.id, tenantId: session.tenant.id },
        include: {
          items: {
            orderBy: { createdAt: "asc" }
          }
        }
      });

      if (runWithItems) {
        await postPayrollAccrual(session, runWithItems, runWithItems.items);
      }
    }

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "payroll.run.update",
        entityType: "payroll_run",
        entityId: updated.id,
        payload: JSON.stringify(input)
      }
    });

    await atmaIngestService.addPersonalMemory(session, {
      source: "DOC",
      title: `Payroll status changed: ${updated.period}`,
      content: `Payroll run ${updated.period} is now ${updated.status}.`,
      tags: ["payroll", updated.status.toLowerCase()]
    });

    return updated;
  },
  async recordPayrollDisbursement(session: RequestSession, payrollRunId: string, input: RecordPayrollDisbursementInput) {
    const existing = await db.payrollRun.findFirst({
      where: { id: payrollRunId, tenantId: session.tenant.id },
      include: {
        items: {
          orderBy: { createdAt: "asc" }
        }
      }
    });

    if (!existing) {
      throw new Error("Payroll run not found.");
    }

    if (existing.status !== "PROCESSED") {
      throw new Error("Payroll run must be processed before salary payout is recorded.");
    }

    const readiness = buildRunReadiness(existing);
    if (!readiness.canMarkPaid) {
      throw new Error(readiness.blockers[0] ?? "Payroll run is not ready to be marked paid.");
    }

    const disbursementReference = normalizePayrollDisbursementReference(input.reference);
    const paidAt = input.paidAt ? new Date(input.paidAt) : new Date();

    const updated = await db.payrollRun.update({
      where: { id: existing.id },
      data: {
        status: "PAID",
        disbursementStatus: "CONFIRMED",
        disbursementMethod: input.method,
        disbursementReference,
        disbursementNotes: input.notes?.trim() || null,
        paidAt,
        processedAt: existing.processedAt ?? paidAt
      }
    });

    const runWithItems = await db.payrollRun.findFirst({
      where: { id: updated.id, tenantId: session.tenant.id },
      include: {
        items: {
          orderBy: { createdAt: "asc" }
        }
      }
    });

    if (runWithItems) {
      await postPayrollAccrual(session, runWithItems, runWithItems.items);
      await postPayrollPayout(session, runWithItems);
    }

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "payroll.run.disbursement.recorded",
        entityType: "payroll_run",
        entityId: updated.id,
        payload: JSON.stringify({
          method: input.method,
          reference: disbursementReference,
          paidAt: paidAt.toISOString()
        })
      }
    });

    await atmaIngestService.addPersonalMemory(session, {
      source: "DOC",
      title: `Payroll disbursement recorded: ${updated.period}`,
      content: `Payroll run ${updated.period} was paid via ${input.method}${disbursementReference ? ` with reference ${disbursementReference}` : ""}.`,
      tags: ["payroll", "paid", "disbursement"]
    });

    return updated;
  },

  async exportPayrollRun(session: RequestSession, payrollRunId: string) {
    const run = await db.payrollRun.findFirst({
      where: { id: payrollRunId, tenantId: session.tenant.id },
      include: {
        items: {
          orderBy: { createdAt: "asc" }
        }
      }
    });

    if (!run) {
      throw new Error("Payroll run not found.");
    }

    const header = [
      "Employee Name",
      "Employee Email",
      "Gross Pay",
      "Net Pay",
      "PF Employee",
      "ESI Employee",
      "Professional Tax",
      "TDS",
      "Run Status",
      "Disbursement Method",
      "Disbursement Reference",
      "Paid At"
    ];

    const rows = run.items.map((item: any) =>
      [
        item.employeeName,
        item.employeeEmail ?? "",
        item.grossPay,
        item.netPay,
        item.pfEmployee,
        item.esiEmployee,
        item.professionalTax,
        item.tds,
        run.status,
        run.disbursementMethod ?? "",
        run.disbursementReference ?? "",
        run.paidAt ? new Date(run.paidAt).toISOString() : ""
      ]
        .map((value) => `"${String(value).replace(/"/g, '""')}"`)
        .join(",")
    );

    return {
      fileName: `stepup-payroll-${run.period}.csv`,
      csv: [header.join(","), ...rows].join("\n")
    };
  }
};
