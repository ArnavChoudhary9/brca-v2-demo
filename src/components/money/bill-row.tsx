"use client";

import Link from "next/link";
import { ChevronRight, Store, UserRound } from "lucide-react";
import { StatusBadge, ToneBadge } from "@/components/shared/status-badge";
import { ClubChip } from "@/components/shared/club-chip";
import { DateIST } from "@/components/shared/date-ist";
import { Money } from "@/components/shared/money";
import { nextStep, STEP_LABEL, tierOf } from "@/lib/money";
import { useDemo } from "@/store";
import type { Bill } from "@/types";

export function ModeBadge({ mode }: { mode: Bill["releaseMode"] }) {
  return mode === "vendor" ? (
    <ToneBadge tone="grey">
      <Store /> To vendor
    </ToneBadge>
  ) : (
    <ToneBadge tone="grey">
      <UserRound /> Reimbursement
    </ToneBadge>
  );
}

/** What the bill is waiting for, in words. */
export function useBillStage(b: Bill): string {
  const cfg = useDemo((s) => s.config);
  if (b.status === "draft") return "Draft: not sent yet";
  if (b.status === "returned") return "Returned to the secretary";
  if (b.status === "rejected") return "Rejected";
  if (b.status === "released") return `Released · UTR ${b.release?.utr ?? "—"}`;
  if (b.status === "ready_for_release") return b.release?.confirmedBy ? "Confirmed · UTR pending" : b.release ? "Waiting for 2nd Finance confirmation" : "Ready for Finance to release";
  const step = nextStep(b, cfg);
  return step ? `Waiting for ${STEP_LABEL[step]}` : "In approval";
}

export function BillRow({ b, href, club = true }: { b: Bill; href?: string; club?: boolean }) {
  const cfg = useDemo((s) => s.config);
  const stage = useBillStage(b);
  return (
    <li>
      <Link href={href ?? `/app/bills/${b.id}`} className="flex items-center gap-3 p-3 hover:bg-muted/40 sm:p-4">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <StatusBadge status={b.status} />
            {club && <ClubChip clubId={b.clubId} />}
            <ModeBadge mode={b.releaseMode} />
            <ToneBadge tone="plum">Tier {tierOf(b.amount, cfg)}</ToneBadge>
          </div>
          <p className="mt-1.5 truncate font-semibold">{b.title}</p>
          <p className="truncate text-xs text-muted-foreground">
            {b.number} · {stage} · <DateIST iso={b.submittedAt ?? b.createdAt} mode="relative" />
          </p>
        </div>
        <Money amount={b.amount} className="shrink-0 font-serif text-lg font-semibold" />
        <ChevronRight className="size-4 shrink-0 text-muted-foreground" />
      </Link>
    </li>
  );
}
