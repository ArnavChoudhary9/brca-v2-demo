import { inr } from "@/lib/format";
import type { BudgetSummary } from "@/lib/money";
import { cn } from "@/lib/utils";

const SEG = [
  // Validated with the dataviz palette checker (light + dark steps).
  { key: "spent", label: "Spent", cls: "bg-[#6B4E9B] dark:bg-[#8a6cd1]" },
  { key: "committed", label: "Committed", cls: "bg-[#E8A33D] dark:bg-[#c98a2a]" },
  { key: "remaining", label: "Remaining", cls: "bg-[#34d399] dark:bg-[#10b981]" },
] as const;

/** Allocated split into spent / committed / remaining, with a legend. */
export function BudgetBar({ b, compact, className }: { b: BudgetSummary; compact?: boolean; className?: string }) {
  const total = Math.max(b.allocated, b.spent + b.committed, 1);
  const over = b.remaining < 0;
  return (
    <div className={cn("space-y-2", className)}>
      <div className={cn("flex w-full gap-0.5 overflow-hidden rounded-full bg-muted", compact ? "h-2" : "h-3.5")} role="img" aria-label={`Spent ${inr(b.spent)}, committed ${inr(b.committed)}, remaining ${inr(b.remaining)} of ${inr(b.allocated)}`}>
        {SEG.map((s) => {
          const v = Math.max(0, b[s.key]);
          return v > 0 ? <div key={s.key} title={`${s.label}: ${inr(v)}`} className={cn(s.cls, "h-full")} style={{ width: `${(v / total) * 100}%` }} /> : null;
        })}
      </div>
      {!compact && (
        <dl className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
          <div>
            <dt className="text-xs text-muted-foreground">Allocated</dt>
            <dd className="font-semibold tabular-nums">{inr(b.allocated)}</dd>
          </div>
          {SEG.map((s) => (
            <div key={s.key}>
              <dt className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <span className={cn("size-2 rounded-full", s.cls)} /> {s.label}
              </dt>
              <dd className={cn("font-semibold tabular-nums", s.key === "remaining" && over && "text-destructive")}>{inr(b[s.key])}</dd>
            </div>
          ))}
        </dl>
      )}
    </div>
  );
}
