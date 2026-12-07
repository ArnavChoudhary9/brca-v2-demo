"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { Ban, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Guard } from "@/components/shared/guard";
import { PageHeader } from "@/components/shared/page-header";
import { Missing } from "@/components/shared/missing";
import { EmptyState } from "@/components/shared/empty-state";
import { ImpactPreview } from "@/components/approvals/impact-preview";
import { WeightsEditor, weightsTotal } from "@/components/workspace/weights-editor";
import { byStart } from "@/lib/comp";
import { fmtDate, weight } from "@/lib/format";
import { CLUB_TOTAL, proposeReallocation } from "@/lib/scoring";
import { clubWeights, countedComps, previewImpact, unresolvedReallocation } from "@/lib/workflow";
import { useDemo } from "@/store";
import type { Competition, ID, Submission } from "@/types";

export default function CancelCompetitionPage() {
  const { id } = useParams<{ id: string }>();
  const comp = useDemo((s) => s.competitions.find((c) => c.id === id));
  const submissions = useDemo((s) => s.submissions);
  const competitions = useDemo((s) => s.competitions);
  const openRealloc = comp
    ? (submissions.find((x) => x.kind === "reallocation" && x.clubId === comp.clubId && x.status === "pending") ?? unresolvedReallocation(submissions, competitions, comp.clubId))
    : undefined;
  if (!comp) return <Missing what="Competition" href="/app/competitions" back="my competitions" />;
  return (
    <Guard action="comp.manage" resource={{ clubId: comp.clubId }} what="Cancel competition">
      <Link href="/app/competitions" className="text-sm text-muted-foreground hover:underline">
        ← My competitions
      </Link>
      <PageHeader className="mt-2" eyebrow={`${fmtDate(comp.startsAt)} · ${weight(comp.weight100)} points`} title={`Cancel ${comp.name}`} description="Cancelling is immediate and public. Its points are split across the club's other competitions; GSec or DGSec approves the split." />
      {!["scheduled", "live"].includes(comp.status) ? (
        <EmptyState title="This competition can't be cancelled" description={`It is ${comp.status.replace("_", " ")}.`} />
      ) : openRealloc ? (
        <EmptyState
          title="Finish the open reallocation first"
          description={`“${openRealloc.title}” is still open. One reallocation per club at a time keeps the points easy to check.`}
          action={
            <Button asChild variant="outline">
              <Link href="/app/allocation">Open reallocation</Link>
            </Button>
          }
        />
      ) : (
        <Form comp={comp} />
      )}
    </Guard>
  );
}

function Form({ comp }: { comp: Competition }) {
  const router = useRouter();
  const competitions = useDemo((s) => s.competitions);
  const results = useDemo((s) => s.results);
  const clubs = useDemo((s) => s.clubs);
  const hostels = useDemo((s) => s.hostels);
  const share = useDemo((s) => s.config.shareTable);
  const days = useDemo((s) => s.config.reallocationDays);
  const cancel = useDemo((s) => s.cancelCompetition);
  const before = clubWeights(competitions, comp.clubId);
  const proposal = proposeReallocation(before, comp.id);
  const others = countedComps(competitions, comp.clubId).filter((c) => c.id !== comp.id).sort(byStart);
  const [value, setValue] = useState<Record<ID, number>>(proposal);
  const [reason, setReason] = useState("");
  const [confirm, setConfirm] = useState(false);
  const total = weightsTotal(others, value);
  const reasonOk = reason.trim().length >= 10;

  const fake: Submission = { id: "preview", kind: "reallocation", title: "", submittedBy: "", createdAt: "", status: "pending", data: { kind: "reallocation", clubId: comp.clubId, cancelledCompId: comp.id, weights: value }, diff: [], decisions: [] };
  const impact = total === CLUB_TOTAL ? previewImpact({ competitions, results }, fake, { clubIds: clubs.map((c) => c.id), hostelIds: hostels.map((h) => h.id), share }) : null;

  const go = () => {
    cancel(comp.id, reason.trim(), value, true);
    toast.success(`${comp.name} cancelled`, { description: "The proposed split was sent to GSec and DGSec." });
    router.push("/app/submissions");
  };

  return (
    <div className="grid gap-6 lg:grid-cols-5">
      <div className="min-w-0 space-y-4 lg:col-span-3">
        <Card>
          <CardHeader>
            <CardTitle>Reason</CardTitle>
          </CardHeader>
          <CardContent>
            <Label htmlFor="reason" className="sr-only">
              Reason for cancelling
            </Label>
            <Textarea id="reason" rows={3} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="e.g. Venue unavailable and no slot before end-sems." />
            <p className="mt-1 text-xs text-muted-foreground">Shown on the public page. At least 10 characters.</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between gap-2">
            <CardTitle>Split its {weight(comp.weight100)} points</CardTitle>
            <Button variant="ghost" size="sm" onClick={() => setValue({ ...proposal })}>
              <RotateCcw /> Proposed split
            </Button>
          </CardHeader>
          <CardContent>
            <p className="mb-3 text-sm text-muted-foreground">Proposed in proportion to current weights. If no split is approved within {days} days, the proposed split applies.</p>
            <WeightsEditor comps={others} value={value} onChange={setValue} original={before} />
          </CardContent>
        </Card>
      </div>
      <div className="min-w-0 space-y-4 lg:col-span-2">
        <div className="space-y-4 lg:sticky lg:top-20">
          {impact ? <ImpactPreview lines={impact.lines} title="If the split is approved" /> : <ImpactPreview lines={[]} empty="Make the points total 100 to preview the standings." />}
          <Button variant="destructive" className="w-full" disabled={!reasonOk || total !== CLUB_TOTAL} onClick={() => setConfirm(true)}>
            <Ban /> Cancel competition
          </Button>
          {!reasonOk && <p className="text-xs text-muted-foreground">Add a reason to continue.</p>}
        </div>
      </div>
      <Dialog open={confirm} onOpenChange={setConfirm}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Cancel {comp.name}?</DialogTitle>
            <DialogDescription>It shows as cancelled on the public pages right away. The split goes to GSec and DGSec for approval.</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirm(false)}>
              Keep it
            </Button>
            <Button variant="destructive" onClick={go}>
              Yes, cancel it
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
