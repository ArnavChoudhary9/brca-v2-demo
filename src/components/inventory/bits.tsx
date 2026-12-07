"use client";

import { AlarmClock } from "lucide-react";
import { StatusBadge, ToneBadge } from "@/components/shared/status-badge";
import { CONDITION_LABEL, CONDITION_TONE, holderLabel, isOverdue } from "@/lib/inventory";
import { FilterSelect } from "@/components/public/filter-select";
import { CONDITIONS } from "@/lib/inventory";
import { useDemo, useNow } from "@/store";
import type { BorrowRequest, Condition, Holder } from "@/types";

export function ConditionBadge({ c }: { c: Condition }) {
  return <ToneBadge tone={CONDITION_TONE[c]}>{CONDITION_LABEL[c]}</ToneBadge>;
}

export function BorrowStatus({ b }: { b: BorrowRequest }) {
  const now = useNow();
  return (
    <span className="inline-flex flex-wrap gap-1.5">
      <StatusBadge status={b.status} />
      {isOverdue(b, now) && (
        <ToneBadge tone="red">
          <AlarmClock /> Overdue
        </ToneBadge>
      )}
    </span>
  );
}

export function useHolderLabel() {
  const clubs = useDemo((s) => s.clubs);
  const hostels = useDemo((s) => s.hostels);
  const users = useDemo((s) => s.users);
  return (h: Holder) => holderLabel(h, { clubs, hostels, users });
}

export function ConditionSelect({ value, onChange, className }: { value: Condition; onChange: (c: Condition) => void; className?: string }) {
  return <FilterSelect label="Condition" value={value} onChange={(v) => onChange(v as Condition)} className={className ?? "w-full"} options={CONDITIONS.map((c) => ({ value: c, label: CONDITION_LABEL[c] }))} />;
}
