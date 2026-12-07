"use client";

import Link from "next/link";
import { Lock } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Slider } from "@/components/ui/slider";
import { StatusBadge } from "@/components/shared/status-badge";
import { CLUB_TOTAL } from "@/lib/scoring";
import { weight } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { Competition, ID } from "@/types";

/** Points per competition (×100) with a live "must total 100" indicator. */
export function WeightsEditor({
  comps,
  value,
  onChange,
  original,
}: {
  comps: Competition[];
  value: Record<ID, number>;
  onChange: (v: Record<ID, number>) => void;
  /** Current weights, to show what changed. */
  original?: Record<ID, number>;
}) {
  const total = comps.reduce((s, c) => s + (value[c.id] ?? 0), 0);
  const diff = total - CLUB_TOTAL;
  return (
    <div className="space-y-1">
      <div className="hidden grid-cols-[minmax(0,1fr)_minmax(0,10rem)_5.5rem_4rem] gap-3 px-1 pb-1 text-[11px] font-semibold tracking-wide text-muted-foreground uppercase sm:grid">
        <span>Competition</span>
        <span />
        <span className="text-right">Points</span>
        <span className="text-right">Last year</span>
      </div>
      <ul className="divide-y">
        {comps.map((c) => {
          const v = value[c.id] ?? 0;
          const changed = original && original[c.id] !== v;
          return (
            <li key={c.id} className="grid grid-cols-[minmax(0,1fr)_5.5rem] items-center gap-x-3 gap-y-2 px-1 py-2.5 sm:grid-cols-[minmax(0,1fr)_minmax(0,10rem)_5.5rem_4rem]">
              <div className="min-w-0">
                <Link href={`/competitions/${c.id}`} className="block truncate font-medium hover:underline">
                  {c.name}
                </Link>
                <div className="mt-0.5 flex items-center gap-1.5">
                  <StatusBadge status={c.status} />
                  {c.status === "final" && (
                    <span className="inline-flex items-center gap-1 text-[11px] text-muted-foreground">
                      <Lock className="size-3" /> results rescale
                    </span>
                  )}
                </div>
              </div>
              <Slider
                className="col-span-2 row-start-2 sm:col-span-1 sm:row-start-auto"
                min={0}
                max={CLUB_TOTAL}
                step={50}
                value={[v]}
                onValueChange={([x]) => onChange({ ...value, [c.id]: x })}
                aria-label={`${c.name} points`}
              />
              <Input
                type="number"
                min={0}
                max={100}
                step={0.01}
                className={cn("text-right tabular-nums", changed && "border-amber ring-1 ring-amber/40")}
                value={String(v / 100)}
                onChange={(e) => onChange({ ...value, [c.id]: Math.max(0, Math.round(Number(e.target.value || 0) * 100)) })}
                aria-label={`${c.name} points (number)`}
              />
              <span className="hidden text-right text-sm text-muted-foreground tabular-nums sm:block">{c.prevWeight100 !== undefined ? weight(c.prevWeight100) : "new"}</span>
            </li>
          );
        })}
      </ul>
      <div
        role="status"
        className={cn(
          "flex items-center justify-between rounded-lg px-3 py-2 text-sm font-semibold",
          diff === 0 ? "bg-emerald-100 text-emerald-900 dark:bg-emerald-500/15 dark:text-emerald-300" : "bg-red-100 text-red-900 dark:bg-red-500/15 dark:text-red-300",
        )}
      >
        <span>Total</span>
        <span className="tabular-nums">
          {weight(total)} / 100 {diff === 0 ? "✓" : diff > 0 ? `(${weight(diff)} over)` : `(${weight(-diff)} short)`}
        </span>
      </div>
    </div>
  );
}

export const weightsTotal = (comps: Competition[], v: Record<ID, number>) => comps.reduce((s, c) => s + (v[c.id] ?? 0), 0);
