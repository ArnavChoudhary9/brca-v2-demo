"use client";

import { ShieldAlert } from "lucide-react";
import { StatusBadge, ToneBadge } from "@/components/shared/status-badge";
import { ClubChip } from "@/components/shared/club-chip";
import { AgeBadge } from "./countdown-badge";
import { KIND_LABEL } from "@/lib/workflow";
import type { Submission } from "@/types";

/** Status, kind, club, ageing and override badges for a submission. */
export function SubmissionBadges({ sub, club = true }: { sub: Submission; club?: boolean }) {
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <StatusBadge status={sub.status} />
      <ToneBadge tone="plum">{KIND_LABEL[sub.kind]}</ToneBadge>
      {club && sub.clubId && <ClubChip clubId={sub.clubId} />}
      {sub.overriddenByGsec && (
        <ToneBadge tone="blue">
          <ShieldAlert /> Overridden by GSec
        </ToneBadge>
      )}
      <AgeBadge sub={sub} />
    </div>
  );
}

/** Where a secretary continues editing an open submission. */
export function editHref(sub: Submission): string | undefined {
  const d = sub.data;
  if (d.kind === "comp_create") return `/app/competitions/${d.comp.id}/edit`;
  if (d.kind === "comp_edit") return `/app/competitions/${d.compId}/edit`;
  if (d.kind === "results") return `/app/competitions/${d.compId}/results`;
  if (d.kind === "allocation" || d.kind === "reallocation") return "/app/allocation";
  return undefined;
}
