"use client";

import Link from "next/link";
import { MapPin, Clock } from "lucide-react";
import { ClubChip } from "@/components/shared/club-chip";
import { StatusBadge } from "@/components/shared/status-badge";
import { fmtTime, fmtWeekday, istParts, weight } from "@/lib/format";
import { cn } from "@/lib/utils";
import { useDemo } from "@/store";
import type { Competition } from "@/types";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** Date tile + name + venue. Used on home, lists, club and hostel pages. */
export function CompCard({ comp, className }: { comp: Competition; className?: string }) {
  const club = useDemo((s) => s.clubs.find((c) => c.id === comp.clubId));
  const { day, month } = istParts(comp.startsAt);
  return (
    <Link
      href={`/competitions/${comp.id}`}
      className={cn("group flex gap-3 rounded-xl border bg-card p-3 transition-shadow hover:shadow-md", className)}
    >
      <div
        className="flex w-14 shrink-0 flex-col items-center justify-center rounded-lg py-1.5"
        style={{ backgroundColor: `${club?.color ?? "#888"}14` }}
      >
        <span className="text-[10px] font-semibold uppercase" style={{ color: club?.color }}>
          {fmtWeekday(comp.startsAt)}
        </span>
        <span className="font-serif text-2xl leading-none font-bold">{day}</span>
        <span className="text-[10px] font-semibold text-muted-foreground uppercase">{MONTHS[month - 1]}</span>
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-1.5">
          <ClubChip clubId={comp.clubId} />
          <StatusBadge status={comp.status} />
        </div>
        <p className="mt-1 truncate font-semibold group-hover:underline">{comp.name}</p>
        <p className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-muted-foreground">
          <span className="inline-flex items-center gap-1">
            <Clock className="size-3" /> {fmtTime(comp.startsAt)}
          </span>
          <span className="inline-flex min-w-0 items-center gap-1">
            <MapPin className="size-3 shrink-0" /> <span className="truncate">{comp.venue}</span>
          </span>
          <span className="tabular-nums">{weight(comp.weight100)} pts</span>
        </p>
      </div>
    </Link>
  );
}
