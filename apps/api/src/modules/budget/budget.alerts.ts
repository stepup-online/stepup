type BudgetAllocationLike = {
  id: string;
  team: string;
  owner: string;
  period: string;
  riskLevel?: string;
  status?: string;
  overAllocated?: boolean;
  overCommitted?: boolean;
  linkedSpendPreview?: unknown[];
};

export function selectBudgetAlertCandidates(allocations: BudgetAllocationLike[]) {
  return allocations.filter(
    (item) =>
      item.riskLevel === "HIGH" ||
      Boolean(item.overAllocated) ||
      Boolean(item.overCommitted) ||
      item.status === "LOCKED"
  );
}
