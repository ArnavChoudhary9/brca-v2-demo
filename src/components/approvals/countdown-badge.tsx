"use client";

import { AlarmClock, BellRing, Clock } from "lucide-react";
import { ToneBadge } from "@/components/shared/status-badge";
import { ageOf } from "@/lib/workflow";
import { useDemo, useNow } from "@/store";
import type { Submission } from "@/types";

function span(ms: number) {
  const h = Math.max(0, Math.round(ms / 3_600_000));
  return h >= 24 ? `${Math.floor(h / 24)} d ${h % 24} h` : `${h} h`;
}

/** 48 h reminder / 96 h escalation badge for a pending submission, computed from submittedAt. */
export function AgeBadge({ sub }: { sub: Pick<Submission, "submittedAt" | "status"> }) {
  const now = useNow();
  const cfg = useDemo((s) => s.config.escalation);
  const age = ageOf(sub, now, cfg);
  if (!age) return null;
  if (age.level === "escalated")
    return (
      <ToneBadge tone="red">
        <AlarmClock /> Escalated · {span(age.hours * 3_600_000)} waiting
      </ToneBadge>
    );
  if (age.level === "reminded")
    return (
      <ToneBadge tone="amber" >
        <BellRing /> Reminder sent · escalates in {span(age.nextAt! - now)}
      </ToneBadge>
    );
  return (
    <ToneBadge tone="grey">
      <Clock /> {span(age.hours * 3_600_000)} waiting
    </ToneBadge>
  );
}

/** Countdown to a deadline, e.g. the default reallocation split. */
export function CountdownBadge({ until, label }: { until: string; label: string }) {
  const now = useNow();
  const left = Date.parse(until) - now;
  return (
    <ToneBadge tone={left <= 0 ? "red" : left < 2 * 86_400_000 ? "amber" : "plum"}>
      <Clock /> {left <= 0 ? `${label} now due` : `${label} in ${span(left)}`}
    </ToneBadge>
  );
}
