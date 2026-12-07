"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Suspense, useMemo } from "react";
import { ChevronRight, Inbox, Package, Receipt } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Guard } from "@/components/shared/guard";
import { PageHeader } from "@/components/shared/page-header";
import { EmptyState } from "@/components/shared/empty-state";
import { DateIST } from "@/components/shared/date-ist";
import { PageSkeleton } from "@/components/shared/skeletons";
import { SubmissionBadges } from "@/components/approvals/submission-bits";
import { ApprovalDrawer } from "@/components/approvals/approval-drawer";
import { can } from "@/lib/can";
import { useDemoQuery } from "@/lib/fakeApi";
import { nextStep } from "@/lib/money";
import { ageOf, overridable } from "@/lib/workflow";
import { useCurrentUser, useDemo, useNow } from "@/store";
import type { Submission } from "@/types";

export default function ApprovalsPage() {
  return (
    <Guard action="approvals.view" what="Approvals">
      <Suspense fallback={<PageSkeleton />}>
        <Body />
      </Suspense>
    </Guard>
  );
}

const ALLOC = ["allocation", "reallocation"];

function Body() {
  const user = useCurrentUser();
  const now = useNow();
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const { data: submissions, isLoading } = useDemoQuery(["approvals"], (s) => s.submissions);
  const bills = useDemo((s) => s.bills);
  const cfg = useDemo((s) => s.config);
  const users = useDemo((s) => s.users);
  const seesSubs = user.role !== "finance";
  const itemId = params.get("item");
  const open = submissions.find((x) => x.id === itemId);
  const setItem = (id: string | null) => router.replace(id ? `${pathname}?item=${id}` : pathname, { scroll: false });

  const groups = useMemo(() => {
    const byAge = (a: Submission, b: Submission) => Date.parse(a.submittedAt ?? a.createdAt) - Date.parse(b.submittedAt ?? b.createdAt);
    const pick = (alloc: boolean) => {
      const mine = submissions.filter((x) => ALLOC.includes(x.kind) === alloc && x.status !== "draft");
      return {
        waiting: mine.filter((x) => x.status === "pending").sort(byAge),
        overridable: user.role === "gsec" ? mine.filter(overridable) : [],
        decided: mine.filter((x) => ["approved", "rejected", "returned"].includes(x.status) && !(user.role === "gsec" && overridable(x))).slice(0, 8),
      };
    };
    return { subs: pick(false), alloc: pick(true) };
  }, [submissions, user.role]);

  const billCount = bills.filter((b) => ["submitted", "approved"].includes(b.status) && nextStep(b, cfg) === (user.role === "finance" ? "finance_check" : user.role === "fic" ? "fic" : "leadership")).length;
  const escalated = [...groups.subs.waiting, ...groups.alloc.waiting].filter((x) => ageOf(x, now, cfg.escalation)?.level === "escalated").length;

  if (isLoading) return <PageSkeleton />;

  const count = (g: { waiting: Submission[]; overridable: Submission[] }) => g.waiting.length + g.overridable.length;
  return (
    <>
      <PageHeader
        title="Approvals"
        description={
          can(user, "submission.decide")
            ? "Secretaries' changes wait here until you approve, return or reject them. Each item shows exactly what changes and how the standings move."
            : user.role === "fic"
              ? "Bills above ₹25,000 need your approval. Submissions are shown read only."
              : "Bills waiting for a finance check."
        }
      />
      {escalated > 0 && seesSubs && (
        <p className="mb-4 rounded-lg border border-red-300/60 bg-red-50 px-3 py-2 text-sm text-red-900 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-200">
          {escalated} item{escalated > 1 ? "s have" : " has"} waited more than {cfg.escalation.escalateHours} hours and {escalated > 1 ? "were" : "was"} escalated to GSec.
        </p>
      )}
      <Tabs defaultValue={seesSubs ? "subs" : "bills"}>
        <TabsList className="mb-4 h-auto flex-wrap">
          {seesSubs && <TabsTrigger value="subs">Submissions ({count(groups.subs)})</TabsTrigger>}
          {seesSubs && <TabsTrigger value="alloc">Allocations ({count(groups.alloc)})</TabsTrigger>}
          <TabsTrigger value="bills">Bills ({billCount})</TabsTrigger>
          {seesSubs && <TabsTrigger value="writeoffs">Write-offs</TabsTrigger>}
        </TabsList>
        {seesSubs && (
          <TabsContent value="subs">
            <Queue g={groups.subs} onOpen={setItem} users={users} />
          </TabsContent>
        )}
        {seesSubs && (
          <TabsContent value="alloc">
            <Queue g={groups.alloc} onOpen={setItem} users={users} />
          </TabsContent>
        )}
        <TabsContent value="bills">
          <EmptyState icon={Receipt} title={`${billCount} bill${billCount === 1 ? "" : "s"} waiting for you`} description="Bill approvals, the finance check and the FIC step arrive in phase 4." />
        </TabsContent>
        <TabsContent value="writeoffs">
          <EmptyState icon={Package} title="No write-offs yet" description="Inventory write-off requests arrive in phase 5." />
        </TabsContent>
      </Tabs>
      <ApprovalDrawer sub={open} onClose={() => setItem(null)} />
    </>
  );
}

type Users = { id: string; name: string }[];

function Row({ s, onOpen, users }: { s: Submission; onOpen: (id: string) => void; users: Users }) {
  const name = users.find((u) => u.id === s.submittedBy)?.name ?? s.submittedBy;
  return (
    <li>
      <button type="button" onClick={() => onOpen(s.id)} className="flex w-full items-center gap-3 p-3 text-left hover:bg-muted/40 sm:p-4">
        <div className="min-w-0 flex-1">
          <SubmissionBadges sub={s} />
          <p className="mt-1.5 font-semibold">{s.title}</p>
          <p className="text-xs text-muted-foreground">
            {name} · {s.submittedAt ? <DateIST iso={s.submittedAt} mode="relative" /> : "draft"}
          </p>
        </div>
        <ChevronRight className="size-4 shrink-0 text-muted-foreground" />
      </button>
    </li>
  );
}

function Section({ title, items, hint, onOpen, users }: { title: string; items: Submission[]; hint?: string; onOpen: (id: string) => void; users: Users }) {
  if (items.length === 0) return null;
  return (
    <section className="space-y-2">
      <h2 className="text-sm font-semibold">
        {title} <span className="text-muted-foreground">({items.length})</span>
      </h2>
      {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
      <Card className="py-0">
        <CardContent className="px-0">
          <ul className="divide-y">
            {items.map((s) => (
              <Row key={s.id} s={s} onOpen={onOpen} users={users} />
            ))}
          </ul>
        </CardContent>
      </Card>
    </section>
  );
}

function Queue({ g, onOpen, users }: { g: { waiting: Submission[]; overridable: Submission[]; decided: Submission[] }; onOpen: (id: string) => void; users: Users }) {
  if (g.waiting.length + g.overridable.length + g.decided.length === 0) return <EmptyState icon={Inbox} title="All clear" description="Nothing is waiting for a decision." />;
  const p = { onOpen, users };
  return (
    <div className="space-y-6">
      {g.waiting.length === 0 && g.overridable.length === 0 && <EmptyState icon={Inbox} title="All clear" description="Nothing is waiting for a decision." />}
      <Section title="Waiting for a decision" items={g.waiting} hint="Oldest first. A reminder goes out after 48 hours; after 96 hours the item is escalated to GSec." {...p} />
      <Section title="DGSec decisions you can override" items={g.overridable} {...p} />
      <Section title="Recently decided" items={g.decided} {...p} />
    </div>
  );
}
