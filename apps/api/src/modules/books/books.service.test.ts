import { describe, expect, it } from "vitest";
import { buildBooksCloseBlockers, isBooksDateLocked } from "./books.service";

describe("books close controls", () => {
  it("locks posting on or before the closed-through date", () => {
    expect(isBooksDateLocked(new Date("2026-03-31T10:00:00.000Z"), new Date("2026-03-31T23:59:59.999Z"))).toBe(true);
    expect(isBooksDateLocked(new Date("2026-04-01T00:00:00.000Z"), new Date("2026-03-31T23:59:59.999Z"))).toBe(false);
  });

  it("builds hard close blockers from unmatched bank lines and critical ops items", () => {
    expect(
      buildBooksCloseBlockers({
        unmatchedBankLines: 3,
        overdueReceivables: 1,
        failedReports: 2,
        criticalOpsItems: 1
      })
    ).toEqual({
      blockers: [
        "3 unmatched bank statement lines remain.",
        "1 critical books ops items remain."
      ],
      warnings: [
        "1 overdue receivables still need review.",
        "2 failed reports may leave finance control packs incomplete."
      ]
    });
  });

  it("allows close readiness when no blockers exist", () => {
    expect(
      buildBooksCloseBlockers({
        unmatchedBankLines: 0,
        overdueReceivables: 0,
        failedReports: 0,
        criticalOpsItems: 0
      })
    ).toEqual({
      blockers: [],
      warnings: []
    });
  });
});
