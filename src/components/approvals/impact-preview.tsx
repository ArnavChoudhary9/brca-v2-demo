"use client";

import { ArrowDown, ArrowUp, Minus } from "lucide-react";
import { ordinal, type ImpactLine } from "@/lib/scoring";
import { pts } from "@/lib/format";
import { cn } from "@/lib/utils";
import { useDemo } from "@/store";

/** "Girnar moves 3rd → 2nd (+5.00)". Empty when nothing on the BRCA table changes. */
export function ImpactPreview({ lines, title = "Impact on the BRCA Trophy", empty = "No change to the BRCA Trophy standings.", limit = 8 }: { lines: ImpactLine[]; title?: string; empty?: string; limit?: number }) {
  const hostels = useDemo((s) => s.hostels);
  const name = (id: string) => hostels.find((h) => h.id === id)?.name ?? id;
  const shown = [...lines].sort((a, b) => Math.abs(b.fromRank - b.toRank) - Math.abs(a.fromRank - a.toRank) || b.delta - a.delta).slice(0, limit);
  return (
    <div className="rounded-lg border p-3">
      <p className="mb-2 text-xs font-semibold tracking-wide text-muted-foreground uppercase">{title}</p>
      {shown.length === 0 ? (
        <p className="text-sm text-muted-foreground">{empty}</p>
      ) : (
        <ul className="space-y-1.5 text-sm">
          {shown.map((l) => {
            const up = l.toRank < l.fromRank;
            const down = l.toRank > l.fromRank;
            const I = up ? ArrowUp : down ? ArrowDown : Minus;
            return (
              <li key={l.hostelId} className="flex items-center gap-2">
                <I className={cn("size-4 shrink-0", up ? "text-emerald-600" : down ? "text-red-600" : "text-muted-foreground")} />
                <span className="min-w-0 flex-1">
                  <strong className="font-semibold">{name(l.hostelId)}</strong>{" "}
                  {l.fromRank !== l.toRank ? (
                    <>
                      moves {ordinal(l.fromRank)} → <strong>{ordinal(l.toRank)}</strong>
                    </>
                  ) : (
                    <>stays {ordinal(l.toRank)}</>
                  )}
                </span>
                <span className={cn("shrink-0 font-medium tabular-nums", l.delta > 0 ? "text-emerald-700 dark:text-emerald-400" : l.delta < 0 ? "text-red-700 dark:text-red-400" : "text-muted-foreground")}>
                  {l.delta > 0 ? "+" : ""}
                  {pts(l.delta)}
                </span>
              </li>
            );
          })}
          {lines.length > shown.length && <li className="text-xs text-muted-foreground">and {lines.length - shown.length} more</li>}
        </ul>
      )}
    </div>
  );
}
