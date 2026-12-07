"use client";

import { useDemo } from "@/store";
import { cn } from "@/lib/utils";

export function ClubChip({ clubId, className }: { clubId: string; className?: string }) {
  const club = useDemo((s) => s.clubs.find((c) => c.id === clubId));
  if (!club) return null;
  return (
    <span
      className={cn("inline-flex h-5 items-center gap-1.5 rounded-full px-2 text-[11px] font-semibold whitespace-nowrap", className)}
      style={{ backgroundColor: `${club.color}1f`, color: club.color }}
    >
      <span className="size-1.5 rounded-full" style={{ backgroundColor: club.color }} />
      {club.short}
    </span>
  );
}
