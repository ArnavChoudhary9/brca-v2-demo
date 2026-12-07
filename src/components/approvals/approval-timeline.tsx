"use client";

import { Check, CornerUpLeft, FilePen, Send, ShieldAlert, Undo2, X } from "lucide-react";
import { DateIST } from "@/components/shared/date-ist";
import { ROLE_SHORT } from "@/lib/can";
import { cn } from "@/lib/utils";
import { useDemo } from "@/store";
import type { Submission } from "@/types";

const ACTION: Record<string, [React.ElementType, string, string]> = {
  approve: [Check, "Approved", "bg-emerald-600 text-white"],
  reject: [X, "Rejected", "bg-red-600 text-white"],
  return: [CornerUpLeft, "Returned for changes", "bg-amber text-plum"],
  override: [ShieldAlert, "Overridden and approved", "bg-primary text-primary-foreground"],
};

/** Who did what, when: created → submitted → decisions → withdrawn. */
export function ApprovalTimeline({ sub }: { sub: Submission }) {
  const users = useDemo((s) => s.users);
  const name = (id: string) => users.find((u) => u.id === id)?.name ?? id;
  const steps: { icon: React.ElementType; title: string; who?: string; at?: string; note?: string; cls: string }[] = [
    { icon: FilePen, title: "Created", who: name(sub.submittedBy), at: sub.createdAt, cls: "bg-muted text-muted-foreground" },
  ];
  if (sub.submittedAt) steps.push({ icon: Send, title: "Submitted for approval", who: name(sub.submittedBy), at: sub.submittedAt, cls: "bg-amber/30 text-bronze" });
  for (const d of sub.decisions) {
    const [icon, title, cls] = ACTION[d.action];
    steps.push({ icon, title, who: `${name(d.byUserId)} · ${ROLE_SHORT[d.role]}`, at: d.at, note: d.reason, cls });
  }
  if (sub.status === "withdrawn") steps.push({ icon: Undo2, title: "Withdrawn by the secretary", cls: "bg-muted text-muted-foreground" });
  if (sub.status === "pending") steps.push({ icon: Send, title: "Waiting for GSec or DGSec", cls: "border border-dashed bg-transparent text-muted-foreground" });

  return (
    <ol className="space-y-3">
      {steps.map((st, i) => (
        <li key={i} className="relative flex gap-3">
          {i < steps.length - 1 && <span className="absolute top-7 left-3 h-[calc(100%-12px)] w-px bg-border" />}
          <span className={cn("relative z-10 flex size-6 shrink-0 items-center justify-center rounded-full", st.cls)}>
            <st.icon className="size-3.5" />
          </span>
          <div className="min-w-0 text-sm">
            <p className="font-medium">{st.title}</p>
            {(st.who || st.at) && (
              <p className="text-xs text-muted-foreground">
                {st.who}
                {st.who && st.at && " · "}
                {st.at && <DateIST iso={st.at} />}
              </p>
            )}
            {st.note && <p className="mt-1 rounded-md bg-muted/70 px-2 py-1 text-xs">“{st.note}”</p>}
          </div>
        </li>
      ))}
    </ol>
  );
}
