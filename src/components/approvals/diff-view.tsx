import { ArrowRight } from "lucide-react";
import { cn } from "@/lib/utils";
import type { DiffRow } from "@/types";

/** Before → after table. Changed rows are highlighted; unchanged rows are dimmed. */
export function DiffView({ rows, className, hideUnchanged }: { rows: DiffRow[]; className?: string; hideUnchanged?: boolean }) {
  const list = hideUnchanged ? rows.filter((r) => r.before !== r.after) : rows;
  if (list.length === 0) return <p className="text-sm text-muted-foreground">No changes.</p>;
  return (
    <div className={cn("overflow-hidden rounded-lg border text-sm", className)}>
      <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto_minmax(0,1fr)] gap-x-2 border-b bg-muted/50 px-3 py-1.5 text-[11px] font-semibold tracking-wide text-muted-foreground uppercase">
        <span>Field</span>
        <span>Before</span>
        <span />
        <span>After</span>
      </div>
      <ul className="divide-y">
        {list.map((r, i) => {
          const changed = r.before !== r.after;
          return (
            <li key={`${r.field}-${i}`} className={cn("grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto_minmax(0,1fr)] items-start gap-x-2 px-3 py-1.5", !changed && "opacity-55")}>
              <span className="font-medium break-words">{r.field}</span>
              <span className={cn("break-words tabular-nums", changed && r.before !== "—" && "rounded bg-red-100/70 px-1 text-red-900 line-through decoration-red-400/60 dark:bg-red-500/15 dark:text-red-200")}>{r.before}</span>
              <ArrowRight className="mt-0.5 size-3.5 text-muted-foreground" />
              <span className={cn("break-words tabular-nums", changed && "rounded bg-emerald-100/80 px-1 font-medium text-emerald-900 dark:bg-emerald-500/15 dark:text-emerald-200")}>{r.after}</span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
