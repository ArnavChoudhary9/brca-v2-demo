import type { Bill, BillStep, Budget, Config, ID } from "@/types";

/** Which approval steps a bill needs, by amount (KT §4 money rules). */
export function requiredSteps(amount: number, cfg: Config): BillStep[] {
  if (amount <= cfg.billTiers.tier1Max) return ["leadership"];
  if (amount <= cfg.billTiers.tier2Max) return ["leadership", "finance_check"];
  return ["leadership", "finance_check", "fic"];
}

export function tierOf(amount: number, cfg: Config): 1 | 2 | 3 {
  return requiredSteps(amount, cfg).length as 1 | 2 | 3;
}

export function nextStep(bill: Bill, cfg: Config): BillStep | null {
  const done = new Set(bill.approvals.filter((a) => a.action === "approve").map((a) => a.step));
  return requiredSteps(bill.amount, cfg).find((s) => !done.has(s)) ?? null;
}

const COMMITTED: Bill["status"][] = ["submitted", "approved", "ready_for_release"];

export interface BudgetSummary {
  allocated: number;
  committed: number;
  spent: number;
  remaining: number;
}

export function budgetSummary(clubId: ID, budgets: Budget[], bills: Bill[], tenureId = "t2627"): BudgetSummary {
  const allocated = budgets.find((b) => b.clubId === clubId && b.tenureId === tenureId)?.allocated ?? 0;
  const mine = bills.filter((b) => b.clubId === clubId && b.tenureId === tenureId);
  const committed = mine.filter((b) => COMMITTED.includes(b.status)).reduce((s, b) => s + b.amount, 0);
  const spent = mine.filter((b) => b.status === "released").reduce((s, b) => s + b.amount, 0);
  return { allocated, committed, spent, remaining: allocated - committed - spent };
}
