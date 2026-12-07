import type { Bill, BillStep, Budget, Config, ID, Role } from "@/types";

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

// ───────────────────────── Steps & who acts ─────────────────────────

export const STEP_LABEL: Record<BillStep, string> = {
  leadership: "GSec / DGSec approval",
  finance_check: "Finance check",
  fic: "FIC approval",
};

/** Roles that act on each approval step. (FIC can read the leadership step but not decide it.) */
export const STEP_ROLES: Record<BillStep, Role[]> = {
  leadership: ["gsec", "dgsec"],
  finance_check: ["finance"],
  fic: ["fic"],
};

/** The step this role decides, if any. */
export function stepForRole(role: Role): BillStep | null {
  return (Object.keys(STEP_ROLES) as BillStep[]).find((s) => STEP_ROLES[s].includes(role)) ?? null;
}

/** Bills still going through approvals (not yet ready for release). */
export const inApproval = (b: Bill) => b.status === "submitted" || b.status === "approved";

/** Is this bill waiting on a decision from `role`? */
export function waitingOn(b: Bill, role: Role, cfg: Config): boolean {
  const step = nextStep(b, cfg);
  return inApproval(b) && !!step && STEP_ROLES[step].includes(role);
}

export function tierText(amount: number, cfg: Config): string {
  return requiredSteps(amount, cfg)
    .map((s) => ({ leadership: "GSec/DGSec", finance_check: "Finance check", fic: "FIC" })[s])
    .join(" → ");
}

/** Release stage for a bill that's ready: who has to do what next. */
export type ReleaseStage = "initiate" | "confirm" | "utr" | "done";
export function releaseStage(b: Bill): ReleaseStage {
  if (b.status === "released") return "done";
  if (!b.release) return "initiate";
  if (!b.release.confirmedBy) return "confirm";
  return "utr";
}
