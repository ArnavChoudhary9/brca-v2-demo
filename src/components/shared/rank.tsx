import { cn } from "@/lib/utils";

/** Rank cell. Shared ranks show "=7" so ties are obvious (1, 2, =3, =3, 5). */
export function Rank({ rank, tied, className }: { rank: number; tied?: boolean; className?: string }) {
  return (
    <span
      title={tied ? `Tied ${rank}` : undefined}
      className={cn(
        "inline-flex min-w-8 justify-center font-serif text-lg font-bold tabular-nums",
        rank === 1 ? "rounded-md bg-amber/25 text-bronze" : rank <= 3 ? "text-bronze" : "text-muted-foreground",
        className,
      )}
    >
      {tied ? "=" : ""}
      {rank}
    </span>
  );
}

/** Set of ranks that appear more than once. */
export function tiedRanks(rows: { rank: number }[]): Set<number> {
  const seen = new Map<number, number>();
  for (const r of rows) seen.set(r.rank, (seen.get(r.rank) ?? 0) + 1);
  return new Set([...seen].filter(([, n]) => n > 1).map(([r]) => r));
}
