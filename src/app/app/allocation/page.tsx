"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { Ban, Hourglass, RotateCcw, Save, Send } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Guard } from "@/components/shared/guard";
import { PageHeader } from "@/components/shared/page-header";
import { EmptyState } from "@/components/shared/empty-state";
import { PageSkeleton } from "@/components/shared/skeletons";
import { DiffView } from "@/components/approvals/diff-view";
import { ImpactPreview } from "@/components/approvals/impact-preview";
import { CountdownBadge } from "@/components/approvals/countdown-badge";
import { WeightsEditor, weightsTotal } from "@/components/workspace/weights-editor";
import { byStart } from "@/lib/comp";
import { useDemoQuery } from "@/lib/fakeApi";
import { CLUB_TOTAL, proposeReallocation } from "@/lib/scoring";
import { clubWeights, countedComps, previewImpact, unresolvedReallocation } from "@/lib/workflow";
import { useCurrentUser, useDemo } from "@/store";
import type { Competition, ID, Submission } from "@/types";

export default function AllocationPage() {
  const user = useCurrentUser();
  return (
    <Guard action="allocation.edit" resource={{ clubId: user.clubId }} what="Allocation">
      {user.clubId && <Body clubId={user.clubId} />}
    </Guard>
  );
}

function Body({ clubId }: { clubId: ID }) {
  const { data: competitions, isLoading } = useDemoQuery(["allocation", clubId], (s) => s.competitions);
  const submissions = useDemo((s) => s.submissions);
  const club = useDemo((s) => s.clubs.find((c) => c.id === clubId));
  const mine = submissions.filter((x) => x.clubId === clubId && (x.kind === "allocation" || x.kind === "reallocation"));
  const pending = mine.find((x) => x.status === "pending");
  const realloc = unresolvedReallocation(submissions, competitions, clubId);
  const comps = countedComps(competitions, clubId).sort(byStart);

  if (isLoading) return <PageSkeleton />;
  return (
    <>
      <PageHeader
        eyebrow={club?.name}
        title={realloc ? "Reallocate points" : "Allocation"}
        description="Split the club's 100 trophy points across its competitions. Changes go to GSec or DGSec for approval. Points on finished events change their results' value too."
      />
      {pending ? (
        <Card>
          <CardContent className="space-y-4 pt-5">
            <EmptyState icon={Hourglass} title={`“${pending.title}” is waiting for approval`} description="You can withdraw it from My submissions to make changes." className="border-0 py-6" />
            <DiffView rows={pending.diff} hideUnchanged />
          </CardContent>
        </Card>
      ) : (
        <Editor key={realloc?.id ?? "alloc"} clubId={clubId} comps={comps} allComps={competitions} realloc={realloc} />
      )}
    </>
  );
}

function Editor({ clubId, comps, allComps, realloc }: { clubId: ID; comps: Competition[]; allComps: Competition[]; realloc?: Submission }) {
  const router = useRouter();
  const results = useDemo((s) => s.results);
  const clubs = useDemo((s) => s.clubs);
  const hostels = useDemo((s) => s.hostels);
  const share = useDemo((s) => s.config.shareTable);
  const save = useDemo((s) => s.saveAllocation);
  const cancelled = realloc?.data.kind === "reallocation" ? allComps.find((c) => c.id === (realloc.data as { cancelledCompId: ID }).cancelledCompId) : undefined;
  const original = clubWeights(allComps, clubId);
  const proposal = cancelled ? proposeReallocation({ ...original, [cancelled.id]: cancelled.weight100 }, cancelled.id) : original;
  const [value, setValue] = useState<Record<ID, number>>(() => (realloc?.data.kind === "reallocation" ? { ...realloc.data.weights } : { ...original }));

  const total = weightsTotal(comps, value);
  const changed = comps.some((c) => value[c.id] !== original[c.id]);
  const fake: Submission = {
    id: "preview",
    kind: realloc ? "reallocation" : "allocation",
    title: "",
    submittedBy: "",
    createdAt: "",
    status: "pending",
    data: realloc && cancelled ? { kind: "reallocation", clubId, cancelledCompId: cancelled.id, weights: value } : { kind: "allocation", clubId, weights: value },
    diff: [],
    decisions: [],
  };
  const impact = total === CLUB_TOTAL ? previewImpact({ competitions: allComps, results }, fake, { clubIds: clubs.map((c) => c.id), hostelIds: hostels.map((h) => h.id), share }) : null;

  const go = (submit: boolean) => {
    if (submit && total !== CLUB_TOTAL) return toast.error("Points must add up to exactly 100");
    if (submit && !realloc && !changed) return toast.info("Nothing changed");
    save(clubId, value, submit, realloc?.id);
    toast.success(submit ? "Sent for approval" : "Draft saved", { description: submit ? "GSec and DGSec have been notified." : undefined });
    if (submit) router.push("/app/submissions");
  };

  return (
    <div className="grid gap-6 lg:grid-cols-5">
      <div className="min-w-0 space-y-4 lg:col-span-3">
        {cancelled && (
          <Alert className="border-amber/60 bg-amber/10">
            <Ban />
            <AlertTitle className="flex flex-wrap items-center gap-2">
              {cancelled.name} was cancelled
              {cancelled.reallocationDueAt && <CountdownBadge until={cancelled.reallocationDueAt} label="Default split" />}
            </AlertTitle>
            <AlertDescription>
              Its {cancelled.weight100 / 100} points have to go to the other events. The system proposed a split in proportion to their weights.
              Adjust it if you like and submit; otherwise the proposed split applies automatically when the countdown ends.
              {(realloc?.status === "returned" || realloc?.status === "rejected") && <p className="mt-1 font-medium">{realloc.status === "returned" ? "Returned" : "Rejected"}: “{realloc.decisions.at(-1)?.reason}”</p>}
            </AlertDescription>
          </Alert>
        )}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between gap-2">
            <CardTitle>Points per competition</CardTitle>
            <Button variant="ghost" size="sm" onClick={() => setValue({ ...proposal })}>
              <RotateCcw /> {cancelled ? "Proposed split" : "Reset"}
            </Button>
          </CardHeader>
          <CardContent>
            <WeightsEditor comps={comps} value={value} onChange={setValue} original={original} />
          </CardContent>
        </Card>
      </div>
      <div className="min-w-0 space-y-4 lg:col-span-2">
        <div className="space-y-4 lg:sticky lg:top-20">
          {impact ? (
            <ImpactPreview lines={impact.lines} title="If approved: BRCA Trophy" empty="Standings don't change: only events not yet held move." />
          ) : (
            <ImpactPreview lines={[]} empty="Make the points total 100 to preview the standings." />
          )}
          <Button className="w-full" onClick={() => go(true)} disabled={total !== CLUB_TOTAL}>
            <Send /> Submit for approval
          </Button>
          {realloc && (
            <Button variant="outline" className="w-full" onClick={() => go(false)}>
              <Save /> Save draft
            </Button>
          )}
          <Button variant="ghost" asChild className="w-full">
            <Link href="/app/competitions">Back to my competitions</Link>
          </Button>
        </div>
      </div>
    </div>
  );
}
