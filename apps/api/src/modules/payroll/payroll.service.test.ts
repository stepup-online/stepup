import { describe, expect, it } from "vitest";
import { buildPayrollStatutorySummary, normalizePayrollDisbursementReference } from "./payroll.service";

describe("payroll statutory summary", () => {
  it("aggregates employee liabilities and employer contributions", () => {
    expect(
      buildPayrollStatutorySummary([
        {
          grossPay: 50000,
          netPay: 42000,
          deductions: 8000,
          pfEmployee: 1800,
          pfEmployer: 1800,
          esiEmployee: 0,
          esiEmployer: 0,
          professionalTax: 200,
          tds: 3000
        },
        {
          grossPay: 18000,
          netPay: 16500,
          deductions: 1500,
          pfEmployee: 1200,
          pfEmployer: 1200,
          esiEmployee: 135,
          esiEmployer: 585,
          professionalTax: 0,
          tds: 0
        }
      ])
    ).toMatchObject({
      employeeCount: 2,
      grossPay: 68000,
      netPay: 58500,
      totalStatutoryLiability: 13085,
      totalEmployerContribution: 3585,
      employeeCoverage: {
        pf: 2,
        esi: 1,
        professionalTax: 1,
        tds: 1
      }
    });
  });
});

describe("payroll disbursement reference normalization", () => {
  it("trims and keeps a usable reference", () => {
    expect(normalizePayrollDisbursementReference("  UTR-12345  ")).toBe("UTR-12345");
  });

  it("returns null for empty references", () => {
    expect(normalizePayrollDisbursementReference("   ")).toBeNull();
  });
});
