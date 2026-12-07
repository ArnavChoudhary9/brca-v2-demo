"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Check, CornerUpLeft, Info, ShieldAlert, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Textarea } from "@/components/ui/textarea";
import { DateIST } from "@/components/shared/date-ist";
import { DiffView } from "./diff-view";
import { ImpactPreview } from "./impact-preview";
import { ApprovalTimeline } from "./approval-timeline";
import { SubmissionBadges } from "./submission-bits";
import { can } from "@/lib/can";
import { approvalBlocker, overridable, previewImpact } from "@/lib/workflow";
import { useCurrentUser, useDemo } from "@/store";
import type { Submission } from "@/types";

type Mode = null | "reject" | "return" | "override";

const MIN_REASON = 10;

export function ApprovalDrawer({ sub, onClose }: { sub: Submission | undefined; onClose: () => void }) {
  return (
    <Sheet open={!!sub} onOpenChange={(o) => !o && onClose()}>
      <SheetContent className="w-full gap-0 overflow-y-auto sm:max-w-xl">{sub && <Body key={sub.id + sub.status} sub={sub} onClose={onClose} />}</SheetContent>
    </Sheet>
  );
}

function Body({ sub, onClose }: { sub: Submission; onClose: () => void }) {
  const user = useCurrentUser();
  const users = useDemo((s) => s.users);
  const competitions = useDemo((s) => s.competitions);
  const results = useDemo((s) => s.results);
  const clubs = useDemo((s) => s.clubs);
  const hostels = useDemo((s) => s.hostels);
  const share = useDemo((s) => s.config.shareTable);
  const decide = useDemo((s) => s.decide);
  const override = useDemo((s) => s.override);
  const [mode, setMode] = useState<Mode>(null);
  const [reason, setReason] = useState("");

  const author = users.find((u) => u.id === sub.submittedBy);
  const canDecide = can(user, "submission.decide") && sub.status === "pending";
  const blocker = approvalBlocker(sub, competitions);
  const canOverride = can(user, "approval.override") && overridable(sub) && !blocker;
  const dgsecDecision = sub.decisions.findLast((d) => d.role === "dgsec");
  const affectsStandings = ["results", "correction", "allocation", "reallocation", "comp_create"].includes(sub.kind);
  const impact =
    affectsStandings && !blocker && (sub.status === "pending" || canOverride)
      ? previewImpact({ competitions, results }, sub, { clubIds: clubs.map((c) => c.id), hostelIds: hostels.map((h) => h.id), share })
      : null;

  const act = (action: "approve" | "reject" | "return" | "override") => {
    const r = reason.trim();
    if (action !== "approve" && r.length < MIN_REASON) {
      toast.error(`Add a reason (at least ${MIN_REASON} characters)`);
      return;
    }
    if (action === "override") override(sub.id, r);
    else decide(sub.id, action, r || undefined);
    const msg = { approve: "Approved", reject: "Rejected", return: "Returned for changes", override: "Overridden and approved" }[action];
    toast.success(msg, {
      description: action === "approve" || action === "override" ? (affectsStandings && impact?.lines.length ? "Standings updated with a new snapshot." : "The change is now live.") : `${author?.name ?? "The secretary"} has been notified.`,
    });
    onClose();
  };

  return (
    <>
      <SheetHeader className="border-b">
        <SubmissionBadges sub={sub} />
        <SheetTitle className="font-serif text-2xl">{sub.title}</SheetTitle>
        <SheetDescription>
          {author?.name} · {author?.title}
          {sub.submittedAt && (
            <>
              {" · "}submitted <DateIST iso={sub.submittedAt} />
            </>
          )}
        </SheetDescription>
      </SheetHeader>

      <div className="space-y-5 p-4">
        {dgsecDecision && !sub.overriddenByGsec && (
          <p className="flex gap-2 rounded-lg border border-sky-300/60 bg-sky-50 p-3 text-sm dark:border-sky-500/30 dark:bg-sky-500/10">
            <Info className="mt-0.5 size-4 shrink-0 text-sky-700 dark:text-sky-300" />
            <span>
              DGSec {dgsecDecision.action === "reject" ? "rejected" : dgsecDecision.action === "approve" ? "approved" : "returned"} this.{" "}
              <strong>{user.role === "gsec" ? "You can override this decision." : "GSec can override DGSec decisions."}</strong>
            </span>
          </p>
        )}

        <section>
          <h3 className="mb-2 text-xs font-semibold tracking-wide text-muted-foreground uppercase">Changes</h3>
          <DiffView rows={sub.diff} />
        </section>

        {impact && (
          <section>
            <ImpactPreview lines={impact.lines} title="If approved: BRCA Trophy" empty="No change to the BRCA Trophy standings: only events not yet held are affected." />
          </section>
        )}

        <section>
          <h3 className="mb-3 text-xs font-semibold tracking-wide text-muted-foreground uppercase">History</h3>
          <ApprovalTimeline sub={sub} />
        </section>

        {(canDecide || canOverride || (blocker && overridable(sub) && can(user, "approval.override"))) && (
          <section className="space-y-3 rounded-xl border bg-muted/30 p-3">
            {mode && (
              <div>
                <Label htmlFor="reason" className="mb-1.5 block">
                  {mode === "override" ? "Why are you overriding DGSec?" : mode === "reject" ? "Why reject it?" : "What should the secretary change?"}
                </Label>
                <Textarea id="reason" rows={3} value={reason} onChange={(e) => setReason(e.target.value)} autoFocus />
                <p className="mt-1 text-xs text-muted-foreground">Sent to the secretary{mode === "override" ? " and DGSec" : ""}, and kept in the audit log.</p>
              </div>
            )}
            {blocker && (canDecide || overridable(sub)) && <p className="rounded-lg border border-amber/60 bg-amber/10 p-2.5 text-sm">{blocker}</p>}
            {canDecide && !mode && (
              <div className="flex flex-wrap gap-2">
                {!blocker && (
                  <Button onClick={() => act("approve")} className="bg-emerald-600 text-white hover:bg-emerald-700">
                    <Check /> Approve
                  </Button>
                )}
                <Button variant="outline" onClick={() => setMode("return")}>
                  <CornerUpLeft /> Return for changes
                </Button>
                <Button variant="outline" className="text-destructive" onClick={() => setMode("reject")}>
                  <X /> Reject
                </Button>
              </div>
            )}
            {canOverride && !mode && (
              <Button onClick={() => setMode("override")}>
                <ShieldAlert /> Override and approve
              </Button>
            )}
            {mode && (
              <div className="flex flex-wrap gap-2">
                <Button variant={mode === "reject" ? "destructive" : "default"} onClick={() => act(mode)}>
                  {mode === "override" ? "Override and approve" : mode === "reject" ? "Reject" : "Return to secretary"}
                </Button>
                <Button variant="ghost" onClick={() => { setMode(null); setReason(""); }}>
                  Back
                </Button>
              </div>
            )}
            {user.role === "dgsec" && canDecide && !mode && <p className="text-xs text-muted-foreground">GSec can override DGSec decisions.</p>}
          </section>
        )}
        {!canDecide && !canOverride && sub.status === "pending" && (
          <p className="rounded-lg bg-muted/60 p-3 text-sm text-muted-foreground">Read only. GSec or DGSec decides secretaries&apos; submissions.</p>
        )}
      </div>
    </>
  );
}
