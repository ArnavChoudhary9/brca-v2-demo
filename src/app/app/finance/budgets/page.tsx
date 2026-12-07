"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Hourglass, Pencil } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Guard } from "@/components/shared/guard";
import { PageHeader } from "@/components/shared/page-header";
import { PageSkeleton } from "@/components/shared/skeletons";
import { ClubChip } from "@/components/shared/club-chip";
import { ToneBadge } from "@/components/shared/status-badge";
import { BudgetBar } from "@/components/money/budget-bar";
import { inr } from "@/lib/format";
import { budgetSummary } from "@/lib/money";
import { useDemoQuery } from "@/lib/fakeApi";
import { useDemo } from "@/store";
import type { Club } from "@/types";

export default function FinanceBudgetsPage() {
  return (
    <Guard action="budget.adjust" what="Club budgets">
      <Body />
    </Guard>
  );
}

function Body() {
  const { data: budgets, isLoading } = useDemoQuery(["budgets"], (s) => s.budgets);
  const bills = useDemo((s) => s.bills);
  const clubs = useDemo((s) => s.clubs);
  const subs = useDemo((s) => s.submissions);
  const [edit, setEdit] = useState<Club | null>(null);
  const rows = clubs.map((c) => ({ club: c, b: budgetSummary(c.id, budgets, bills), pending: subs.find((x) => x.kind === "budget" && x.clubId === c.id && x.status === "pending") }));
  const total = rows.reduce(
    (t, r) => ({ allocated: t.allocated + r.b.allocated, committed: t.committed + r.b.committed, spent: t.spent + r.b.spent, remaining: t.remaining + r.b.remaining }),
    { allocated: 0, committed: 0, spent: 0, remaining: 0 },
  );

  if (isLoading) return <PageSkeleton />;
  return (
    <>
      <PageHeader title="Club budgets" eyebrow="2026–27" description="Change a club's allocation here. The change goes to GSec or DGSec for approval before it applies." />
      <Card className="mb-6">
        <CardContent className="pt-5">
          <p className="mb-3 text-sm font-semibold">All clubs</p>
          <BudgetBar b={total} />
        </CardContent>
      </Card>
      <ul className="grid gap-3 md:grid-cols-2">
        {rows.map(({ club, b, pending }) => (
          <li key={club.id}>
            <Card className="h-full">
              <CardContent className="space-y-3 pt-5">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <ClubChip clubId={club.id} />
                    <p className="mt-1 font-semibold">{club.name}</p>
                  </div>
                  <Button size="sm" variant="outline" disabled={!!pending} onClick={() => setEdit(club)}>
                    <Pencil /> Adjust
                  </Button>
                </div>
                <BudgetBar b={b} compact />
                <p className="flex flex-wrap justify-between gap-x-3 text-xs text-muted-foreground">
                  <span>
                    Allocated <span className="font-semibold text-foreground tabular-nums">{inr(b.allocated)}</span>
                  </span>
                  <span>Spent {inr(b.spent)}</span>
                  <span>Committed {inr(b.committed)}</span>
                  <span>Left {inr(b.remaining)}</span>
                </p>
                {pending && pending.data.kind === "budget" && (
                  <ToneBadge tone="amber">
                    <Hourglass /> {inr(pending.data.allocated)} waiting for GSec approval
                  </ToneBadge>
                )}
              </CardContent>
            </Card>
          </li>
        ))}
      </ul>
      <AdjustDialog club={edit} current={edit ? rows.find((r) => r.club.id === edit.id)!.b.allocated : 0} onClose={() => setEdit(null)} />
    </>
  );
}

function AdjustDialog({ club, current, onClose }: { club: Club | null; current: number; onClose: () => void }) {
  const propose = useDemo((s) => s.proposeBudget);
  const [amount, setAmount] = useState("");
  const [reason, setReason] = useState("");
  const value = Math.round(Number(amount) || 0);
  return (
    <Dialog
      open={!!club}
      onOpenChange={(o) => {
        if (!o) {
          onClose();
          setAmount("");
          setReason("");
        }
      }}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Adjust {club?.name} budget</DialogTitle>
          <DialogDescription>Currently {inr(current)}. GSec or DGSec approves the new amount.</DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          <div>
            <Label htmlFor="amt" className="mb-1.5 block">
              New allocation (₹)
            </Label>
            <Input id="amt" type="number" min={0} value={amount} onChange={(e) => setAmount(e.target.value)} placeholder={String(current)} />
            {value > 0 && (
              <p className="mt-1 text-xs text-muted-foreground">
                {value >= current ? "+" : "−"}
                {inr(Math.abs(value - current))}
              </p>
            )}
          </div>
          <div>
            <Label htmlFor="why" className="mb-1.5 block">
              Reason
            </Label>
            <Textarea id="why" rows={2} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="e.g. Inter-IIT prelims added to the calendar" />
          </div>
        </div>
        <DialogFooter>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button
            onClick={() => {
              if (!club || value <= 0 || value === current || reason.trim().length < 10) {
                toast.error(value === current ? "That's the current amount" : "Enter a new amount and a reason (10+ characters)");
                return;
              }
              propose(club.id, value, reason.trim());
              toast.success("Sent for approval", { description: `${club.name}: ${inr(current)} → ${inr(value)}` });
              onClose();
              setAmount("");
              setReason("");
            }}
          >
            Send for approval
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
