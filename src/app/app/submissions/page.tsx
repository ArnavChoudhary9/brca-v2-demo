"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { ChevronDown, Inbox, Pencil, Send, Undo2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Guard } from "@/components/shared/guard";
import { PageHeader } from "@/components/shared/page-header";
import { EmptyState } from "@/components/shared/empty-state";
import { DateIST } from "@/components/shared/date-ist";
import { PageSkeleton } from "@/components/shared/skeletons";
import { DiffView } from "@/components/approvals/diff-view";
import { ApprovalTimeline } from "@/components/approvals/approval-timeline";
import { SubmissionBadges, editHref } from "@/components/approvals/submission-bits";
import { useDemoQuery } from "@/lib/fakeApi";
import { isOpen } from "@/lib/workflow";
import { cn } from "@/lib/utils";
import { useCurrentUser, useDemo } from "@/store";
import type { Submission } from "@/types";

export default function MySubmissionsPage() {
  return (
    <Guard action="submissions.view" what="My submissions">
      <Body />
    </Guard>
  );
}

function Body() {
  const user = useCurrentUser();
  const { data: submissions, isLoading } = useDemoQuery(["my-subs"], (s) => s.submissions);
  const [tab, setTab] = useState<"open" | "done">("open");
  const users = useDemo((s) => s.users);
  // Only the club's own secretaries' items (not Finance budget changes or Admin write-offs about the club).
  const mine = useMemo(() => submissions.filter((x) => x.clubId === user.clubId && users.find((u) => u.id === x.submittedBy)?.role === "club_secy"), [submissions, users, user.clubId]);
  const list = mine.filter((x) => (tab === "open" ? isOpen(x) : !isOpen(x)));
  const openCount = mine.filter(isOpen).length;

  if (isLoading) return <PageSkeleton />;
  return (
    <>
      <PageHeader title="My submissions" description="Everything your club has sent for approval: new competitions, edits, results and point allocations." />
      <Tabs value={tab} onValueChange={(v) => setTab(v as "open" | "done")} className="mb-4">
        <TabsList>
          <TabsTrigger value="open">Open ({openCount})</TabsTrigger>
          <TabsTrigger value="done">Decided ({mine.length - openCount})</TabsTrigger>
        </TabsList>
      </Tabs>
      {list.length === 0 ? (
        <EmptyState icon={Inbox} title={tab === "open" ? "Nothing open" : "No decisions yet"} description={tab === "open" ? "Drafts, items waiting for approval and items returned to you show here." : "Approved, rejected and withdrawn items show here."} />
      ) : (
        <ul className="space-y-3">
          {list.map((s) => (
            <SubmissionCard key={s.id} sub={s} />
          ))}
        </ul>
      )}
    </>
  );
}

function SubmissionCard({ sub }: { sub: Submission }) {
  const [open, setOpen] = useState(sub.status === "returned");
  const [confirm, setConfirm] = useState(false);
  const withdraw = useDemo((s) => s.withdrawSubmission);
  const resubmit = useDemo((s) => s.resubmit);
  const href = editHref(sub);
  const last = sub.decisions.at(-1);

  return (
    <li>
      <Card className={cn(sub.status === "returned" && "border-amber/70")}>
        <CardContent className="pt-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0">
              <SubmissionBadges sub={sub} club={false} />
              <p className="mt-1.5 font-semibold">{sub.title}</p>
              <p className="text-xs text-muted-foreground">
                {sub.submittedAt ? (
                  <>
                    Submitted <DateIST iso={sub.submittedAt} mode="relative" />
                  </>
                ) : (
                  <>
                    Draft saved <DateIST iso={sub.createdAt} mode="relative" />
                  </>
                )}
              </p>
              {last?.reason && (sub.status === "returned" || sub.status === "rejected") && (
                <p className="mt-2 rounded-md bg-muted/70 px-2 py-1 text-sm">
                  <span className="font-medium">{last.role === "gsec" ? "GSec" : "DGSec"}:</span> “{last.reason}”
                </p>
              )}
            </div>
            <div className="flex flex-wrap gap-2">
              {sub.status === "pending" && (
                <Button size="sm" variant="outline" onClick={() => setConfirm(true)}>
                  <Undo2 /> Withdraw
                </Button>
              )}
              {(sub.status === "draft" || sub.status === "returned") && href && (
                <Button size="sm" variant={sub.status === "returned" ? "default" : "outline"} asChild>
                  <Link href={href}>
                    <Pencil /> {sub.status === "returned" ? "Make changes" : "Continue"}
                  </Link>
                </Button>
              )}
              {(sub.status === "draft" || sub.status === "withdrawn") && (
                <Button
                  size="sm"
                  variant={sub.status === "draft" ? "default" : "outline"}
                  onClick={() => {
                    resubmit(sub.id);
                    toast.success("Submitted for approval");
                  }}
                >
                  <Send /> {sub.status === "draft" ? "Submit" : "Submit again"}
                </Button>
              )}
              <Button size="sm" variant="ghost" onClick={() => setOpen(!open)} aria-expanded={open}>
                Details <ChevronDown className={cn("transition-transform", open && "rotate-180")} />
              </Button>
            </div>
          </div>
          {open && (
            <div className="mt-4 grid gap-4 border-t pt-4 md:grid-cols-2">
              <DiffView rows={sub.diff} />
              <ApprovalTimeline sub={sub} />
            </div>
          )}
        </CardContent>
      </Card>
      <Dialog open={confirm} onOpenChange={setConfirm}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Withdraw “{sub.title}”?</DialogTitle>
            <DialogDescription>It leaves the approval queue. You can change it and submit again.</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirm(false)}>
              Keep it
            </Button>
            <Button
              onClick={() => {
                withdraw(sub.id);
                setConfirm(false);
                toast.success("Withdrawn");
              }}
            >
              Withdraw
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </li>
  );
}
