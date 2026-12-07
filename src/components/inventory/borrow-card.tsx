"use client";

import { useState } from "react";
import { toast } from "sonner";
import { ArrowRight, Check, HandHelping, Undo2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { DateIST } from "@/components/shared/date-ist";
import { CONDITION_LABEL } from "@/lib/inventory";
import { useDemo } from "@/store";
import type { BorrowRequest, Condition } from "@/types";
import { BorrowStatus, ConditionSelect, useHolderLabel } from "./bits";

/** One borrow request. `lender` shows the holder's controls: approve → hand over → record return. */
export function BorrowCard({ b, lender, onOpenItem }: { b: BorrowRequest; lender?: boolean; onOpenItem?: (id: string) => void }) {
  const item = useDemo((s) => s.inventory.find((x) => x.id === b.itemId));
  const requester = useDemo((s) => s.users.find((u) => u.id === b.requesterId));
  const decide = useDemo((s) => s.decideBorrow);
  const handOver = useDemo((s) => s.handOver);
  const returnItem = useDemo((s) => s.returnItem);
  const label = useHolderLabel();
  const [mode, setMode] = useState<null | "decline" | "handover" | "return">(null);
  const [cond, setCond] = useState<Condition>(item?.condition ?? "good");
  const [note, setNote] = useState("");
  if (!item) return null;

  return (
    <Card>
      <CardContent className="space-y-3 pt-4">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="min-w-0">
            <BorrowStatus b={b} />
            <button type="button" onClick={() => onOpenItem?.(item.id)} className="mt-1.5 block text-left font-semibold hover:underline">
              {item.name}
            </button>
            <p className="flex flex-wrap items-center gap-1 text-xs text-muted-foreground">
              {label(b.lender)} <ArrowRight className="size-3" /> {label(b.borrower)} · {requester?.name}
            </p>
          </div>
          <div className="text-right text-xs text-muted-foreground">
            <p>
              Requested <DateIST iso={b.requestedAt} mode="relative" />
            </p>
            <p>
              Due <DateIST iso={b.dueAt} mode="date" />
            </p>
          </div>
        </div>
        <p className="text-sm">“{b.purpose}”</p>
        {(b.handoverCondition || b.returnCondition) && (
          <p className="text-xs text-muted-foreground">
            {b.handoverCondition && <>Handed over {CONDITION_LABEL[b.handoverCondition]}</>}
            {b.returnCondition && <> · returned {CONDITION_LABEL[b.returnCondition]}</>}
            {b.returnNote && <> · “{b.returnNote}”</>}
          </p>
        )}
        {b.status === "rejected" && b.rejectReason && <p className="rounded-md bg-muted/70 px-2 py-1 text-sm">Declined: “{b.rejectReason}”</p>}

        {lender && b.status === "requested" && !mode && (
          <div className="flex flex-wrap gap-2">
            <Button
              size="sm"
              className="bg-emerald-600 text-white hover:bg-emerald-700"
              onClick={() => {
                decide(b.id, true);
                toast.success("Request approved", { description: "Hand it over when they collect it." });
              }}
            >
              <Check /> Approve
            </Button>
            <Button size="sm" variant="outline" onClick={() => setMode("decline")}>
              <X /> Decline
            </Button>
          </div>
        )}
        {lender && b.status === "approved" && !mode && (
          <Button size="sm" onClick={() => setMode("handover")}>
            <HandHelping /> Hand over
          </Button>
        )}
        {lender && b.status === "handed_over" && !mode && (
          <Button size="sm" variant="outline" onClick={() => setMode("return")}>
            <Undo2 /> Record return
          </Button>
        )}

        {mode && (
          <div className="space-y-2 rounded-lg border bg-muted/30 p-3">
            {mode === "decline" ? (
              <Input placeholder="Reason (optional)" value={note} onChange={(e) => setNote(e.target.value)} />
            ) : (
              <>
                <Label className="block">Condition {mode === "handover" ? "at handover" : "on return"}</Label>
                <ConditionSelect value={cond} onChange={setCond} className="w-full sm:w-56" />
                {mode === "return" && <Input placeholder="Note, e.g. two keys sticky" value={note} onChange={(e) => setNote(e.target.value)} />}
              </>
            )}
            <div className="flex gap-2">
              <Button
                size="sm"
                variant={mode === "decline" ? "destructive" : "default"}
                onClick={() => {
                  if (mode === "decline") decide(b.id, false, note.trim() || undefined);
                  if (mode === "handover") handOver(b.id, cond);
                  if (mode === "return") returnItem(b.id, cond, note.trim());
                  toast.success(mode === "decline" ? "Request declined" : mode === "handover" ? "Handed over" : "Return recorded", {
                    description: mode === "decline" ? undefined : `Condition: ${CONDITION_LABEL[cond]}. Added to the item's history.`,
                  });
                  setMode(null);
                  setNote("");
                }}
              >
                {mode === "decline" ? "Decline" : mode === "handover" ? "Confirm handover" : "Confirm return"}
              </Button>
              <Button size="sm" variant="ghost" onClick={() => setMode(null)}>
                Back
              </Button>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
