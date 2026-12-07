"use client";

import { Banknote, Check, CircleDashed, CornerUpLeft, FilePen, Send, ShieldCheck, X } from "lucide-react";
import { DateIST } from "@/components/shared/date-ist";
import { ROLE_SHORT } from "@/lib/can";
import { requiredSteps, STEP_LABEL } from "@/lib/money";
import { cn } from "@/lib/utils";
import { useDemo } from "@/store";
import type { Bill } from "@/types";

interface Step {
  icon: React.ElementType;
  title: string;
  who?: string;
  at?: string;
  note?: string;
  cls: string;
}

const DONE = "bg-emerald-600 text-white";
const TODO = "border border-dashed bg-transparent text-muted-foreground";

/** Approval timeline for a bill: who, when, which tier step, then the release steps. */
export function BillTimeline({ bill }: { bill: Bill }) {
  const users = useDemo((s) => s.users);
  const cfg = useDemo((s) => s.config);
  const name = (id: string) => {
    const u = users.find((x) => x.id === id);
    return u ? `${u.name} · ${u.role === "finance" ? u.title?.replace("Finance Officer", "Finance") : ROLE_SHORT[u.role]}` : id;
  };
  const steps: Step[] = [{ icon: FilePen, title: "Raised", who: name(bill.raisedBy), at: bill.createdAt, cls: "bg-muted text-muted-foreground" }];
  if (bill.submittedAt) steps.push({ icon: Send, title: "Submitted for approval", who: name(bill.raisedBy), at: bill.submittedAt, cls: "bg-amber/30 text-bronze" });

  for (const a of bill.approvals) {
    const [icon, verb, cls] = a.action === "approve" ? [Check, "approved", DONE] : a.action === "reject" ? [X, "rejected", "bg-red-600 text-white"] : [CornerUpLeft, "returned for changes", "bg-amber text-plum"];
    steps.push({ icon, title: `${STEP_LABEL[a.step]}: ${verb}`, who: name(a.byUserId), at: a.at, note: a.note, cls });
  }
  const live = !["draft", "rejected", "returned"].includes(bill.status);
  if (live) {
    const done = new Set(bill.approvals.filter((a) => a.action === "approve").map((a) => a.step));
    for (const st of requiredSteps(bill.amount, cfg)) if (!done.has(st)) steps.push({ icon: CircleDashed, title: STEP_LABEL[st], cls: TODO });
    const r = bill.release;
    steps.push(r ? { icon: Banknote, title: "Release initiated", who: name(r.initiatedBy), at: r.initiatedAt, cls: DONE } : { icon: CircleDashed, title: "Release initiated by Finance", cls: TODO });
    steps.push(r?.confirmedBy ? { icon: ShieldCheck, title: "Confirmed by a second Finance officer", who: name(r.confirmedBy), at: r.confirmedAt, cls: DONE } : { icon: CircleDashed, title: "Confirmed by a second Finance officer", cls: TODO });
    steps.push(r?.utr ? { icon: Banknote, title: `Released · UTR ${r.utr}`, at: r.releasedAt, cls: "bg-sky-600 text-white" } : { icon: CircleDashed, title: "Released (UTR recorded)", cls: TODO });
  }

  return (
    <ol className="space-y-3">
      {steps.map((st, i) => (
        <li key={i} className="relative flex gap-3">
          {i < steps.length - 1 && <span className="absolute top-7 left-3 h-[calc(100%-12px)] w-px bg-border" />}
          <span className={cn("relative z-10 flex size-6 shrink-0 items-center justify-center rounded-full", st.cls)}>
            <st.icon className="size-3.5" />
          </span>
          <div className="min-w-0 text-sm">
            <p className={cn("font-medium", st.cls === TODO && "text-muted-foreground")}>{st.title}</p>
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
